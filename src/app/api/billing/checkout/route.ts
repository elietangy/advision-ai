import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { PLANS } from "@/lib/plans";

const checkoutSchema = z.object({
  planId: z.enum(["pro", "business"]),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeSecret) {
    return NextResponse.json(
      {
        error:
          "Stripe n’est pas encore configuré sur cet environnement. Ajoutez STRIPE_SECRET_KEY (mode test sk_test_...) et les IDs de prix dans .env.local pour activer le paiement test. Aucun paiement n’a été effectué.",
        configured: false,
      },
      { status: 503 }
    );
  }

  const body = await req.json();
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
  }

  const plan = PLANS[parsed.data.planId];
  const priceId = plan.stripePriceEnvKey
    ? process.env[plan.stripePriceEnvKey]?.trim()
    : undefined;

  if (!priceId) {
    return NextResponse.json(
      {
        error: `ID de prix Stripe manquant (${plan.stripePriceEnvKey}). Configurez-le dans vos variables d’environnement.`,
        configured: false,
      },
      { status: 503 }
    );
  }

  try {
    const stripe = new Stripe(stripeSecret);
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: user.email,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl}/pricing?checkout=success`,
      cancel_url: `${appUrl}/pricing?checkout=cancelled`,
      metadata: {
        userId: user.id,
        planId: plan.id,
      },
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la création de la session Stripe.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
