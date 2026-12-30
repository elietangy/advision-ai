import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { dbRun, nowIso } from "@/lib/db";
import { exchangeTikTokCode, fetchTikTokDisplayName } from "@/lib/tiktok";

export async function GET(req: NextRequest) {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://advision-ai-studio.netlify.app";
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(`${appUrl}/auth?mode=login`);
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");

  if (error || !code || !state) {
    return NextResponse.redirect(
      `${appUrl}/settings?tiktok=error&reason=${encodeURIComponent(error || "missing_code")}`
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("tiktok_oauth_state")?.value;
  const codeVerifier = cookieStore.get("tiktok_code_verifier")?.value;
  cookieStore.set("tiktok_oauth_state", "", { path: "/", maxAge: 0 });
  cookieStore.set("tiktok_code_verifier", "", { path: "/", maxAge: 0 });

  if (!expectedState || state !== expectedState) {
    return NextResponse.redirect(`${appUrl}/settings?tiktok=error&reason=invalid_state`);
  }

  try {
    const token = await exchangeTikTokCode(code, codeVerifier);
    const displayName = await fetchTikTokDisplayName(token.accessToken);

    await dbRun(
      `INSERT INTO tiktok_connections (user_id, open_id, display_name, access_token, refresh_token, scope, expires_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET
         open_id = EXCLUDED.open_id,
         display_name = EXCLUDED.display_name,
         access_token = EXCLUDED.access_token,
         refresh_token = EXCLUDED.refresh_token,
         scope = EXCLUDED.scope,
         expires_at = EXCLUDED.expires_at,
         updated_at = EXCLUDED.updated_at`,
      [
        user.id,
        token.openId,
        displayName,
        token.accessToken,
        token.refreshToken,
        token.scope,
        token.expiresAt,
        nowIso(),
      ]
    );

    return NextResponse.redirect(`${appUrl}/settings?tiktok=connected`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "oauth_failed";
    return NextResponse.redirect(
      `${appUrl}/settings?tiktok=error&reason=${encodeURIComponent(msg.slice(0, 120))}`
    );
  }
}
