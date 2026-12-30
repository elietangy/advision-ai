import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { dbGet, dbRun, isPostgres, nowIso } from "./db";
import { resolveSafeStoragePath, deleteStorageFile } from "./storage";

export async function persistMedia(params: {
  relPath: string;
  userId: string;
  mimeType: string;
  buffer: Buffer;
}) {
  const { relPath, userId, mimeType, buffer } = params;

  if (isPostgres()) {
    await dbRun(
      `INSERT INTO media_files (rel_path, user_id, mime_type, content_bytea, size_bytes, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (rel_path) DO UPDATE SET content_bytea = EXCLUDED.content_bytea, size_bytes = EXCLUDED.size_bytes`,
      [relPath, userId, mimeType, buffer, buffer.length, nowIso()]
    );
    return;
  }

  const abs = resolveSafeStoragePath(relPath);
  if (abs) {
    const dir = path.dirname(abs);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(abs, buffer);
  }
}

export async function loadMedia(params: {
  relPath: string;
  userId: string;
}): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const { relPath, userId } = params;

  if (isPostgres()) {
    const row = await dbGet<{ content_bytea: Buffer | Uint8Array; mime_type: string }>(
      `SELECT content_bytea, mime_type FROM media_files WHERE rel_path = ? AND user_id = ?`,
      [relPath, userId]
    );
    if (!row) return null;
    return {
      buffer: Buffer.from(row.content_bytea),
      mimeType: row.mime_type,
    };
  }

  const abs = resolveSafeStoragePath(relPath);
  if (!abs || !fs.existsSync(abs)) return null;
  const ext = path.extname(abs).toLowerCase();
  const mimeType =
    ext === ".mp4"
      ? "video/mp4"
      : ext === ".png"
      ? "image/png"
      : ext === ".webp"
      ? "image/webp"
      : "image/jpeg";
  return { buffer: fs.readFileSync(abs), mimeType };
}

export async function removeMedia(relPath: string | null | undefined, userId: string) {
  if (!relPath) return;
  if (isPostgres()) {
    await dbRun(`DELETE FROM media_files WHERE rel_path = ? AND user_id = ?`, [
      relPath,
      userId,
    ]);
    return;
  }
  deleteStorageFile(relPath);
}

/**
 * Ensures a media file exists on disk (using /tmp on serverless PG) for FFmpeg or vision analysis.
 */
export async function materializeTempFile(params: {
  relPath: string;
  userId: string;
}): Promise<{ absPath: string; cleanup: () => void } | null> {
  if (!isPostgres()) {
    const abs = resolveSafeStoragePath(params.relPath);
    if (!abs || !fs.existsSync(abs)) return null;
    return { absPath: abs, cleanup: () => {} };
  }

  const media = await loadMedia(params);
  if (!media) return null;
  const ext = path.extname(params.relPath) || ".jpg";
  const tmpPath = path.join(os.tmpdir(), `advision-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  fs.writeFileSync(tmpPath, media.buffer);
  return {
    absPath: tmpPath,
    cleanup: () => {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore
      }
    },
  };
}
