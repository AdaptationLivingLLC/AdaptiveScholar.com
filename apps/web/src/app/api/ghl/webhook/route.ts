import { NextResponse } from "next/server";
import { getDb, newId } from "@/lib/db";
import { ghlConfigured, installationEvent } from "@/lib/ghl";

export async function POST(request: Request) {
  if (!ghlConfigured()) return NextResponse.json({ ok: false }, { status: 503 });
  const event = installationEvent(Buffer.from(await request.arrayBuffer()), request.headers.get("x-ghl-signature"));
  if (!event) return NextResponse.json({ ok: false }, { status: 401 });

  const db = getDb();
  if (event.type === "UNINSTALL") {
    await db.prepare("DELETE FROM ghl_installations WHERE location_id = ?").run(event.locationId);
  } else {
    const now = new Date().toISOString();
    await db.prepare(
      `INSERT INTO ghl_installations (id, location_id, company_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(location_id) DO UPDATE SET updated_at = excluded.updated_at`,
    ).run(newId(), event.locationId, event.companyId, now, now);
  }
  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ configured: ghlConfigured(), endpoint: "ghl-webhook" });
}
