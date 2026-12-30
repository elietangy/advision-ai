import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  createFedaPayTransaction,
  FEDAPAY_OFFERS,
  getFedaPayConfig,
} from "@/lib/fedapay";

const ADMIN_EMAIL = "kouagou7g@gmail.com";

const schema = z.object({
  offerId: z.enum(["test_100", "pack_25", "pack_100", "pro", "business"]),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const cfg = getFedaPayConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "FedaPay n’est pas encore configuré. Ajoutez FEDAPAY_SECRET_KEY (sandbox ou live) dans vos variables d’environnement.",
        configured: false,
      },
      { status: 503 }
    );
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
  }

  if (parsed.data.offerId === "test_100" && user.email.toLowerCase() !== ADMIN_EMAIL) {
    return NextResponse.json({ error: "Offre réservée à l’administrateur." }, { status: 403 });
  }

  const offer = FEDAPAY_OFFERS[parsed.data.offerId];
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://advision-ai-studio.netlify.app";

  try {
    const tx = await createFedaPayTransaction({
      offer,
      customerEmail: user.email,
      customerName: user.fullName,
      userId: user.id,
      callbackUrl: `${appUrl}/pricing?fedapay=callback&offer=${offer.id}`,
    });

    return NextResponse.json({
      url: tx.checkoutUrl,
      transactionId: tx.transactionId,
      mode: cfg.isSandbox ? "sandbox" : "live",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la création du paiement FedaPay.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
