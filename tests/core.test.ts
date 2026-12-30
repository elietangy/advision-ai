import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../src/lib/auth";
import { getDb, newId, nowIso } from "../src/lib/db";
import { chargeCredits, grantCredits } from "../src/lib/credits";
import { validateImageMagicBytes } from "../src/lib/storage";
import { generateAdScript } from "../src/lib/ai/script-generator";

async function main() {
  console.log("=== Tests cœur métier AdVision AI ===");

  // 1. Password hashing
  const pw = "SuperSecret!2026";
  const hash = hashPassword(pw);
  assert.equal(verifyPassword(pw, hash), true, "Password should verify");
  assert.equal(verifyPassword("wrong", hash), false, "Wrong password must fail");
  console.log("✔ Auth password hashing & timing-safe verify OK");

  // 2. Magic-byte image validation
  const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]);
  const badBuf = Buffer.from("not-an-image-at-all");
  assert.equal(validateImageMagicBytes(jpegBuf, "image/jpeg"), true);
  assert.equal(validateImageMagicBytes(pngBuf, "image/png"), true);
  assert.equal(validateImageMagicBytes(badBuf, "image/jpeg"), false);
  console.log("✔ Image magic-byte validation OK");

  // 3. Atomic & idempotent credit charging (anti-double debit)
  const db = getDb();
  const userId = newId("usr_test");
  const ts = nowIso();
  db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, role, plan, credits_balance, created_at, updated_at)
     VALUES (?, ?, ?, 'Test User', 'user', 'free', 0, ?, ?)`
  ).run(userId, `${userId}@test.local`, hash, ts, ts);

  const bal1 = grantCredits({
    userId,
    amount: 20,
    reason: "Test grant",
    idempotencyKey: `grant:${userId}`,
  });
  assert.equal(bal1, 20);

  const chargeKey = `charge:test:${userId}`;
  const c1 = chargeCredits({
    userId,
    amount: 5,
    reason: "Test render",
    idempotencyKey: chargeKey,
  });
  assert.equal(c1.charged, true);
  assert.equal(c1.balanceAfter, 15);

  // Replay same key -> must NOT double-charge!
  const c2 = chargeCredits({
    userId,
    amount: 5,
    reason: "Test render retry",
    idempotencyKey: chargeKey,
  });
  assert.equal(c2.charged, false);
  assert.equal(c2.alreadyCharged, true);
  assert.equal(c2.balanceAfter, 15);

  // Refund
  const balRefund = grantCredits({
    userId,
    amount: 5,
    reason: "Test refund",
    idempotencyKey: `refund:test:${userId}`,
  });
  assert.equal(balRefund, 20);

  // Cleanup test user
  db.prepare(`DELETE FROM users WHERE id = ?`).run(userId);
  console.log("✔ Idempotent credit ledger (no double debit + refund) OK");

  // 4. Script generation (demo fallback when no API key)
  const script = await generateAdScript({
    productName: "Sérum Éclat",
    category: "Beauté",
    visibleFeatures: ["Flacon verre"],
    userBenefits: "Hydrate et illumine",
    userPrice: "29 €",
    userBrand: "Maison Nova",
    durationSeconds: 15,
    style: "dynamique",
    language: "fr",
  });
  const totalDur = script.scenes.reduce((sum, s) => sum + s.durationSec, 0);
  assert.equal(totalDur, 15, "Total scene duration must equal 15s");
  assert.ok(script.hook.length > 5);
  assert.ok(script.hashtags.length > 0);
  console.log("✔ Script generator scene durations & structure OK");

  console.log("=== Tous les tests cœur métier sont PASSÉS ===");
}

main().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
