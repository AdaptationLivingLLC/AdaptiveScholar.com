import type { SolveInput, SolveResult } from "@adaptive-scholar/shared";
import { getDb, newId, type SolveRow } from "./db";

export async function saveSolve(userId: string, input: SolveInput, result: SolveResult): Promise<SolveResult> {
  const id = newId();
  const now = new Date().toISOString();
  await getDb()
    .prepare(
      `INSERT INTO solves
        (id, user_id, question_text, question_type, subject, site, page_url, mode, answer, answer_text,
         steps, explanation, confidence, model, verified, verification, latency_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      userId,
      input.questionText.slice(0, 20_000),
      result.questionType,
      result.subject,
      input.site ?? null,
      input.pageUrl ?? null,
      result.mode,
      result.answer,
      result.answerText ?? null,
      JSON.stringify(result.steps),
      result.explanation,
      result.confidence,
      result.model,
      result.verified ? 1 : 0,
      JSON.stringify(result.verification),
      result.latencyMs,
      now,
    );
  return { ...result, solveId: id, createdAt: now };
}

export interface SerializedSolve {
  id: string;
  questionText: string;
  subject: string | null;
  questionType: string;
  site: string | null;
  mode: string;
  answer: string;
  answerText: string | null;
  steps: Array<{ title: string; body: string }>;
  explanation: string;
  confidence: number;
  model: string;
  verified: boolean;
  verification: unknown;
  latencyMs: number;
  favorited: boolean;
  createdAt: string;
}

export function serializeSolve(row: SolveRow): SerializedSolve {
  let steps: Array<{ title: string; body: string }> = [];
  let verification: unknown = {};
  try {
    steps = JSON.parse(row.steps || "[]");
  } catch {
    steps = [];
  }
  try {
    verification = JSON.parse(row.verification || "{}");
  } catch {
    verification = {};
  }
  return {
    id: row.id,
    questionText: row.question_text,
    subject: row.subject,
    questionType: row.question_type,
    site: row.site,
    mode: row.mode,
    answer: row.answer,
    answerText: row.answer_text,
    steps,
    explanation: row.explanation,
    confidence: row.confidence,
    model: row.model,
    verified: row.verified === 1,
    verification,
    latencyMs: row.latency_ms,
    favorited: row.favorited === 1,
    createdAt: row.created_at,
  };
}

export async function purgeExpiredHistory(userId: string, retentionDays: number | null): Promise<void> {
  if (!retentionDays || retentionDays <= 0) return;
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();
  await getDb().prepare("DELETE FROM solves WHERE user_id = ? AND created_at < ?").run(userId, cutoff);
}

export async function listSolves(
  userId: string,
  opts: { q?: string; subject?: string; favorite?: boolean; limit: number; offset: number },
): Promise<{ items: SerializedSolve[]; total: number }> {
  const where: string[] = ["user_id = ?"];
  const params: unknown[] = [userId];
  if (opts.q?.trim()) {
    where.push("(question_text LIKE ? OR answer LIKE ? OR explanation LIKE ?)");
    const like = `%${opts.q.trim()}%`;
    params.push(like, like, like);
  }
  if (opts.subject?.trim()) {
    where.push("subject = ?");
    params.push(opts.subject.trim());
  }
  if (opts.favorite !== undefined) {
    where.push("favorited = ?");
    params.push(opts.favorite ? 1 : 0);
  }
  const clause = where.join(" AND ");
  const db = getDb();
  const totalRow = await db.prepare(`SELECT COUNT(*) as count FROM solves WHERE ${clause}`).get(...params) as { count: number };
  const rows = await db
    .prepare(`SELECT * FROM solves WHERE ${clause} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .all(...params, opts.limit, opts.offset) as SolveRow[];
  return { items: rows.map(serializeSolve), total: totalRow.count };
}
