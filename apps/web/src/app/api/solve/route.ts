import { NextResponse } from "next/server";
import { SolveRequestSchema, type SolveResult } from "@adaptive-scholar/shared";
import { authenticateRequest } from "@/lib/auth";
import { solveQuestion } from "@/lib/ai/pipeline";
import { purgeExpiredHistory, saveSolve } from "@/lib/solves";
import { getAppConfig, isPrivilegedUser } from "@/lib/config";
import { buildPaywallNudge, evaluateSolveGate } from "@/lib/access";
import { checkRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  const user = await authenticateRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in to solve questions." }, { status: 401 });
  }

  const config = await getAppConfig();
  if (config.advanced.maintenanceMode) {
    return NextResponse.json(
      { error: config.advanced.maintenanceMessage, code: "MAINTENANCE" },
      { status: 503 },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = SolveRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid question input.", details: parsed.error.issues }, { status: 400 });
  }

  const rate = checkRateLimit(`solve:${user.id}`, config.limits.rateLimitPerMinute);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down and try again in a moment.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
    );
  }

  const gate = await evaluateSolveGate(user, config, {
    mode: parsed.data.input.mode,
    hasImages: (parsed.data.input.images?.length ?? 0) > 0,
  });
  if (!gate.allowed) {
    return NextResponse.json({ error: gate.error, code: gate.code, paywall: gate.paywall }, { status: gate.status });
  }

  try {
    const result = await solveQuestion(parsed.data.input, { config });
    const freeTierAllowsHistory = !config.access.paywall.enabled || config.access.mode === "free" || isPrivilegedUser(user) || config.access.freeTier.allowHistory;
    const saveHistory = config.features.historyEnabled && freeTierAllowsHistory && user.settings?.saveHistory !== false && !result.demo;

    let payload: SolveResult = result;
    if (saveHistory) {
      payload = await saveSolve(user.id, parsed.data.input, result);
      await purgeExpiredHistory(user.id, user.historyRetentionDays);
    }

    const nudge = result.demo ? undefined : await buildPaywallNudge(user, config);
    if (nudge) payload = { ...payload, paywallNudge: nudge };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("[api/solve] Study request failed");
    const message = error instanceof Error ? error.message : "The solver could not complete this question.";
    const status = /rate|429/i.test(message) ? 429 : 502;
    return NextResponse.json({ error: status === 429 ? "Please wait a moment before retrying." : "Could not complete this question. Please try again." }, { status });
  }
}
