import { NextResponse } from "next/server";
import { HistoryListQuerySchema } from "@adaptive-scholar/shared";
import { authenticateRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listSolves, purgeExpiredHistory } from "@/lib/solves";
import { getAppConfig } from "@/lib/config";

export async function GET(request: Request) {
  const user = await authenticateRequest(request);
  if (!user) return NextResponse.json({ error: "Sign in to view history." }, { status: 401 });
  if (!getAppConfig().features.historyEnabled) return NextResponse.json({ items: [], total: 0, disabled: true });

  const url = new URL(request.url);
  const parsed = HistoryListQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!parsed.success) return NextResponse.json({ error: "Invalid query." }, { status: 400 });

  purgeExpiredHistory(user.id, user.historyRetentionDays);
  const result = listSolves(user.id, {
    q: parsed.data.q,
    subject: parsed.data.subject,
    favorite: parsed.data.favorite === undefined ? undefined : parsed.data.favorite === "true",
    limit: parsed.data.limit,
    offset: parsed.data.offset,
  });
  return NextResponse.json(result);
}

export async function DELETE(request: Request) {
  const user = await authenticateRequest(request);
  if (!user) return NextResponse.json({ error: "Sign in to manage history." }, { status: 401 });
  getDb().prepare("DELETE FROM solves WHERE user_id = ?").run(user.id);
  return NextResponse.json({ ok: true });
}
