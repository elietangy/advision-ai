import Link from "next/link";
import {
  Camera,
  FileText,
  Film,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Zap,
  Smartphone,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";
import { PLANS } from "@/lib/plans";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-screen flex-col bg-hero-glow">
      <Navbar user={user} />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 md:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-semibold text-violet-200">
                <Sparkles className="h-3.5 w-3.5" />
                Propulsé par IA multimodale & rendu MP4 vertical 1080×1920
              </div>
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
                Transformez une simple{" "}
                <span className="text-gradient">photo produit</span> en publicité
                vidéo qui vend.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">
                Conçu pour les commerçants, entrepreneurs et créateurs : importez
                ou photographiez votre produit, obtenez une analyse honnête, un
                script TikTok/Reels prêt à tourner et une vidéo MP4 verticale
                exportable en quelques minutes.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={user ? "/create" : "/auth?mode=register"}
                  className="btn-primary inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-4 text-base font-semibold"
                >
                  {user ? "Créer ma publicité" : "Commencer gratuitement"}
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  href="#modes"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-900/60 px-7 py-4 text-base font-semibold text-slate-100 transition hover:border-violet-500/50 hover:bg-slate-800/70"
                >
                  Découvrir les 2 modes
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-slate-400">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  20 crédits offerts à l’inscription
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Formats 9:16, 1:1 et 16:9
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Aucune carte requise
                </span>
              </div>
            </div>

            {/* Vertical phone preview mockup */}
            <div className="flex justify-center lg:col-span-5">
              <div className="glass-card relative w-full max-w-[310px] rounded-[2.2rem] p-3 shadow-2xl shadow-violet-950/50">
                <div className="relative aspect-[9/16] overflow-hidden rounded-[1.7rem] bg-gradient-to-b from-violet-950 via-slate-900 to-blue-950 p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200/90">
                    <span className="rounded-full bg-black/40 px-2.5 py-1">9:16 • 1080×1920</span>
                    <span className="rounded-full bg-violet-600/80 px-2.5 py-1">15s • UGC</span>
                  </div>

                  <div className="my-auto text-center">
                    <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-3xl border border-violet-400/30 bg-gradient-to-br from-violet-500/30 to-blue-500/30 shadow-xl">
                      <Camera className="h-11 w-11 text-violet-200" />
                    </div>
                    <div className="inline-block rounded-xl bg-black/65 px-4 py-2 text-sm font-bold text-white shadow-lg">
                      « Arrête de scroller 👀 »
                    </div>
                    <p className="mt-3 text-xs text-slate-300">
                      Accroche 0–3s • Zoom fluide • Voix off & CTA
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-center text-sm font-bold text-white shadow-lg">
                      39 € • COMMANDER MAINTENANT
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-violet-400 to-blue-400" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="fonctionnalites" className="border-t border-slate-800/70 bg-[#090d16] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold text-white sm:text-4xl">
                De la photo produit à la campagne prête à publier
              </h2>
              <p className="mt-3 text-slate-400">
                Un flux pensé pour convertir sur TikTok, Instagram Reels et YouTube Shorts, sans inventer de fausses promesses.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: Smartphone,
                  title: "Capture mobile ou import direct",
                  desc: "Prenez une photo directement depuis votre téléphone ou importez un fichier JPEG, PNG ou WebP validé automatiquement.",
                },
                {
                  icon: ShieldCheck,
                  title: "Analyse produit transparente",
                  desc: "L’IA distingue clairement les éléments visibles à l’image et les hypothèses à vérifier avant toute génération.",
                },
                {
                  icon: Zap,
                  title: "Crédits clairs & anti-double débit",
                  desc: "Estimation du coût avant chaque action, suivi temps réel des étapes et remboursement automatique en cas d’échec.",
                },
              ].map((f) => {
                const Icon = f.icon;
                return (
                  <div key={f.title} className="glass-card rounded-2xl p-6">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3 className="text-lg font-semibold text-white">{f.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Two Creation Modes */}
        <section id="modes" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="glass-card rounded-3xl p-8">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-500/15 px-3.5 py-1 text-xs font-semibold text-blue-300">
                <FileText className="h-4 w-4" />
                Mode A
              </div>
              <h3 className="text-2xl font-bold text-white">Générateur de scripts IA</h3>
              <p className="mt-2 text-slate-400">
                Un script publicitaire structuré et prêt à copier dans CapCut, Premiere Pro ou votre générateur vidéo préféré.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                {[
                  "Accroche captivante dès les 3 premières secondes",
                  "Découpage scène par scène (10s, 15s, 30s ou 60s)",
                  "Voix off, texte à l’écran & mouvements de caméra",
                  "Légende TikTok, hashtags & prompts visuels IA",
                  "Boutons Copier, Modifier, Régénérer et Télécharger",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="glass-card rounded-3xl border-violet-500/30 p-8">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-violet-500/15 px-3.5 py-1 text-xs font-semibold text-violet-300">
                <Film className="h-4 w-4" />
                Mode B
              </div>
              <h3 className="text-2xl font-bold text-white">Génération automatique de vidéos</h3>
              <p className="mt-2 text-slate-400">
                Transformez votre photo en vidéo MP4 verticale avec animations fluides, badge prix, musique libre de droits et couleurs de marque.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                {[
                  "Moteur de rendu local FFmpeg actif immédiatement (MP4 1080×1920)",
                  "Adaptateur prêt pour Runway & Kling AI lorsque configurés",
                  "Musique d’ambiance synthétisée libre de droits commerciaux",
                  "Superposition du titre produit, prix et couleurs de marque",
                  "Indication explicite du mode de génération utilisé",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Pricing Preview */}
        <section className="border-t border-slate-800/70 bg-[#090d16] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold text-white">Des offres simples et évolutives</h2>
              <p className="mt-3 text-slate-400">
                Commencez gratuitement, puis passez à la vitesse supérieure quand vos campagnes décollent.
              </p>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {Object.values(PLANS).map((plan) => (
                <div
                  key={plan.id}
                  className={`glass-card flex flex-col rounded-3xl p-7 ${
                    plan.highlighted ? "border-violet-500/60 shadow-xl shadow-violet-900/20" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold text-white">{plan.name}</h3>
                    {plan.highlighted && (
                      <span className="rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-300">
                        Populaire
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-slate-400">{plan.tagline}</p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-white">
                      {plan.priceMonthlyEur} €
                    </span>
                    <span className="text-sm text-slate-400">/ mois</span>
                  </div>
                  <ul className="mt-6 flex-1 space-y-2.5 text-sm text-slate-300">
                    {plan.features.slice(0, 4).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={user ? "/pricing" : "/auth?mode=register"}
                    className={`mt-7 block rounded-xl py-3 text-center text-sm font-semibold transition ${
                      plan.highlighted
                        ? "btn-primary"
                        : "border border-slate-700 bg-slate-800/70 text-white hover:bg-slate-700"
                    }`}
                  >
                    {plan.id === "free" ? "Démarrer gratuitement" : "Voir l’offre"}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
