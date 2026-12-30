import Link from "next/link";
import { redirect } from "next/navigation";
import {
  PlusCircle,
  Film,
  FileText,
  Coins,
  ArrowRight,
  Info,
  FolderOpen,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCurrentUser, getMonthlyScriptCount } from "@/lib/auth";
import { listUserProjects } from "@/lib/projects";
import { getProviderCapabilities } from "@/lib/config";
import { PLANS } from "@/lib/plans";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?mode=login");

  const projects = await listUserProjects(user.id);
  const scriptsThisMonth = await getMonthlyScriptCount(user.id);
  const videoCount = projects.filter((p) => Boolean(p.videoUrl)).length;
  const planDef = PLANS[user.plan];
  const caps = getProviderCapabilities();

  const statusLabels: Record<string, string> = {
    uploaded: "Image importée",
    analyzing: "Analyse en cours",
    analyzed: "Produit analysé",
    script_ready: "Script généré",
    preparing_scenes: "Scènes en préparation",
    rendering: "Rendu en cours",
    completed: "Vidéo disponible",
    failed: "Échec",
    cancelled: "Annulé",
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#07090f]">
      <Navbar user={user} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-white">
              Bonjour, {user.fullName.split(" ")[0]} 👋
            </h1>
            <p className="mt-1 text-slate-400">
              Collez ou importez la photo d’un produit pour générer votre prochaine pub TikTok.
            </p>
          </div>
          <Link
            href="/create"
            className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold"
          >
            <PlusCircle className="h-5 w-5" />
            Nouvelle publicité
          </Link>
        </div>

        {/* Honest Provider Mode Banner */}
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 text-sm text-blue-100">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-300" />
          <div className="space-y-1">
            <p className="font-semibold text-white">État réel des moteurs IA & vidéo</p>
            <p className="text-blue-200/90">
              Analyse & Scripts :{" "}
              <strong>
                {caps.hasVisionAI ? caps.visionProvider.toUpperCase() : "Mode Démo local"}
              </strong>{" "}
              • Rendu Vidéo :{" "}
              <strong>
                {caps.hasExternalVideoAI
                  ? caps.videoProvider.toUpperCase()
                  : caps.hasFFmpeg
                  ? "Moteur local FFmpeg actif (MP4 1080×1920)"
                  : "FFmpeg indisponible"}
              </strong>{" "}
              • Stripe : <strong>{caps.hasStripe ? "Configuré" : "Mode non configuré"}</strong>.
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-sm">Crédits restants</span>
              <Coins className="h-5 w-5 text-violet-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">{user.creditsBalance}</p>
            <p className="mt-1 text-xs text-slate-400">Offre {planDef.name}</p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-sm">Scripts ce mois</span>
              <FileText className="h-5 w-5 text-blue-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">
              {scriptsThisMonth}
              {planDef.scriptsPerMonth !== null && (
                <span className="text-base font-normal text-slate-400">
                  {" "}
                  / {planDef.scriptsPerMonth}
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-slate-400">TikTok, Reels & Shorts</p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-sm">Vidéos exportées</span>
              <Film className="h-5 w-5 text-emerald-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">{videoCount}</p>
            <p className="mt-1 text-xs text-slate-400">
              {planDef.watermark ? "Avec filigrane Gratuit" : "Sans filigrane HD"}
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-sm">Projets créés</span>
              <FolderOpen className="h-5 w-5 text-amber-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">{projects.length}</p>
            <Link
              href="/library"
              className="mt-1 inline-block text-xs text-violet-300 hover:underline"
            >
              Ouvrir la bibliothèque →
            </Link>
          </div>
        </div>

        {/* Recent projects */}
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-white">Créations récentes</h2>
            {projects.length > 0 && (
              <Link href="/library" className="text-sm text-violet-300 hover:underline">
                Tout voir
              </Link>
            )}
          </div>

          {projects.length === 0 ? (
            <div className="glass-card rounded-3xl p-12 text-center">
              <p className="text-lg font-semibold text-white">
                Aucune création pour le moment
              </p>
              <p className="mt-2 text-sm text-slate-400">
                Collez une photo produit (Ctrl+V) ou importez une image depuis votre galerie pour créer votre première vidéo TikTok.
              </p>
              <Link
                href="/create"
                className="btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
              >
                <PlusCircle className="h-4 w-4" />
                Créer ma première pub
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {projects.slice(0, 6).map((p) => (
                <Link
                  key={p.id}
                  href={`/projects/${p.id}`}
                  className="glass-card group overflow-hidden rounded-2xl transition hover:border-violet-500/50"
                >
                  <div className="relative aspect-[16/10] bg-slate-900">
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.imageUrl}
                        alt={p.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : null}
                    <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white backdrop-blur">
                      {statusLabels[p.status] || p.status}
                    </span>
                    <span className="absolute bottom-3 right-3 rounded-full bg-violet-600/85 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      {p.aspectRatio} • {p.durationSeconds}s
                    </span>
                  </div>
                  <div className="p-4">
                    <h3 className="truncate font-semibold text-white">
                      {p.productName || p.title}
                    </h3>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                      <span>{p.style}</span>
                      <span className="inline-flex items-center gap-1 text-violet-300">
                        Ouvrir <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
