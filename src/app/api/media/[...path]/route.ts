import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { dbGet } from "@/lib/db";
import { loadMedia } from "@/lib/media-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { path: segments } = await context.params;
  if (!segments || segments.length < 2) {
    return NextResponse.json({ error: "Chemin invalide." }, { status: 400 });
  }

  const relPath = segments.join("/");
  const bucket = segments[0];

  if (bucket === "uploads" || bucket === "videos") {
    const owned = await dbGet<{ id: string }>(
      `SELECT id FROM projects WHERE user_id = ? AND (image_path = ? OR video_path = ? OR custom_audio_path = ?)`,
      [user.id, relPath, relPath, relPath]
    );
    if (!owned) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }
  } else if (bucket === "logos") {
    const owned = await dbGet<{ id: string }>(
      `SELECT id FROM brands WHERE user_id = ? AND logo_url LIKE ?`,
      [user.id, `%${relPath}`]
    );
    if (!owned) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }
  } else {
    return NextResponse.json({ error: "Dossier non autorisé." }, { status: 403 });
  }

  const media = await loadMedia({ relPath, userId: user.id });
  if (!media) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const download = req.nextUrl.searchParams.get("download") === "1";
  const headers: Record<string, string> = {
    "Content-Type": media.mimeType,
    "Content-Length": String(media.buffer.length),
    "Cache-Control": "private, max-age=3600",
  };
  if (download) {
    headers["Content-Disposition"] = `attachment; filename="${path.basename(relPath)}"`;
  }

  return new NextResponse(new Uint8Array(media.buffer), { status: 200, headers });
}
