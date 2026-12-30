import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { buildTikTokAuthUrl, generatePkcePair, getTikTokConfig } from "@/lib/tiktok";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const cfg = getTikTokConfig();
  if (!cfg.configured) {
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://advision-ai-studio.netlify.app";
    return NextResponse.redirect(`${appUrl}/settings?tiktok=not_configured`);
  }

  const state = crypto.randomBytes(16).toString("hex");
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const cookieStore = await cookies();
  cookieStore.set("tiktok_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  cookieStore.set("tiktok_code_verifier", codeVerifier, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return NextResponse.redirect(buildTikTokAuthUrl(state, codeChallenge));
}
