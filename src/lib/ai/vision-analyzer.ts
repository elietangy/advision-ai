import fs from "node:fs";
import type { LanguageCode, ProductAnalysis } from "../types";

const VISION_JSON_INSTRUCTION = `Tu es un expert marketing e-commerce et analyse visuelle produit.
Analyse la photo du produit avec rigueur et honnêteté.
RÈGLE ABSOLUE : ne présente JAMAIS une caractéristique supposée (matériau invisible, certification, efficacité médicale, origine non lisible) comme un fait confirmé.
Sépare strictement "visibleFeatures" (ce qui est directement visible sur l'image) et "assumedFeatures" (hypothèses probables à faire confirmer par le vendeur).
Réponds UNIQUEMENT en JSON valide respectant cette structure exacte :
{
  "productName": "Nom probable du produit",
  "category": "Catégorie principale",
  "visibleFeatures": ["..."],
  "assumedFeatures": ["Hypothèse à vérifier : ..."],
  "targetAudience": "Public cible potentiel",
  "adAngles": ["Angle 1", "Angle 2", "Angle 3"],
  "videoIdeas": [
    {"title": "...", "hook": "...", "concept": "...", "recommendedStyle": "dynamique"}
  ],
  "confidenceNote": "Explication courte de ce qui est visible vs à confirmer."
}`;

function buildDemoAnalysis(
  originalFileName: string,
  language: LanguageCode
): ProductAnalysis {
  const cleaned = originalFileName
    .replace(/\.[a-zA-Z0-9]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\d{4,}/g, "")
    .trim();

  const guessName =
    cleaned.length >= 3
      ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
      : language === "fr"
      ? "Produit mis en avant (à nommer)"
      : "Featured product (to name)";

  if (language === "en") {
    return {
      productName: guessName,
      category: "Consumer goods / E-commerce (to confirm)",
      visibleFeatures: [
        "Product photo uploaded successfully and framed for vertical ad adaptation",
        "Visual contours and dominant colors can be highlighted with motion zoom",
        "Clear focal subject suitable for TikTok, Reels & YouTube Shorts",
      ],
      assumedFeatures: [
        "Hypothesis to verify: exact material, dimensions, or capacity not confirmed by vision AI in demo mode",
        "Hypothesis to verify: target price positioning and unique real-world benefits",
        "Hypothesis to verify: shipping delay, warranty, or certifications",
      ],
      targetAudience:
        "Mobile-first shoppers on TikTok, Instagram Reels & YouTube Shorts interested in practical and visually appealing products (to refine).",
      adAngles: [
        "Problem → Immediate Solution in the first 3 seconds",
        "Visual reveal & close-up on product details",
        "Authentic creator recommendation (UGC angle)",
      ],
      videoIdeas: [
        {
          title: "The 3-second scroll-stopper",
          hook: "Wait—have you seen what this actually changes in your daily routine?",
          concept: "Fast zoom reveal + 3 verified benefits + clear price & CTA.",
          recommendedStyle: "dynamique",
        },
        {
          title: "Minimalist studio showcase",
          hook: "Simple, clean, and built to stand out.",
          concept: "Slow Ken Burns motion with clean captions and premium mood.",
          recommendedStyle: "premium",
        },
        {
          title: "Authentic UGC review format",
          hook: "I almost scrolled past this, and I’m glad I didn’t.",
          concept: "First-person voice-over introducing the product and inviting viewers to click.",
          recommendedStyle: "ugc",
        },
      ],
      confidenceNote:
        "Mode Démo actif : aucune clé d’API IA multimodale (GEMINI_API_KEY ou OPENAI_API_KEY) n’est configurée. Les éléments ci-dessus sont des suggestions de démonstration à corriger et compléter avant publication.",
      provider: "demo",
      isDemo: true,
    };
  }

  return {
    productName: guessName,
    category: "E-commerce / Produit grand public (à confirmer)",
    visibleFeatures: [
      "Photo produit importée et exploitable en cadrage vertical 9:16",
      "Sujet central identifiable pour une mise en scène animée (zoom/panoramique)",
      "Palette visuelle adaptable aux bannières et sous-titres de marque",
    ],
    assumedFeatures: [
      "Hypothèse à vérifier : matière exacte, dimensions et contenance non confirmées sans IA multimodale",
      "Hypothèse à vérifier : bénéfices d’usage réels, garanties et provenance",
      "Hypothèse à vérifier : positionnement prix et stock disponible",
    ],
    targetAudience:
      "Acheteurs mobiles sur TikTok, Instagram Reels et YouTube Shorts sensibles aux démonstrations rapides et claires (à affiner selon votre marché).",
    adAngles: [
      "Accroche problème → solution dès les 3 premières secondes",
      "Révélation visuelle dynamique avec focus sur les détails clés",
      "Recommandation authentique façon créateur UGC",
    ],
    videoIdeas: [
      {
        title: "Révélation rapide 3 secondes",
        hook: "Arrête de scroller : voici ce qui peut vraiment simplifier ton quotidien.",
        concept: "Zoom d’ouverture, 3 bénéfices vérifiés par vos soins, puis prix et appel à l’action.",
        recommendedStyle: "dynamique",
      },
      {
        title: "Mise en avant studio premium",
        hook: "Un design soigné, pensé pour se remarquer dès le premier regard.",
        concept: "Mouvement lent élégant, sous-titres épurés et ambiance sonore douce.",
        recommendedStyle: "premium",
      },
      {
        title: "Format avis client (UGC)",
        hook: "Honnêtement, je ne pensais pas l’adopter aussi vite…",
        concept: "Voix off naturelle présentant le produit avec authenticité et lien en bio.",
        recommendedStyle: "ugc",
      },
    ],
    confidenceNote:
      "Mode Démo actif : aucune clé API IA multimodale (GEMINI_API_KEY ou OPENAI_API_KEY) n’est configurée. Vérifiez et complétez les caractéristiques réelles avant de générer votre publicité.",
    provider: "demo",
    isDemo: true,
  };
}

