import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/adminGuard";
import { getDb } from "@/lib/db";

export async function GET(request: Request) {
  const guard = await guardAdmin(request);
  if ("response" in guard) return guard.response;

  const db = getDb();
  const today = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;

  const users = (await db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }).c;
  const admins = (await db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
  const paidUsers = (
    await db.prepare("SELECT COUNT(*) as c FROM users WHERE plan_id != 'free' AND plan_status = 'active'").get() as { c: number }
  ).c;
  const solves = (await db.prepare("SELECT COUNT(*) as c FROM solves").get() as { c: number }).c;
  const solvesToday = (
    await db.prepare("SELECT COUNT(*) as c FROM solves WHERE created_at >= ?").get(today) as { c: number }
  ).c;
  const verified = (
    await db.prepare("SELECT COUNT(*) as c FROM solves WHERE verified = 1").get() as { c: number }
  ).c;
  const avg = await db
    .prepare("SELECT COALESCE(AVG(latency_ms), 0) as latency, COALESCE(AVG(confidence), 0) as confidence FROM solves")
    .get() as { latency: number; confidence: number };

  return NextResponse.json({
    users,
    admins,
    paidUsers,
    solves,
    solvesToday,
    verified,
    verifiedPercent: solves ? Math.round((verified / solves) * 100) : 0,
    avgLatencyMs: Math.round(avg.latency ?? 0),
    avgConfidence: Number((avg.confidence ?? 0).toFixed(2)),
  });
}
