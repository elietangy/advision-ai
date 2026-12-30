import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbGet, dbRun } from "@/lib/db";
import { getTikTokConfig } from "@/lib/tiktok";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const cfg = getTikTokConfig();
  const conn = await dbGet<{
    open_id: string;
    display_name: string | null;
    expires_at: string;
  }>(
    `SELECT open_id, display_name, expires_at FROM tiktok_connections WHERE user_id = ?`,
    [user.id]
  );

  return NextResponse.json({
    configured: cfg.configured,
    connected: Boolean(conn),
    displayName: conn?.display_name ?? null,
    openId: conn?.open_id ?? null,
    expiresAt: conn?.expires_at ?? null,
  });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  await dbRun(`DELETE FROM tiktok_connections WHERE user_id = ?`, [user.id]);
  return NextResponse.json({ ok: true });
}
