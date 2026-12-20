import { NextResponse } from "next/server";
import { authenticateRequest, type AuthUser } from "./auth";

export async function guardAdmin(request: Request): Promise<{ user: AuthUser } | { response: NextResponse }> {
  const user = await authenticateRequest(request);
  if (!user) {
    return { response: NextResponse.json({ error: "Sign in as an administrator." }, { status: 401 }) };
  }
  if (user.role !== "admin") {
    return { response: NextResponse.json({ error: "Administrator access is required." }, { status: 403 }) };
  }
  return { user };
}
