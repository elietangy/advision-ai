import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getDb, newId, nowIso } from "@/lib/db";
import { grantCredits } from "@/lib/credits";
import { PLANS } from "@/lib/plans";
import type { PlanId } from "@/lib/types";

export async function POST(req: NextRequest) {
  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripeSecret || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook non configuré." },
      { status: 503 }
    );
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Signature Stripe manquante." }, { status: 400 });
  }

  const payload = await req.text();
  const stripe = new Stripe(stripeSecret);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Signature invalide.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const db = getDb();
  const alreadyProcessed = db
    .prepare(`SELECT id FROM billing_events WHERE stripe_event_id = ?`)
    .get(event.id) as { id: string } | undefined;
  if (alreadyProcessed) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.userId;
    const planId = session.metadata?.planId as PlanId | undefined;
    if (userId && planId && PLANS[planId]) {
      db.prepare(
        `UPDATE users SET plan = ?, stripe_customer_id = ?, stripe_subscription_id = ?, subscription_status = 'active', updated_at = ? WHERE id = ?`
      ).run(
        planId,
        typeof session.customer === "string" ? session.customer : null,
        typeof session.subscription === "string" ? session.subscription : null,
        nowIso(),
        userId
      );
      grantCredits({
        userId,
        amount: PLANS[planId].monthlyCredits,
        reason: `Crédits mensuels — Offre ${PLANS[planId].name}`,
        idempotencyKey: `stripe:${event.id}`,
      });
    }
  }

  db.prepare(
    `INSERT INTO billing_events (id, stripe_event_id, type, payload_json, processed_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(newId("evt"), event.id, event.type, JSON.stringify(event), nowIso());

  return NextResponse.json({ received: true });
}
