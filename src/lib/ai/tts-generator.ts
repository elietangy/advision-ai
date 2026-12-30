/**
 * Real AI Voice-Over generator using Gemini 2.5 Flash Preview TTS.
 * Uses the existing GEMINI_API_KEY (no extra API key required!).
 * Outputs a clean RIFF/WAVE (.wav) buffer playable in every browser & FFmpeg.
 */

import type { VoiceGender } from "../types";

function pcm16ToWav(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1): Buffer {
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // Bits per sample
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function generateVoiceOverAudio(params: {
  text: string;
  voiceGender: VoiceGender;
  language: "fr" | "en";
}): Promise<{ buffer: Buffer; mimeType: string; ext: string; voiceName: string }> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) {
    throw new Error(
      "GEMINI_API_KEY manquante : configurez-la pour générer une voix off IA."
    );
  }

  const cleanText = params.text.trim().slice(0, 1200);
  if (!cleanText) {
    throw new Error("Le texte de voix off est vide.");
  }

  // Gemini prebuilt voices: Kore/Aoede (female), Puck/Charon (male)
  const voiceName = params.voiceGender === "male" ? "Puck" : "Kore";
  const styleHint =
    params.language === "en"
      ? "Read this commercial ad voice-over naturally, warmly, and energetically in English:"
      : "Lis cette voix off publicitaire TikTok avec un ton naturel, dynamique et convaincant en français :";

  const model = "gemini-2.5-flash-preview-tts";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    geminiKey
  )}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${styleHint}\n\n${cleanText}` }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(
      `Erreur Gemini TTS (${res.status}). ${errBody.slice(0, 160)}`
    );
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { mimeType?: string; data?: string };
        }>;
      };
    }>;
  };

  const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline?.data) {
    throw new Error("Gemini TTS n’a renvoyé aucune piste audio.");
  }

  const rawBuf = Buffer.from(inline.data, "base64");
  const mime = inline.mimeType || "audio/L16;rate=24000";

  // Extract sample rate if specified, default 24kHz
  const rateMatch = mime.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;

  if (mime.includes("L16") || mime.includes("pcm")) {
    return {
      buffer: pcm16ToWav(rawBuf, sampleRate, 1),
      mimeType: "audio/wav",
      ext: ".wav",
      voiceName,
    };
  }

  return {
    buffer: rawBuf,
    mimeType: mime,
    ext: mime.includes("mp3") || mime.includes("mpeg") ? ".mp3" : ".wav",
    voiceName,
  };
}
