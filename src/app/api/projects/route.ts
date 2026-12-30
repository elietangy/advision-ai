import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { dbGet, dbRun, newId, nowIso } from "@/lib/db";
import { getUserProject, listUserProjects } from "@/lib/projects";
import { MAX_IMAGE_BYTES, validateImageMagicBytes } from "@/lib/storage";
import { persistMedia } from "@/lib/media-store";

const EXT_MAP = new Map<string, string>([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  return NextResponse.json({ projects: await listUserProjects(user.id) });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("image");
    const titleRaw = formData.get("title");
    const languageRaw = formData.get("language");
    const aspectRatioRaw = formData.get("aspectRatio");
    const durationRaw = formData.get("durationSeconds");
    const styleRaw = formData.get("style");
    const brandColorRaw = formData.get("brandColor");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Veuillez sélectionner ou photographier une image de produit." },
        { status: 400 }
      );
    }

    const ext = EXT_MAP.get(file.type);
    if (!ext) {
      return NextResponse.json(
        { error: "Format d’image non supporté. Utilisez JPEG, PNG ou WebP." },
        { status: 400 }
      );
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "L’image dépasse la taille maximale autorisée (10 Mo)." },
        { status: 400 }
      );
    }
    if (!validateImageMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "Le fichier ne correspond pas à une image valide." },
        { status: 400 }
      );
    }

    const relPath = `uploads/${crypto.randomUUID()}${ext}`;
    await persistMedia({
      relPath,
      userId: user.id,
      mimeType: file.type,
      buffer,
    });

    const projectId = newId("prj");
    const ts = nowIso();
    const cleanedTitle =
      typeof titleRaw === "string" && titleRaw.trim().length > 0
        ? titleRaw.trim().slice(0, 120)
        : file.name.replace(/\.[a-zA-Z0-9]+$/, "").slice(0, 80) || "Nouveau produit";

    const language = languageRaw === "en" ? "en" : "fr";
    const aspectRatio =
      aspectRatioRaw === "1:1" || aspectRatioRaw === "16:9" ? aspectRatioRaw : "9:16";
    const durationNum = Number(durationRaw);
    const durationSeconds = [10, 15, 30, 60].includes(durationNum) ? durationNum : 15;
    const validStyles = ["premium", "dynamique", "naturel", "minimaliste", "demonstration", "ugc"];
    const style =
      typeof styleRaw === "string" && validStyles.includes(styleRaw) ? styleRaw : "dynamique";
    const brandColor =
      typeof brandColorRaw === "string" && /^#[0-9a-fA-F]{6}$/.test(brandColorRaw)
        ? brandColorRaw
        : "#7C3AED";

    const defaultBrand = await dbGet<{ id: string; primary_color: string; name: string }>(
      `SELECT id, primary_color, name FROM brands WHERE user_id = ? AND is_default = ? LIMIT 1`,
      [user.id, true]
    );

    await dbRun(
      `INSERT INTO projects (
        id, user_id, brand_id, title, status, image_path, image_original_name, image_mime,
        user_brand, duration_seconds, style, language, aspect_ratio, brand_color,
        video_watermark, generation_mode, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'uploaded', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'demo', ?, ?)`,
      [
        projectId,
        user.id,
        defaultBrand?.id ?? null,
        cleanedTitle,
        relPath,
        file.name.slice(0, 200),
        file.type,
        defaultBrand?.name ?? null,
        durationSeconds,
        style,
        language,
        aspectRatio,
        brandColor || defaultBrand?.primary_color || "#7C3AED",
        user.plan === "free",
        ts,
        ts,
      ]
    );

    const project = await getUserProject(projectId, user.id);
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    console.error("CREATE PROJECT ERROR:", err);
    const message =
      err instanceof Error ? err.message : "Erreur lors de l’import de la photo.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
