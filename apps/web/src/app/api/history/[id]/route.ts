import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest } from "@/lib/auth";
import { getDb, type SolveRow } from "@/lib/db";
import { purgeExpiredHistory, serializeSolve } from "@/lib/solves";

const PatchSchema = z.object({ favorited: z.boolean() });

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await authenticateRequest(request);
  if (!user) return NextResponse.json({ error: "Sign in to view this solution." }, { status: 401 });
  const { id } = await context.params;
  await purgeExpiredHistory(user.id, user.historyRetentionDays);
  const row = await getDb().prepare("SELECT * FROM solves WHERE id = ? AND user_id = ?").get(id, user.id) as SolveRow | undefined;
  if (!row) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ item: serializeSolve(row) });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await authenticateRequest(request);
  if (!user) return NextResponse.json({ error: "Sign in to update this solution." }, { status: 401 });
  const { id } = await context.params;
  const raw = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  const result = await getDb()
    .prepare("UPDATE solves SET favorited = ? WHERE id = ? AND user_id = ?")
    .run(parsed.data.favorited ? 1 : 0, id, user.id);
  if (result.changes === 0) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ ok: true, favorited: parsed.data.favorited });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await authenticateRequest(request);
  if (!user) return NextResponse.json({ error: "Sign in to delete this solution." }, { status: 401 });
  const { id } = await context.params;
  const result = await getDb().prepare("DELETE FROM solves WHERE id = ? AND user_id = ?").run(id, user.id);
  if (result.changes === 0) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
