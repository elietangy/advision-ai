/**
 * Official Digen AI Developer OpenAPI Adapter (UGC character image-to-video).
 * Base endpoint: https://api.digen.ai/v2/gateway/agent/openapi/v1
 * Auth: Bearer DIGEN_API_KEY (digen_xxx generated in Digen account settings).
 * Inherits the user's active Digen subscription credits (e.g. $4.99/mo Ultra).
 */

export const DIGEN_API_BASE = "https://api.digen.ai/v2/gateway/agent/openapi/v1";

export const UGC_CHARACTER_PRESETS = [
  { id: "young-african-woman", label: "Jeune créatrice africaine (naturelle & souriante)" },
  { id: "young-african-man", label: "Jeune entrepreneur africain (dynamique & pro)" },
  { id: "creator-woman-studio", label: "Créatrice TikTok studio (moderne & expressive)" },
  { id: "creator-man-casual", label: "Créateur décontracté (style avis client UGC)" },
] as const;

export const UGC_ACTION_PRESETS = [
  { id: "hold-and-present", label: "Tient le produit face caméra et le présente" },
  { id: "unboxing", label: "Ouvre / déballe le produit avec enthousiasme" },
  { id: "demo-closeup", label: "Montre les détails du produit en gros plan" },
  { id: "talking-head", label: "Parle naturellement à la caméra avec le produit en main" },
] as const;

export const UGC_SETTING_PRESETS = [
  { id: "modern-desk", label: "Bureau moderne lumineux" },
  { id: "boutique", label: "Boutique / salon élégant" },
  { id: "cozy-home", label: "Intérieur chaleureux (style maison UGC)" },
  { id: "urban-daylight", label: "Extérieur urbain ensoleillé" },
] as const;

export function getDigenConfig() {
  const apiKey = process.env.DIGEN_API_KEY?.trim() || "";
  return {
    configured: Boolean(apiKey),
    apiKey,
    baseUrl: DIGEN_API_BASE,
  };
}

export function buildUgcPrompt(params: {
  productName: string;
  characterId: string;
  actionId: string;
  settingId: string;
  aspectRatio: string;
}): string {
  const character =
    UGC_CHARACTER_PRESETS.find((c) => c.id === params.characterId)?.label ??
    UGC_CHARACTER_PRESETS[0].label;
  const action =
    UGC_ACTION_PRESETS.find((a) => a.id === params.actionId)?.label ??
    UGC_ACTION_PRESETS[0].label;
  const setting =
    UGC_SETTING_PRESETS.find((s) => s.id === params.settingId)?.label ??
    UGC_SETTING_PRESETS[0].label;

  return `Realistic vertical ${params.aspectRatio} TikTok UGC commercial video. Subject: ${character}. Action: ${action}, clearly displaying the exact product "${params.productName}" from the reference photo without altering its logo or text. Setting: ${setting}. Natural handheld smartphone camera motion, authentic daylight, crisp focus on the product, high engagement e-commerce ad aesthetic.`;
}
