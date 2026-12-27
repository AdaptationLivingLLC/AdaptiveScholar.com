import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  await getDb().prepare("DELETE FROM users WHERE id = ?").run(user.id);
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
