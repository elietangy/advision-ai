import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, newId, nowIso } from "@/lib/db";
import { getUserProject, getUserProjectRaw } from "@/lib/projects";
import { resolveSafeStoragePath } from "@/lib/storage";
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
  const raw = getUserProjectRaw(id, user.id);
  if (!raw || !raw.image_path) {
    return NextResponse.json(
      { error: "Projet ou photo produit introuvable." },
      { status: 404 }
    );
  }

  const absImage = resolveSafeStoragePath(raw.image_path);
  if (!absImage) {
    return NextResponse.json({ error: "Image source inaccessible." }, { status: 400 });
  }

  const caps = getProviderCapabilities();
  const cost = caps.hasVisionAI ? CREDIT_COSTS.analyze : 0; // Free in demo mode
  const idempotencyKey =
    req.headers.get("x-idempotency-key") || `analyze:${id}:${raw.updated_at}`;

  const db = getDb();
  const jobId = newId("job");
  const ts = nowIso();

  try {
    const charge = chargeCredits({
      userId: user.id,
      projectId: id,
      jobId,
      amount: cost,
      reason: `Analyse produit (${caps.visionProvider})`,
      idempotencyKey: `charge:${idempotencyKey}`,
    });

    db.prepare(
      `INSERT INTO generation_jobs (id, project_id, user_id, job_type, status, provider, idempotency_key, credits_cost, credits_charged, progress, current_step, started_at, created_at, updated_at)
       VALUES (?, ?, ?, 'analyze', 'processing', ?, ?, ?, ?, 25, 'Analyse visuelle de la photo...', ?, ?, ?)`
    ).run(
      jobId,
      id,
      user.id,
      caps.visionProvider,
      idempotencyKey,
      cost,
      charge.charged ? 1 : 0,
      ts,
      ts,
      ts
    );

    db.prepare(`UPDATE projects SET status = 'analyzing', error_message = NULL, updated_at = ? WHERE id = ? AND user_id = ?`).run(
      ts,
      id,
      user.id
    );

    const analysis = await analyzeProductImage({
      imageAbsolutePath: absImage,
      imageMime: raw.image_mime || "image/jpeg",
      originalFileName: raw.image_original_name || "produit.jpg",
      language: raw.language || "fr",
    });

    const doneTs = nowIso();
    db.prepare(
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
       WHERE id = ? AND user_id = ?`
    ).run(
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
      user.id
    );

    db.prepare(
      `UPDATE generation_jobs SET status = 'completed', progress = 100, current_step = 'Analyse terminée', completed_at = ?, updated_at = ? WHERE id = ?`
    ).run(doneTs, doneTs, jobId);

    return NextResponse.json({
      project: getUserProject(id, user.id),
      analysis,
      creditsCharged: charge.charged ? cost : 0,
      isDemo: analysis.isDemo,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Échec de l’analyse produit.";
    const failTs = nowIso();

    if (cost > 0) {
      grantCredits({
        userId: user.id,
        projectId: id,
        jobId,
        amount: cost,
        reason: "Remboursement automatique : échec analyse produit",
        idempotencyKey: `refund:${idempotencyKey}`,
      });
    }

    db.prepare(
      `UPDATE generation_jobs SET status = 'failed', credits_refunded = ?, error_message = ?, updated_at = ? WHERE id = ?`
    ).run(cost > 0 ? 1 : 0, message, failTs, jobId);

    db.prepare(
      `UPDATE projects SET status = 'failed', error_message = ?, retry_count = retry_count + 1, updated_at = ? WHERE id = ? AND user_id = ?`
    ).run(message, failTs, id, user.id);

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
