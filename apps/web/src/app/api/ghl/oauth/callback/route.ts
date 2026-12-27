import { ghlConfigured } from "@/lib/ghl";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, newId } from "@/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const store = await cookies();
  const expectedState = store.get("ghl_oauth_state")?.value;

  if (!code) return NextResponse.json({ error: "Missing authorization code." }, { status: 400 });
  if (!state || !expectedState || state !== expectedState) {
    return NextResponse.json({ error: "OAuth state mismatch. Please start the install again." }, { status: 400 });
  }
  const clientId = process.env.GHL_CLIENT_ID;
  const clientSecret = process.env.GHL_CLIENT_SECRET;
  if (!clientId || !clientSecret || !ghlConfigured()) {
    return NextResponse.json({ error: "HighLevel installation is currently unavailable." }, { status: 503 });
  }

  store.delete("ghl_oauth_state");
  const tokenUrl = new URL("https://services.leadconnectorhq.com/oauth/token");
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "authorization_code",
    code,
    redirect_uri: process.env.GHL_REDIRECT_URI || `${url.origin}/api/ghl/oauth/callback`,
    user_type: "Location",
  });

  try {
    const tokenResponse = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: body.toString(),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await tokenResponse.json().catch(() => ({}))) as Record<string, unknown>;
    if (!tokenResponse.ok) {
      return NextResponse.json(
        { error: "HighLevel rejected the token exchange." },
        { status: 502 },
      );
    }

    const locationId = String(data.locationId ?? data.location_id ?? "");
    const companyId = String(data.companyId ?? data.company_id ?? "");
    if (!locationId) {
      return NextResponse.json({ error: "HighLevel did not return a locationId." }, { status: 502 });
    }
    // No CRM calls are needed by the study workspace. Discard tokens.
    const now = new Date().toISOString();
    await getDb().prepare(
      `INSERT INTO ghl_installations (id, location_id, company_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(location_id) DO UPDATE SET
         company_id = excluded.company_id, updated_at = excluded.updated_at`,
    ).run(newId(), locationId, companyId || null, now, now);
    return NextResponse.redirect(new URL("/embed/study?ghl=connected", url.origin));
  } catch {
    return NextResponse.json({ error: "Could not complete HighLevel OAuth." }, { status: 502 });
  }
}
