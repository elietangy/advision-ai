import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { resolveSafeStoragePath } from "@/lib/storage";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
};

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

  // Enforce strict per-user isolation on media files
  const db = getDb();
  if (bucket === "uploads" || bucket === "videos") {
    const owned = db
      .prepare(
        `SELECT id FROM projects WHERE user_id = ? AND (image_path = ? OR video_path = ?)`
      )
      .get(user.id, relPath, relPath) as { id: string } | undefined;
    if (!owned) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }
  } else if (bucket === "logos") {
    const owned = db
      .prepare(`SELECT id FROM brands WHERE user_id = ? AND logo_url LIKE ?`)
      .get(user.id, `%${relPath}`) as { id: string } | undefined;
    if (!owned) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }
  } else {
    return NextResponse.json({ error: "Dossier non autorisé." }, { status: 403 });
  }

  const absPath = resolveSafeStoragePath(relPath);
  if (!absPath || !fs.existsSync(absPath)) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const ext = path.extname(absPath).toLowerCase();
  const contentType = CONTENT_TYPES[ext] || "application/octet-stream";
  const fileBuffer = fs.readFileSync(absPath);
  const download = req.nextUrl.searchParams.get("download") === "1";

  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Content-Length": String(fileBuffer.length),
    "Cache-Control": "private, max-age=3600",
  };
  if (download) {
    headers["Content-Disposition"] = `attachment; filename="${path.basename(absPath)}"`;
  }

  return new NextResponse(fileBuffer, { status: 200, headers });
}
