import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getMonthlyScriptCount } from "@/lib/auth";
import { getDb, newId, nowIso } from "@/lib/db";
import { getUserProject, getUserProjectRaw } from "@/lib/projects";
import { generateAdScript } from "@/lib/ai/script-generator";
import { getProviderCapabilities } from "@/lib/config";
import { chargeCredits, grantCredits } from "@/lib/credits";
import { CREDIT_COSTS, PLANS } from "@/lib/plans";
import type { DurationSeconds } from "@/lib/types";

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
  if (!raw) {
    return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  }

  const planDef = PLANS[user.plan];
  const scriptsUsed = getMonthlyScriptCount(user.id);
  if (planDef.scriptsPerMonth !== null && scriptsUsed >= planDef.scriptsPerMonth) {
    return NextResponse.json(
      {
        error: `Limite mensuelle atteinte (${planDef.scriptsPerMonth} scripts sur l’offre ${planDef.name}). Passez à l’offre Pro ou Business pour continuer.`,
      },
      { status: 403 }
    );
  }

  const caps = getProviderCapabilities();
  const cost = caps.hasScriptAI ? CREDIT_COSTS.script : 0; // Free in demo mode
  const reqKey = req.headers.get("x-idempotency-key") || `script:${id}:${Date.now()}`;

  const db = getDb();
  const jobId = newId("job");
  const ts = nowIso();

  try {
    const charge = chargeCredits({
      userId: user.id,
      projectId: id,
      jobId,
      amount: cost,
      reason: `Génération script (${caps.scriptProvider})`,
      idempotencyKey: `charge:${reqKey}`,
    });

    db.prepare(
      `INSERT INTO generation_jobs (id, project_id, user_id, job_type, status, provider, idempotency_key, credits_cost, credits_charged, progress, current_step, started_at, created_at, updated_at)
       VALUES (?, ?, ?, 'script', 'processing', ?, ?, ?, ?, 35, 'Rédaction du script TikTok / Reels...', ?, ?, ?)`
    ).run(
      jobId,
      id,
      user.id,
      caps.scriptProvider,
      reqKey,
      cost,
      charge.charged ? 1 : 0,
      ts,
      ts,
      ts
    );

    const visibleFeatures = raw.visible_features_json
      ? (JSON.parse(raw.visible_features_json) as string[])
      : [];

    const script = await generateAdScript({
      productName: raw.product_name || raw.title,
      category: raw.category || "Produit e-commerce",
      visibleFeatures,
      userBenefits: raw.user_benefits,
      userPrice: raw.user_price,
      userBrand: raw.user_brand,
      userSalesUrl: raw.user_sales_url,
      targetAudience: raw.target_audience,
      durationSeconds: ([10, 15, 30, 60].includes(raw.duration_seconds)
        ? raw.duration_seconds
        : 15) as DurationSeconds,
      style: raw.style,
      language: raw.language,
    });

    const doneTs = nowIso();
    db.prepare(
      `UPDATE projects SET
        status = 'script_ready',
        script_json = ?,
        generation_mode = ?,
        error_message = NULL,
        updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      JSON.stringify(script),
      script.isDemo ? "demo" : "ai_script",
      doneTs,
      id,
      user.id
    );

    db.prepare(
      `UPDATE generation_jobs SET status = 'completed', progress = 100, current_step = 'Script prêt', completed_at = ?, updated_at = ? WHERE id = ?`
    ).run(doneTs, doneTs, jobId);

    return NextResponse.json({
      project: getUserProject(id, user.id),
      script,
      creditsCharged: charge.charged ? cost : 0,
      isDemo: script.isDemo,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Échec de génération du script.";
    const failTs = nowIso();

    if (cost > 0) {
      grantCredits({
        userId: user.id,
        projectId: id,
        jobId,
        amount: cost,
        reason: "Remboursement automatique : échec script",
        idempotencyKey: `refund:${reqKey}`,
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
