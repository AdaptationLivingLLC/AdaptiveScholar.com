import { NextResponse } from "next/server";
import { z } from "zod";
import { createUser, setSessionCookie, toAuthUser } from "@/lib/auth";
import { getAppConfig } from "@/lib/config";

const BodySchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(200),
  name: z.string().max(120).optional(),
});

export async function POST(request: Request) {
  try {
    if (!(await getAppConfig()).features.allowSignups) {
      return NextResponse.json({ error: "New sign-ups are currently closed." }, { status: 403 });
    }
    const parsed = BodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email and a password with at least 8 characters." },
        { status: 400 },
      );
    }
    const row = await createUser(parsed.data.email, parsed.data.password, parsed.data.name);
    await setSessionCookie(row.id);
    return NextResponse.json({ user: toAuthUser(row) }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_IN_USE") {
      return NextResponse.json({ error: "An account with that email already exists. Try signing in." }, { status: 409 });
    }
    console.error("[signup]", error);
    return NextResponse.json({ error: "Could not create your account. Please try again." }, { status: 500 });
  }
}
