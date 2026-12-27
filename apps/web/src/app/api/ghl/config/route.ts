import { ghlConfigured, ghlScopes } from "@/lib/ghl";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  return NextResponse.json({
    configured: ghlConfigured(),
    oauthStart: "/api/ghl/oauth/start",
    redirectUri: process.env.GHL_REDIRECT_URI || `${origin}/api/ghl/oauth/callback`,
    webhookUrl: `${origin}/api/ghl/webhook`,
    customPagePath: "/embed/study",
    scopes: ghlScopes(),
  });
}
