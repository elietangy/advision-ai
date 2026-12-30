"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Info } from "lucide-react";
import type { PlanDefinition } from "@/lib/plans";
import type { PlanId } from "@/lib/types";

interface Props {
  plans: PlanDefinition[];
  currentPlan: PlanId | null;
  hasStripe: boolean;
  isLoggedIn: boolean;
}

export function PricingClient({ plans, currentPlan, hasStripe, isLoggedIn }: Props) {
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleCheckout(planId: PlanId) {
    if (planId === "free") {
      window.location.href = isLoggedIn ? "/dashboard" : "/auth?mode=register";
      return;
    }
    if (!isLoggedIn) {
      window.location.href = "/auth?mode=register";
      return;
    }

    setLoadingPlan(planId);
    setMessage(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Impossible de démarrer le paiement Stripe.");
        setLoadingPlan(null);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setMessage("Erreur réseau lors de la connexion à Stripe.");
      setLoadingPlan(null);
    }
  }

  return (
    <div className="space-y-8">
      {!hasStripe && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div>
            <p className="font-semibold text-white">Stripe en attente de configuration</p>
            <p className="mt-0.5 text-amber-200/90">
              Aucun paiement réel ne sera déclenché tant que <code>STRIPE_SECRET_KEY</code>,{" "}
              <code>STRIPE_WEBHOOK_SECRET</code> et les IDs de prix test ne sont pas ajoutés dans <code>.env.local</code>.
            </p>
          </div>
        </div>
      )}

      {message && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {message}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = currentPlan === plan.id;
          return (
            <div
              key={plan.id}
              className={`glass-card flex flex-col rounded-3xl p-8 ${
                plan.highlighted ? "border-violet-500/60 shadow-xl shadow-violet-900/25" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-white">{plan.name}</h2>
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
              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-white">
                  {plan.priceMonthlyEur} €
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
                onClick={() => handleCheckout(plan.id)}
                disabled={isCurrent || loadingPlan === plan.id}
                className={`mt-8 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold transition ${
                  isCurrent
                    ? "border border-slate-700 bg-slate-900 text-slate-500 cursor-default"
                    : plan.highlighted
                    ? "btn-primary"
                    : "border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
                }`}
              >
                {loadingPlan === plan.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isCurrent ? (
                  "Offre active"
                ) : plan.id === "free" ? (
                  "Commencer gratuitement"
                ) : (
                  `Choisir ${plan.name} (mode test)`
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
