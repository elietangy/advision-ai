import { spawn } from "node:child_process";
import fs from "node:fs";
import { getFFmpegPath } from "../config";
import { MUSIC_TRACKS } from "../plans";
import type { AspectRatio, DurationSeconds } from "../types";

export interface RenderVideoOptions {
  imageAbsolutePath: string;
  outputAbsolutePath: string;
  aspectRatio: AspectRatio;
  durationSeconds: DurationSeconds;
  brandColor: string;
  musicTrackId: string;
  watermark: boolean;
  productTitle?: string;
  priceText?: string;
  onProgress?: (percent: number, stepLabel: string) => void;
  abortSignal?: AbortSignal;
}

function getDimensions(aspectRatio: AspectRatio): { width: number; height: number } {
  if (aspectRatio === "1:1") return { width: 1080, height: 1080 };
  if (aspectRatio === "16:9") return { width: 1920, height: 1080 };
  return { width: 1080, height: 1920 };
}

function sanitizeHexColor(hex: string): string {
  const clean = hex.trim().replace("#", "");
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `0x${clean}`;
  return "0x7C3AED";
}

function escapeDrawtext(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "’")
    .replace(/:/g, "\\:")
    .replace(/%/g, "\\%")
    .replace(/\r?\n/g, " ")
    .slice(0, 64);
}

