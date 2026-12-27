import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/adminGuard";
import { getAppConfig, getAppConfigUpdatedAt, saveAppConfig } from "@/lib/config";

export async function GET(request: Request) {
  const guard = await guardAdmin(request);
  if ("response" in guard) return guard.response;
  return NextResponse.json({ config: await getAppConfig(), updatedAt: await getAppConfigUpdatedAt() });
}

export async function PUT(request: Request) {
  const guard = await guardAdmin(request);
  if ("response" in guard) return guard.response;
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be valid JSON." }, { status: 400 });
  }
  try {
    const config = await saveAppConfig(raw);
    return NextResponse.json({ config, updatedAt: await getAppConfigUpdatedAt() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid configuration.";
    return NextResponse.json({ error: `Configuration was rejected: ${message}` }, { status: 400 });
  }
}
