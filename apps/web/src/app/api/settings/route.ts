import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest } from "@/lib/auth";
import { getDb, type UserRow } from "@/lib/db";
import { toAuthUser } from "@/lib/auth";

const PatchSchema = z.object({
  name: z.string().max(120).optional(),
  settings: z
    .object({
      theme: z.enum(["system", "light", "dark"]).optional(),
      explanationDetail: z.enum(["concise", "standard", "detailed"]).optional(),
      showConfidence: z.boolean().optional(),
      defaultMode: z.enum(["study", "quick", "practice"]).optional(),
      saveHistory: z.boolean().optional(),
      historyRetentionDays: z.union([z.number().int().min(0).max(3650), z.null()]).optional(),
    })
    .optional(),
});

export async function GET(request: Request) {
  const user = await authenticateRequest(request);
  if (!user) return NextResponse.json({ error: "Sign in to view settings." }, { status: 401 });
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  const user = await authenticateRequest(request);
  if (!user) return NextResponse.json({ error: "Sign in to update settings." }, { status: 401 });
  const raw = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Invalid settings." }, { status: 400 });

  const db = getDb();
  const row = await db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
  const nextName = parsed.data.name !== undefined ? parsed.data.name.trim() || null : row.name;
  const nextSettings = parsed.data.settings
    ? { ...user.settings }
    : { ...user.settings };
  if (parsed.data.settings) {
    for (const key of ["theme", "explanationDetail", "showConfidence", "defaultMode", "saveHistory"] as const) {
      if (parsed.data.settings[key] !== undefined) {
        (nextSettings as Record<string, unknown>)[key] = parsed.data.settings[key];
      }
    }
  }
  const retention =
    parsed.data.settings?.historyRetentionDays !== undefined
      ? parsed.data.settings.historyRetentionDays
      : row.history_retention_days;

  await db.prepare("UPDATE users SET name = ?, settings = ?, history_retention_days = ?, updated_at = ? WHERE id = ?").run(
    nextName,
    JSON.stringify(nextSettings),
    retention,
    new Date().toISOString(),
    user.id,
  );
  const updated = await db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
  return NextResponse.json({ user: toAuthUser(updated) });
}
