import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { dbGet, dbRun, nowIso } from "@/lib/db";
import { getUserProjectRaw } from "@/lib/projects";
import { loadMedia } from "@/lib/media-store";
import {
  getTikTokConfig,
  publishVideoToTikTok,
  refreshTikTokAccessToken,
} from "@/lib/tiktok";

const schema = z.object({
  caption: z.string().max(2200).optional(),
  privacyLevel: z
    .enum(["SELF_ONLY", "PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS"])
    .default("SELF_ONLY"),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const cfg = getTikTokConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "L’API TikTok n’est pas encore configurée (TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET manquantes dans Netlify).",
        configured: false,
      },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const project = await getUserProjectRaw(id, user.id);
  if (!project || !project.video_path) {
    return NextResponse.json(
      { error: "Générez d’abord la vidéo MP4 avant de publier sur TikTok." },
      { status: 400 }
    );
  }

  const conn = await dbGet<{
    access_token: string;
    refresh_token: string | null;
    expires_at: string;
  }>(
    `SELECT access_token, refresh_token, expires_at FROM tiktok_connections WHERE user_id = ?`,
    [user.id]
  );

  if (!conn) {
    return NextResponse.json(
      {
        error:
          "Aucun compte TikTok connecté. Rendez-vous dans « Marque & Compte » pour connecter votre compte TikTok.",
        connected: false,
      },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Paramètres de publication invalides." }, { status: 400 });
  }

  try {
    let accessToken = conn.access_token;
    if (
      new Date(conn.expires_at).getTime() < Date.now() + 60_000 &&
      conn.refresh_token
    ) {
      const refreshed = await refreshTikTokAccessToken(conn.refresh_token);
      accessToken = refreshed.accessToken;
      await dbRun(
        `UPDATE tiktok_connections SET access_token = ?, refresh_token = ?, expires_at = ?, updated_at = ? WHERE user_id = ?`,
        [
          refreshed.accessToken,
          refreshed.refreshToken,
          refreshed.expiresAt,
          nowIso(),
          user.id,
        ]
      );
    }

    const media = await loadMedia({ relPath: project.video_path, userId: user.id });
    if (!media) {
      return NextResponse.json({ error: "Fichier MP4 introuvable." }, { status: 404 });
    }

    let defaultCaption = project.product_name || project.title;
    if (project.script_json) {
      try {
        const sc = JSON.parse(project.script_json) as {
          caption?: string;
          hashtags?: string[];
        };
        if (sc.caption) {
          defaultCaption = `${sc.caption} ${(sc.hashtags || []).join(" ")}`.trim();
        }
      } catch {
        // ignore
      }
    }

    const result = await publishVideoToTikTok({
      accessToken,
      videoBuffer: media.buffer,
      title: parsed.data.caption?.trim() || defaultCaption,
      privacyLevel: parsed.data.privacyLevel,
    });

    return NextResponse.json({
      ok: true,
      publishId: result.publishId,
      privacyLevel: parsed.data.privacyLevel,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Échec de la publication sur TikTok.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
