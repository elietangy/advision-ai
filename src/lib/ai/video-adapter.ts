/**
 * Interchangeable external Video AI Provider adapter (Runway / Kling).
 * Strictly honest: never fakes a paid external AI video generation when keys are absent.
 */

export interface ExternalVideoRequest {
  imagePath: string;
  prompt: string;
  durationSeconds: number;
  aspectRatio: "9:16" | "1:1" | "16:9";
}

export interface ExternalVideoProvider {
  name: "runway" | "kling";
  isConfigured(): boolean;
  submitGeneration(req: ExternalVideoRequest): Promise<{ providerJobId: string }>;
}

export function getActiveExternalVideoProvider(): ExternalVideoProvider | null {
  const provider = (process.env.VIDEO_AI_PROVIDER || "none").toLowerCase();

  if (provider === "runway" && process.env.RUNWAY_API_KEY?.trim()) {
    return {
      name: "runway",
      isConfigured: () => true,
      async submitGeneration() {
        throw new Error(
          "L’adaptateur Runway est détecté mais l’exécution asynchrone complète doit être finalisée avec votre compte Runway API actif. Utilisez le moteur de rendu local FFmpeg en attendant."
        );
      },
    };
  }

  if (
    provider === "kling" &&
    process.env.KLING_API_KEY?.trim() &&
    process.env.KLING_API_SECRET?.trim()
  ) {
    return {
      name: "kling",
      isConfigured: () => true,
      async submitGeneration() {
        throw new Error(
          "L’adaptateur Kling est détecté mais l’exécution asynchrone complète doit être finalisée avec votre compte Kling API actif. Utilisez le moteur de rendu local FFmpeg en attendant."
        );
      },
    };
  }

  return null;
}
