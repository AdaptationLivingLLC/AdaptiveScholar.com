import { NextResponse } from "next/server";
import { z } from "zod";
import { guardAdmin } from "@/lib/adminGuard";
import { getDb, type UserRow } from "@/lib/db";

const PatchSchema = z.object({
  role: z.enum(["user", "admin"]).optional(),
  planId: z.string().min(1).max(60).optional(),
  planStatus: z.enum(["active", "inactive", "expired"]).optional(),
  planExpiresAt: z.string().max(40).nullable().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await guardAdmin(request);
  if ("response" in guard) return guard.response;
  const { id } = await context.params;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be valid JSON." }, { status: 400 });
  }
  const parsed = PatchSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Invalid user update." }, { status: 400 });

  const db = getDb();
  const target = await db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });

  if (parsed.data.role === "user" && target.role === "admin") {
    const admins = await db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
    if (admins.c <= 1) {
      return NextResponse.json({ error: "At least one administrator account is required." }, { status: 400 });
    }
  }

  const next = {
    role: parsed.data.role ?? target.role,
    plan_id: parsed.data.planId ?? target.plan_id,
    plan_status: parsed.data.planStatus ?? target.plan_status,
    plan_expires_at:
      parsed.data.planExpiresAt !== undefined ? parsed.data.planExpiresAt : target.plan_expires_at,
  };

  await db.prepare(
    "UPDATE users SET role = ?, plan_id = ?, plan_status = ?, plan_expires_at = ?, updated_at = ? WHERE id = ?",
  ).run(next.role, next.plan_id, next.plan_status, next.plan_expires_at, new Date().toISOString(), id);

  const updated = await db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow;
  return NextResponse.json({
    user: {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      planId: updated.plan_id,
      planStatus: updated.plan_status,
      planExpiresAt: updated.plan_expires_at,
    },
  });
}
