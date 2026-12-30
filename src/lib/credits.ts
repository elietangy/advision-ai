import { getDb, newId, nowIso } from "./db";

export interface ChargeResult {
  charged: boolean;
  alreadyCharged: boolean;
  balanceAfter: number;
}

/**
 * Atomic, idempotent credit deduction.
 * Prevents double-charging if a client retries the same request.
 */
export function chargeCredits(params: {
  userId: string;
  projectId?: string | null;
  jobId?: string | null;
  amount: number;
  reason: string;
  idempotencyKey: string;
}): ChargeResult {
  const { userId, projectId = null, jobId = null, amount, reason, idempotencyKey } = params;
  if (amount <= 0) {
    const db = getDb();
    const user = db.prepare(`SELECT credits_balance FROM users WHERE id = ?`).get(userId) as
      | { credits_balance: number }
      | undefined;
    return { charged: false, alreadyCharged: false, balanceAfter: user?.credits_balance ?? 0 };
  }

  const db = getDb();
  const existing = db
    .prepare(`SELECT balance_after FROM credit_ledger WHERE idempotency_key = ?`)
    .get(idempotencyKey) as { balance_after: number } | undefined;

  if (existing) {
    return {
      charged: false,
      alreadyCharged: true,
      balanceAfter: existing.balance_after,
    };
  }

  const updated = db
    .prepare(
      `UPDATE users
       SET credits_balance = credits_balance - ?, updated_at = ?
       WHERE id = ? AND credits_balance >= ?`
    )
    .run(amount, nowIso(), userId, amount);

  if (updated.changes === 0) {
    throw new Error("Crédits insuffisants pour lancer cette génération.");
  }

  const user = db.prepare(`SELECT credits_balance FROM users WHERE id = ?`).get(userId) as {
    credits_balance: number;
  };

  db.prepare(
    `INSERT INTO credit_ledger (id, user_id, project_id, job_id, amount, reason, idempotency_key, balance_after, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId("led"),
    userId,
    projectId,
    jobId,
    -amount,
    reason,
    idempotencyKey,
    user.credits_balance,
    nowIso()
  );

  return {
    charged: true,
    alreadyCharged: false,
    balanceAfter: user.credits_balance,
  };
}

/**
 * Atomic, idempotent credit refund/grant.
 */
export function grantCredits(params: {
  userId: string;
  projectId?: string | null;
  jobId?: string | null;
  amount: number;
  reason: string;
  idempotencyKey: string;
}): number {
  const { userId, projectId = null, jobId = null, amount, reason, idempotencyKey } = params;
  const db = getDb();

  const existing = db
    .prepare(`SELECT balance_after FROM credit_ledger WHERE idempotency_key = ?`)
    .get(idempotencyKey) as { balance_after: number } | undefined;
  if (existing) return existing.balance_after;

  db.prepare(
    `UPDATE users SET credits_balance = credits_balance + ?, updated_at = ? WHERE id = ?`
  ).run(amount, nowIso(), userId);

  const user = db.prepare(`SELECT credits_balance FROM users WHERE id = ?`).get(userId) as {
    credits_balance: number;
  };

  db.prepare(
    `INSERT INTO credit_ledger (id, user_id, project_id, job_id, amount, reason, idempotency_key, balance_after, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId("led"),
    userId,
    projectId,
    jobId,
    amount,
    reason,
    idempotencyKey,
    user.credits_balance,
    nowIso()
  );

  return user.credits_balance;
}
