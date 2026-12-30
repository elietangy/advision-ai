import crypto from "node:crypto";
import path from "node:path";
import { Pool } from "pg";
import { DATA_DIR, ensureAppDirs } from "./config";

let pgPool: Pool | null = null;
let pgInitDone = false;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sqliteDb: any = null;

export function isPostgres(): boolean {
  const url = process.env.DATABASE_URL?.trim() || "";
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

function getPgPool(): Pool {
  if (pgPool) return pgPool;
  const connectionString = process.env.DATABASE_URL!.trim();
  const isLocal =
    connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
  pgPool = new Pool({
    connectionString,
    max: 5,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  return pgPool;
}

async function ensurePgTables(pool: Pool) {
  if (pgInitDone) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS media_files (
      rel_path TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      content_bytea BYTEA NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_media_files_user_id ON media_files(user_id);
    CREATE TABLE IF NOT EXISTS tiktok_connections (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      open_id TEXT NOT NULL,
      display_name TEXT,
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      scope TEXT,
      expires_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS custom_audio_path TEXT;
  `);
  pgInitDone = true;
}

function toPgSql(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

function getSqliteDb() {
  if (sqliteDb) return sqliteDb;
  ensureAppDirs();
  // Lazy load so serverless runtimes with DATABASE_URL never require node:sqlite
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require("node:sqlite");
  const envPath = process.env.SQLITE_DB_PATH?.trim();
  const dbPath = envPath
    ? path.isAbsolute(envPath)
      ? envPath
      : path.join(process.cwd(), envPath)
    : path.join(DATA_DIR, "advision.sqlite");

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'business')),
      credits_balance INTEGER NOT NULL DEFAULT 20 CHECK (credits_balance >= 0),
      stripe_customer_id TEXT,
      stripe_subscription_id TEXT,
      subscription_status TEXT DEFAULT 'inactive',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS brands (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      logo_url TEXT,
      primary_color TEXT NOT NULL DEFAULT '#7C3AED',
      secondary_color TEXT NOT NULL DEFAULT '#3B82F6',
      default_language TEXT NOT NULL DEFAULT 'fr',
      default_tone TEXT NOT NULL DEFAULT 'dynamique',
      website_url TEXT,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL,
      email TEXT NOT NULL,
      full_name TEXT,
      role TEXT NOT NULL DEFAULT 'editor',
      status TEXT NOT NULL DEFAULT 'invited',
      created_at TEXT NOT NULL,
      FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      brand_id TEXT,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'uploaded',
      image_path TEXT,
      image_original_name TEXT,
      image_mime TEXT,
      product_name TEXT,
      category TEXT,
      visible_features_json TEXT DEFAULT '[]',
      assumed_features_json TEXT DEFAULT '[]',
      target_audience TEXT,
      ad_angles_json TEXT DEFAULT '[]',
      video_ideas_json TEXT DEFAULT '[]',
      user_price TEXT,
      user_brand TEXT,
      user_benefits TEXT,
      user_sales_url TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 15,
      style TEXT NOT NULL DEFAULT 'dynamique',
      language TEXT NOT NULL DEFAULT 'fr',
      voice_gender TEXT NOT NULL DEFAULT 'female',
      music_track TEXT NOT NULL DEFAULT 'upbeat-pulse',
      aspect_ratio TEXT NOT NULL DEFAULT '9:16',
      brand_color TEXT NOT NULL DEFAULT '#7C3AED',
      generation_mode TEXT NOT NULL DEFAULT 'demo',
      analysis_confidence TEXT DEFAULT 'demo',
      script_json TEXT,
      video_path TEXT,
      video_watermark BOOLEAN NOT NULL DEFAULT TRUE,
      error_message TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      custom_audio_path TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS generation_jobs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      job_type TEXT NOT NULL CHECK (job_type IN ('analyze', 'script', 'video')),
      status TEXT NOT NULL DEFAULT 'queued',
      provider TEXT NOT NULL DEFAULT 'local',
      idempotency_key TEXT UNIQUE NOT NULL,
      credits_cost INTEGER NOT NULL DEFAULT 0,
      credits_charged BOOLEAN NOT NULL DEFAULT FALSE,
      credits_refunded BOOLEAN NOT NULL DEFAULT FALSE,
      progress INTEGER NOT NULL DEFAULT 0,
      current_step TEXT,
      step_logs_json TEXT DEFAULT '[]',
      error_message TEXT,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS credit_ledger (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      project_id TEXT,
      job_id TEXT,
      amount INTEGER NOT NULL,
      reason TEXT NOT NULL,
      idempotency_key TEXT UNIQUE NOT NULL,
      balance_after INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS billing_events (
      id TEXT PRIMARY KEY,
      stripe_event_id TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      processed_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS media_files (
      rel_path TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      content_bytea BLOB NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tiktok_connections (
      user_id TEXT PRIMARY KEY,
      open_id TEXT NOT NULL,
      display_name TEXT,
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      scope TEXT,
      expires_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  sqliteDb = db;
  return db;
}

function normalizeSqliteParams(params: unknown[]): unknown[] {
  return params.map((p) => (typeof p === "boolean" ? (p ? 1 : 0) : p));
}

export async function dbGet<T>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  if (isPostgres()) {
    const pool = getPgPool();
    await ensurePgTables(pool);
    const res = await pool.query(toPgSql(sql), params);
    return (res.rows[0] as T | undefined) ?? undefined;
  }
  const db = getSqliteDb();
  return db.prepare(sql).get(...normalizeSqliteParams(params)) as T | undefined;
}

export async function dbAll<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (isPostgres()) {
    const pool = getPgPool();
    await ensurePgTables(pool);
    const res = await pool.query(toPgSql(sql), params);
    return res.rows as T[];
  }
  const db = getSqliteDb();
  return db.prepare(sql).all(...normalizeSqliteParams(params)) as T[];
}

export async function dbRun(
  sql: string,
  params: unknown[] = []
): Promise<{ changes: number }> {
  if (isPostgres()) {
    const pool = getPgPool();
    await ensurePgTables(pool);
    const res = await pool.query(toPgSql(sql), params);
    return { changes: res.rowCount ?? 0 };
  }
  const db = getSqliteDb();
  const res = db.prepare(sql).run(...normalizeSqliteParams(params));
  return { changes: Number(res.changes ?? 0) };
}

export function newId(prefix = "id"): string {
  return `${prefix}_${crypto.randomBytes(12).toString("hex")}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
