import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/adminGuard";
import { getAppConfigUpdatedAt, resetAppConfig } from "@/lib/config";

export async function POST(request: Request) {
  const guard = await guardAdmin(request);
  if ("response" in guard) return guard.response;
  const config = await resetAppConfig();
  return NextResponse.json({ config, updatedAt: await getAppConfigUpdatedAt() });
}
