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
  if (!clientId || !clientSecret) {
    return NextResponse.json({ error: "GHL_CLIENT_ID / GHL_CLIENT_SECRET are not configured." }, { status: 400 });
  }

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
        { error: "HighLevel rejected the token exchange.", detail: data },
        { status: 502 },
      );
    }

    const locationId = String(data.locationId ?? data.location_id ?? "");
    const companyId = String(data.companyId ?? data.company_id ?? "");
    if (!locationId) {
      return NextResponse.json({ error: "HighLevel did not return a locationId." }, { status: 502 });
    }
    const expiresIn = Number(data.expires_in ?? 86_400);
    const expiresAt = Date.now() + (Number.isFinite(expiresIn) ? expiresIn : 86_400) * 1000;
    const now = new Date().toISOString();
    const db = getDb();
    db.prepare(
      `INSERT INTO ghl_installations
        (id, location_id, company_id, access_token, refresh_token, expires_at, scopes, raw, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(location_id) DO UPDATE SET
         company_id = excluded.company_id,
         access_token = excluded.access_token,
         refresh_token = excluded.refresh_token,
         expires_at = excluded.expires_at,
         scopes = excluded.scopes,
         raw = excluded.raw,
         updated_at = excluded.updated_at`,
    ).run(
      newId(),
      locationId,
      companyId || null,
      typeof data.access_token === "string" ? data.access_token : null,
      typeof data.refresh_token === "string" ? data.refresh_token : null,
      expiresAt,
      typeof data.scope === "string" ? data.scope : null,
      JSON.stringify(data).slice(0, 10_000),
      now,
      now,
    );

    const response = NextResponse.redirect(new URL("/embed/study?ghl=connected", url.origin));
    response.cookies.delete("ghl_oauth_state");
    return response;
  } catch (error) {
    console.error("[ghl/oauth/callback]", error);
    return NextResponse.json({ error: "Could not complete HighLevel OAuth." }, { status: 502 });
  }
}
