import { dbAll, dbGet } from "./db";
import type {
  AdScript,
  AdStyle,
  AspectRatio,
  DurationSeconds,
  GenerationMode,
  LanguageCode,
  ProductAnalysis,
  ProjectDTO,
  ProjectStatus,
  VoiceGender,
} from "./types";

export interface RawProjectRow {
  id: string;
  user_id: string;
  brand_id: string | null;
  title: string;
  status: ProjectStatus;
  image_path: string | null;
  image_original_name: string | null;
  image_mime: string | null;
  product_name: string | null;
  category: string | null;
  visible_features_json: string | null;
  assumed_features_json: string | null;
  target_audience: string | null;
  ad_angles_json: string | null;
  video_ideas_json: string | null;
  user_price: string | null;
  user_brand: string | null;
  user_benefits: string | null;
  user_sales_url: string | null;
  duration_seconds: number;
  style: AdStyle;
  language: LanguageCode;
  voice_gender: VoiceGender;
  music_track: string;
  aspect_ratio: AspectRatio;
  brand_color: string;
  generation_mode: GenerationMode;
  analysis_confidence: string | null;
  script_json: string | null;
  video_path: string | null;
  custom_audio_path: string | null;
  video_watermark: number | boolean;
  error_message: string | null;
  retry_count: number;
  created_at: string | Date;
  updated_at: string | Date;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapProjectRow(row: RawProjectRow): ProjectDTO {
  return {
    id: row.id,
    userId: row.user_id,
    brandId: row.brand_id,
    title: row.title,
    status: row.status,
    imageUrl: row.image_path ? `/api/media/${row.image_path}` : null,
    imageOriginalName: row.image_original_name,
    productName: row.product_name,
    category: row.category,
    visibleFeatures: safeJsonParse<string[]>(row.visible_features_json, []),
    assumedFeatures: safeJsonParse<string[]>(row.assumed_features_json, []),
    targetAudience: row.target_audience,
    adAngles: safeJsonParse<string[]>(row.ad_angles_json, []),
    videoIdeas: safeJsonParse<ProductAnalysis["videoIdeas"]>(row.video_ideas_json, []),
    userPrice: row.user_price,
    userBrand: row.user_brand,
    userBenefits: row.user_benefits,
    userSalesUrl: row.user_sales_url,
    durationSeconds: ([10, 15, 30, 60].includes(Number(row.duration_seconds))
      ? Number(row.duration_seconds)
      : 15) as DurationSeconds,
    style: row.style,
    language: row.language,
    voiceGender: row.voice_gender,
    musicTrack: row.music_track,
    aspectRatio: row.aspect_ratio,
    brandColor: row.brand_color,
    generationMode: row.generation_mode,
    analysisConfidence: row.analysis_confidence,
    script: safeJsonParse<AdScript | null>(row.script_json, null),
    videoUrl: row.video_path ? `/api/media/${row.video_path}` : null,
    customAudioUrl: row.custom_audio_path ? `/api/media/${row.custom_audio_path}` : null,
    videoWatermark: Boolean(row.video_watermark),
    errorMessage: row.error_message,
    retryCount: Number(row.retry_count ?? 0),
    createdAt:
      typeof row.created_at === "string"
        ? row.created_at
        : new Date(row.created_at).toISOString(),
    updatedAt:
      typeof row.updated_at === "string"
        ? row.updated_at
        : new Date(row.updated_at).toISOString(),
  };
}

export async function getUserProject(
  projectId: string,
  userId: string
): Promise<ProjectDTO | null> {
  const row = await dbGet<RawProjectRow>(
    `SELECT * FROM projects WHERE id = ? AND user_id = ?`,
    [projectId, userId]
  );
  return row ? mapProjectRow(row) : null;
}

export async function getUserProjectRaw(
  projectId: string,
  userId: string
): Promise<RawProjectRow | null> {
  const row = await dbGet<RawProjectRow>(
    `SELECT * FROM projects WHERE id = ? AND user_id = ?`,
    [projectId, userId]
  );
  return row ?? null;
}

export async function listUserProjects(userId: string): Promise<ProjectDTO[]> {
  const rows = await dbAll<RawProjectRow>(
    `SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC`,
    [userId]
  );
  return rows.map(mapProjectRow);
}
