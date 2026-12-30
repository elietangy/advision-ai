import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { dbRun, newId, nowIso } from "@/lib/db";
import { getUserProject, getUserProjectRaw } from "@/lib/projects";
import { materializeTempFile, persistMedia, removeMedia } from "@/lib/media-store";
import { renderAnimatedProductVideo } from "@/lib/ai/ffmpeg-renderer";
import { getActiveExternalVideoProvider } from "@/lib/ai/video-adapter";
import { getProviderCapabilities } from "@/lib/config";
import { chargeCredits, grantCredits } from "@/lib/credits";
import { CREDIT_COSTS, PLANS } from "@/lib/plans";
import type { DurationSeconds } from "@/lib/types";

export const maxDuration = 120;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { id } = await context.params;
  const raw = await getUserProjectRaw(id, user.id);
  if (!raw || !raw.image_path) {
    return NextResponse.json(
      { error: "Projet ou image source introuvable." },
      { status: 404 }
    );
  }

  const tempImg = await materializeTempFile({ relPath: raw.image_path, userId: user.id });
  if (!tempImg) {
    return NextResponse.json({ error: "Photo produit introuvable." }, { status: 400 });
  }
  const tempAudio = raw.custom_audio_path
    ? await materializeTempFile({ relPath: raw.custom_audio_path, userId: user.id })
    : null;

  const body = (await req.json().catch(() => ({}))) as { mode?: "local" | "ai" };
  const caps = getProviderCapabilities();
  const useExternalAI = body.mode === "ai" && caps.hasExternalVideoAI;
  const cost = useExternalAI ? CREDIT_COSTS.externalVideoAI : CREDIT_COSTS.localVideo;
  const providerLabel = useExternalAI ? caps.videoProvider : "local_ffmpeg";

  const reqKey = req.headers.get("x-idempotency-key") || `video:${id}:${Date.now()}`;
  const jobId = newId("job");
  const ts = nowIso();
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "");
  const outFilename = `${safeId}-${Date.now()}.mp4`;
  const tmpOutputPath = path.join(os.tmpdir(), outFilename);
  const relVideoPath = `videos/${outFilename}`;

  let charged = false;

  try {
    await dbRun(
      `INSERT INTO generation_jobs (id, project_id, user_id, job_type, status, provider, idempotency_key, credits_cost, credits_charged, progress, current_step, started_at, created_at, updated_at)
       VALUES (?, ?, ?, 'video', 'queued', ?, ?, ?, ?, 5, 'Vérification des crédits...', ?, ?, ?)`,
      [jobId, id, user.id, providerLabel, reqKey, cost, false, ts, ts, ts]
    );

    const charge = await chargeCredits({
      userId: user.id,
      projectId: id,
      jobId,
      amount: cost,
      reason: useExternalAI
        ? `Génération vidéo IA (${providerLabel})`
        : "Rendu vidéo local animé (FFmpeg)",
      idempotencyKey: `charge:${reqKey}`,
    });
    charged = charge.charged;

    await dbRun(
      `UPDATE generation_jobs SET status = 'processing', credits_charged = ?, progress = 10, current_step = 'Scènes en préparation...', updated_at = ? WHERE id = ?`,
      [charged, nowIso(), jobId]
    );

    await dbRun(
      `UPDATE projects SET status = 'preparing_scenes', error_message = NULL, generation_mode = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [useExternalAI ? "external_video_ai" : "local_ffmpeg", ts, id, user.id]
    );

    if (useExternalAI) {
      const extProvider = getActiveExternalVideoProvider();
      if (!extProvider) {
        throw new Error(
          "Aucun fournisseur vidéo IA externe (Runway / Kling) n’est configuré. Sélectionnez le moteur local FFmpeg."
        );
      }
      await extProvider.submitGeneration({
        imagePath: tempImg.absPath,
        prompt: raw.product_name || raw.title,
        durationSeconds: Number(raw.duration_seconds),
        aspectRatio: raw.aspect_ratio,
      });
    }

    const watermark = PLANS[user.plan].watermark;

    await dbRun(
      `UPDATE projects SET status = 'rendering', updated_at = ? WHERE id = ? AND user_id = ?`,
      [nowIso(), id, user.id]
    );

    const rendered = await renderAnimatedProductVideo({
      imageAbsolutePath: tempImg.absPath,
      outputAbsolutePath: tmpOutputPath,
      aspectRatio: raw.aspect_ratio,
      durationSeconds: ([10, 15, 30, 60].includes(Number(raw.duration_seconds))
        ? Number(raw.duration_seconds)
        : 15) as DurationSeconds,
      brandColor: raw.brand_color || "#7C3AED",
      musicTrackId: raw.music_track || "upbeat-pulse",
      customAudioAbsolutePath: tempAudio?.absPath ?? null,
      watermark,
      productTitle: raw.product_name || raw.title,
      priceText: raw.user_price || undefined,
    });

    const videoBuffer = fs.readFileSync(tmpOutputPath);
    await persistMedia({
      relPath: relVideoPath,
      userId: user.id,
      mimeType: "video/mp4",
      buffer: videoBuffer,
    });

    if (raw.video_path && raw.video_path !== relVideoPath) {
      await removeMedia(raw.video_path, user.id);
    }

    const doneTs = nowIso();
    await dbRun(
      `UPDATE projects SET
        status = 'completed',
        video_path = ?,
        video_watermark = ?,
        generation_mode = 'local_ffmpeg',
        error_message = NULL,
        updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [relVideoPath, watermark, doneTs, id, user.id]
    );

    await dbRun(
      `UPDATE generation_jobs SET status = 'completed', progress = 100, current_step = 'Vidéo disponible', completed_at = ?, updated_at = ? WHERE id = ?`,
      [doneTs, doneTs, jobId]
    );

    return NextResponse.json({
      project: await getUserProject(id, user.id),
      rendered,
      mode: "local_ffmpeg",
      creditsCharged: charged ? cost : 0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Échec de génération vidéo.";
    const failTs = nowIso();

    if (charged && cost > 0) {
      await grantCredits({
        userId: user.id,
        projectId: id,
        jobId,
        amount: cost,
        reason: "Remboursement automatique : échec rendu vidéo",
        idempotencyKey: `refund:${reqKey}`,
      });
    }

    await dbRun(
      `UPDATE generation_jobs SET status = 'failed', credits_refunded = ?, error_message = ?, updated_at = ? WHERE id = ?`,
      [charged && cost > 0, message, failTs, jobId]
    );

    await dbRun(
      `UPDATE projects SET status = 'failed', error_message = ?, retry_count = retry_count + 1, updated_at = ? WHERE id = ? AND user_id = ?`,
      [message, failTs, id, user.id]
    );

    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    tempImg.cleanup();
    tempAudio?.cleanup();
    try {
      if (fs.existsSync(tmpOutputPath)) fs.unlinkSync(tmpOutputPath);
    } catch {
      // ignore
    }
  }
}
