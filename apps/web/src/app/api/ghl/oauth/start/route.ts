import { ghlConfigured, ghlScopes } from "@/lib/ghl";
import crypto from "node:crypto";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const clientId = process.env.GHL_CLIENT_ID;
  if (!clientId || !ghlConfigured()) {
    return NextResponse.json(
      { error: "HighLevel installation is currently unavailable." },
      { status: 503 },
    );
  }
  const origin = new URL(request.url).origin;
  const redirectUri = process.env.GHL_REDIRECT_URI || `${origin}/api/ghl/oauth/callback`;
  const scopes = ghlScopes().join(" ");
  const state = crypto.randomBytes(16).toString("hex");

  const authorizeUrl = new URL("https://marketplace.gohighlevel.com/oauth/chooselocation");
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("client_id", clientId);
  if (scopes) authorizeUrl.searchParams.set("scope", scopes);
  authorizeUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set("ghl_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return response;
}
