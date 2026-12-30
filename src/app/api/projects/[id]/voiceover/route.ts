import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { dbRun, nowIso } from "@/lib/db";
import { getUserProjectRaw } from "@/lib/projects";
import { persistMedia, removeMedia } from "@/lib/media-store";
import { generateVoiceOverAudio } from "@/lib/ai/tts-generator";
import type { VoiceGender } from "@/lib/types";

export const maxDuration = 60;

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

  const body = (await req.json().catch(() => ({}))) as {
    text?: string;
    voiceGender?: VoiceGender;
  };

  let textToSpeak = body.text?.trim() || "";
  if (!textToSpeak && project.script_json) {
    try {
      const sc = JSON.parse(project.script_json) as {
        scenes?: Array<{ voiceOver?: string }>;
        hook?: string;
      };
      if (Array.isArray(sc.scenes) && sc.scenes.length > 0) {
        textToSpeak = sc.scenes
          .map((s) => s.voiceOver?.trim() || "")
          .filter(Boolean)
          .join(" ");
      } else if (sc.hook) {
        textToSpeak = sc.hook;
      }
    } catch {
      // ignore
    }
  }

  if (!textToSpeak) {
    return NextResponse.json(
      { error: "Générez d’abord un script ou saisissez un texte à lire." },
      { status: 400 }
    );
  }

  try {
    const voiceGender: VoiceGender =
      body.voiceGender === "male" || body.voiceGender === "female"
        ? body.voiceGender
        : project.voice_gender || "female";

    const audio = await generateVoiceOverAudio({
      text: textToSpeak,
      voiceGender,
      language: project.language || "fr",
    });

    const relPath = `uploads/tts-${crypto.randomUUID()}${audio.ext}`;
    await persistMedia({
      relPath,
      userId: user.id,
      mimeType: audio.mimeType,
      buffer: audio.buffer,
    });

    if (project.custom_audio_path) {
      await removeMedia(project.custom_audio_path, user.id);
    }

    await dbRun(
      `UPDATE projects SET custom_audio_path = ?, voice_gender = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [relPath, voiceGender, nowIso(), id, user.id]
    );

    return NextResponse.json({
      ok: true,
      audioUrl: `/api/media/${relPath}`,
      voiceName: audio.voiceName,
      provider: "gemini-2.5-flash-preview-tts",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur de génération de la voix off IA.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
