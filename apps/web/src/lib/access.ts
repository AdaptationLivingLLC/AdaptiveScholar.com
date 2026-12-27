import type { AppConfig } from "@adaptive-scholar/shared/config";
import type { StudyMode } from "@adaptive-scholar/shared/types";
import type { AuthUser } from "./auth";
import { getDb } from "./db";
import { isPrivilegedUser } from "./config";

export interface PaywallPublicInfo {
  title: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  dismissLabel: string;
}

export function paywallCtaUrl(config: AppConfig): string {
  if (config.access.paywall.upgradeUrl.trim()) return config.access.paywall.upgradeUrl.trim();
  const planWithUrl = config.access.plans.find((p) => p.active && p.ctaUrl.trim());
  if (planWithUrl) return planWithUrl.ctaUrl.trim();
  return "/study";
}

export function paywallInfo(config: AppConfig): PaywallPublicInfo {
  return {
    title: config.access.paywall.wallTitle,
    message: config.access.paywall.wallMessage,
    ctaLabel: config.access.paywall.wallCtaLabel,
    ctaUrl: paywallCtaUrl(config),
    dismissLabel: config.access.paywall.wallDismissLabel,
  };
}

export async function countSolvesToday(userId: string): Promise<number> {
  const start = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
  const row = await getDb().prepare("SELECT COUNT(*) as c FROM solves WHERE user_id = ? AND created_at >= ?").get(userId, start) as {
    c: number;
  };
  return row.c;
}

/** True when free-tier restrictions should be applied to this user. */
export function isGatedUser(user: AuthUser, config: AppConfig): boolean {
  if (config.access.mode === "free") return false;
  if (!config.access.paywall.enabled) return false;
  return !isPrivilegedUser(user);
}

export type GateResult =
  | { allowed: true }
  | {
      allowed: false;
      status: 402 | 403;
      code: string;
      error: string;
      paywall?: PaywallPublicInfo;
    };

export async function evaluateSolveGate(
  user: AuthUser,
  config: AppConfig,
  input: { mode?: StudyMode; hasImages?: boolean },
): Promise<GateResult> {
  if (config.advanced.maintenanceMode) {
    return { allowed: false, status: 403, code: "MAINTENANCE", error: config.advanced.maintenanceMessage };
  }
  const mode: StudyMode = input.mode ?? "study";
  const modeEnabled =
    mode === "study"
      ? config.features.studyModeEnabled
      : mode === "quick"
        ? config.features.quickModeEnabled
        : config.features.practiceModeEnabled;
  if (!modeEnabled) {
    return { allowed: false, status: 403, code: "MODE_DISABLED", error: `${mode} mode is currently disabled by the administrator.` };
  }
  if (!config.features.imagesEnabled && input.hasImages) {
    return { allowed: false, status: 403, code: "IMAGES_DISABLED", error: "Image questions are currently disabled." };
  }
  if (!isGatedUser(user, config)) return { allowed: true };

  const access = config.access;
  if (access.mode === "paid") {
    return {
      allowed: false,
      status: 402,
      code: "PLAN_REQUIRED",
      error: access.paywall.wallMessage || "A paid plan is required to use Adaptive Scholar.",
      paywall: paywallInfo(config),
    };
  }

  // Freemium rules
  const free = access.freeTier;
  if (!free.allowedModes.includes(mode)) {
    return {
      allowed: false,
      status: 403,
      code: "MODE_GATED",
      error: `${mode} mode is not included in the free tier.`,
      paywall: paywallInfo(config),
    };
  }
  if (!free.allowImages && input.hasImages) {
    return {
      allowed: false,
      status: 403,
      code: "IMAGES_GATED",
      error: "Image questions are not included in the free tier.",
      paywall: paywallInfo(config),
    };
  }
  if (free.dailyQuestionLimit >= 0) {
    const used = await countSolvesToday(user.id);
    if (used >= free.dailyQuestionLimit && access.paywall.enforcement === "hard") {
      return {
        allowed: false,
        status: 402,
        code: "QUOTA_EXCEEDED",
        error: access.paywall.wallMessage,
        paywall: paywallInfo(config),
      };
    }
  }
  return { allowed: true };
}

/** Returns a nudge when the user's free usage crosses the admin-defined sensitivity threshold. */
export async function buildPaywallNudge(user: AuthUser, config: AppConfig): Promise<{ message: string; ctaLabel: string; ctaUrl: string } | undefined> {
  if (!isGatedUser(user, config)) return undefined;
  const access = config.access;
  if (!access.paywall.showUpgradeBanner) return undefined;
  const limit = access.freeTier.dailyQuestionLimit;
  if (limit < 0) return undefined;
  const used = await countSolvesToday(user.id);
  const percent = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const threshold = 100 - access.paywall.sensitivity; // 0 => only at 100%; 100 => immediately
  if (percent >= threshold) {
    return {
      message: access.paywall.bannerMessage,
      ctaLabel: access.paywall.wallCtaLabel,
      ctaUrl: paywallCtaUrl(config),
    };
  }
  return undefined;
}
