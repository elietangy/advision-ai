import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { dbAll, dbGet, dbRun, newId, nowIso } from "@/lib/db";
import { PLANS } from "@/lib/plans";

const brandSchema = z.object({
  name: z.string().min(2).max(100),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#7C3AED"),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#3B82F6"),
  defaultLanguage: z.enum(["fr", "en"]).default("fr"),
  defaultTone: z
    .enum(["premium", "dynamique", "naturel", "minimaliste", "demonstration", "ugc"])
    .default("dynamique"),
  websiteUrl: z.string().max(300).optional().nullable(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  const rows = await dbAll<{
    id: string;
    name: string;
    logo_url: string | null;
    primary_color: string;
    secondary_color: string;
    default_language: "fr" | "en";
    default_tone: string;
    website_url: string | null;
    is_default: number | boolean;
    created_at: string;
  }>(
    `SELECT id, name, logo_url, primary_color, secondary_color, default_language, default_tone, website_url, is_default, created_at
     FROM brands WHERE user_id = ? ORDER BY is_default DESC, created_at DESC`,
    [user.id]
  );

  return NextResponse.json({
    brands: rows.map((r) => ({
      id: r.id,
      name: r.name,
      logoUrl: r.logo_url,
      primaryColor: r.primary_color,
      secondaryColor: r.secondary_color,
      defaultLanguage: r.default_language,
      defaultTone: r.default_tone,
      websiteUrl: r.website_url,
      isDefault: Boolean(r.is_default),
      createdAt:
        typeof r.created_at === "string"
          ? r.created_at
          : new Date(r.created_at).toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const countRow = await dbGet<{ cnt: number | string }>(
    `SELECT COUNT(*) as cnt FROM brands WHERE user_id = ?`,
    [user.id]
  );
  const count = Number(countRow?.cnt ?? 0);
  const maxBrands = PLANS[user.plan].maxBrands;
  if (count >= maxBrands) {
    return NextResponse.json(
      {
        error: `Limite de marques atteinte (${maxBrands} sur l’offre ${PLANS[user.plan].name}).`,
      },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = brandSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Données de marque invalides." },
      { status: 400 }
    );
  }

  const id = newId("brd");
  const ts = nowIso();
  const d = parsed.data;
  await dbRun(
    `INSERT INTO brands (id, user_id, name, primary_color, secondary_color, default_language, default_tone, website_url, is_default, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      user.id,
      d.name,
      d.primaryColor,
      d.secondaryColor,
      d.defaultLanguage,
      d.defaultTone,
      d.websiteUrl || null,
      count === 0,
      ts,
      ts,
    ]
  );

  return NextResponse.json(
    {
      brand: {
        id,
        name: d.name,
        logoUrl: null,
        primaryColor: d.primaryColor,
        secondaryColor: d.secondaryColor,
        defaultLanguage: d.defaultLanguage,
        defaultTone: d.defaultTone,
        websiteUrl: d.websiteUrl || null,
        isDefault: count === 0,
        createdAt: ts,
      },
    },
    { status: 201 }
  );
}
