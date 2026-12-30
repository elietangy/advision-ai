import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PricingClient } from "@/components/PricingClient";
import { getCurrentUser } from "@/lib/auth";
import { getProviderCapabilities } from "@/lib/config";
import { FEDAPAY_OFFERS, getFedaPayConfig } from "@/lib/fedapay";
import { PLANS, CREDIT_COSTS } from "@/lib/plans";

export default async function PricingPage() {
  const user = await getCurrentUser();
  const caps = getProviderCapabilities();
  const fedaCfg = getFedaPayConfig();
  const isAdmin = user?.email.toLowerCase() === "kouagou7g@gmail.com";
  const creditPacks = isAdmin
    ? [FEDAPAY_OFFERS.test_100, FEDAPAY_OFFERS.pack_25, FEDAPAY_OFFERS.pack_100]
    : [FEDAPAY_OFFERS.pack_25, FEDAPAY_OFFERS.pack_100];

  return (
    <div className="flex min-h-screen flex-col bg-[#07090f]">
      <Navbar user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-14 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h1 className="text-4xl font-extrabold text-white">Tarifs & packs vidéo</h1>
          <p className="mt-3 text-slate-400">
            Payez à la vidéo ou par abonnement mensuel via Mobile Money (MTN / Moov) ou carte bancaire avec FedaPay.
          </p>
        </div>

        <PricingClient
          plans={Object.values(PLANS)}
          creditPacks={creditPacks}
          currentPlan={user?.plan ?? null}
          hasFedaPay={fedaCfg.configured}
          hasStripe={caps.hasStripe}
          isLoggedIn={Boolean(user)}
        />

        <div className="glass-card mx-auto mt-12 max-w-3xl rounded-3xl p-6">
          <h2 className="text-lg font-bold text-white">Grille de consommation des crédits</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div className="rounded-xl bg-slate-900/90 p-3">
              <p className="text-slate-400">Analyse photo IA</p>
              <p className="mt-1 font-bold text-white">{CREDIT_COSTS.analyze} crédit</p>
            </div>
            <div className="rounded-xl bg-slate-900/90 p-3">
              <p className="text-slate-400">Script TikTok IA</p>
              <p className="mt-1 font-bold text-white">{CREDIT_COSTS.script} crédits</p>
            </div>
            <div className="rounded-xl bg-slate-900/90 p-3">
              <p className="text-slate-400">Vidéo FFmpeg locale</p>
              <p className="mt-1 font-bold text-white">{CREDIT_COSTS.localVideo} crédits</p>
            </div>
            <div className="rounded-xl bg-slate-900/90 p-3">
              <p className="text-slate-400">Vidéo IA externe</p>
              <p className="mt-1 font-bold text-white">{CREDIT_COSTS.externalVideoAI} crédits</p>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
