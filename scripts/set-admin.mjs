#!/usr/bin/env node
/**
 * Promote a user to administrator.
 *
 * Usage (from the repo root):
 *   node scripts/set-admin.mjs you@example.com
 *
 * For Neon, export DATABASE_URL and pass a verified account ID after the email.
 * For local SQLite this reads DATABASE_PATH from the environment, or uses apps/web/.env.local, or falls
 * back to apps/web/data/adaptive-scholar.db.
 */
import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import Database from "better-sqlite3";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: node scripts/set-admin.mjs <email>");
  process.exit(1);
}

if (process.env.DATABASE_URL) {
  const userId = process.argv[3]?.trim();
  if (!userId) {
    console.error("Pass a verified user ID after the email address when promoting a hosted account.");
    process.exit(1);
  }
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`UPDATE adaptive_scholar.users SET role = 'admin', updated_at = ${new Date().toISOString()}
                         WHERE email = ${email} AND id = ${userId} RETURNING id`;
  if (!rows.length) {
    console.error("No matching account. Verify both the user ID and email address.");
    process.exit(1);
  }
  console.log("Administrator role granted to the verified account.");
  process.exit(0);
}

function readDatabasePath() {
  if (process.env.DATABASE_PATH) return process.env.DATABASE_PATH;
  const envFile = path.join(process.cwd(), "apps", "web", ".env.local");
  if (fs.existsSync(envFile)) {
    const match = fs.readFileSync(envFile, "utf8").match(/^DATABASE_PATH=(.+)$/m);
    if (match?.[1]) return match[1].trim().replace(/^["']|["']$/g, "");
  }
  return path.join(process.cwd(), "apps", "web", "data", "adaptive-scholar.db");
}

let dbPath = readDatabasePath();
if (!path.isAbsolute(dbPath)) dbPath = path.resolve(process.cwd(), "apps", "web", dbPath);
if (!fs.existsSync(dbPath)) {
  console.error(`Database not found at ${dbPath}. Start the app and create an account first.`);
  process.exit(1);
}

const db = new Database(dbPath);
const result = db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE email = ?").run(new Date().toISOString(), email);
if (result.changes === 0) {
  console.error(`No user found with email ${email}. Sign up first, then run this again.`);
  process.exit(1);
}
console.log(`✓ ${email} is now an administrator.`);
db.close();
