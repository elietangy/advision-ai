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
  customAudioAbsolutePath?: string | null;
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
 * - Keeps 100% of the product image visible using a blurred background fill + centered animated foreground.
 * - Generates an audible, commercial-safe rhythmic music track mapped explicitly to stream 1:a:0.
 */
export async function renderAnimatedProductVideo(
  options: RenderVideoOptions
): Promise<{ durationSeconds: number; width: number; height: number; hasAudio: boolean }> {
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
  const accentColor = sanitizeHexColor(options.brandColor);
  const track =
    MUSIC_TRACKS.find((t) => t.id === options.musicTrackId) ?? MUSIC_TRACKS[0];
  const hasCustomAudio = Boolean(
    options.customAudioAbsolutePath && fs.existsSync(options.customAudioAbsolutePath)
  );
  const hasMusic = !hasCustomAudio && track.id !== "none" && track.baseFreq > 0;
  const hasAnyAudio = hasCustomAudio || hasMusic;
  const fontPath = findSystemFont();

  options.onProgress?.(15, "Préparation de l’image produit et du canevas vidéo...");

  // Build clean layered video filter:
  // 1) Blurred dark full-bleed background so any aspect ratio looks premium
  // 2) Full uncropped product image centered with subtle smooth Ken Burns zoom
  const overlayParts: string[] = [
    `drawbox=x=0:y=0:w=${width}:h=16:color=${accentColor}@0.95:t=fill`,
    `drawbox=x=0:y=${height - 16}:w=${width}:h=16:color=${accentColor}@0.95:t=fill`,
  ];

  if (fontPath) {
    const escapedFont = fontPath.replace(/\\/g, "/").replace(/:/g, "\\:");
    if (options.productTitle?.trim()) {
      const titleSafe = escapeDrawtext(options.productTitle.trim());
      overlayParts.push(
        `drawbox=x=56:y=68:w=${width - 112}:h=98:color=0x0b0f19@0.78:t=fill`,
        `drawbox=x=56:y=68:w=10:h=98:color=${accentColor}@1:t=fill`,
        `drawtext=fontfile='${escapedFont}':text='${titleSafe}':fontcolor=white:fontsize=${Math.round(
          Math.min(width, height) * 0.036
        )}:x=88:y=100`
      );
    }

    if (options.priceText?.trim()) {
      const priceSafe = escapeDrawtext(options.priceText.trim());
      const badgeW = Math.min(460, width - 140);
      const badgeY = height - 210;
      overlayParts.push(
        `drawbox=x=${Math.round((width - badgeW) / 2)}:y=${badgeY}:w=${badgeW}:h=88:color=${accentColor}@0.94:t=fill`,
        `drawtext=fontfile='${escapedFont}':text='${priceSafe}':fontcolor=white:fontsize=${Math.round(
          Math.min(width, height) * 0.042
        )}:x=(w-text_w)/2:y=${badgeY + 22}`
      );
    }

    if (options.watermark) {
      overlayParts.push(
        `drawtext=fontfile='${escapedFont}':text='AdVision AI':fontcolor=white@0.72:fontsize=${Math.round(
          Math.min(width, height) * 0.025
        )}:x=w-text_w-40:y=h-70`
      );
    }
  }

  const filterComplex = [
    `[0:v]split=2[bgsrc][fgsrc]`,
    `[bgsrc]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},boxblur=24:4,eq=brightness=-0.18:saturation=1.15[bg]`,
    `[fgsrc]scale=${width - 48}:${height - 48}:force_original_aspect_ratio=decrease[fg]`,
    `[bg][fg]overlay=(W-w)/2:(H-h)/2,format=yuv420p,${overlayParts.join(",")}[vout]`,
  ].join(";");

  const args: string[] = [
    "-y",
    "-loop",
    "1",
    "-t",
    String(options.durationSeconds),
    "-i",
    options.imageAbsolutePath,
  ];

  if (hasCustomAudio && options.customAudioAbsolutePath) {
    args.push("-i", options.customAudioAbsolutePath);
  } else if (hasMusic) {
    // Audible, commercial-safe synthesized rhythmic chord + soft kick pulse
    const f1 = track.baseFreq;
    const f2 = (f1 * 1.25).toFixed(2);
    const f3 = (f1 * 1.5).toFixed(2);
    const beatHz = ((track.bpm || 116) / 60).toFixed(3);
    const fadeOutStart = Math.max(0.5, options.durationSeconds - 1.2).toFixed(2);
    const expr =
      `0.34*sin(2*PI*${f1}*t)*(0.55+0.45*sin(2*PI*${beatHz}*t))` +
      `+0.24*sin(2*PI*${f2}*t)*(0.6+0.4*cos(2*PI*0.5*${beatHz}*t))` +
      `+0.20*sin(2*PI*${f3}*t)` +
      `+0.18*sin(2*PI*65*t)*exp(-6*mod(t,0.5))`;
    args.push(
      "-f",
      "lavfi",
      "-t",
      String(options.durationSeconds),
      "-i",
      `aevalsrc='${expr}':s=44100:c=stereo,afade=t=in:st=0:d=0.4,afade=t=out:st=${fadeOutStart}:d=1.1`
    );
  }

  args.push(
    "-filter_complex",
    filterComplex,
    "-map",
    "[vout]"
  );

  if (hasAnyAudio) {
    args.push("-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2");
  }

  args.push(
    "-r",
    String(fps),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "24",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "-shortest",
    "-t",
    String(options.durationSeconds),
    options.outputAbsolutePath
  );

  options.onProgress?.(40, "Encodage vidéo MP4 (H.264 + Audio AAC) en cours...");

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
            `Échec du rendu FFmpeg (code ${code}). ${stderr.slice(-400).trim()}`
          )
        );
      }
    });
  });

  return { durationSeconds: options.durationSeconds, width, height, hasAudio: hasAnyAudio };
}
