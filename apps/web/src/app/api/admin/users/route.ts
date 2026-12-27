import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/adminGuard";
import { getDb, type UserRow } from "@/lib/db";

export async function GET(request: Request) {
  const guard = await guardAdmin(request);
  if ("response" in guard) return guard.response;

  const rows = await getDb()
    .prepare(
      `SELECT u.*, (SELECT COUNT(*) FROM solves s WHERE s.user_id = u.id) AS solves_count
       FROM users u ORDER BY u.created_at DESC LIMIT 500`,
    )
    .all() as Array<UserRow & { solves_count: number }>;

  return NextResponse.json({
    users: rows.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      planId: u.plan_id || "free",
      planStatus: u.plan_status || "active",
      planExpiresAt: u.plan_expires_at,
      createdAt: u.created_at,
      solvesCount: u.solves_count,
    })),
  });
}
