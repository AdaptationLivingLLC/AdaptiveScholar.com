import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, type UserRow } from "@/lib/db";
import { setSessionCookie, toAuthUser, verifyPassword } from "@/lib/auth";

const BodySchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    const parsed = BodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
    }
    const row = await getDb()
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(parsed.data.email.trim().toLowerCase()) as UserRow | undefined;
    if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
      return NextResponse.json({ error: "That email and password combination is not correct." }, { status: 401 });
    }
    await setSessionCookie(row.id);
    return NextResponse.json({ user: toAuthUser(row) });
  } catch (error) {
    console.error("[login]", error);
    return NextResponse.json({ error: "Could not sign you in. Please try again." }, { status: 500 });
  }
}
