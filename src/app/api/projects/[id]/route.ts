import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getDb, nowIso } from "@/lib/db";
import { getUserProject, getUserProjectRaw } from "@/lib/projects";
import { deleteStorageFile } from "@/lib/storage";

const patchSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  productName: z.string().max(160).optional().nullable(),
  category: z.string().max(120).optional().nullable(),
  visibleFeatures: z.array(z.string().max(300)).max(20).optional(),
  assumedFeatures: z.array(z.string().max(300)).max(20).optional(),
  targetAudience: z.string().max(500).optional().nullable(),
  userPrice: z.string().max(80).optional().nullable(),
  userBrand: z.string().max(120).optional().nullable(),
  userBenefits: z.string().max(1000).optional().nullable(),
  userSalesUrl: z.string().max(300).optional().nullable(),
  durationSeconds: z.union([z.literal(10), z.literal(15), z.literal(30), z.literal(60)]).optional(),
  style: z
    .enum(["premium", "dynamique", "naturel", "minimaliste", "demonstration", "ugc"])
    .optional(),
  language: z.enum(["fr", "en"]).optional(),
  voiceGender: z.enum(["female", "male"]).optional(),
  musicTrack: z.string().max(60).optional(),
  aspectRatio: z.enum(["9:16", "1:1", "16:9"]).optional(),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  script: z.record(z.string(), z.unknown()).optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  const { id } = await context.params;
  const project = getUserProject(id, user.id);
  if (!project) {
    return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  }

  const db = getDb();
  const jobs = db
    .prepare(
      `SELECT id, job_type, status, provider, credits_cost, credits_charged, credits_refunded,
              progress, current_step, step_logs_json, error_message, started_at, completed_at, created_at
       FROM generation_jobs WHERE project_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 20`
    )
    .all(id, user.id);

  return NextResponse.json({ project, jobs });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  const { id } = await context.params;
  const existing = getUserProjectRaw(id, user.id);
  if (!existing) {
    return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updates: string[] = [];
    const values: Array<string | number | null> = [];

    const mapField = (col: string, val: string | number | null | undefined) => {
      if (val !== undefined) {
        updates.push(`${col} = ?`);
        values.push(val);
      }
    };

    mapField("title", d.title);
    mapField("product_name", d.productName);
    mapField("category", d.category);
    if (d.visibleFeatures !== undefined) {
      mapField("visible_features_json", JSON.stringify(d.visibleFeatures));
    }
    if (d.assumedFeatures !== undefined) {
      mapField("assumed_features_json", JSON.stringify(d.assumedFeatures));
    }
    mapField("target_audience", d.targetAudience);
    mapField("user_price", d.userPrice);
    mapField("user_brand", d.userBrand);
    mapField("user_benefits", d.userBenefits);
    mapField("user_sales_url", d.userSalesUrl);
    mapField("duration_seconds", d.durationSeconds);
    mapField("style", d.style);
    mapField("language", d.language);
    mapField("voice_gender", d.voiceGender);
    mapField("music_track", d.musicTrack);
    mapField("aspect_ratio", d.aspectRatio);
    mapField("brand_color", d.brandColor);
    if (d.script !== undefined) {
      mapField("script_json", d.script ? JSON.stringify(d.script) : null);
    }

    if (updates.length > 0) {
      updates.push("updated_at = ?");
      values.push(nowIso());
      values.push(id, user.id);
      const db = getDb();
      db.prepare(
        `UPDATE projects SET ${updates.join(", ")} WHERE id = ? AND user_id = ?`
      ).run(...values);
    }

    return NextResponse.json({ project: getUserProject(id, user.id) });
  } catch (err) {
    console.error("PATCH PROJECT ERROR:", err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du projet." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  const { id } = await context.params;
  const existing = getUserProjectRaw(id, user.id);
  if (!existing) {
    return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  }

  deleteStorageFile(existing.image_path);
  deleteStorageFile(existing.video_path);

  const db = getDb();
  db.prepare(`DELETE FROM projects WHERE id = ? AND user_id = ?`).run(id, user.id);

  return NextResponse.json({ ok: true });
}
