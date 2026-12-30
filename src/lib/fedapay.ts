/**
 * FedaPay REST API helper (Bénin / UEMOA — Mobile Money MTN/Moov + Cartes Visa/Mastercard).
 * Supporte automatiquement le mode Sandbox (sk_sandbox_...) et Live (sk_live_...).
 */

export interface FedaPayOffer {
  id: string;
  label: string;
  amountXof: number;
  credits: number;
  planId?: "pro" | "business";
  type: "pack" | "subscription";
}

export const FEDAPAY_OFFERS: Record<string, FedaPayOffer> = {
  test_100: {
    id: "test_100",
    label: "Test Admin réel (5 crédits)",
    amountXof: 100,
    credits: 5,
    type: "pack",
  },
  pack_25: {
    id: "pack_25",
    label: "Pack 25 crédits (~5 vidéos TikTok)",
    amountXof: 3000,
    credits: 25,
    type: "pack",
  },
  pack_100: {
    id: "pack_100",
    label: "Pack 100 crédits (~20 vidéos TikTok)",
    amountXof: 10000,
    credits: 100,
    type: "pack",
  },
  pro: {
    id: "pro",
    label: "Abonnement Pro (150 crédits / mois)",
    amountXof: 19000,
    credits: 150,
    planId: "pro",
    type: "subscription",
  },
  business: {
    id: "business",
    label: "Abonnement Business (500 crédits / mois)",
    amountXof: 49000,
    credits: 500,
    planId: "business",
    type: "subscription",
  },
};

export function getFedaPayConfig() {
  const secretKey = process.env.FEDAPAY_SECRET_KEY?.trim() || "";
  const envFlag = (process.env.FEDAPAY_ENV || "").toLowerCase();
  const isSandbox =
    envFlag === "sandbox" || secretKey.startsWith("sk_sandbox_");
  const baseUrl = isSandbox
    ? "https://sandbox-api.fedapay.com/v1"
    : "https://api.fedapay.com/v1";
  return {
    configured: Boolean(secretKey),
    secretKey,
    isSandbox,
    baseUrl,
  };
}

export async function createFedaPayTransaction(params: {
  offer: FedaPayOffer;
  customerEmail: string;
  customerName: string;
  userId: string;
  callbackUrl: string;
}): Promise<{ transactionId: number; checkoutUrl: string }> {
  const cfg = getFedaPayConfig();
  if (!cfg.configured) {
    throw new Error(
      "FedaPay n’est pas encore configuré (FEDAPAY_SECRET_KEY manquante)."
    );
  }

  const [firstname, ...rest] = params.customerName.trim().split(/\s+/);
  const lastname = rest.join(" ") || firstname || "Client";

  const createRes = await fetch(`${cfg.baseUrl}/transactions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      description: `AdVision AI — ${params.offer.label}`,
      amount: params.offer.amountXof,
      currency: { iso: "XOF" },
      callback_url: params.callbackUrl,
      custom_metadata: {
        user_id: params.userId,
        offer_id: params.offer.id,
        credits: params.offer.credits,
        plan_id: params.offer.planId || "",
      },
      customer: {
        firstname: firstname || "Client",
        lastname,
        email: params.customerEmail,
      },
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Erreur FedaPay (${createRes.status}) : ${errText.slice(0, 180)}`);
  }

  const createData = (await createRes.json()) as {
    "v1/transaction"?: { id: number };
    id?: number;
  };
  const txId = createData["v1/transaction"]?.id ?? createData.id;
  if (!txId) {
    throw new Error("Identifiant de transaction FedaPay manquant.");
  }

  const tokenRes = await fetch(`${cfg.baseUrl}/transactions/${txId}/token`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.secretKey}`,
      "Content-Type": "application/json",
    },
  });

  if (!tokenRes.ok) {
    throw new Error(`Impossible de générer le lien de paiement FedaPay (${tokenRes.status}).`);
  }

  const tokenData = (await tokenRes.json()) as { url?: string };
  if (!tokenData.url) {
    throw new Error("URL de paiement FedaPay absente de la réponse.");
  }

  return { transactionId: txId, checkoutUrl: tokenData.url };
}

export async function fetchFedaPayTransaction(transactionId: string) {
  const cfg = getFedaPayConfig();
  if (!cfg.configured) return null;
  const res = await fetch(`${cfg.baseUrl}/transactions/${transactionId}`, {
    headers: { Authorization: `Bearer ${cfg.secretKey}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    "v1/transaction"?: Record<string, unknown>;
  };
  return data["v1/transaction"] ?? (data as Record<string, unknown>);
}
