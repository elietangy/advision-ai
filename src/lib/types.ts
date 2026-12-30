export type PlanId = "free" | "pro" | "business";
export type AdStyle =
  | "premium"
  | "dynamique"
  | "naturel"
  | "minimaliste"
  | "demonstration"
  | "ugc";
export type AspectRatio = "9:16" | "1:1" | "16:9";
export type LanguageCode = "fr" | "en";
export type VoiceGender = "female" | "male";
export type DurationSeconds = 10 | 15 | 30 | 60;
export type ProjectStatus =
  | "uploaded"
  | "analyzing"
  | "analyzed"
  | "script_ready"
  | "preparing_scenes"
  | "rendering"
  | "completed"
  | "failed"
  | "cancelled";

export type GenerationMode =
  | "demo"
  | "ai_script"
  | "local_ffmpeg"
  | "external_video_ai";

export interface ProductAnalysis {
  productName: string;
  category: string;
  visibleFeatures: string[];
  assumedFeatures: string[]; // Explicitly marked as hypotheses to verify
  targetAudience: string;
  adAngles: string[];
  videoIdeas: Array<{
    title: string;
    hook: string;
    concept: string;
    recommendedStyle: AdStyle;
  }>;
  confidenceNote: string;
  provider: "gemini" | "openai" | "demo";
  isDemo: boolean;
}

export interface ScriptScene {
  sceneNumber: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  label: string;
  visualDirection: string;
  voiceOver: string;
  onScreenText: string;
  cameraMovement: string;
  visualPrompt: string;
}

export interface AdScript {
  title: string;
  hook: string;
  durationSeconds: DurationSeconds;
  style: AdStyle;
  language: LanguageCode;
  scenes: ScriptScene[];
  cta: string;
  caption: string;
  hashtags: string[];
  musicRecommendation: string;
  provider: "gemini" | "openai" | "demo";
  isDemo: boolean;
  generatedAt: string;
}

export interface JobStepLog {
  step: string;
  status: "pending" | "active" | "done" | "error";
  timestamp: string;
  message?: string;
}

export interface ProjectDTO {
  id: string;
  userId: string;
  brandId: string | null;
  title: string;
  status: ProjectStatus;
  imageUrl: string | null;
  imageOriginalName: string | null;
  productName: string | null;
  category: string | null;
  visibleFeatures: string[];
  assumedFeatures: string[];
  targetAudience: string | null;
  adAngles: string[];
  videoIdeas: ProductAnalysis["videoIdeas"];
  userPrice: string | null;
  userBrand: string | null;
  userBenefits: string | null;
  userSalesUrl: string | null;
  durationSeconds: DurationSeconds;
  style: AdStyle;
  language: LanguageCode;
  voiceGender: VoiceGender;
  musicTrack: string;
  aspectRatio: AspectRatio;
  brandColor: string;
  generationMode: GenerationMode;
  analysisConfidence: string | null;
  script: AdScript | null;
  videoUrl: string | null;
  customAudioUrl: string | null;
  videoWatermark: boolean;
  errorMessage: string | null;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserDTO {
  id: string;
  email: string;
  fullName: string;
  role: string;
  plan: PlanId;
  creditsBalance: number;
  subscriptionStatus: string;
  createdAt: string;
}

export interface BrandDTO {
  id: string;
  name: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  defaultLanguage: LanguageCode;
  defaultTone: AdStyle;
  websiteUrl: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface ProviderCapabilities {
  hasVisionAI: boolean;
  visionProvider: "gemini" | "openai" | "demo";
  hasScriptAI: boolean;
  scriptProvider: "gemini" | "openai" | "demo";
  hasExternalVideoAI: boolean;
  videoProvider: "runway" | "kling" | "local_ffmpeg";
  hasTTS: boolean;
  ttsProvider: "elevenlabs" | "openai" | "gemini" | "none";
  hasFFmpeg: boolean;
  hasStripe: boolean;
  hasS3: boolean;
  hasPostgres: boolean;
}
