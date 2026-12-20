import crypto from "node:crypto";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const clientId = process.env.GHL_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      { error: "GHL_CLIENT_ID is not set. Register the app in the HighLevel developer portal and add the credentials to .env.local." },
      { status: 400 },
    );
  }
  const origin = new URL(request.url).origin;
  const redirectUri = process.env.GHL_REDIRECT_URI || `${origin}/api/ghl/oauth/callback`;
  const scopes = process.env.GHL_SCOPES || "contacts.readonly";
  const state = crypto.randomBytes(16).toString("hex");

  const authorizeUrl = new URL("https://marketplace.gohighlevel.com/oauth/chooselocation");
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("scope", scopes);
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
