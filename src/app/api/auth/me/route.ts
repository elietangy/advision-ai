import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser, getMonthlyScriptCount } from "@/lib/auth";
import { dbAll, dbGet } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const projectRow = await dbGet<{ cnt: number | string }>(
    `SELECT COUNT(*) as cnt FROM projects WHERE user_id = ?`,
    [user.id]
  );
  const videoRow = await dbGet<{ cnt: number | string }>(
    `SELECT COUNT(*) as cnt FROM projects WHERE user_id = ? AND video_path IS NOT NULL`,
    [user.id]
  );
  const scriptsThisMonth = await getMonthlyScriptCount(user.id);
  const ledger = await dbAll(
    `SELECT id, amount, reason, balance_after, created_at FROM credit_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
    [user.id]
  );

  return NextResponse.json({
    user,
    stats: {
      projectCount: Number(projectRow?.cnt ?? 0),
      videoCount: Number(videoRow?.cnt ?? 0),
      scriptsThisMonth,
    },
    ledger,
  });
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
