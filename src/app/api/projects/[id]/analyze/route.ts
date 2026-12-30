import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbRun, newId, nowIso } from "@/lib/db";
import { getUserProject, getUserProjectRaw } from "@/lib/projects";
import { materializeTempFile } from "@/lib/media-store";
import { analyzeProductImage } from "@/lib/ai/vision-analyzer";
import { getProviderCapabilities } from "@/lib/config";
import { chargeCredits, grantCredits } from "@/lib/credits";
import { CREDIT_COSTS } from "@/lib/plans";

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
      { error: "Projet ou photo produit introuvable." },
      { status: 404 }
    );
  }

  const temp = await materializeTempFile({ relPath: raw.image_path, userId: user.id });
  if (!temp) {
    return NextResponse.json({ error: "Image source inaccessible." }, { status: 400 });
  }

  const caps = getProviderCapabilities();
  const cost = caps.hasVisionAI ? CREDIT_COSTS.analyze : 0;
  const idempotencyKey =
    req.headers.get("x-idempotency-key") || `analyze:${id}:${Date.now()}`;

  const jobId = newId("job");
  const ts = nowIso();
  let charged = false;

  try {
    await dbRun(
      `INSERT INTO generation_jobs (id, project_id, user_id, job_type, status, provider, idempotency_key, credits_cost, credits_charged, progress, current_step, started_at, created_at, updated_at)
       VALUES (?, ?, ?, 'analyze', 'queued', ?, ?, ?, ?, 10, 'Vérification des crédits...', ?, ?, ?)`,
      [jobId, id, user.id, caps.visionProvider, idempotencyKey, cost, false, ts, ts, ts]
    );

    const charge = await chargeCredits({
      userId: user.id,
      projectId: id,
      jobId,
      amount: cost,
      reason: `Analyse produit (${caps.visionProvider})`,
      idempotencyKey: `charge:${idempotencyKey}`,
    });
    charged = charge.charged;

    await dbRun(
      `UPDATE generation_jobs SET status = 'processing', credits_charged = ?, progress = 25, current_step = 'Analyse visuelle de la photo...', updated_at = ? WHERE id = ?`,
      [charged, nowIso(), jobId]
    );

    await dbRun(
      `UPDATE projects SET status = 'analyzing', error_message = NULL, updated_at = ? WHERE id = ? AND user_id = ?`,
      [ts, id, user.id]
    );

    const analysis = await analyzeProductImage({
      imageAbsolutePath: temp.absPath,
      imageMime: raw.image_mime || "image/jpeg",
      originalFileName: raw.image_original_name || "produit.jpg",
      language: raw.language || "fr",
    });

    const doneTs = nowIso();
    await dbRun(
      `UPDATE projects SET
        status = 'analyzed',
        product_name = ?,
        category = ?,
        visible_features_json = ?,
        assumed_features_json = ?,
        target_audience = ?,
        ad_angles_json = ?,
        video_ideas_json = ?,
        analysis_confidence = ?,
        generation_mode = ?,
        error_message = NULL,
        updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        analysis.productName,
        analysis.category,
        JSON.stringify(analysis.visibleFeatures),
        JSON.stringify(analysis.assumedFeatures),
        analysis.targetAudience,
        JSON.stringify(analysis.adAngles),
        JSON.stringify(analysis.videoIdeas),
        analysis.confidenceNote,
        analysis.isDemo ? "demo" : "ai_script",
        doneTs,
        id,
        user.id,
      ]
    );

    await dbRun(
      `UPDATE generation_jobs SET status = 'completed', progress = 100, current_step = 'Analyse terminée', completed_at = ?, updated_at = ? WHERE id = ?`,
      [doneTs, doneTs, jobId]
    );

    return NextResponse.json({
      project: await getUserProject(id, user.id),
      analysis,
      creditsCharged: charged ? cost : 0,
      isDemo: analysis.isDemo,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Échec de l’analyse produit.";
    const failTs = nowIso();

    if (charged && cost > 0) {
      await grantCredits({
        userId: user.id,
        projectId: id,
        jobId,
        amount: cost,
        reason: "Remboursement automatique : échec analyse produit",
        idempotencyKey: `refund:${idempotencyKey}`,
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
    temp.cleanup();
  }
}
