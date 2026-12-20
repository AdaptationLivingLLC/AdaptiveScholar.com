import type { SolveInput, SolveResult, StudyMode } from "@adaptive-scholar/shared/types";
import { DEFAULT_API_BASE, type BackgroundRequest, type ExtensionUser, type StoredState } from "../shared/messages";

const CONTEXT_MENU_ID = "as-explain-selection";

async function readState(): Promise<StoredState> {
  const raw = await chrome.storage.local.get([
    "token",
    "user",
    "apiBase",
    "mode",
    "lastResult",
    "lastResultAt",
    "disabledSites",
    "solvesToday",
    "solvesDate",
  ]);
  return {
    token: typeof raw.token === "string" && raw.token ? raw.token : null,
    user: (raw.user as ExtensionUser | undefined) ?? null,
    apiBase: typeof raw.apiBase === "string" && raw.apiBase ? raw.apiBase : DEFAULT_API_BASE,
    mode: (raw.mode as StudyMode | undefined) ?? "study",
    lastResult: (raw.lastResult as SolveResult | undefined) ?? null,
    lastResultAt: typeof raw.lastResultAt === "number" ? raw.lastResultAt : null,
    disabledSites: Array.isArray(raw.disabledSites) ? (raw.disabledSites as string[]) : [],
    solvesToday: typeof raw.solvesToday === "number" ? raw.solvesToday : 0,
    solvesDate: typeof raw.solvesDate === "string" ? raw.solvesDate : "",
  };
}

function normalizeApiBase(input: string): string {
  let value = input.trim().replace(/\/+$/, "");
  if (!value) return DEFAULT_API_BASE;
  if (!/^https?:\/\//i.test(value)) {
    value = /^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(value) ? `http://${value}` : `https://${value}`;
  }
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("API URL must start with http:// or https://");
  return url.origin + url.pathname.replace(/\/+$/, "");
}

function createContextMenu(): void {
  chrome.contextMenus.create(
    {
      id: CONTEXT_MENU_ID,
      title: "Explain with Adaptive Scholar",
      contexts: ["selection"],
    },
    () => void chrome.runtime.lastError,
  );
}

chrome.runtime.onInstalled.addListener(() => {
  createContextMenu();
});
chrome.runtime.onStartup.addListener(() => {
  createContextMenu();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID || !tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { type: "AS_SOLVE_FROM_SELECTION" }).catch(() => {});
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-study-mode") return;
  try {
    const win = await chrome.windows.getLastFocused();
    if (win.id) await chrome.sidePanel.open({ windowId: win.id });
  } catch {
    /* sidePanel.open requires a user gesture context; popup works as fallback */
  }
});

async function broadcastResult(result: SolveResult): Promise<void> {
  try {
    await chrome.runtime.sendMessage({ type: "AS_SOLVE_RESULT", result });
  } catch {
    /* no open side panel / popup listener — ignored */
  }
}

