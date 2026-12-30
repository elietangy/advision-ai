import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, newId, nowIso } from "@/lib/db";
import { getUserProject, getUserProjectRaw } from "@/lib/projects";
import { deleteStorageFile, getVideoFilePath, resolveSafeStoragePath } from "@/lib/storage";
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
  const raw = getUserProjectRaw(id, user.id);
  if (!raw || !raw.image_path) {
    return NextResponse.json(
      { error: "Projet ou image source introuvable." },
      { status: 404 }
    );
  }

  const absImage = resolveSafeStoragePath(raw.image_path);
  if (!absImage) {
    return NextResponse.json({ error: "Photo produit introuvable." }, { status: 400 });
  }

  const body = (await req.json().catch(() => ({}))) as { mode?: "local" | "ai" };
  const caps = getProviderCapabilities();
  const useExternalAI = body.mode === "ai" && caps.hasExternalVideoAI;
  const cost = useExternalAI ? CREDIT_COSTS.externalVideoAI : CREDIT_COSTS.localVideo;
  const providerLabel = useExternalAI ? caps.videoProvider : "local_ffmpeg";

  const reqKey = req.headers.get("x-idempotency-key") || `video:${id}:${Date.now()}`;
  const db = getDb();
  const jobId = newId("job");
  const ts = nowIso();

  let charged = false;

  try {
    const charge = chargeCredits({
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

    db.prepare(
      `INSERT INTO generation_jobs (id, project_id, user_id, job_type, status, provider, idempotency_key, credits_cost, credits_charged, progress, current_step, started_at, created_at, updated_at)
       VALUES (?, ?, ?, 'video', 'processing', ?, ?, ?, ?, 10, 'Scènes en préparation...', ?, ?, ?)`
    ).run(
      jobId,
      id,
      user.id,
      providerLabel,
      reqKey,
      cost,
      charged ? 1 : 0,
      ts,
      ts,
      ts
    );

    db.prepare(
      `UPDATE projects SET status = 'preparing_scenes', error_message = NULL, generation_mode = ?, updated_at = ? WHERE id = ? AND user_id = ?`
    ).run(useExternalAI ? "external_video_ai" : "local_ffmpeg", ts, id, user.id);

    if (useExternalAI) {
      const extProvider = getActiveExternalVideoProvider();
      if (!extProvider) {
        throw new Error(
          "Aucun fournisseur vidéo IA externe (Runway / Kling) n’est configuré. Sélectionnez le moteur local FFmpeg."
        );
      }
      await extProvider.submitGeneration({
        imagePath: absImage,
        prompt: raw.product_name || raw.title,
        durationSeconds: raw.duration_seconds,
        aspectRatio: raw.aspect_ratio,
      });
    }

    // Real local FFmpeg animated video rendering
    const outputFile = getVideoFilePath(id);
    const watermark = PLANS[user.plan].watermark;

    db.prepare(
      `UPDATE projects SET status = 'rendering', updated_at = ? WHERE id = ? AND user_id = ?`
    ).run(nowIso(), id, user.id);

    const rendered = await renderAnimatedProductVideo({
      imageAbsolutePath: absImage,
      outputAbsolutePath: outputFile.absolutePath,
      aspectRatio: raw.aspect_ratio,
      durationSeconds: ([10, 15, 30, 60].includes(raw.duration_seconds)
        ? raw.duration_seconds
        : 15) as DurationSeconds,
      brandColor: raw.brand_color || "#7C3AED",
      musicTrackId: raw.music_track || "upbeat-pulse",
      watermark,
      productTitle: raw.product_name || raw.title,
      priceText: raw.user_price || undefined,
      onProgress: (percent, stepLabel) => {
        db.prepare(
          `UPDATE generation_jobs SET progress = ?, current_step = ?, updated_at = ? WHERE id = ?`
        ).run(percent, stepLabel, nowIso(), jobId);
      },
    });

    // Clean up previous video if regenerating
    if (raw.video_path && raw.video_path !== outputFile.relativePath) {
      deleteStorageFile(raw.video_path);
    }

    const doneTs = nowIso();
    db.prepare(
      `UPDATE projects SET
        status = 'completed',
        video_path = ?,
        video_watermark = ?,
        generation_mode = 'local_ffmpeg',
        error_message = NULL,
        updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(outputFile.relativePath, watermark ? 1 : 0, doneTs, id, user.id);

    db.prepare(
      `UPDATE generation_jobs SET status = 'completed', progress = 100, current_step = 'Vidéo disponible', completed_at = ?, updated_at = ? WHERE id = ?`
    ).run(doneTs, doneTs, jobId);

    return NextResponse.json({
      project: getUserProject(id, user.id),
      rendered,
      mode: "local_ffmpeg",
      creditsCharged: charged ? cost : 0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Échec de génération vidéo.";
    const failTs = nowIso();

    if (charged && cost > 0) {
      grantCredits({
        userId: user.id,
        projectId: id,
        jobId,
        amount: cost,
        reason: "Remboursement automatique : échec rendu vidéo",
        idempotencyKey: `refund:${reqKey}`,
      });
    }

    db.prepare(
      `UPDATE generation_jobs SET status = 'failed', credits_refunded = ?, error_message = ?, updated_at = ? WHERE id = ?`
    ).run(charged && cost > 0 ? 1 : 0, message, failTs, jobId);

    db.prepare(
      `UPDATE projects SET status = 'failed', error_message = ?, retry_count = retry_count + 1, updated_at = ? WHERE id = ? AND user_id = ?`
    ).run(message, failTs, id, user.id);

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