function findSystemFont(): string | null {
  const candidates = [
    "C:/Windows/Fonts/arialbd.ttf",
    "C:/Windows/Fonts/arial.ttf",
    "C:/Windows/Fonts/segoeui.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

/**
 * Real local/server MP4 renderer powered by ffmpeg-static.
 * Uses only the user's product photo + royalty-free synthesized ambient chords.
 */
export async function renderAnimatedProductVideo(
  options: RenderVideoOptions
): Promise<{ durationSeconds: number; width: number; height: number }> {
  const ffmpegPath = getFFmpegPath();
  if (!ffmpegPath) {
    throw new Error(
      "Le moteur FFmpeg local n’est pas disponible sur ce serveur. Vérifiez l’installation de ffmpeg-static."
    );
  }
  if (!fs.existsSync(options.imageAbsolutePath)) {
    throw new Error("La photo produit source est introuvable.");
  }

  const { width, height } = getDimensions(options.aspectRatio);
  const fps = 25;
  const totalFrames = options.durationSeconds * fps;
  const accentColor = sanitizeHexColor(options.brandColor);
  const track =
    MUSIC_TRACKS.find((t) => t.id === options.musicTrackId) ?? MUSIC_TRACKS[0];
  const hasMusic = track.id !== "none" && track.baseFreq > 0;
  const fontPath = findSystemFont();

  options.onProgress?.(15, "Préparation de l’image produit et du canevas vidéo...");

  // Build dynamic zoompan filter for smooth Ken Burns animation
  const videoParts: string[] = [
    `[0:v]scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase`,
    `crop=${width * 2}:${height * 2}`,
    `zoompan=z='min(zoom+0.0009,1.22)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=${width}x${height}:fps=${fps}`,
    `format=yuv420p`,
    // Subtle brand accent top & bottom bars
    `drawbox=x=0:y=0:w=${width}:h=16:color=${accentColor}@0.95:t=fill`,
    `drawbox=x=0:y=${height - 16}:w=${width}:h=16:color=${accentColor}@0.95:t=fill`,
  ];

  // Add subtle translucent pill bar for product title / price / watermark if font available
  if (fontPath) {
    const escapedFont = fontPath.replace(/\\/g, "/").replace(/:/g, "\\:");
    if (options.productTitle?.trim()) {
      const titleSafe = escapeDrawtext(options.productTitle.trim());
      videoParts.push(
        `drawbox=x=60:y=72:w=${width - 120}:h=104:color=0x0b0f19@0.72:t=fill`,
        `drawbox=x=60:y=72:w=10:h=104:color=${accentColor}@1:t=fill`,
        `drawtext=fontfile='${escapedFont}':text='${titleSafe}':fontcolor=white:fontsize=${Math.round(
          Math.min(width, height) * 0.042
        )}:x=96:y=106`
      );
    }

    if (options.priceText?.trim()) {
      const priceSafe = escapeDrawtext(options.priceText.trim());
      const badgeW = Math.min(440, width - 160);
      const badgeY = height - 210;
      videoParts.push(
        `drawbox=x=${Math.round((width - badgeW) / 2)}:y=${badgeY}:w=${badgeW}:h=88:color=${accentColor}@0.92:t=fill`,
        `drawtext=fontfile='${escapedFont}':text='${priceSafe}':fontcolor=white:fontsize=${Math.round(
          Math.min(width, height) * 0.044
        )}:x=(w-text_w)/2:y=${badgeY + 22}`
      );
    }

    if (options.watermark) {
      videoParts.push(
        `drawtext=fontfile='${escapedFont}':text='AdVision AI • Gratuit':fontcolor=white@0.65:fontsize=${Math.round(
          Math.min(width, height) * 0.025
        )}:x=w-text_w-40:y=h-70`
      );
    }
  }

  const filterGraph = videoParts.join(",");

  const args: string[] = [
    "-y",
    "-loop",
    "1",
    "-t",
    String(options.durationSeconds),
    "-i",
    options.imageAbsolutePath,
  ];

  if (hasMusic) {
    // Royalty-free synthesized warm ambient chord (sine harmonics, zero copyrighted audio)
    const f1 = track.baseFreq;
    const f2 = (f1 * 1.25).toFixed(2);
    const f3 = (f1 * 1.5).toFixed(2);
    const expr = `0.06*sin(2*PI*${f1}*t)+0.04*sin(2*PI*${f2}*t)+0.03*sin(2*PI*${f3}*t)*0.5*(1+sin(2*PI*0.5*t))`;
    args.push(
      "-f",
      "lavfi",
      "-t",
      String(options.durationSeconds),
      "-i",
      `aevalsrc='${expr}':s=44100:c=stereo`
    );
  }

  args.push(
    "-vf",
    filterGraph,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "24",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart"
  );

  if (hasMusic) {
    args.push("-c:a", "aac", "-b:a", "128k", "-shortest");
  }

  args.push("-t", String(options.durationSeconds), options.outputAbsolutePath);

  options.onProgress?.(40, "Encodage vidéo MP4 (H.264) et animations en cours...");

  await new Promise<void>((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { windowsHide: true });
    let stderr = "";

    const onAbort = () => {
      child.kill("SIGKILL");
      reject(new Error("Rendu vidéo annulé par l’utilisateur."));
    };
    options.abortSignal?.addEventListener("abort", onAbort, { once: true });

    child.stderr.on("data", (chunk: Buffer) => {
      const str = chunk.toString();
      stderr += str;
      const match = /time=(\d{2}):(\d{2}):(\d{2}\.\d{2})/.exec(str);
      if (match) {
        const secs =
          Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
        const pct = Math.min(95, Math.max(40, Math.round(40 + (secs / options.durationSeconds) * 55)));
        options.onProgress?.(pct, `Assemblage vidéo en cours (${pct}%)...`);
      }
    });

    child.on("error", (err) => {
      options.abortSignal?.removeEventListener("abort", onAbort);
      reject(err);
    });

    child.on("close", (code) => {
      options.abortSignal?.removeEventListener("abort", onAbort);
      if (code === 0 && fs.existsSync(options.outputAbsolutePath)) {
        options.onProgress?.(100, "Vidéo MP4 prête au téléchargement.");
        resolve();
      } else {
        reject(
          new Error(
            `Échec du rendu FFmpeg (code ${code}). ${stderr.slice(-300).trim()}`
          )
        );
      }
    });
  });

  return { durationSeconds: options.durationSeconds, width, height };
}
