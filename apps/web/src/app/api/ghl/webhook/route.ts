import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

/**
 * HighLevel Marketplace webhook receiver.
 * Register this URL (https://adaptivescholar.app/api/ghl/webhook) in the developer portal.
 * Handles install/uninstall events by locationId.
 */
export async function POST(request: Request) {
  let payload: Record<string, unknown> = {};
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: true });
  }
  const type = String(payload.type ?? payload.event ?? "").toUpperCase();
  const locationId = String(
    payload.locationId ??
      (payload.location as { id?: string } | undefined)?.id ??
      payload.location_id ??
      "",
  );

  if (locationId) {
    const db = getDb();
    if (type.includes("UNINSTALL")) {
      db.prepare("DELETE FROM ghl_installations WHERE location_id = ?").run(locationId);
    } else if (type.includes("INSTALL")) {
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO ghl_installations (id, location_id, company_id, raw, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(location_id) DO UPDATE SET raw = excluded.raw, updated_at = excluded.updated_at`,
      ).run(
        crypto.randomUUID(),
        locationId,
        typeof payload.companyId === "string" ? payload.companyId : null,
        JSON.stringify(payload).slice(0, 10_000),
        now,
        now,
      );
    }
  }
  return NextResponse.json({ ok: true, received: type || "unknown" });
}

export async function GET() {
  return NextResponse.json({ ok: true, endpoint: "ghl-webhook" });
}
