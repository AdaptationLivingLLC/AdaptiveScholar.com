import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isGatewayConfigured } from "@/lib/ai/gateway";

export const dynamic = "force-dynamic";

export async function GET() {
  let database = false;
  try {
    await getDb().prepare(
      "SELECT u.plan_id, s.question_text, t.revoked_at FROM users u, solves s, extension_tokens t LIMIT 0",
    ).all();
    database = true;
  } catch {
    console.error("[health] Storage unavailable");
  }
  const credentials = Boolean(process.env.AUTH_SECRET?.trim() && process.env.TOKEN_HASH_PEPPER?.trim());
  const ok = database && (credentials || process.env.NODE_ENV !== "production");
  return NextResponse.json(
    { ok, service: "adaptive-scholar", database, aiConfigured: isGatewayConfigured(), time: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
