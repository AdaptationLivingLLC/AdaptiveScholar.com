import { neon } from "@neondatabase/serverless";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export interface UserRow {
  id: string;
  email: string;
  name: string | null;
  password_hash: string;
  role: string;
  settings: string;
  history_retention_days: number | null;
  plan_id: string;
  plan_status: string;
  plan_expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SolveRow {
  id: string;
  user_id: string;
  question_text: string;
  question_type: string;
  subject: string | null;
  site: string | null;
  page_url: string | null;
  mode: string;
  answer: string;
  answer_text: string | null;
  steps: string;
  explanation: string;
  confidence: number;
  model: string;
  verified: number;
  verification: string;
  latency_ms: number;
  favorited: number;
  created_at: string;
}

export interface GhlInstallationRow {
  id: string;
  location_id: string;
  company_id: string | null;
  access_token: string | null;
  refresh_token: string | null;
  expires_at: number | null;
  scopes: string | null;
  raw: string | null;
  created_at: string;
  updated_at: string;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  settings TEXT NOT NULL DEFAULT '{}',
  history_retention_days INTEGER,
  plan_id TEXT NOT NULL DEFAULT 'free',
  plan_status TEXT NOT NULL DEFAULT 'active',
  plan_expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS app_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  config TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS extension_connect_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS extension_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  device_label TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER,
  revoked_at INTEGER
);

CREATE TABLE IF NOT EXISTS solves (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL,
  subject TEXT,
  site TEXT,
  page_url TEXT,
  mode TEXT NOT NULL DEFAULT 'study',
  answer TEXT NOT NULL,
  answer_text TEXT,
  steps TEXT NOT NULL DEFAULT '[]',
  explanation TEXT NOT NULL DEFAULT '',
  confidence REAL NOT NULL DEFAULT 0,
  model TEXT NOT NULL DEFAULT '',
  verified INTEGER NOT NULL DEFAULT 0,
  verification TEXT NOT NULL DEFAULT '{}',
  latency_ms INTEGER NOT NULL DEFAULT 0,
  favorited INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_solves_user_created ON solves(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS solve_followups (
  id TEXT PRIMARY KEY,
  solve_id TEXT NOT NULL REFERENCES solves(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS solve_feedback (
  id TEXT PRIMARY KEY,
  solve_id TEXT NOT NULL REFERENCES solves(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating IN (-1, 1)),
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ghl_installations (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL UNIQUE,
  company_id TEXT,
  access_token TEXT,
  refresh_token TEXT,
  expires_at INTEGER,
  scopes TEXT,
  raw TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

function createDb(): Database.Database {
  const file = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "adaptive-scholar.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const database = new Database(file);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(SCHEMA);
  migrate(database);
  return database;
}

function ensureColumn(database: Database.Database, table: string, column: string, definition: string): void {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((c) => c.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function migrate(database: Database.Database): void {
  ensureColumn(database, "users", "plan_id", "TEXT NOT NULL DEFAULT 'free'");
  ensureColumn(database, "users", "plan_status", "TEXT NOT NULL DEFAULT 'active'");
  ensureColumn(database, "users", "plan_expires_at", "TEXT");
}

// Keep local SQLite for development. Vercel instances must share durable storage.
type Result = { rows: unknown[]; changes: number };
type Execute = (query: string, params: unknown[], read: boolean) => Promise<Result>;

function localStore(): Execute {
  const sqlite = createDb();
  return async (query, params, read) => {
    const stmt = sqlite.prepare(query);
    if (read) return { rows: stmt.all(...params), changes: 0 };
    return { rows: [], changes: stmt.run(...params).changes };
  };
}

export function postgresSchema(): string[] {
  // ISO timestamps remain text for compatibility with existing history filters.
  return SCHEMA.replaceAll(" COLLATE NOCASE", "")
    .replaceAll("DEFAULT (datetime('now'))", "DEFAULT (CURRENT_TIMESTAMP::text)")
    .replaceAll(" INTEGER", " BIGINT")
    .split(";").map(s => s.trim()).filter(Boolean);
}

export function postgresQuery(query: string): string {
  let index = 0;
  // All statements here use positional ? placeholders. User values stay bound.
  return query.replaceAll("?", () => "$" + (++index)).replaceAll(" LIKE ", " ILIKE ");
}

function postgresStore(url: string): Execute {
  const sql = neon(url, { fullResults: true });
  const scope = () => sql`SET LOCAL search_path = adaptive_scholar, pg_catalog`;
  let ready: Promise<unknown> | null = null;
  const initialize = () => sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext('adaptive_scholar_schema_v1'))`,
    sql`CREATE SCHEMA IF NOT EXISTS adaptive_scholar`,
    scope(),
    ...postgresSchema().map(stmt => sql.query(stmt, [])),
  ]);
  return async (query, params) => {
    if (!ready) ready = initialize().catch(error => { ready = null; throw error; });
    await ready;
    const [, result] = await sql.transaction([scope(), sql.query(postgresQuery(query), params)]);
    // Neon returns bigint aggregates as strings. Convert only integer result columns.
    const integers = (result.fields ?? []).filter(f => f.dataTypeID === 20).map(f => f.name);
    for (const row of result.rows) {
      for (const key of integers) if (row[key] != null) row[key] = Number(row[key]);
    }
    return { rows: result.rows, changes: result.rowCount ?? 0 };
  };
}

let store: Execute | undefined;
export function getDb() {
  if (!store) {
    const url = process.env.DATABASE_URL?.trim();
    if (!url && process.env.VERCEL) throw new Error("Persistent storage is not configured");
    store = url ? postgresStore(url) : localStore();
  }
  const execute = store;
  return {
    prepare(query: string) {
      return {
        get: async (...args: unknown[]) => (await execute(query, args, true)).rows[0],
        all: async (...args: unknown[]) => (await execute(query, args, true)).rows,
        run: async (...args: unknown[]) => execute(query, args, false),
      };
    },
  };
}

export function newId(): string {
  return crypto.randomUUID();
}
