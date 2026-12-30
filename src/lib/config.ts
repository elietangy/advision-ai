import path from "node:path";
import fs from "node:fs";
import type { ProviderCapabilities } from "./types";

export const APP_ROOT = process.cwd();
export const DATA_DIR = path.join(APP_ROOT, "data");
export const STORAGE_DIR = path.join(APP_ROOT, "storage");
export const UPLOADS_DIR = path.join(STORAGE_DIR, "uploads");
export const VIDEOS_DIR = path.join(STORAGE_DIR, "videos");
export const LOGOS_DIR = path.join(STORAGE_DIR, "logos");

export function ensureAppDirs() {
  if (process.env.DATABASE_URL?.trim().startsWith("postgres")) return;
  for (const dir of [DATA_DIR, STORAGE_DIR, UPLOADS_DIR, VIDEOS_DIR, LOGOS_DIR]) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    } catch {
      // ignore read-only serverless fs
    }
  }
}

export function getFFmpegPath(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ffmpegStatic = require("ffmpeg-static") as string | null;
    if (ffmpegStatic && fs.existsSync(ffmpegStatic)) {
      return ffmpegStatic;
    }
  } catch {
    // ignore and check node_modules directly
  }
  const binaryName = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
  const directPath = path.join(APP_ROOT, "node_modules", "ffmpeg-static", binaryName);
  if (fs.existsSync(directPath)) {
    return directPath;
  }
  return null;
}

export function getProviderCapabilities(): ProviderCapabilities {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());
  const visionProvider = hasGemini ? "gemini" : hasOpenAI ? "openai" : "demo";

  const videoEnv = (process.env.VIDEO_AI_PROVIDER || "none").toLowerCase();
  const hasRunway = videoEnv === "runway" && Boolean(process.env.RUNWAY_API_KEY?.trim());
  const hasKling =
    videoEnv === "kling" &&
    Boolean(process.env.KLING_API_KEY?.trim()) &&
    Boolean(process.env.KLING_API_SECRET?.trim());
  const hasExternalVideoAI = hasRunway || hasKling;

  const ttsEnv = (process.env.TTS_PROVIDER || "none").toLowerCase();
  const hasElevenLabs =
    ttsEnv === "elevenlabs" && Boolean(process.env.ELEVENLABS_API_KEY?.trim());
  const hasOpenAITTS = ttsEnv === "openai" && hasOpenAI;
  const hasGeminiTTS = hasGemini;

  const hasFFmpeg = Boolean(getFFmpegPath());
  const hasStripe = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  const hasS3 = Boolean(
    process.env.S3_BUCKET?.trim() &&
      process.env.S3_ACCESS_KEY_ID?.trim() &&
      process.env.S3_SECRET_ACCESS_KEY?.trim()
  );
  const hasPostgres = Boolean(process.env.DATABASE_URL?.trim());

  return {
    hasVisionAI: visionProvider !== "demo",
    visionProvider,
    hasScriptAI: visionProvider !== "demo",
    scriptProvider: visionProvider,
    hasExternalVideoAI,
    videoProvider: hasRunway ? "runway" : hasKling ? "kling" : "local_ffmpeg",
    hasTTS: hasElevenLabs || hasOpenAITTS || hasGeminiTTS,
    ttsProvider: hasElevenLabs
      ? "elevenlabs"
      : hasOpenAITTS
      ? "openai"
      : hasGeminiTTS
      ? "gemini"
      : "none",
    hasFFmpeg,
    hasStripe,
    hasS3,
    hasPostgres,
  };
}
