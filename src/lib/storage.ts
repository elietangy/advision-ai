import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ensureAppDirs, LOGOS_DIR, UPLOADS_DIR, VIDEOS_DIR } from "./config";

const ALLOWED_IMAGE_MIMES = new Map<string, string>([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateImageMagicBytes(buffer: Buffer, mime: string): boolean {
  if (buffer.length < 12) return false;
  if (mime === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mime === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function saveUploadedImage(
  buffer: Buffer,
  mime: string,
  subdir: "uploads" | "logos" = "uploads"
): { filename: string; relativePath: string; absolutePath: string } {
  ensureAppDirs();
  const ext = ALLOWED_IMAGE_MIMES.get(mime);
  if (!ext) {
    throw new Error("Format d’image non supporté. Utilisez JPEG, PNG ou WebP.");
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error("L’image dépasse la taille maximale autorisée (10 Mo).");
  }
  if (!validateImageMagicBytes(buffer, mime)) {
    throw new Error("Le fichier ne correspond pas à une image valide.");
  }

  const filename = `${crypto.randomUUID()}${ext}`;
  const baseDir = subdir === "logos" ? LOGOS_DIR : UPLOADS_DIR;
  const absolutePath = path.join(baseDir, filename);
  fs.writeFileSync(absolutePath, buffer);
  return {
    filename,
    relativePath: `${subdir}/${filename}`,
    absolutePath,
  };
}

export function resolveSafeStoragePath(relativePath: string): string | null {
  ensureAppDirs();
  const normalized = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const parts = normalized.split(path.sep);
  const bucket = parts[0];
  const file = parts.slice(1).join(path.sep);
  if (!file || file.includes("..")) return null;

  let baseDir: string | null = null;
  if (bucket === "uploads") baseDir = UPLOADS_DIR;
  else if (bucket === "videos") baseDir = VIDEOS_DIR;
  else if (bucket === "logos") baseDir = LOGOS_DIR;
  if (!baseDir) return null;

  const candidate = path.resolve(baseDir, file);
  if (!candidate.startsWith(path.resolve(baseDir))) return null;
  return candidate;
}

export function deleteStorageFile(relativePath: string | null | undefined) {
  if (!relativePath) return;
  const abs = resolveSafeStoragePath(relativePath);
  if (abs && fs.existsSync(abs)) {
    try {
      fs.unlinkSync(abs);
    } catch {
      // ignore cleanup failures
    }
  }
}

export function getVideoFilePath(projectId: string): {
  filename: string;
  relativePath: string;
  absolutePath: string;
} {
  ensureAppDirs();
  const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, "");
  const filename = `${safeId}-${Date.now()}.mp4`;
  return {
    filename,
    relativePath: `videos/${filename}`,
    absolutePath: path.join(VIDEOS_DIR, filename),
  };
}
