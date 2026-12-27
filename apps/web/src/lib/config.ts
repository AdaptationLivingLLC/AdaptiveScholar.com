import {
  DEFAULT_APP_CONFIG,
  mergeConfig,
  toPublicConfig,
  type AppConfig,
  type PublicAppConfig,
} from "@adaptive-scholar/shared/config";
import { getDb } from "./db";

/** When nothing is stored yet, env vars can supply the default models/search provider. */
function withEnvDefaults(config: AppConfig): AppConfig {
  return {
    ...config,
    intelligence: {
      ...config.intelligence,
      solverModel: process.env.AI_SOLVER_MODEL || config.intelligence.solverModel,
      verifierModel: process.env.AI_VERIFIER_MODEL || config.intelligence.verifierModel,
      escalationModel: process.env.AI_ESCALATION_MODEL || config.intelligence.escalationModel,
      searchProvider:
        (process.env.SEARCH_PROVIDER as AppConfig["intelligence"]["searchProvider"] | undefined) ||
        config.intelligence.searchProvider,
    },
  };
}

export async function getAppConfig(): Promise<AppConfig> {
  try {
    const row = await getDb().prepare("SELECT config FROM app_config WHERE id = 1").get() as { config: string } | undefined;
    if (row) {
      const parsed = JSON.parse(row.config) as unknown;
      return mergeConfig(withEnvDefaults(DEFAULT_APP_CONFIG), parsed);
    }
  } catch {
    throw new Error("Could not load application settings.");
  }
  return withEnvDefaults(DEFAULT_APP_CONFIG);
}

export async function getAppConfigUpdatedAt(): Promise<string | null> {
  try {
    const row = await getDb().prepare("SELECT updated_at FROM app_config WHERE id = 1").get() as { updated_at: string } | undefined;
    return row?.updated_at ?? null;
  } catch {
    return null;
  }
}

export async function saveAppConfig(patch: unknown): Promise<AppConfig> {
  const current = await getAppConfig();
  const next = mergeConfig(current, patch);
  await getDb()
    .prepare(
      `INSERT INTO app_config (id, config, updated_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET config = excluded.config, updated_at = excluded.updated_at`,
    )
    .run(JSON.stringify(next), new Date().toISOString());
  return next;
}

export async function resetAppConfig(): Promise<AppConfig> {
  const next = withEnvDefaults(DEFAULT_APP_CONFIG);
  await getDb()
    .prepare(
      `INSERT INTO app_config (id, config, updated_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET config = excluded.config, updated_at = excluded.updated_at`,
    )
    .run(JSON.stringify(next), new Date().toISOString());
  return next;
}

export async function getPublicConfig(): Promise<PublicAppConfig> {
  return toPublicConfig(await getAppConfig());
}

export interface PlanHolder {
  role: string;
  planId?: string;
  planStatus?: string;
  planExpiresAt?: string | null;
}

/** Admins and users on an active non-free plan bypass free-tier limits. */
export function isPrivilegedUser(user: PlanHolder): boolean {
  if (user.role === "admin") return true;
  const active = user.planStatus === "active";
  const notExpired = !user.planExpiresAt || new Date(user.planExpiresAt).getTime() > Date.now();
  return active && notExpired && Boolean(user.planId) && user.planId !== "free";
}