function normalizeParsedAnalysis(
  raw: Record<string, unknown>,
  provider: "gemini" | "openai"
): ProductAnalysis {
  const toStrArray = (v: unknown) =>
    Array.isArray(v) ? v.map((item) => String(item).trim()).filter(Boolean) : [];

  const videoIdeasRaw = Array.isArray(raw.videoIdeas) ? raw.videoIdeas : [];
  const validStyles = new Set([
    "premium",
    "dynamique",
    "naturel",
    "minimaliste",
    "demonstration",
    "ugc",
  ]);
  const videoIdeas = videoIdeasRaw.slice(0, 5).map((item) => {
    const obj = (item || {}) as Record<string, unknown>;
    const styleStr = String(obj.recommendedStyle || "dynamique");
    return {
      title: String(obj.title || "Idée publicitaire"),
      hook: String(obj.hook || "Découvrez ce produit dès maintenant."),
      concept: String(obj.concept || "Présentation visuelle rapide et CTA clair."),
      recommendedStyle: (validStyles.has(styleStr)
        ? styleStr
        : "dynamique") as ProductAnalysis["videoIdeas"][number]["recommendedStyle"],
    };
  });

  return {
    productName: String(raw.productName || "Produit à nommer"),
    category: String(raw.category || "À préciser"),
    visibleFeatures: toStrArray(raw.visibleFeatures),
    assumedFeatures: toStrArray(raw.assumedFeatures).map((s) =>
      s.toLowerCase().includes("hypothèse") || s.toLowerCase().includes("hypothesis")
        ? s
        : `Hypothèse à vérifier : ${s}`
    ),
    targetAudience: String(raw.targetAudience || "À préciser"),
    adAngles: toStrArray(raw.adAngles),
    videoIdeas:
      videoIdeas.length > 0
        ? videoIdeas
        : buildDemoAnalysis("", "fr").videoIdeas,
    confidenceNote: String(
      raw.confidenceNote ||
        "Analyse générée par IA multimodale. Vérifiez les hypothèses avant publication."
    ),
    provider,
    isDemo: false,
  };
}

export async function analyzeProductImage(params: {
  imageAbsolutePath: string;
  imageMime: string;
  originalFileName: string;
  language: LanguageCode;
}): Promise<ProductAnalysis> {
  const { imageAbsolutePath, imageMime, originalFileName, language } = params;
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (!geminiKey && !openaiKey) {
    return buildDemoAnalysis(originalFileName, language);
  }

  const imageBase64 = fs.readFileSync(imageAbsolutePath).toString("base64");
  const langPrompt =
    language === "en"
      ? "Respond in English."
      : "Réponds impérativement en français.";

  if (geminiKey) {
    const preferred = process.env.GEMINI_MODEL?.trim();
    const candidates = Array.from(
      new Set([preferred, "gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite"].filter(Boolean) as string[])
    );

    let lastStatus = 0;
    let text: string | undefined;

    for (const model of candidates) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: `${VISION_JSON_INSTRUCTION}\n\n${langPrompt}` },
                { inline_data: { mime_type: imageMime, data: imageBase64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
          },
        }),
      });

      if (res.status === 404) {
        lastStatus = 404;
        continue;
      }
      if (!res.ok) {
        throw new Error(`Erreur Gemini Vision (${res.status}) sur ${model}. Vérifiez votre clé API.`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) break;
    }

    if (!text) {
      throw new Error(
        `Erreur Gemini Vision (${lastStatus || "vide"}). Aucun modèle disponible.`
      );
    }
    const parsed = JSON.parse(text) as Record<string, unknown>;
    return normalizeParsedAnalysis(parsed, "gemini");
  }

  // OpenAI Vision fallback
  const openaiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiKey}`,
    },
    body: JSON.stringify({
      model: openaiModel,
      response_format: { type: "json_object" },
      temperature: 0.3,
      messages: [
        { role: "system", content: `${VISION_JSON_INSTRUCTION}\n\n${langPrompt}` },
        {
          role: "user",
          content: [
            { type: "text", text: "Analyse cette photo de produit pour une publicité vidéo courte." },
            {
              type: "image_url",
              image_url: { url: `data:${imageMime};base64,${imageBase64}` },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Erreur OpenAI Vision (${res.status}). Vérifiez votre clé API.`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error("Réponse vide reçue d’OpenAI Vision.");
  }
  const parsed = JSON.parse(text) as Record<string, unknown>;
  return normalizeParsedAnalysis(parsed, "openai");
}
