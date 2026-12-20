import { NextResponse } from "next/server";
import { ExtensionTokenExchangeSchema } from "@adaptive-scholar/shared";
import { getDb, newId, type UserRow } from "@/lib/db";
import { generateExtensionToken, hashConnectCode, hashExtensionToken } from "@/lib/tokens";
import { getAppConfig } from "@/lib/config";

export async function POST(request: Request) {
  if (!getAppConfig().features.extensionEnabled) {
    return NextResponse.json({ error: "The Chrome extension is currently disabled by the administrator." }, { status: 403 });
  }
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = ExtensionTokenExchangeSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Enter the connect code from your dashboard." }, { status: 400 });

  const db = getDb();
  const codeRow = db
    .prepare("SELECT id, user_id FROM extension_connect_codes WHERE code_hash = ? AND used_at IS NULL AND expires_at > ?")
    .get(hashConnectCode(parsed.data.code), Date.now()) as { id: string; user_id: string } | undefined;
  if (!codeRow) {
    return NextResponse.json({ error: "That connect code is invalid or expired. Generate a new one on the Extension page." }, { status: 400 });
  }

  const token = generateExtensionToken();
  db.prepare("UPDATE extension_connect_codes SET used_at = ? WHERE id = ?").run(Date.now(), codeRow.id);
  db.prepare(
    "INSERT INTO extension_tokens (id, user_id, token_hash, device_label, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    newId(),
    codeRow.user_id,
    hashExtensionToken(token),
    parsed.data.deviceLabel ?? null,
    request.headers.get("user-agent")?.slice(0, 300) ?? null,
    Date.now(),
  );

  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(codeRow.user_id) as UserRow | undefined;
  if (!userRow) return NextResponse.json({ error: "Account no longer exists." }, { status: 400 });

  return NextResponse.json({
    token,
    user: { id: userRow.id, email: userRow.email, name: userRow.name },
  });
}
