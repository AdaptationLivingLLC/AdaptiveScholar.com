import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  return NextResponse.json({
    configured: Boolean(process.env.GHL_CLIENT_ID && process.env.GHL_CLIENT_SECRET),
    oauthStart: "/api/ghl/oauth/start",
    redirectUri: process.env.GHL_REDIRECT_URI || `${origin}/api/ghl/oauth/callback`,
    webhookUrl: `${origin}/api/ghl/webhook`,
    customPagePath: "/embed/study",
    scopes: (process.env.GHL_SCOPES || "contacts.readonly").split(/[ ,]+/).filter(Boolean),
  });
}
