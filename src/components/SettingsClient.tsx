"use client";

import { useEffect, useState } from "react";
import { Plus, Loader2, Palette, Share2, CheckCircle2, Unlink } from "lucide-react";
import type { BrandDTO, UserDTO } from "@/lib/types";

interface Props {
  user: UserDTO;
  initialBrands: BrandDTO[];
}

export function SettingsClient({ user, initialBrands }: Props) {
  const [brands, setBrands] = useState<BrandDTO[]>(initialBrands);
  const [name, setName] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#7C3AED");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tiktok, setTiktok] = useState<{
    configured: boolean;
    connected: boolean;
    displayName: string | null;
  } | null>(null);

  useEffect(() => {
    fetch("/api/integrations/tiktok/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setTiktok(d))
      .catch(() => {});
  }, []);

  async function disconnectTikTok() {
    await fetch("/api/integrations/tiktok/status", { method: "DELETE" });
    setTiktok((prev) => (prev ? { ...prev, connected: false, displayName: null } : prev));
  }

  async function addBrand(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          primaryColor,
          websiteUrl: websiteUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur lors de l’ajout.");
      setBrands((prev) => [data.brand, ...prev]);
      setName("");
      setWebsiteUrl("");
      setMsg("Marque ajoutée avec succès.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Erreur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="glass-card space-y-4 rounded-3xl p-6 lg:col-span-5">
        <h2 className="text-xl font-bold text-white">Mon compte</h2>
        <div className="space-y-2 text-sm">
          <p className="text-slate-400">
            Nom : <strong className="text-white">{user.fullName}</strong>
          </p>
          <p className="text-slate-400">
            E-mail : <strong className="text-white">{user.email}</strong>
          </p>
          <p className="text-slate-400">
            Offre active :{" "}
            <strong className="uppercase text-violet-300">{user.plan}</strong>
          </p>
          <p className="text-slate-400">
            Solde de crédits :{" "}
            <strong className="text-emerald-300">{user.creditsBalance}</strong>
          </p>
        </div>

        <div className="mt-6 border-t border-slate-800 pt-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            <Share2 className="h-4 w-4 text-pink-400" />
            Publication automatique TikTok
          </h3>
          {tiktok?.connected ? (
            <div className="mt-3 space-y-3">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Compte connecté : <strong>{tiktok.displayName || "TikTok"}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={disconnectTikTok}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-slate-800"
              >
                <Unlink className="h-3.5 w-3.5" />
                Déconnecter TikTok
              </button>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              <p className="text-xs text-slate-400">
                Connectez votre compte TikTok via OAuth officiel pour publier vos vidéos MP4 directement depuis vos projets.
              </p>
              {tiktok && !tiktok.configured && (
                <p className="text-[11px] text-amber-300">
                  En attente de <code>TIKTOK_CLIENT_KEY</code> et <code>TIKTOK_CLIENT_SECRET</code> dans Netlify.
                </p>
              )}
              <a
                href="/api/integrations/tiktok/connect"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-pink-500/40 bg-pink-500/15 px-4 py-2.5 text-xs font-semibold text-pink-100 hover:bg-pink-500/25"
              >
                <Share2 className="h-4 w-4" />
                Connecter mon compte TikTok
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-6 lg:col-span-7">
        <div className="glass-card rounded-3xl p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold text-white">
            <Palette className="h-5 w-5 text-violet-400" />
            Mes marques & identités visuelles
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Définissez vos couleurs et boutiques pour personnaliser automatiquement vos vidéos.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {brands.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
              >
                <div>
                  <p className="font-semibold text-white">{b.name}</p>
                  <p className="text-xs text-slate-400">
                    {b.defaultLanguage.toUpperCase()} • {b.defaultTone}
                  </p>
                </div>
                <span
                  className="h-8 w-8 rounded-full border border-white/20"
                  style={{ backgroundColor: b.primaryColor }}
                  title={b.primaryColor}
                />
              </div>
            ))}
          </div>

          <form onSubmit={addBrand} className="mt-6 space-y-3 border-t border-slate-800 pt-5">
            <h3 className="text-sm font-semibold text-white">Ajouter une marque</h3>
            {msg && <p className="text-xs text-emerald-300">{msg}</p>}
            {err && <p className="text-xs text-rose-300">{err}</p>}
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nom de la marque"
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white sm:col-span-2"
              />
              <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-7 w-7 cursor-pointer border-0 bg-transparent"
                />
                <span className="font-mono text-xs text-slate-300">{primaryColor}</span>
              </div>
            </div>
            <input
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="Site web (optionnel) : https://maboutique.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Enregistrer la marque
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
