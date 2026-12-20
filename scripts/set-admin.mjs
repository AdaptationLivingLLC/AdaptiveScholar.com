#!/usr/bin/env node
/**
 * Promote a user to administrator.
 *
 * Usage (from the repo root):
 *   node scripts/set-admin.mjs you@example.com
 *
 * Reads DATABASE_PATH from the environment, or uses apps/web/.env.local, or falls
 * back to apps/web/data/adaptive-scholar.db.
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: node scripts/set-admin.mjs <email>");
  process.exit(1);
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
