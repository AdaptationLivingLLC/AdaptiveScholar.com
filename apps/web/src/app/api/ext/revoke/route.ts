import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashExtensionToken } from "@/lib/tokens";

export async function POST(request: Request) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return NextResponse.json({ error: "Missing token." }, { status: 401 });
  const token = auth.slice(7).trim();
  if (!token) return NextResponse.json({ error: "Missing token." }, { status: 401 });
  await getDb().prepare("UPDATE extension_tokens SET revoked_at = ? WHERE token_hash = ?").run(Date.now(), hashExtensionToken(token));
  return NextResponse.json({ ok: true });
}
