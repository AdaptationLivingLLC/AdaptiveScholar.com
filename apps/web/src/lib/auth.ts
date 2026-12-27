import crypto from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { getDb, newId, type UserRow } from "./db";
import { hashExtensionToken } from "./tokens";
import type { UserSettings } from "@adaptive-scholar/shared";

export const SESSION_COOKIE = "as_session";
const SESSION_DAYS = 30;

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  settings: UserSettings;
  historyRetentionDays: number | null;
  planId: string;
  planStatus: string;
  planExpiresAt: string | null;
}

function secretKey(): Uint8Array {
  if (process.env.NODE_ENV === "production" && !process.env.AUTH_SECRET?.trim()) throw new Error("Authentication unavailable");
  const secret = process.env.AUTH_SECRET || "dev-only-insecure-secret-change-me";
  return new TextEncoder().encode(secret);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

export async function readSessionToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export function toAuthUser(row: UserRow): AuthUser {
  let settings: UserSettings = {};
  try {
    settings = JSON.parse(row.settings || "{}") as UserSettings;
  } catch {
    settings = {};
  }
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    settings,
    historyRetentionDays: row.history_retention_days,
    planId: row.plan_id || "free",
    planStatus: row.plan_status || "active",
    planExpiresAt: row.plan_expires_at ?? null,
  };
}

export async function findUserById(id: string): Promise<AuthUser | null> {
  const row = await getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return row ? toAuthUser(row) : null;
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

/**
 * Authenticate an API request via:
 *  1) Authorization: Bearer <extension token> (for the Chrome extension)
 *  2) as_session cookie (for the web app)
 */
export async function authenticateRequest(request: Request): Promise<AuthUser | null> {
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (!token) return null;
    const db = getDb();
    const row = await db
      .prepare(
        `SELECT u.* FROM extension_tokens t JOIN users u ON u.id = t.user_id
         WHERE t.token_hash = ? AND t.revoked_at IS NULL`,
      )
      .get(hashExtensionToken(token)) as UserRow | undefined;
    if (!row) return null;
    await db.prepare("UPDATE extension_tokens SET last_used_at = ? WHERE token_hash = ?").run(Date.now(), hashExtensionToken(token));
    return toAuthUser(row);
  }

  const cookiesHeader = parseCookies(request.headers.get("cookie"));
  const session = cookiesHeader[SESSION_COOKIE];
  if (!session) return null;
  const userId = await readSessionToken(session);
  return userId ? findUserById(userId) : null;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const session = store.get(SESSION_COOKIE)?.value;
  if (!session) return null;
  const userId = await readSessionToken(session);
  return userId ? findUserById(userId) : null;
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = await createSessionToken(userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function createUser(email: string, password: string, name?: string): Promise<UserRow> {
  const db = getDb();
  const existing = await db.prepare("SELECT id FROM users WHERE email = ?").get(email.trim().toLowerCase());
  if (existing) throw new Error("EMAIL_IN_USE");
  const now = new Date().toISOString();
  const id = newId();
  const normalizedEmail = email.trim().toLowerCase();

  let role = "user";
  const adminEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL && !process.env.VERCEL && adminEmails.includes(normalizedEmail)) {
    role = "admin";
  } else if (process.env.NODE_ENV !== "production" && !process.env.DATABASE_URL && !process.env.VERCEL) {
    // Local development convenience: the very first account becomes admin.
    const adminCount = await db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
    if (adminCount.c === 0) role = "admin";
  }

  const created = await db.prepare(
    `INSERT INTO users (id, email, name, password_hash, role, plan_id, plan_status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'free', 'active', ?, ?) ON CONFLICT(email) DO NOTHING`,
  ).run(id, normalizedEmail, name?.trim() || null, hashPassword(password), role, now, now);
  if (!created.changes) throw new Error("EMAIL_IN_USE");
  return await db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow;
}
