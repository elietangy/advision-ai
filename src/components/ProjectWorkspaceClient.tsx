"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  Copy,
  Download,
  Film,
  FileText,
  Sparkles,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  AlertTriangle,
  ArrowLeft,
  Info,
} from "lucide-react";
import { AD_STYLES, CREDIT_COSTS, MUSIC_TRACKS } from "@/lib/plans";
import {
  buildUgcPrompt,
  UGC_ACTION_PRESETS,
  UGC_CHARACTER_PRESETS,
  UGC_SETTING_PRESETS,
} from "@/lib/ai/digen-adapter";
import type {
  AdScript,
  AdStyle,
  AspectRatio,
  DurationSeconds,
  LanguageCode,
  ProjectDTO,
  ProviderCapabilities,
  VoiceGender,
} from "@/lib/types";

interface Props {
  initialProject: ProjectDTO;
  capabilities: ProviderCapabilities;
  userCredits: number;
  userPlan: string;
}

const PIPELINE_STEPS = [
  { key: "uploaded", label: "Image importée" },
  { key: "analyzed", label: "Analyse du produit" },
  { key: "script_ready", label: "Script généré" },
  { key: "preparing_scenes", label: "Scènes en préparation" },
  { key: "rendering", label: "Vidéo en cours de rendu" },
  { key: "completed", label: "Vidéo disponible" },
];

function getStepIndex(status: string): number {
  const map: Record<string, number> = {
    uploaded: 0,
    analyzing: 1,
    analyzed: 1,
    script_ready: 2,
    preparing_scenes: 3,
    rendering: 4,
    completed: 5,
    failed: -1,
    cancelled: -1,
  };
  return map[status] ?? 0;
}

