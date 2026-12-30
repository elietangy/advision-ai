import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser, getMonthlyScriptCount } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const db = getDb();
  const projectCount = (
    db.prepare(`SELECT COUNT(*) as cnt FROM projects WHERE user_id = ?`).get(user.id) as {
      cnt: number;
    }
  ).cnt;
  const videoCount = (
    db
      .prepare(
        `SELECT COUNT(*) as cnt FROM projects WHERE user_id = ? AND video_path IS NOT NULL`
      )
      .get(user.id) as { cnt: number }
  ).cnt;
  const scriptsThisMonth = getMonthlyScriptCount(user.id);
  const ledger = db
    .prepare(
      `SELECT id, amount, reason, balance_after, created_at FROM credit_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
    )
    .all(user.id);

  return NextResponse.json({
    user,
    stats: { projectCount, videoCount, scriptsThisMonth },
    ledger,
  });
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
