import type { PlanId } from "./types";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  priceMonthlyEur: number;
  monthlyCredits: number;
  scriptsPerMonth: number | null; // null = illimité
  maxBrands: number;
  maxTeamMembers: number;
  watermark: boolean;
  batchGeneration: boolean;
  features: string[];
  highlighted?: boolean;
  stripePriceEnvKey?: string;
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Gratuit",
    tagline: "Pour découvrir AdVision AI et tester vos premiers scripts.",
    priceMonthlyEur: 0,
    monthlyCredits: 20,
    scriptsPerMonth: 5,
    maxBrands: 1,
    maxTeamMembers: 1,
    watermark: true,
    batchGeneration: false,
    features: [
      "5 scripts publicitaires / mois",
      "20 crédits offerts à l’inscription",
      "Analyse photo produit (mode démo ou IA)",
      "Rendu vidéo local animé avec filigrane",
      "Bibliothèque jusqu’à 10 projets",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "Pour les e-commerçants et créateurs réguliers.",
    priceMonthlyEur: 29,
    monthlyCredits: 150,
    scriptsPerMonth: 60,
    maxBrands: 3,
    maxTeamMembers: 1,
    watermark: false,
    batchGeneration: false,
    highlighted: true,
    stripePriceEnvKey: "STRIPE_PRICE_PRO_MONTHLY",
    features: [
      "60 scripts publicitaires / mois",
      "150 crédits vidéo / mois",
      "Export MP4 HD sans filigrane",
      "Bibliothèque de projets illimitée",
      "Personnalisation complète de marque (logo & couleurs)",
      "Formats 9:16, 1:1 et 16:9",
    ],
  },
  business: {
    id: "business",
    name: "Business",
    tagline: "Pour les équipes marketing, marques et agences.",
    priceMonthlyEur: 79,
    monthlyCredits: 500,
    scriptsPerMonth: null,
    maxBrands: 15,
    maxTeamMembers: 10,
    watermark: false,
    batchGeneration: true,
    stripePriceEnvKey: "STRIPE_PRICE_BUSINESS_MONTHLY",
    features: [
      "Scripts publicitaires illimités",
      "500 crédits vidéo / mois",
      "Jusqu’à 15 marques & 10 membres d’équipe",
      "Génération en lot (batch)",
      "Quotas prioritaires et support agence",
      "Export MP4 HD sans filigrane",
    ],
  },
};

export const CREDIT_COSTS = {
  analyze: 1,
  script: 2,
  localVideo: 5,
  externalVideoAI: 25,
} as const;

export const AD_STYLES = [
  { id: "dynamique", label: "Dynamique", desc: "Rythme rapide, cuts énergiques, idéal TikTok" },
  { id: "premium", label: "Premium", desc: "Élégant, posé, mise en valeur haut de gamme" },
  { id: "ugc", label: "UGC", desc: "Authentique, façon avis client face caméra" },
  { id: "demonstration", label: "Démonstration", desc: "Focus bénéfices, usage concret du produit" },
  { id: "minimaliste", label: "Minimaliste", desc: "Épuré, typographie nette, message direct" },
  { id: "naturel", label: "Naturel", desc: "Ton chaleureux, quotidien et rassurant" },
] as const;

export const MUSIC_TRACKS = [
  {
    id: "upbeat-pulse",
    label: "Énergie Pop (Synthé libre de droits)",
    mood: "Dynamique",
    license: "Générée localement — Usage commercial autorisé",
    bpm: 122,
    baseFreq: 220,
  },
  {
    id: "luxury-ambient",
    label: "Ambient Luxe (Accord chaud)",
    mood: "Premium",
    license: "Générée localement — Usage commercial autorisé",
    bpm: 88,
    baseFreq: 174.61,
  },
  {
    id: "clean-corporate",
    label: "Clair & Moderne (Pulse doux)",
    mood: "Minimaliste",
    license: "Générée localement — Usage commercial autorisé",
    bpm: 105,
    baseFreq: 196,
  },
  {
    id: "natural-acoustic",
    label: "Douceur Naturelle (Harmoniques chaudes)",
    mood: "Naturel",
    license: "Générée localement — Usage commercial autorisé",
    bpm: 94,
    baseFreq: 164.81,
  },
  {
    id: "none",
    label: "Sans musique",
    mood: "Silence",
    license: "Aucune piste audio",
    bpm: 0,
    baseFreq: 0,
  },
] as const;