export function ProjectWorkspaceClient({
  initialProject,
  capabilities,
  userCredits,
  userPlan,
}: Props) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectDTO>(initialProject);
  const [credits, setCredits] = useState(userCredits);
  const [tab, setTab] = useState<"analysis" | "script" | "video">(
    initialProject.videoUrl ? "video" : initialProject.script ? "script" : "analysis"
  );

  // Editable product fields
  const [productName, setProductName] = useState(initialProject.productName || initialProject.title);
  const [category, setCategory] = useState(initialProject.category || "");
  const [targetAudience, setTargetAudience] = useState(initialProject.targetAudience || "");
  const [userPrice, setUserPrice] = useState(initialProject.userPrice || "");
  const [userBrand, setUserBrand] = useState(initialProject.userBrand || "");
  const [userBenefits, setUserBenefits] = useState(initialProject.userBenefits || "");
  const [userSalesUrl, setUserSalesUrl] = useState(initialProject.userSalesUrl || "");

  // Customization
  const [durationSeconds, setDurationSeconds] = useState<DurationSeconds>(initialProject.durationSeconds);
  const [style, setStyle] = useState<AdStyle>(initialProject.style);
  const [language, setLanguage] = useState<LanguageCode>(initialProject.language);
  const [voiceGender, setVoiceGender] = useState<VoiceGender>(initialProject.voiceGender);
  const [musicTrack, setMusicTrack] = useState(initialProject.musicTrack);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(initialProject.aspectRatio);
  const [brandColor, setBrandColor] = useState(initialProject.brandColor);

  // Script edit state
  const [scriptDraft, setScriptDraft] = useState<AdScript | null>(initialProject.script);
  const [customPrompt, setCustomPrompt] = useState("");
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(initialProject.customAudioUrl ?? null);
  const [recording, setRecording] = useState(false);
  const [recorderRef, setRecorderRef] = useState<MediaRecorder | null>(null);
  const [ugcCharacter, setUgcCharacter] = useState<string>(UGC_CHARACTER_PRESETS[0].id);
  const [ugcAction, setUgcAction] = useState<string>(UGC_ACTION_PRESETS[0].id);
  const [ugcSetting, setUgcSetting] = useState<string>(UGC_SETTING_PRESETS[0].id);

  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [tiktokPrivacy, setTiktokPrivacy] = useState<"SELF_ONLY" | "PUBLIC_TO_EVERYONE">("SELF_ONLY");

  async function handlePublishTikTok() {
    setBusy("tiktok");
    try {
      const res = await fetch(`/api/projects/${project.id}/publish-tiktok`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ privacyLevel: tiktokPrivacy }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur lors de la publication TikTok.");
      showToast(
        "ok",
        `Vidéo envoyée sur TikTok ! (ID: ${data.publishId}, mode: ${
          tiktokPrivacy === "SELF_ONLY" ? "Privé / Brouillon" : "Public"
        })`
      );
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Erreur TikTok.");
    } finally {
      setBusy(null);
    }
  }

  const stepIdx = getStepIndex(project.status);

  function showToast(type: "ok" | "err", msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  }

  async function saveChanges(silent = false) {
    if (!silent) setBusy("save");
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName,
          category,
          targetAudience,
          userPrice,
          userBrand,
          userBenefits,
          userSalesUrl,
          durationSeconds,
          style,
          language,
          voiceGender,
          musicTrack,
          aspectRatio,
          brandColor,
          script: scriptDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur lors de la sauvegarde.");
      setProject(data.project);
      if (!silent) showToast("ok", "Modifications enregistrées.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Erreur de sauvegarde.");
    } finally {
      if (!silent) setBusy(null);
    }
  }

  async function handleReanalyze() {
    setBusy("analyze");
    try {
      await saveChanges(true);
      const res = await fetch(`/api/projects/${project.id}/analyze`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de l’analyse.");
      setProject(data.project);
      setProductName(data.project.productName || "");
      setCategory(data.project.category || "");
      setTargetAudience(data.project.targetAudience || "");
      if (typeof data.creditsCharged === "number") {
        setCredits((c) => Math.max(0, c - data.creditsCharged));
      }
      showToast("ok", "Analyse produit mise à jour.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Erreur analyse.");
    } finally {
      setBusy(null);
    }
  }

  async function uploadAudioFile(file: File) {
    setBusy("audio");
    try {
      const fd = new FormData();
      fd.append("audio", file);
      const res = await fetch(`/api/projects/${project.id}/audio`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur import audio.");
      setCustomAudioUrl(data.audioUrl);
      showToast("ok", "Audio ajouté ! Il sera intégré dans ta prochaine vidéo MP4.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Erreur import audio.");
    } finally {
      setBusy(null);
    }
  }

  async function removeCustomAudio() {
    setBusy("audio");
    try {
      await fetch(`/api/projects/${project.id}/audio`, { method: "DELETE" });
      setCustomAudioUrl(null);
      showToast("ok", "Audio personnalisé retiré (retour à la musique intégrée).");
    } catch {
      showToast("err", "Impossible de retirer l’audio.");
    } finally {
      setBusy(null);
    }
  }

  async function handleGenerateAiVoiceOver() {
    setBusy("tts");
    try {
      const res = await fetch(`/api/projects/${project.id}/voiceover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voiceGender }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur voix off IA.");
      setCustomAudioUrl(data.audioUrl);
      showToast(
        "ok",
        `Voix off IA générée (${data.voiceName}) ! Cliquez sur « Générer ma vidéo » pour l’intégrer au MP4.`
      );
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Erreur voix off IA.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleRecordVoice() {
    if (recording && recorderRef) {
      recorderRef.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: "audio/webm" });
        const f = new File([blob], "voix-off.webm", { type: "audio/webm" });
        void uploadAudioFile(f);
      };
      mr.start();
      setRecorderRef(mr);
      setRecording(true);
    } catch {
      showToast("err", "Accès au micro refusé ou indisponible sur ce navigateur.");
    }
  }

  async function handleGenerateScript() {
    setBusy("script");
    try {
      await saveChanges(true);
      const res = await fetch(`/api/projects/${project.id}/script`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de génération du script.");
      setProject(data.project);
      setScriptDraft(data.script);
      if (typeof data.creditsCharged === "number") {
        setCredits((c) => Math.max(0, c - data.creditsCharged));
      }
      setTab("script");
      showToast("ok", "Script publicitaire généré !");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Erreur script.");
    } finally {
      setBusy(null);
    }
  }

  async function handleGenerateVideo() {
    setBusy("video");
    try {
      await saveChanges(true);
      setProject((p) => ({ ...p, status: "rendering" }));
      const res = await fetch(`/api/projects/${project.id}/video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "local" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec du rendu vidéo.");
      setProject(data.project);
      if (typeof data.creditsCharged === "number") {
        setCredits((c) => Math.max(0, c - data.creditsCharged));
      }
      setTab("video");
      showToast("ok", "Vidéo MP4 générée et prête au téléchargement !");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Erreur génération vidéo.");
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    if (!confirm("Supprimer définitivement ce projet et ses fichiers médias ?")) return;
    setBusy("delete");
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Impossible de supprimer le projet.");
      router.push("/library");
      router.refresh();
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Erreur suppression.");
      setBusy(null);
    }
  }

  function formatScriptAsText(s: AdScript): string {
    const lines = [
      `=== ${s.title} ===`,
      `Durée : ${s.durationSeconds}s | Style : ${s.style} | Langue : ${s.language}`,
      `Mode : ${s.isDemo ? "Démonstration" : s.provider.toUpperCase()}`,
      "",
      `ACCROCHE (0–3s) : ${s.hook}`,
      "",
      "DÉCOUPAGE SCÈNE PAR SCÈNE :",
      ...s.scenes.flatMap((sc) => [
        `\n[Scène ${sc.sceneNumber}] ${sc.label} (${sc.startSec}s–${sc.endSec}s)`,
        `- Visuel : ${sc.visualDirection}`,
        `- Voix off : "${sc.voiceOver}"`,
        `- Texte à l’écran : ${sc.onScreenText}`,
        `- Caméra : ${sc.cameraMovement}`,
        `- Prompt IA visuel : ${sc.visualPrompt}`,
      ]),
      "",
      `APPEL À L’ACTION : ${s.cta}`,
      `LÉGENDE TIKTOK : ${s.caption}`,
      `HASHTAGS : ${s.hashtags.join(" ")}`,
      `MUSIQUE CONSEILLÉE : ${s.musicRecommendation}`,
    ];
    return lines.join("\n");
  }

  async function copyScript() {
    if (!scriptDraft) return;
    await navigator.clipboard.writeText(formatScriptAsText(scriptDraft));
    showToast("ok", "Script copié dans le presse-papiers !");
  }

  function downloadScript() {
    if (!scriptDraft) return;
    const blob = new Blob([formatScriptAsText(scriptDraft)], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(productName || "script").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const videoCost = capabilities.hasExternalVideoAI
    ? CREDIT_COSTS.externalVideoAI
    : CREDIT_COSTS.localVideo;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/dashboard"
            className="mb-2 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour au tableau de bord
          </Link>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            {productName || project.title}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Crédits disponibles : <strong className="text-violet-300">{credits}</strong> • Offre{" "}
            <strong className="uppercase text-slate-200">{userPlan}</strong> • Mode :{" "}
            <strong className="text-blue-300">{project.generationMode}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => saveChanges(false)}
            disabled={Boolean(busy)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-slate-800"
          >
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Enregistrer
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={Boolean(busy)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" />
            Supprimer
          </button>
        </div>
      </div>

      {/* Floating Toast (always visible on mobile & desktop) */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 rounded-2xl border px-4 py-3.5 text-sm font-medium shadow-2xl backdrop-blur ${
            toast.type === "ok"
              ? "border-emerald-500/60 bg-emerald-950/95 text-emerald-100"
              : "border-rose-500/60 bg-rose-950/95 text-rose-100"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Pipeline Status Tracker */}
      <div className="glass-card overflow-x-auto rounded-2xl p-4">
        <div className="flex min-w-[640px] items-center justify-between gap-2">
          {PIPELINE_STEPS.map((st, idx) => {
            const done = stepIdx >= idx;
            return (
              <div key={st.key} className="flex flex-1 items-center gap-2">
                {done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-slate-600" />
                )}
                <span
                  className={`text-xs font-medium ${
                    done ? "text-slate-100" : "text-slate-500"
                  }`}
                >
                  {st.label}
                </span>
                {idx < PIPELINE_STEPS.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 ${
                      stepIdx > idx ? "bg-emerald-500/60" : "bg-slate-800"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: "analysis", label: "1. Analyse du produit", icon: Sparkles },
          { id: "script", label: "2. Script TikTok (Mode A)", icon: FileText },
          { id: "video", label: "3. Vidéo MP4 (Mode B)", icon: Film },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as "analysis" | "script" | "video")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg"
                  : "border border-slate-800 bg-slate-900/70 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ANALYSIS */}
      {tab === "analysis" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="glass-card overflow-hidden rounded-3xl p-4">
              {project.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={project.imageUrl}
                  alt={productName}
                  className="aspect-[4/5] w-full rounded-2xl object-cover"
                />
              )}
              <button
                type="button"
                onClick={handleReanalyze}
                disabled={Boolean(busy)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-3 text-sm font-semibold text-white hover:bg-slate-700"
              >
                {busy === "analyze" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Relancer l’analyse ({capabilities.hasVisionAI ? `${CREDIT_COSTS.analyze} crédit` : "Gratuit - Mode Démo"})
              </button>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-8">
            {project.analysisConfidence && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>{project.analysisConfidence}</span>
              </div>
            )}

            <div className="glass-card space-y-4 rounded-3xl p-6">
              <h2 className="text-lg font-bold text-white">
                Informations confirmées par vos soins
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Nom du produit</label>
                  <input
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Catégorie</label>
                  <input
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Prix de vente</label>
                  <input
                    value={userPrice}
                    onChange={(e) => setUserPrice(e.target.value)}
                    placeholder="Ex : 29,90 €"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Marque / Boutique</label>
                  <input
                    value={userBrand}
                    onChange={(e) => setUserBrand(e.target.value)}
                    placeholder="Ex : Maison Nova"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Avantages réels & confirmés (utilisés dans le script)
                </label>
                <textarea
                  rows={2}
                  value={userBenefits}
                  onChange={(e) => setUserBenefits(e.target.value)}
                  placeholder="Ex : Livraison 48h, garanti 2 ans, facile à nettoyer..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Public cible</label>
                  <input
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Lien de vente</label>
                  <input
                    value={userSalesUrl}
                    onChange={(e) => setUserSalesUrl(e.target.value)}
                    placeholder="https://maboutique.com/produit"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleGenerateScript}
                  disabled={Boolean(busy)}
                  className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
                >
                  {busy === "script" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  Générer / régénérer le script ({capabilities.hasScriptAI ? `${CREDIT_COSTS.script} crédits` : "Gratuit - Démo"})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("video")}
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-500/50 bg-violet-500/15 px-5 py-3 text-sm font-semibold text-violet-200 hover:bg-violet-500/25"
                >
                  <Film className="h-4 w-4" />
                  Aller à la vidéo MP4
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="glass-card rounded-2xl p-5">
                <h3 className="text-sm font-bold text-emerald-300">
                  Caractéristiques visibles à l’image
                </h3>
                <ul className="mt-3 space-y-2 text-xs text-slate-300">
                  {project.visibleFeatures.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>
              <div className="glass-card rounded-2xl border-amber-500/25 p-5">
                <h3 className="text-sm font-bold text-amber-300">
                  Hypothèses à vérifier (non confirmées)
                </h3>
                <ul className="mt-3 space-y-2 text-xs text-slate-300">
                  {project.assumedFeatures.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCRIPT EDITOR (MODE A) */}
      {tab === "script" && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl border-violet-500/30 p-5">
            <label className="mb-1.5 block text-sm font-bold text-white">
              Tes consignes personnalisées pour le script
            </label>
            <p className="mb-2.5 text-xs text-slate-400">
              Dis exactement à l’IA ce que tu veux : ton, public cible, prix, arguments, appel à l’action WhatsApp ou lien en bio…
            </p>
            <textarea
              rows={3}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Ex : Parle avec un ton motivant pour des jeunes entrepreneurs au Bénin, insiste sur le prix 4 500 FCFA, l’accès à vie et termine par « Écris-moi sur WhatsApp »."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyScript}
                disabled={!scriptDraft}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-40"
              >
                <Copy className="h-4 w-4" />
                Copier
              </button>
              <button
                type="button"
                onClick={downloadScript}
                disabled={!scriptDraft}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-40"
              >
                <Download className="h-4 w-4" />
                Télécharger (.txt)
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerateScript}
              disabled={Boolean(busy)}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              {busy === "script" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Régénérer le script
            </button>
          </div>

          {!scriptDraft ? (
            <div className="glass-card rounded-3xl p-12 text-center">
              <p className="text-slate-300">Aucun script généré pour ce projet.</p>
              <button
                type="button"
                onClick={handleGenerateScript}
                className="btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                Générer mon script TikTok
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {scriptDraft.isDemo && (
                <div className="flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-xs text-blue-200">
                  <Info className="h-4 w-4 shrink-0" />
                  Script généré en <strong>Mode Démo</strong>. Configurez <code>GEMINI_API_KEY</code> ou <code>OPENAI_API_KEY</code> pour un script IA sur mesure.
                </div>
              )}

              <div className="glass-card rounded-2xl p-5">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-violet-300">
                  Accroche (0–3 premières secondes)
                </label>
                <input
                  value={scriptDraft.hook}
                  onChange={(e) => setScriptDraft({ ...scriptDraft, hook: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-base font-semibold text-white outline-none focus:border-violet-500"
                />
              </div>

              <div className="space-y-3">
                {scriptDraft.scenes.map((scene, i) => (
                  <div key={scene.sceneNumber} className="glass-card rounded-2xl p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-violet-500/20 px-3 py-1 text-xs font-bold text-violet-300">
                        Scène {scene.sceneNumber} — {scene.label}
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {scene.startSec}s → {scene.endSec}s ({scene.durationSec}s)
                      </span>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] uppercase text-slate-400">
                          Voix off
                        </label>
                        <textarea
                          rows={2}
                          value={scene.voiceOver}
                          onChange={(e) => {
                            const updated = [...scriptDraft.scenes];
                            updated[i] = { ...scene, voiceOver: e.target.value };
                            setScriptDraft({ ...scriptDraft, scenes: updated });
                          }}
                          className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] uppercase text-slate-400">
                          Texte à l’écran
                        </label>
                        <input
                          value={scene.onScreenText}
                          onChange={(e) => {
                            const updated = [...scriptDraft.scenes];
                            updated[i] = { ...scene, onScreenText: e.target.value };
                            setScriptDraft({ ...scriptDraft, scenes: updated });
                          }}
                          className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
                        />
                        <p className="mt-2 text-[11px] text-slate-400">
                          <strong>Caméra :</strong> {scene.cameraMovement}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl bg-slate-950/70 p-3 text-xs text-slate-400">
                      <strong className="text-slate-200">Indication visuelle :</strong>{" "}
                      {scene.visualDirection}
                      <br />
                      <strong className="text-blue-300">Prompt visuel IA :</strong>{" "}
                      {scene.visualPrompt}
                    </div>
                  </div>
                ))}
              </div>

              <div className="glass-card grid gap-4 rounded-2xl p-5 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs uppercase text-slate-400">
                    Appel à l’action (CTA)
                  </label>
                  <input
                    value={scriptDraft.cta}
                    onChange={(e) => setScriptDraft({ ...scriptDraft, cta: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs uppercase text-slate-400">
                    Légende TikTok & Hashtags
                  </label>
                  <p className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300">
                    {scriptDraft.caption}{" "}
                    <span className="text-violet-300">{scriptDraft.hashtags.join(" ")}</span>
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VIDEO GENERATOR (MODE B) */}
      {tab === "video" && (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Preview player */}
          <div className="flex flex-col items-center lg:col-span-5">
            <div className="glass-card w-full max-w-[340px] rounded-[2rem] p-3">
              {project.videoUrl ? (
                <video
                  key={project.videoUrl}
                  src={project.videoUrl}
                  controls
                  playsInline
                  className={`w-full rounded-[1.5rem] bg-black ${
                    aspectRatio === "1:1"
                      ? "aspect-square"
                      : aspectRatio === "16:9"
                      ? "aspect-video"
                      : "aspect-[9/16]"
                  }`}
                />
              ) : (
                <div className="flex aspect-[9/16] flex-col items-center justify-center rounded-[1.5rem] bg-slate-950 p-6 text-center">
                  {busy === "video" ? (
                    <>
                      <Loader2 className="h-10 w-10 animate-spin text-violet-400" />
                      <p className="mt-4 text-sm font-semibold text-white">
                        Rendu MP4 vertical en cours...
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Encodage H.264 avec FFmpeg (zoom fluide, prix & musique libre de droits).
                      </p>
                    </>
                  ) : (
                    <>
                      <Film className="h-12 w-12 text-slate-600" />
                      <p className="mt-3 text-sm font-semibold text-slate-200">
                        Votre vidéo MP4 apparaîtra ici
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Cliquez sur « Générer ma vidéo » pour lancer le rendu réel à partir de votre photo.
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>

            {project.videoUrl && (
              <div className="mt-4 w-full max-w-[340px] space-y-2.5">
                <a
                  href={`${project.videoUrl}?download=1`}
                  className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold"
                >
                  <Download className="h-4 w-4" />
                  Télécharger la vidéo MP4
                </a>
                <div className="rounded-2xl border border-pink-500/30 bg-pink-500/10 p-3 space-y-2">
                  <select
                    value={tiktokPrivacy}
                    onChange={(e) =>
                      setTiktokPrivacy(e.target.value as "SELF_ONLY" | "PUBLIC_TO_EVERYONE")
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                  >
                    <option value="SELF_ONLY">Privé / Brouillon (Sandbox)</option>
                    <option value="PUBLIC_TO_EVERYONE">Public (après audit TikTok)</option>
                  </select>
                  <button
                    type="button"
                    onClick={handlePublishTikTok}
                    disabled={Boolean(busy)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pink-600 py-2.5 text-xs font-bold text-white hover:bg-pink-500 disabled:opacity-50"
                  >
                    {busy === "tiktok" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    Publier automatiquement sur TikTok
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="glass-card space-y-5 rounded-3xl p-6 lg:col-span-7">
            <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 text-xs text-blue-100">
              <p className="font-semibold text-white">
                Mode de génération actif :{" "}
                {capabilities.hasExternalVideoAI
                  ? `IA vidéo externe (${capabilities.videoProvider.toUpperCase()})`
                  : "Moteur local FFmpeg (vidéo MP4 animée à partir de votre photo)"}
              </p>
              <p className="mt-1 text-blue-200/85">
                {capabilities.hasExternalVideoAI
                  ? "Les scènes peuvent être générées avec votre fournisseur vidéo IA configuré."
                  : "Crée une vraie vidéo MP4 téléchargeable avec mouvement Ken Burns, bandeaux couleur de marque, titre produit, prix et musique synthétisée libre de droits. Pour de la génération vidéo photoréaliste par IA (scènes de personnes / décors 3D), configurez RUNWAY_API_KEY ou KLING_API_KEY côté serveur."}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Durée</label>
                <select
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(Number(e.target.value) as DurationSeconds)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white"
                >
                  <option value={10}>10 secondes</option>
                  <option value={15}>15 secondes</option>
                  <option value={30}>30 secondes</option>
                  <option value={60}>60 secondes</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Format vidéo</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white"
                >
                  <option value="9:16">9:16 Vertical (1080×1920)</option>
                  <option value="1:1">1:1 Carré (1080×1080)</option>
                  <option value="16:9">16:9 Paysage (1920×1080)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Style</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value as AdStyle)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white"
                >
                  {AD_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Langue & voix off</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2.5 text-sm text-white"
                  >
                    <option value="fr">FR</option>
                    <option value="en">EN</option>
                  </select>
                  <select
                    value={voiceGender}
                    onChange={(e) => setVoiceGender(e.target.value as VoiceGender)}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2.5 text-sm text-white"
                  >
                    <option value="female">Féminine</option>
                    <option value="male">Masculine</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Musique (usage commercial autorisé)
                </label>
                <select
                  value={musicTrack}
                  onChange={(e) => setMusicTrack(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white"
                >
                  {MUSIC_TRACKS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Couleur d’accent de marque
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2">
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent"
                  />
                  <span className="font-mono text-xs text-slate-300">{brandColor}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">
                    Ton propre son ou voix off (optionnel)
                  </p>
                  <p className="text-xs text-slate-300">
                    Importe un MP3/WAV/M4A ou enregistre ta voix au micro : il remplacera la musique intégrée dans le MP4.
                  </p>
                </div>
                {customAudioUrl && (
                  <button
                    type="button"
                    onClick={removeCustomAudio}
                    disabled={Boolean(busy)}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    Retirer
                  </button>
                )}
              </div>

              {customAudioUrl && (
                <audio src={customAudioUrl} controls className="w-full h-9" />
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleGenerateAiVoiceOver}
                  disabled={Boolean(busy)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                >
                  {busy === "tts" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Générer la voix off IA (depuis le script)
                </button>
                <label className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
                  Importer un fichier audio (MP3/WAV/M4A)
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void uploadAudioFile(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={toggleRecordVoice}
                  disabled={Boolean(busy) && busy !== "audio"}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                    recording
                      ? "bg-rose-600 hover:bg-rose-500 animate-pulse"
                      : "border border-violet-500/50 bg-violet-600/30 hover:bg-violet-600/45"
                  }`}
                >
                  {recording ? "Arrêter & enregistrer la voix" : "Enregistrer ma voix au micro"}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
              <div>
                <p className="text-sm font-bold text-white">
                  Studio Personnage UGC (Digen AI)
                </p>
                <p className="text-xs text-emerald-100/80">
                  Choisis un personnage qui manipule ton produit, copie le prompt UGC prêt pour Digen AI (~50–100 FCFA / vidéo), puis ajoute ta voix off Gemini ci-dessus.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  value={ugcCharacter}
                  onChange={(e) => setUgcCharacter(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                >
                  {UGC_CHARACTER_PRESETS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  value={ugcAction}
                  onChange={(e) => setUgcAction(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                >
                  {UGC_ACTION_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <select
                  value={ugcSetting}
                  onChange={(e) => setUgcSetting(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                >
                  {UGC_SETTING_PRESETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const p = buildUgcPrompt({
                    productName: productName || project.title,
                    characterId: ugcCharacter,
                    actionId: ugcAction,
                    settingId: ugcSetting,
                    aspectRatio,
                  });
                  await navigator.clipboard.writeText(p);
                  showToast("ok", "Prompt UGC Digen AI copié ! Colle-le dans digen.ai avec ta photo produit.");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-600/25 px-4 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-600/35"
              >
                <Copy className="h-3.5 w-3.5" />
                Copier le prompt UGC Digen AI
              </button>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Coût estimé avant lancement</span>
                <strong className="text-violet-300">{videoCost} crédits</strong>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                <span>Solde actuel : {credits} crédits</span>
                <span>Remboursement auto en cas d’échec</span>
              </div>
            </div>

            {project.status === "failed" && project.errorMessage && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{project.errorMessage}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateVideo}
              disabled={Boolean(busy) || credits < videoCost}
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-4 text-base font-bold"
            >
              {busy === "video" ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Rendu vidéo en cours...
                </>
              ) : (
                <>
                  <Film className="h-5 w-5" />
                  Générer ma vidéo ({videoCost} crédits)
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
