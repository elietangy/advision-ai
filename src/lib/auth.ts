import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, newId, nowIso } from "./db";
import type { PlanId, UserDTO } from "./types";

const SESSION_COOKIE_NAME = "advision_session";
const SESSION_TTL_DAYS = 14;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createSession(userId: string): { token: string; expiresAt: Date } {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(newId("ses"), userId, tokenHash, expiresAt.toISOString(), nowIso());
  return { token: rawToken, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const db = getDb();
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashToken(rawToken));
  }
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

interface RawUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  plan: PlanId;
  credits_balance: number;
  subscription_status: string;
  created_at: string;
}

export function mapUserRow(row: RawUserRow): UserDTO {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    plan: row.plan,
    creditsBalance: row.credits_balance,
    subscriptionStatus: row.subscription_status || "inactive",
    createdAt: row.created_at,
  };
}

export async function getCurrentUser(): Promise<UserDTO | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.plan, u.credits_balance, u.subscription_status, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(hashToken(rawToken)) as (RawUserRow & { expires_at: string }) | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashToken(rawToken));
    return null;
  }

  return mapUserRow(row);
}

export function getUserById(userId: string): UserDTO | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, email, full_name, role, plan, credits_balance, subscription_status, created_at
       FROM users WHERE id = ?`
    )
    .get(userId) as RawUserRow | undefined;
  return row ? mapUserRow(row) : null;
}

export function getMonthlyScriptCount(userId: string): number {
  const db = getDb();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const row = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM generation_jobs
       WHERE user_id = ? AND job_type = 'script' AND status = 'completed' AND created_at >= ?`
    )
    .get(userId, monthStart.toISOString()) as { cnt: number };
  return row?.cnt ?? 0;
}
