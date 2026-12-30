import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import crypto from "node:crypto";
import { DATA_DIR, ensureAppDirs } from "./config";

let dbInstance: DatabaseSync | null = null;

function getDbPath(): string {
  const envPath = process.env.SQLITE_DB_PATH?.trim();
  if (envPath) {
    return path.isAbsolute(envPath) ? envPath : path.join(process.cwd(), envPath);
  }
  return path.join(DATA_DIR, "advision.sqlite");
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  ensureAppDirs();
  const dbPath = getDbPath();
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
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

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
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_brands_user_id ON brands(user_id);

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
      video_watermark INTEGER NOT NULL DEFAULT 1,
      error_message TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);

    CREATE TABLE IF NOT EXISTS generation_jobs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      job_type TEXT NOT NULL CHECK (job_type IN ('analyze', 'script', 'video')),
      status TEXT NOT NULL DEFAULT 'queued',
      provider TEXT NOT NULL DEFAULT 'local',
      idempotency_key TEXT UNIQUE NOT NULL,
      credits_cost INTEGER NOT NULL DEFAULT 0,
      credits_charged INTEGER NOT NULL DEFAULT 0,
      credits_refunded INTEGER NOT NULL DEFAULT 0,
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
    CREATE INDEX IF NOT EXISTS idx_jobs_project_id ON generation_jobs(project_id);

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
    CREATE INDEX IF NOT EXISTS idx_ledger_user_id ON credit_ledger(user_id);

    CREATE TABLE IF NOT EXISTS billing_events (
      id TEXT PRIMARY KEY,
      stripe_event_id TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      processed_at TEXT NOT NULL
    );
  `);

  dbInstance = db;
  return db;
}

export function newId(prefix = "id"): string {
  return `${prefix}_${crypto.randomBytes(12).toString("hex")}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
