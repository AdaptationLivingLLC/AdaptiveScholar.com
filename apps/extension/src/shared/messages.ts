import type { SolveResult, StudyMode } from "@adaptive-scholar/shared/types";

export const DEFAULT_API_BASE = "https://adaptivescholar.app";

export interface ExtensionUser {
  id: string;
  email: string;
  name: string | null;
}

export interface StoredState {
  token: string | null;
  user: ExtensionUser | null;
  apiBase: string;
  mode: StudyMode;
  lastResult: SolveResult | null;
  lastResultAt: number | null;
  disabledSites: string[];
  solvesToday: number;
  solvesDate: string;
}

export type BackgroundRequest =
  | { type: "AS_GET_STATE" }
  | { type: "AS_CONNECT"; code: string; apiBase?: string }
  | { type: "AS_SET_API_BASE"; apiBase: string }
  | { type: "AS_SET_MODE"; mode: StudyMode }
  | { type: "AS_TOGGLE_SITE"; siteId: string }
  | { type: "AS_LOGOUT" }
  | { type: "AS_VALIDATE" }
  | { type: "AS_SOLVE"; payload: { context: unknown; mode?: StudyMode } }
  | { type: "AS_GET_LAST_RESULT" };

export interface BackgroundResponse<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

export const STORAGE_KEYS = [
  "token",
  "user",
  "apiBase",
  "mode",
  "lastResult",
  "lastResultAt",
  "disabledSites",
  "solvesToday",
  "solvesDate",
] as const;
