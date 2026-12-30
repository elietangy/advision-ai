import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { dbRun, nowIso } from "@/lib/db";
import { getUserProjectRaw } from "@/lib/projects";
import { persistMedia, removeMedia } from "@/lib/media-store";

const ALLOWED_AUDIO_MIMES = new Map<string, string>([
  ["audio/mpeg", ".mp3"],
  ["audio/mp3", ".mp3"],
  ["audio/wav", ".wav"],
  ["audio/x-wav", ".wav"],
  ["audio/mp4", ".m4a"],
  ["audio/x-m4a", ".m4a"],
  ["audio/m4a", ".m4a"],
  ["audio/ogg", ".ogg"],
  ["audio/webm", ".webm"],
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  const { id } = await context.params;
  const project = await getUserProjectRaw(id, user.id);
  if (!project) {
    return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("audio");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Aucun fichier audio fourni." }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Le fichier audio dépasse 10 Mo." },
        { status: 400 }
      );
    }

    const ext =
      ALLOWED_AUDIO_MIMES.get(file.type.toLowerCase()) ||
      (file.name.match(/\.(mp3|wav|m4a|ogg|webm)$/i)?.[0]?.toLowerCase() ?? null);
    if (!ext) {
      return NextResponse.json(
        { error: "Format audio non supporté. Utilisez MP3, WAV, M4A, OGG ou WebM." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const relPath = `uploads/audio-${crypto.randomUUID()}${ext}`;
    await persistMedia({
      relPath,
      userId: user.id,
      mimeType: file.type || "audio/mpeg",
      buffer,
    });

    // Replace previous custom audio if any
    const prev = (project as unknown as { custom_audio_path?: string | null }).custom_audio_path;
    if (prev) await removeMedia(prev, user.id);

    await dbRun(
      `UPDATE projects SET custom_audio_path = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [relPath, nowIso(), id, user.id]
    );

    return NextResponse.json({
      ok: true,
      audioUrl: `/api/media/${relPath}`,
      audioName: file.name,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur import audio.";
    return NextResponse.json({ error: msg }, { status: 500 });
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
  const project = await getUserProjectRaw(id, user.id);
  if (!project) {
    return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  }

  const prev = (project as unknown as { custom_audio_path?: string | null }).custom_audio_path;
  if (prev) await removeMedia(prev, user.id);
  await dbRun(
    `UPDATE projects SET custom_audio_path = NULL, updated_at = ? WHERE id = ? AND user_id = ?`,
    [nowIso(), id, user.id]
  );

  return NextResponse.json({ ok: true });
}
