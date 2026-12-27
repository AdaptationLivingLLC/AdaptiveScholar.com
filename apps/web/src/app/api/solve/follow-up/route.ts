import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest } from "@/lib/auth";
import { getDb, newId, type SolveRow } from "@/lib/db";
import { solveQuestion } from "@/lib/ai/pipeline";
import { purgeExpiredHistory, saveSolve } from "@/lib/solves";
import { getAppConfig } from "@/lib/config";
import { checkRateLimit } from "@/lib/rateLimit";
import { evaluateSolveGate, isGatedUser, paywallInfo } from "@/lib/access";

export const runtime = "nodejs";
export const maxDuration = 120;

const BodySchema = z.object({
  solveId: z.string().min(1).max(100),
  question: z.string().trim().min(2).max(4_000),
});

export async function POST(request: Request) {
  const user = await authenticateRequest(request);
  if (!user) return NextResponse.json({ error: "Sign in to ask a follow-up." }, { status: 401 });

  const config = await getAppConfig();
  if (config.advanced.maintenanceMode) {
    return NextResponse.json({ error: config.advanced.maintenanceMessage, code: "MAINTENANCE" }, { status: 503 });
  }
  if (!config.features.followUpsEnabled) {
    return NextResponse.json({ error: "Follow-up questions are currently disabled.", code: "FOLLOWUPS_DISABLED" }, { status: 403 });
  }
  if (isGatedUser(user, config) && !config.access.freeTier.allowFollowUps) {
    return NextResponse.json(
      { error: "Follow-up questions are not included in the free tier.", code: "FOLLOWUP_GATED", paywall: paywallInfo(config) },
      { status: 403 },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid follow-up request." }, { status: 400 });
  }

  await purgeExpiredHistory(user.id, user.historyRetentionDays);
  const parent = await getDb()
    .prepare("SELECT * FROM solves WHERE id = ? AND user_id = ?")
    .get(parsed.data.solveId, user.id) as SolveRow | undefined;
  if (!parent) return NextResponse.json({ error: "That solution was not found." }, { status: 404 });

  const mode = parent.mode as "study" | "quick" | "practice";
  const gate = await evaluateSolveGate(user, config, { mode });
  if (!gate.allowed) {
    return NextResponse.json({ error: gate.error, code: gate.code, paywall: gate.paywall }, { status: gate.status });
  }
  const rate = checkRateLimit(`solve:${user.id}`, config.limits.rateLimitPerMinute);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Please wait a moment before retrying." }, {
      status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) },
    });
  }

  const combined = [
    "The student is asking a follow-up about a previous question.",
    "",
    `Previous question: ${parent.question_text}`,
    `Previous answer: ${parent.answer}${parent.answer_text ? ` (${parent.answer_text})` : ""}`,
    `Previous explanation: ${parent.explanation.slice(0, 6_000)}`,
    "",
    `Follow-up question: ${parsed.data.question}`,
  ].join("\n");

  try {
    const result = await solveQuestion(
      {
        questionText: combined,
        subject: parent.subject ?? undefined,
        questionType: "AUTO",
        site: parent.site ?? undefined,
        mode,
      },
      { config },
    );
    let savedId: string | undefined;
    const historyAllowed = !isGatedUser(user, config) || config.access.freeTier.allowHistory;
    if (config.features.historyEnabled && historyAllowed && user.settings?.saveHistory !== false && !result.demo) {
      const saved = await saveSolve(
        user.id,
        { questionText: parsed.data.question, subject: parent.subject ?? undefined, site: parent.site ?? undefined },
        result,
      );
      savedId = saved.solveId;
      const now = new Date().toISOString();
      await getDb().prepare(
        `INSERT INTO solve_followups (id, solve_id, user_id, role, content, created_at)
         VALUES (?, ?, ?, 'user', ?, ?), (?, ?, ?, 'assistant', ?, ?)`,
      ).run(
        newId(), parent.id, user.id, parsed.data.question, now,
        newId(), parent.id, user.id, `${result.answer}\n\n${result.explanation}`, now,
      );
    }
    return NextResponse.json({ ...result, solveId: savedId ?? result.solveId });
  } catch {
    console.error("[api/solve/follow-up] Study request failed");
    return NextResponse.json({ error: "Could not complete this follow-up. Please try again." }, { status: 502 });
  }
}
