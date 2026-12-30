import { dbGet, dbRun, newId, nowIso } from "./db";

export interface ChargeResult {
  charged: boolean;
  alreadyCharged: boolean;
  balanceAfter: number;
}

/**
 * Atomic, idempotent credit deduction.
 * Prevents double-charging if a client retries the same request.
 */
export async function chargeCredits(params: {
  userId: string;
  projectId?: string | null;
  jobId?: string | null;
  amount: number;
  reason: string;
  idempotencyKey: string;
}): Promise<ChargeResult> {
  const { userId, projectId = null, jobId = null, amount, reason, idempotencyKey } = params;
  if (amount <= 0) {
    const user = await dbGet<{ credits_balance: number }>(
      `SELECT credits_balance FROM users WHERE id = ?`,
      [userId]
    );
    return {
      charged: false,
      alreadyCharged: false,
      balanceAfter: Number(user?.credits_balance ?? 0),
    };
  }

  const existing = await dbGet<{ balance_after: number }>(
    `SELECT balance_after FROM credit_ledger WHERE idempotency_key = ?`,
    [idempotencyKey]
  );
  if (existing) {
    return {
      charged: false,
      alreadyCharged: true,
      balanceAfter: Number(existing.balance_after),
    };
  }

  const updated = await dbRun(
    `UPDATE users
     SET credits_balance = credits_balance - ?, updated_at = ?
     WHERE id = ? AND credits_balance >= ?`,
    [amount, nowIso(), userId, amount]
  );

  if (updated.changes === 0) {
    throw new Error("Crédits insuffisants pour lancer cette génération.");
  }

  const user = await dbGet<{ credits_balance: number }>(
    `SELECT credits_balance FROM users WHERE id = ?`,
    [userId]
  );
  const balanceAfter = Number(user?.credits_balance ?? 0);

  await dbRun(
    `INSERT INTO credit_ledger (id, user_id, project_id, job_id, amount, reason, idempotency_key, balance_after, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId("led"), userId, projectId, jobId, -amount, reason, idempotencyKey, balanceAfter, nowIso()]
  );

  return {
    charged: true,
    alreadyCharged: false,
    balanceAfter,
  };
}

/**
 * Atomic, idempotent credit refund/grant.
 */
export async function grantCredits(params: {
  userId: string;
  projectId?: string | null;
  jobId?: string | null;
  amount: number;
  reason: string;
  idempotencyKey: string;
}): Promise<number> {
  const { userId, projectId = null, jobId = null, amount, reason, idempotencyKey } = params;

  const existing = await dbGet<{ balance_after: number }>(
    `SELECT balance_after FROM credit_ledger WHERE idempotency_key = ?`,
    [idempotencyKey]
  );
  if (existing) return Number(existing.balance_after);

  await dbRun(
    `UPDATE users SET credits_balance = credits_balance + ?, updated_at = ? WHERE id = ?`,
    [amount, nowIso(), userId]
  );

  const user = await dbGet<{ credits_balance: number }>(
    `SELECT credits_balance FROM users WHERE id = ?`,
    [userId]
  );
  const balanceAfter = Number(user?.credits_balance ?? 0);

  await dbRun(
    `INSERT INTO credit_ledger (id, user_id, project_id, job_id, amount, reason, idempotency_key, balance_after, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId("led"), userId, projectId, jobId, amount, reason, idempotencyKey, balanceAfter, nowIso()]
  );

  return balanceAfter;
}