async function handleMessage(message: BackgroundRequest): Promise<{ ok: boolean; error?: string; data?: unknown }> {
  const state = await readState();
  switch (message.type) {
    case "AS_GET_STATE":
      return { ok: true, data: state };

    case "AS_CONNECT": {
      const apiBase = message.apiBase ? normalizeApiBase(message.apiBase) : state.apiBase;
      const response = await fetch(`${apiBase}/api/extension/token/exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: message.code, deviceLabel: "Chrome extension" }),
        signal: AbortSignal.timeout(15_000),
      });
      const data = (await response.json().catch(() => ({}))) as {
        token?: string;
        user?: ExtensionUser;
        error?: string;
      };
      if (!response.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || "Could not connect. Check the code and try again." };
      }
      await chrome.storage.local.set({ token: data.token, user: data.user, apiBase });
      return { ok: true, data: await readState() };
    }

    case "AS_SET_API_BASE": {
      const apiBase = normalizeApiBase(message.apiBase);
      await chrome.storage.local.set({ apiBase });
      return { ok: true, data: await readState() };
    }

    case "AS_SET_MODE": {
      const mode: StudyMode = message.mode;
      await chrome.storage.local.set({ mode });
      return { ok: true, data: await readState() };
    }

    case "AS_TOGGLE_SITE": {
      const disabled = new Set(state.disabledSites);
      if (disabled.has(message.siteId)) disabled.delete(message.siteId);
      else disabled.add(message.siteId);
      await chrome.storage.local.set({ disabledSites: Array.from(disabled) });
      return { ok: true, data: await readState() };
    }

    case "AS_LOGOUT": {
      if (state.token) {
        fetch(`${state.apiBase}/api/ext/revoke`, {
          method: "POST",
          headers: { Authorization: `Bearer ${state.token}` },
          signal: AbortSignal.timeout(5_000),
        }).catch(() => {});
      }
      await chrome.storage.local.set({ token: null, user: null, lastResult: null, lastResultAt: null });
      return { ok: true, data: await readState() };
    }

    case "AS_VALIDATE": {
      if (!state.token) return { ok: false, error: "Not connected." };
      try {
        const response = await fetch(`${state.apiBase}/api/ext/validate`, {
          headers: { Authorization: `Bearer ${state.token}` },
          signal: AbortSignal.timeout(8_000),
        });
        if (response.status === 401) {
          await chrome.storage.local.set({ token: null, user: null });
          return { ok: false, error: "Session expired. Generate a new connect code on the Extension page." };
        }
        const data = (await response.json().catch(() => ({}))) as { user?: ExtensionUser };
        if (data.user) await chrome.storage.local.set({ user: data.user });
        return { ok: true, data: { user: data.user ?? state.user } };
      } catch {
        return { ok: false, error: "Could not reach the Adaptive Scholar server. Check your API URL." };
      }
    }

    case "AS_SOLVE": {
      if (!state.token) {
        return { ok: false, error: "Not connected. Open the Adaptive Scholar popup and connect with your one-time code." };
      }
      const context = message.payload.context as Record<string, unknown>;
      const mode = message.payload.mode ?? state.mode ?? "study";
      const input: SolveInput = {
        questionText: String(context.questionText ?? ""),
        options: Array.isArray(context.options) ? (context.options as SolveInput["options"]) : undefined,
        questionType: (context.questionType as SolveInput["questionType"]) ?? "AUTO",
        images: Array.isArray(context.images) ? (context.images as SolveInput["images"]) : undefined,
        math: Array.isArray(context.math) ? (context.math as string[]) : undefined,
        code: typeof context.code === "string" ? context.code : undefined,
        site: typeof context.site === "string" ? context.site : "web",
        pageUrl: typeof context.pageUrl === "string" ? context.pageUrl : undefined,
        inputType: context.inputType as SolveInput["inputType"],
        mode,
      };
      try {
        const response = await fetch(`${state.apiBase}/api/solve`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${state.token}`,
          },
          body: JSON.stringify({ input }),
          signal: AbortSignal.timeout(120_000),
        });
        const data = (await response.json().catch(() => ({}))) as Partial<SolveResult> & { error?: string };
        if (response.status === 401) {
          await chrome.storage.local.set({ token: null, user: null });
          return { ok: false, error: "Session expired. Reconnect the extension from the Extension page." };
        }
        if (!response.ok) return { ok: false, error: data.error || "The solver could not answer this question." };
        const result = data as SolveResult;
        const today = new Date().toISOString().slice(0, 10);
        const solvedToday = (state.solvesDate === today ? state.solvesToday : 0) + 1;
        await chrome.storage.local.set({
          lastResult: result,
          lastResultAt: Date.now(),
          solvesToday: solvedToday,
          solvesDate: today,
        });
        void broadcastResult(result);
        return { ok: true, data: result };
      } catch (error) {
        const err = error as Error;
        if (err?.name === "TimeoutError" || err?.name === "AbortError") {
          return { ok: false, error: "The request timed out. Check your connection and try again." };
        }
        return { ok: false, error: "Could not reach the Adaptive Scholar server. Check your API URL in the popup." };
      }
    }

    case "AS_GET_LAST_RESULT":
      return { ok: true, data: state.lastResult };

    default:
      return { ok: false, error: "Unknown message type." };
  }
}

chrome.runtime.onMessage.addListener((message: BackgroundRequest, _sender, sendResponse) => {
  if (!message || typeof message !== "object" || !("type" in message)) return false;
  handleMessage(message)
    .then((response) => sendResponse(response))
    .catch((error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : "Unexpected error." }));
  return true;
});
