import { getVercelOidcTokenSync } from "@vercel/oidc";

/**
 * Vercel AI Gateway client (OpenAI-compatible chat completions).
 * All model IDs are configurable via environment variables so the platform can
 * swap models without code changes.
 */

export interface GatewayModelConfig {
  solver: string;
  verifier: string;
  escalation: string;
}

export const DEFAULT_MODELS: GatewayModelConfig = {
  solver: "google/gemini-3.5-flash-lite",
  verifier: "anthropic/claude-haiku-5.5",
  escalation: "google/gemini-3.8-flash",
};

export function getModelConfig(): GatewayModelConfig {
  return {
    solver: process.env.AI_SOLVER_MODEL || DEFAULT_MODELS.solver,
    verifier: process.env.AI_VERIFIER_MODEL || DEFAULT_MODELS.verifier,
    escalation: process.env.AI_ESCALATION_MODEL || DEFAULT_MODELS.escalation,
  };
}

export function gatewayBaseUrl(): string {
  const base = (process.env.AI_GATEWAY_BASE_URL?.trim() || "https://ai-gateway.vercel.sh/v1").replace(/\/+$/, "");
  return base === "https://ai-gateway.vercel.sh" ? base + "/v1" : base;
}

function gatewayCredential(): string {
  const key = process.env.AI_GATEWAY_API_KEY?.trim();
  if (key) return key;
  // Never send Vercel's project identity to a custom provider.
  if (gatewayBaseUrl() !== "https://ai-gateway.vercel.sh/v1") return "";
  try {
    // Vercel functions receive the deployment identity in their request context.
    return getVercelOidcTokenSync().trim();
  } catch {
    return "";
  }
}

export function isGatewayConfigured(): boolean {
  return gatewayCredential().length > 10;
}

export class GatewayError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 0, code = "GATEWAY_ERROR") {
    super(message);
    this.name = "GatewayError";
    this.status = status;
    this.code = code;
  }
}

export interface ChatCompletionOptions {
  model: string;
  system: string;
  user: string;
  /** base64 data URLs for vision models */
  images?: string[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

/** Pull the first JSON object/array out of a model response (handles ```json fences). */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.search(/[[{]/);
    if (start === -1) throw new GatewayError("Model response did not contain JSON", 0, "INVALID_JSON");
    const open = candidate[start];
    const close = open === "{" ? "}" : "]";
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < candidate.length; i++) {
      const ch = candidate[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === open) depth++;
      else if (ch === close) {
        depth--;
        if (depth === 0) {
          const slice = candidate.slice(start, i + 1);
          try {
            return JSON.parse(slice);
          } catch {
            break;
          }
        }
      }
    }
    throw new GatewayError("Model response contained invalid JSON", 0, "INVALID_JSON");
  }
}

function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === "object" && "text" in part ? String((part as { text?: unknown }).text ?? "") : ""))
      .join("");
  }
  return "";
}

/**
 * Call the AI Gateway chat completions endpoint and parse a JSON response.
 */
export async function chatCompletionJSON<T = unknown>(options: ChatCompletionOptions): Promise<T> {
  if (!isGatewayConfigured()) {
    throw new GatewayError("The study service is unavailable", 0, "NOT_CONFIGURED");
  }
  const apiKey = gatewayCredential();
  const url = `${gatewayBaseUrl()}/chat/completions`;

  const userContent: string | ContentPart[] =
    options.images && options.images.length > 0
      ? [
          { type: "text", text: options.user },
          ...options.images.map((url) => ({ type: "image_url" as const, image_url: { url } })),
        ]
      : options.user;

  const baseBody = {
    model: options.model,
    temperature: options.temperature ?? 0.1,
    max_tokens: options.maxTokens ?? 4000,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: userContent },
    ],
  };

  const attempt = async (withResponseFormat: boolean): Promise<Response> => {
    const body = withResponseFormat
      ? { ...baseBody, response_format: { type: "json_object" } }
      : baseBody;
    return fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 90_000),
    });
  };

  let response = await attempt(true);
  if (!response.ok && (response.status === 400 || response.status === 422)) {
    // Some models do not support response_format; retry once without it.
    response = await attempt(false);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let message = `AI Gateway request failed (${response.status})`;
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } | string };
      if (typeof parsed.error === "string") message = parsed.error;
      else if (parsed.error?.message) message = parsed.error.message;
    } catch {
      if (text) message = `${message}: ${text.slice(0, 300)}`;
    }
    throw new GatewayError(message, response.status, response.status === 429 ? "RATE_LIMITED" : "GATEWAY_ERROR");
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const text = messageText(data.choices?.[0]?.message?.content);
  if (!text) throw new GatewayError("AI Gateway returned an empty response", 0, "EMPTY_RESPONSE");
  return extractJson(text) as T;
}
