import type {
  AdScript,
  AdStyle,
  DurationSeconds,
  LanguageCode,
  ScriptScene,
} from "../types";

export interface ScriptInput {
  productName: string;
  category: string;
  visibleFeatures: string[];
  userBenefits?: string | null;
  userPrice?: string | null;
  userBrand?: string | null;
  userSalesUrl?: string | null;
  targetAudience?: string | null;
  durationSeconds: DurationSeconds;
  style: AdStyle;
  language: LanguageCode;
  customPrompt?: string | null;
}

function getSceneDurations(total: DurationSeconds): number[] {
  if (total === 10) return [3, 4, 3];
  if (total === 15) return [3, 4, 4, 4];
  if (total === 30) return [3, 6, 7, 7, 7];
  return [3, 9, 10, 10, 10, 10, 8]; // 60s
}

function buildDemoScript(input: ScriptInput): AdScript {
  const {
    productName,
    category,
    userBenefits,
    userPrice,
    userBrand,
    userSalesUrl,
    durationSeconds,
    style,
    language,
  } = input;

  const isEn = language === "en";
  const brandLabel = userBrand?.trim() || (isEn ? "our store" : "notre boutique");
  const priceText = userPrice?.trim() ? ` (${userPrice.trim()})` : "";
  const benefitText =
    userBenefits?.trim() ||
    (isEn
      ? "a practical, standout everyday upgrade"
      : "une solution concrète qui attire immédiatement l’attention");
  const ctaLine = userSalesUrl?.trim()
    ? isEn
      ? `Tap the link (${userSalesUrl.trim()}) to get ${productName}${priceText} now.`
      : `Clique sur le lien (${userSalesUrl.trim()}) pour commander ${productName}${priceText}.`
    : isEn
    ? `Order ${productName}${priceText} now — link in bio!`
    : `Commande ${productName}${priceText} dès maintenant — lien en bio !`;

  const hookMapFr: Record<AdStyle, string> = {
    dynamique: `Arrête de scroller ! Tu dois voir ${productName} en action.`,
    premium: `Certains détails changent tout. Voici ${productName}.`,
    ugc: `Honnêtement, je ne pensais pas recommander ${productName} aussi vite…`,
    demonstration: `Regarde comment ${productName} se distingue en 3 secondes.`,
    minimaliste: `Simple. Efficace. Voici ${productName}.`,
    naturel: `Petite découverte du jour que j’avais envie de partager : ${productName}.`,
  };

  const hookMapEn: Record<AdStyle, string> = {
    dynamique: `Stop scrolling! You need to see ${productName} up close.`,
    premium: `Some details change everything. Meet ${productName}.`,
    ugc: `Honestly, I didn’t expect to love ${productName} this much…`,
    demonstration: `Watch what makes ${productName} stand out in 3 seconds.`,
    minimaliste: `Simple. Clean. Meet ${productName}.`,
    naturel: `A quick daily find I had to share: ${productName}.`,
  };

  const hook = isEn ? hookMapEn[style] : hookMapFr[style];
  const durations = getSceneDurations(durationSeconds);
  let cursor = 0;

  const scenes: ScriptScene[] = durations.map((dur, idx) => {
    const startSec = cursor;
    const endSec = cursor + dur;
    cursor = endSec;
    const isFirst = idx === 0;
    const isLast = idx === durations.length - 1;

    if (isFirst) {
      return {
        sceneNumber: idx + 1,
        startSec,
        endSec,
        durationSec: dur,
        label: isEn ? "Hook (0–3s)" : "Accroche (0–3s)",
        visualDirection: isEn
          ? `Close-up hero reveal of ${productName} with bold kinetic title.`
          : `Plan rapproché impactant sur ${productName} avec titre dynamique dès l’image 1.`,
        voiceOver: hook,
        onScreenText: isEn ? `STOP & LOOK 👀` : `ARRÊTE DE SCROLLER 👀`,
        cameraMovement: isEn ? "Fast punch-in zoom" : "Zoom rapide vers l’avant (punch-in)",
        visualPrompt: `Vertical 9:16 commercial product photography video of ${productName}, ${style} lighting, crisp focus, high contrast background, cinematic punch-in motion`,
      };
    }

    if (isLast) {
      return {
        sceneNumber: idx + 1,
        startSec,
        endSec,
        durationSec: dur,
        label: isEn ? "Call to Action" : "Appel à l’action",
        visualDirection: isEn
          ? `Centered packshot of ${productName} with ${brandLabel} logo, price badge${priceText}, and CTA button.`
          : `Packshot centré de ${productName} avec logo ${brandLabel}, badge prix${priceText} et bouton d’action.`,
        voiceOver: ctaLine,
        onScreenText: userPrice?.trim()
          ? `${userPrice.trim()} • ${isEn ? "ORDER NOW" : "COMMANDER"}`
          : isEn
          ? `LINK IN BIO →`
          : `LIEN EN BIO →`,
        cameraMovement: isEn ? "Gentle zoom out to packshot" : "Dézoom fluide vers le packshot final",
        visualPrompt: `Vertical 9:16 studio packshot of ${productName}, clean brand color frame, bold commercial composition, soft shadow, space for call-to-action overlay`,
      };
    }

    const middleLabelsFr = [
      "Présentation visuelle",
      "Bénéfice principal",
      "Preuve & détails",
      "Mise en situation",
      "Récapitulatif rapide",
    ];
    const middleLabelsEn = [
      "Visual showcase",
      "Key benefit",
      "Details & proof",
      "Everyday use case",
      "Quick recap",
    ];

    const middleVoFr = [
      `Découvre ${productName}, pensé pour répondre à un besoin réel dans la catégorie ${category}.`,
      `Son vrai point fort : ${benefitText}.`,
      `Chaque détail est mis en valeur pour une présentation claire et mémorable.`,
      `Parfait à intégrer dès aujourd’hui dans ton quotidien ou à offrir.`,
      `Disponible chez ${brandLabel}${priceText}, avec une offre claire et directe.`,
    ];
    const middleVoEn = [
      `Meet ${productName}, crafted to stand out in the ${category} category.`,
      `Its main advantage: ${benefitText}.`,
      `Every visual detail is highlighted so viewers understand the value instantly.`,
      `Easy to integrate into your daily routine or gift to someone.`,
      `Available now from ${brandLabel}${priceText}.`,
    ];

    const pickIdx = (idx - 1) % 5;
    return {
      sceneNumber: idx + 1,
      startSec,
      endSec,
      durationSec: dur,
      label: isEn ? middleLabelsEn[pickIdx] : middleLabelsFr[pickIdx],
      visualDirection: isEn
        ? `Smooth angle shift showcasing ${productName} in a clean ${style} setting.`
        : `Transition fluide mettant en scène ${productName} dans un univers ${style}.`,
      voiceOver: isEn ? middleVoEn[pickIdx] : middleVoFr[pickIdx],
      onScreenText:
        pickIdx === 1 && userBenefits?.trim()
          ? userBenefits.trim().slice(0, 48)
          : isEn
          ? `✨ ${productName}`
          : `✨ ${productName}`,
      cameraMovement:
        idx % 2 === 0
          ? isEn
            ? "Slow lateral pan right"
            : "Panoramique latéral fluide vers la droite"
          : isEn
          ? "Macro slow push-in"
          : "Travelling avant lent (focus détails)",
      visualPrompt: `Vertical 9:16 commercial b-roll shot of ${productName}, ${style} aesthetic, smooth camera movement, realistic studio lighting, crisp textures`,
    };
  });

  const hashtagsBase = isEn
    ? ["#tiktokmademebuyit", "#productreveal", "#ecommerce", "#reelsads", "#shorts"]
    : ["#pubtiktok", "#decouverteproduit", "#ecommerce", "#bonplan", "#reelsfrance"];
  const tagSlug = productName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 18);
  if (tagSlug.length >= 3) hashtagsBase.unshift(`#${tagSlug}`);

  return {
    title: isEn
      ? `${productName} — ${durationSeconds}s ${style} Ad`
      : `${productName} — Pub ${durationSeconds}s (${style})`,
    hook,
    durationSeconds,
    style,
    language,
    scenes,
    cta: ctaLine,
    caption: isEn
      ? `${hook} Discover ${productName}${priceText} from ${brandLabel}.`
      : `${hook} Découvre ${productName}${priceText} chez ${brandLabel}.`,
    hashtags: hashtagsBase,
    musicRecommendation:
      style === "premium" || style === "minimaliste"
        ? "Ambient Luxe (libre de droits)"
        : "Énergie Pop 122 BPM (libre de droits)",
    provider: "demo",
    isDemo: true,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateAdScript(input: ScriptInput): Promise<AdScript> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (!geminiKey && !openaiKey) {
    return buildDemoScript(input);
  }

  const prompt = `Tu es un directeur de création TikTok Ads & Reels spécialisé en e-commerce.
Rédige un script publicitaire complet en ${input.language === "en" ? "anglais" : "français"} respectant STRICTEMENT les informations confirmées ci-dessous (n'invente aucune caractéristique technique non fournie).

Données produit :
- Nom : ${input.productName}
- Catégorie : ${input.category}
- Caractéristiques visibles : ${input.visibleFeatures.join(", ") || "non précisées"}
- Bénéfices réels (fournis par le vendeur) : ${input.userBenefits || "à rester factuel"}
- Prix : ${input.userPrice || "non précisé"}
- Marque : ${input.userBrand || "non précisée"}
- Lien de vente : ${input.userSalesUrl || "lien en bio"}
- Public cible : ${input.targetAudience || "grand public mobile"}
- Durée totale EXACTE : ${input.durationSeconds} secondes
- Style : ${input.style}${
    input.customPrompt?.trim()
      ? `\n\nCONSIGNES PERSONNALISÉES DU CRÉATEUR (PRIORITÉ ABSOLUE) :\n${input.customPrompt.trim()}`
      : ""
  }

Retourne UNIQUEMENT un objet JSON valide avec la structure :
{
  "title": "...",
  "hook": "Accroche < 3s",
  "cta": "Appel à l'action",
  "caption": "Légende TikTok",
  "hashtags": ["#..."],
  "musicRecommendation": "...",
  "scenes": [
    {
      "sceneNumber": 1,
      "startSec": 0,
      "endSec": 3,
      "durationSec": 3,
      "label": "Accroche",
      "visualDirection": "...",
      "voiceOver": "...",
      "onScreenText": "...",
      "cameraMovement": "...",
      "visualPrompt": "Prompt anglais détaillé pour générateur vidéo IA"
    }
  ]
}`;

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
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: "application/json",
          },
        }),
      });
      if (res.status === 404) {
        lastStatus = 404;
        continue;
      }
      if (!res.ok) {
        throw new Error(`Erreur Gemini Script (${res.status}) sur ${model}. Vérifiez votre clé API.`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) break;
    }

    if (!text) {
      throw new Error(`Erreur Gemini Script (${lastStatus || "vide"}). Aucun modèle disponible.`);
    }
    const parsed = JSON.parse(text) as Partial<AdScript>;
    const fallback = buildDemoScript(input);
    return {
      title: parsed.title || fallback.title,
      hook: parsed.hook || fallback.hook,
      durationSeconds: input.durationSeconds,
      style: input.style,
      language: input.language,
      scenes: Array.isArray(parsed.scenes) && parsed.scenes.length > 0 ? parsed.scenes : fallback.scenes,
      cta: parsed.cta || fallback.cta,
      caption: parsed.caption || fallback.caption,
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : fallback.hashtags,
      musicRecommendation: parsed.musicRecommendation || fallback.musicRecommendation,
      provider: "gemini",
      isDemo: false,
      generatedAt: new Date().toISOString(),
    };
  }

  // OpenAI fallback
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
      temperature: 0.7,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    throw new Error(`Erreur OpenAI Script (${res.status}). Vérifiez votre clé API.`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Réponse vide reçue d’OpenAI.");
  const parsed = JSON.parse(text) as Partial<AdScript>;
  const fallback = buildDemoScript(input);
  return {
    title: parsed.title || fallback.title,
    hook: parsed.hook || fallback.hook,
    durationSeconds: input.durationSeconds,
    style: input.style,
    language: input.language,
    scenes: Array.isArray(parsed.scenes) && parsed.scenes.length > 0 ? parsed.scenes : fallback.scenes,
    cta: parsed.cta || fallback.cta,
    caption: parsed.caption || fallback.caption,
    hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : fallback.hashtags,
    musicRecommendation: parsed.musicRecommendation || fallback.musicRecommendation,
    provider: "openai",
    isDemo: false,
    generatedAt: new Date().toISOString(),
  };
}
