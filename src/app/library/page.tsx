import Link from "next/link";
import { redirect } from "next/navigation";
import { PlusCircle, Film, FileText, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";
import { listUserProjects } from "@/lib/projects";

export default async function LibraryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?mode=login");

  const projects = await listUserProjects(user.id);

  return (
    <div className="flex min-h-screen flex-col bg-[#07090f]">
      <Navbar user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-white">Bibliothèque des créations</h1>
            <p className="mt-1 text-slate-400">
              {projects.length} projet{projects.length > 1 ? "s" : ""} enregistré{projects.length > 1 ? "s" : ""} dans votre espace privé.
            </p>
          </div>
          <Link
            href="/create"
            className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
          >
            <PlusCircle className="h-4 w-4" />
            Nouvelle pub
          </Link>
        </div>

        {projects.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center">
            <p className="text-lg font-semibold text-white">Votre bibliothèque est vide</p>
            <p className="mt-2 text-sm text-slate-400">
              Collez une photo produit dans le studio pour générer votre première publicité.
            </p>
            <Link
              href="/create"
              className="btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
            >
              Commencer
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className="glass-card group overflow-hidden rounded-2xl transition hover:border-violet-500/50"
              >
                <div className="relative aspect-[16/10] bg-slate-900">
                  {p.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.imageUrl}
                      alt={p.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute right-3 top-3 flex gap-1.5">
                    {p.script && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-600/85 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        <FileText className="h-3 w-3" /> Script
                      </span>
                    )}
                    {p.videoUrl && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        <Film className="h-3 w-3" /> MP4
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-4">
                  <h2 className="truncate font-semibold text-white">
                    {p.productName || p.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {p.aspectRatio} • {p.durationSeconds}s • {p.style}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      {new Date(p.updatedAt).toLocaleDateString("fr-FR")}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-violet-300">
                      Gérer <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
