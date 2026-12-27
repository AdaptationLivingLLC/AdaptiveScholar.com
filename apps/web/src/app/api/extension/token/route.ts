import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, newId } from "@/lib/db";
import { generateConnectCode, hashConnectCode } from "@/lib/tokens";

/** Create a one-time code the user pastes into the Chrome extension popup. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const code = generateConnectCode();
  const expiresAt = Date.now() + 15 * 60 * 1000;
  await getDb()
    .prepare("INSERT INTO extension_connect_codes (id, user_id, code_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(newId(), user.id, hashConnectCode(code), expiresAt, Date.now());
  return NextResponse.json({ code, expiresAt, expiresInSeconds: 900 });
}
