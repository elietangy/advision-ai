import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, newId, nowIso } from "@/lib/db";
import {
  createSession,
  hashPassword,
  mapUserRow,
  setSessionCookie,
} from "@/lib/auth";
import { grantCredits } from "@/lib/credits";
import { PLANS } from "@/lib/plans";

const registerSchema = z.object({
  email: z.string().email("Adresse e-mail invalide."),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
    .max(128),
  fullName: z.string().min(2, "Veuillez renseigner votre nom.").max(100),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const fullName = parsed.data.fullName.trim();
    const db = getDb();

    const existing = db
      .prepare(`SELECT id FROM users WHERE email = ?`)
      .get(email) as { id: string } | undefined;
    if (existing) {
      return NextResponse.json(
        { error: "Un compte existe déjà avec cette adresse e-mail." },
        { status: 409 }
      );
    }

    const userId = newId("usr");
    const ts = nowIso();
    const passwordHash = hashPassword(parsed.data.password);
    const initialCredits = PLANS.free.monthlyCredits;

    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, role, plan, credits_balance, subscription_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'user', 'free', 0, 'inactive', ?, ?)`
    ).run(userId, email, passwordHash, fullName, ts, ts);

    grantCredits({
      userId,
      amount: initialCredits,
      reason: "Crédits de bienvenue (offre Gratuit)",
      idempotencyKey: `welcome:${userId}`,
    });

    // Create default brand profile
    db.prepare(
      `INSERT INTO brands (id, user_id, name, primary_color, secondary_color, default_language, default_tone, is_default, created_at, updated_at)
       VALUES (?, ?, ?, '#7C3AED', '#3B82F6', 'fr', 'dynamique', 1, ?, ?)`
    ).run(newId("brd"), userId, `Boutique de ${fullName.split(" ")[0]}`, ts, ts);

    const session = createSession(userId);
    await setSessionCookie(session.token, session.expiresAt);

    const userRow = db
      .prepare(
        `SELECT id, email, full_name, role, plan, credits_balance, subscription_status, created_at FROM users WHERE id = ?`
      )
      .get(userId) as {
      id: string;
      email: string;
      full_name: string;
      role: string;
      plan: "free" | "pro" | "business";
      credits_balance: number;
      subscription_status: string;
      created_at: string;
    };

    return NextResponse.json({ user: mapUserRow(userRow) }, { status: 201 });
  } catch (err) {
    console.error("REGISTER ERROR:", err);
    return NextResponse.json(
      { error: "Erreur lors de la création du compte." },
      { status: 500 }
    );
  }
}
