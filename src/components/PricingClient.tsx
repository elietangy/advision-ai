"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Info, Smartphone, Coins } from "lucide-react";
import type { PlanDefinition } from "@/lib/plans";
import type { PlanId } from "@/lib/types";

interface CreditPackUI {
  id: string;
  label: string;
  amountXof: number;
  credits: number;
}

interface Props {
  plans: PlanDefinition[];
  creditPacks: CreditPackUI[];
  currentPlan: PlanId | null;
  hasFedaPay: boolean;
  hasStripe: boolean;
  isLoggedIn: boolean;
}

export function PricingClient({
  plans,
  creditPacks,
  currentPlan,
  hasFedaPay,
  isLoggedIn,
}: Props) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function payWithFedaPay(offerId: string) {
    if (!isLoggedIn) {
      window.location.href = "/auth?mode=register";
      return;
    }

    setLoadingId(offerId);
    setMessage(null);
    try {
      const res = await fetch("/api/billing/fedapay/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Impossible de démarrer le paiement FedaPay.");
        setLoadingId(null);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setMessage("Erreur réseau lors de la connexion à FedaPay.");
      setLoadingId(null);
    }
  }

  return (
    <div className="space-y-12">
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
        <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
        <div>
          <p className="font-semibold text-white">
            Paiement adapté au Bénin & à l’Afrique de l’Ouest (FedaPay)
          </p>
          <p className="mt-0.5 text-emerald-200/90">
            Payez par <strong>MTN MoMo, Moov Money, Celtiis</strong> ou{" "}
            <strong>carte Visa / Mastercard</strong> en FCFA.
            {!hasFedaPay && (
              <>
                {" "}
                <span className="text-amber-200">
                  (En attente de votre clé <code>FEDAPAY_SECRET_KEY</code>.)
                </span>
              </>
            )}
          </p>
        </div>
      </div>

      {message && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Pay-per-video credit packs */}
      <div>
        <h2 className="mb-4 flex items-center gap-2 text-2xl font-bold text-white">
          <Coins className="h-6 w-6 text-violet-400" />
          Packs de crédits à la vidéo (sans abonnement)
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          {creditPacks.map((pack) => (
            <div
              key={pack.id}
              className="glass-card flex flex-col justify-between rounded-3xl border-violet-500/30 p-7 sm:flex-row sm:items-center"
            >
              <div>
                <h3 className="text-xl font-bold text-white">{pack.label}</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Paiement unique • Crédits valables sans expiration
                </p>
                <p className="mt-3 text-3xl font-extrabold text-white">
                  {pack.amountXof.toLocaleString("fr-FR")} <span className="text-base font-semibold text-violet-300">FCFA</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => payWithFedaPay(pack.id)}
                disabled={loadingId === pack.id}
                className="btn-primary mt-5 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold sm:mt-0"
              >
                {loadingId === pack.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Acheter via FedaPay"
                )}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly plans */}
      <div>
        <h2 className="mb-4 text-2xl font-bold text-white">Abonnements mensuels</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = currentPlan === plan.id;
            const xofPrice = plan.id === "pro" ? 19000 : plan.id === "business" ? 49000 : 0;
            return (
              <div
                key={plan.id}
                className={`glass-card flex flex-col rounded-3xl p-8 ${
                  plan.highlighted ? "border-violet-500/60 shadow-xl shadow-violet-900/25" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-2xl font-bold text-white">{plan.name}</h3>
                  {isCurrent ? (
                    <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
                      Actuel
                    </span>
                  ) : plan.highlighted ? (
                    <span className="rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-300">
                      Populaire
                    </span>
                  ) : null}
                </div>

                <p className="mt-2 text-sm text-slate-400">{plan.tagline}</p>
                <div className="mt-6 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white">
                    {xofPrice === 0 ? "0 FCFA" : `${xofPrice.toLocaleString("fr-FR")} FCFA`}
                  </span>
                  <span className="text-sm text-slate-400">/ mois</span>
                </div>

                <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-200">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() =>
                    plan.id === "free"
                      ? (window.location.href = isLoggedIn ? "/dashboard" : "/auth?mode=register")
                      : payWithFedaPay(plan.id)
                  }
                  disabled={isCurrent || loadingId === plan.id}
                  className={`mt-8 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold transition ${
                    isCurrent
                      ? "border border-slate-700 bg-slate-900 text-slate-500 cursor-default"
                      : plan.highlighted
                      ? "btn-primary"
                      : "border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
                  }`}
                >
                  {loadingId === plan.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isCurrent ? (
                    "Offre active"
                  ) : plan.id === "free" ? (
                    "Commencer gratuitement"
                  ) : (
                    `Choisir ${plan.name} (FedaPay)`
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
