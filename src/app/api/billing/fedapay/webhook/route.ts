import { NextRequest, NextResponse } from "next/server";
import { dbGet, dbRun, newId, nowIso } from "@/lib/db";
import { grantCredits } from "@/lib/credits";
import { FEDAPAY_OFFERS, fetchFedaPayTransaction } from "@/lib/fedapay";

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json()) as {
      entity?: { id?: number | string };
      object?: { id?: number | string };
      name?: string;
    };

    const txId = payload.entity?.id ?? payload.object?.id;
    if (!txId) {
      return NextResponse.json({ error: "ID transaction manquant." }, { status: 400 });
    }

    const eventKey = `fedapay:${txId}`;
    const already = await dbGet<{ id: string }>(
      `SELECT id FROM billing_events WHERE stripe_event_id = ?`,
      [eventKey]
    );
    if (already) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    // Re-verify transaction directly with FedaPay API (never trust webhook body blindly!)
    const tx = await fetchFedaPayTransaction(String(txId));
    if (!tx) {
      return NextResponse.json({ error: "Transaction introuvable chez FedaPay." }, { status: 404 });
    }

    const status = String(tx.status || "").toLowerCase();
    if (status !== "approved") {
      return NextResponse.json({ received: true, status });
    }

    const meta = (tx.custom_metadata || {}) as Record<string, unknown>;
    const userId = String(meta.user_id || "");
    const offerId = String(meta.offer_id || "");
    const offer = FEDAPAY_OFFERS[offerId];

    if (userId && offer) {
      if (offer.planId) {
        await dbRun(
          `UPDATE users SET plan = ?, subscription_status = 'active', updated_at = ? WHERE id = ?`,
          [offer.planId, nowIso(), userId]
        );
      }

      await grantCredits({
        userId,
        amount: offer.credits,
        reason: `Paiement FedaPay — ${offer.label}`,
        idempotencyKey: eventKey,
      });

      await dbRun(
        `INSERT INTO billing_events (id, stripe_event_id, type, payload_json, processed_at)
         VALUES (?, ?, ?, ?, ?)`,
        [newId("evt"), eventKey, `fedapay.${status}`, JSON.stringify(tx), nowIso()]
      );
    }

    return NextResponse.json({ received: true, credited: Boolean(userId && offer) });
  } catch (err) {
    console.error("FEDAPAY WEBHOOK ERROR:", err);
    return NextResponse.json({ error: "Erreur webhook FedaPay." }, { status: 500 });
  }
}
