"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  ClipboardPaste,
  Upload,
  Sparkles,
  Loader2,
  ArrowRight,
  ImageIcon,
  X,
} from "lucide-react";
import { AD_STYLES } from "@/lib/plans";
import type { AspectRatio, DurationSeconds, LanguageCode, AdStyle } from "@/lib/types";

const PENDING_PHOTO_KEY = "advision_pending_photo_v1";

function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, b64] = dataUrl.split(",");
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mime = mimeMatch?.[1] || "image/jpeg";
  const bin = atob(b64 || "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], filename, { type: mime });
}

async function normalizeImageToJpeg(rawFile: File): Promise<{ file: File; dataUrl: string }> {
  const maxDim = 1080;
  const quality = 0.8;

  // Use createImageBitmap when available (much lower RAM on mobile phones!)
  try {
    let bitmap: ImageBitmap | null = null;
    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(rawFile, {
          resizeWidth: maxDim,
          resizeQuality: "medium",
        });
      } catch {
        bitmap = await createImageBitmap(rawFile);
      }
    }

    let width = bitmap ? bitmap.width : 0;
    let height = bitmap ? bitmap.height : 0;

    if (bitmap) {
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas indisponible.");
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      const baseName = rawFile.name.replace(/\.[a-zA-Z0-9]+$/, "") || "produit";
      return { file: dataUrlToFile(dataUrl, `${baseName}.jpg`), dataUrl };
    }
  } catch {
    // Fallback below
  }

  // Fallback: direct FileReader for small valid images (zero canvas RAM overhead)
  if (rawFile.size <= 4 * 1024 * 1024 && rawFile.type.startsWith("image/")) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Impossible de lire la photo."));
      reader.readAsDataURL(rawFile);
    });
    return { file: rawFile, dataUrl };
  }

  throw new Error(
    "Photo trop lourde pour le navigateur mobile. Prenez-la dans votre galerie puis utilisez « Importer un fichier »."
  );
}

export function CreateStudioClient() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const [title, setTitle] = useState("");
  const [durationSeconds, setDurationSeconds] = useState<DurationSeconds>(15);
  const [style, setStyle] = useState<AdStyle>("dynamique");
  const [language, setLanguage] = useState<LanguageCode>("fr");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("9:16");
  const [brandColor, setBrandColor] = useState("#7C3AED");

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Restore photo if mobile browser suspended/reloaded tab after taking a camera shot
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PENDING_PHOTO_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { dataUrl: string; name: string };
        if (parsed.dataUrl) {
          setFile(dataUrlToFile(parsed.dataUrl, parsed.name || "produit.jpg"));
          setPreviewUrl(parsed.dataUrl);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  async function selectFile(f: File | null) {
    if (!f) return;
    setError(null);
    setProcessingPhoto(true);
    try {
      const { file: normalized, dataUrl } = await normalizeImageToJpeg(f);
      setFile(normalized);
      setPreviewUrl(dataUrl);
      try {
        sessionStorage.setItem(
          PENDING_PHOTO_KEY,
          JSON.stringify({ dataUrl, name: normalized.name })
        );
      } catch {
        // ignore quota errors if image is large
      }
      setTitle((prev) => {
        if (prev) return prev;
        const cleaned = f.name.replace(/\.[a-zA-Z0-9]+$/, "").replace(/[-_]+/g, " ").trim();
        return cleaned && cleaned !== "image" ? cleaned.slice(0, 60) : prev;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de traiter cette photo. Réessayez avec une image JPEG, PNG ou WebP."
      );
    } finally {
      setProcessingPhoto(false);
    }
  }

  // Global Ctrl+V / Cmd+V clipboard paste support!
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
            const pastedFile = new File([blob], `produit-colle.${ext}`, { type: blob.type });
            selectFile(pastedFile);
          }
          break;
        }
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUrl, title]);

  async function handlePasteButton() {
    setError(null);
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType === "image/png" ? "png" : imgType === "image/webp" ? "webp" : "jpg";
          selectFile(new File([blob], `produit-colle.${ext}`, { type: imgType }));
          return;
        }
      }
      setError("Aucune image trouvée dans le presse-papiers. Copiez une image puis réessayez.");
    } catch {
      setError("Appuyez sur Ctrl+V (ou Cmd+V sur Mac) pour coller directement votre photo produit.");
    }
  }

  async function handleLaunch(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Veuillez d’abord coller, photographier ou importer une image produit.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      setStatusMessage("1/3 — Import sécurisé de la photo produit...");
      const formData = new FormData();
      formData.append("image", file);
      formData.append("title", title.trim() || "Mon produit TikTok");
      formData.append("durationSeconds", String(durationSeconds));
      formData.append("style", style);
      formData.append("language", language);
      formData.append("aspectRatio", aspectRatio);
      formData.append("brandColor", brandColor);

      const createRes = await fetch("/api/projects", {
        method: "POST",
        body: formData,
      });
      const createData = await createRes.json();
      if (!createRes.ok) {
        throw new Error(createData.error || "Erreur lors de l’import de la photo.");
      }

      const projectId = createData.project.id as string;
      try {
        sessionStorage.removeItem(PENDING_PHOTO_KEY);
      } catch {
        // ignore
      }

      setStatusMessage("2/3 — Analyse de la photo produit...");
      await fetch(`/api/projects/${projectId}/analyze`, { method: "POST" });

      setStatusMessage("3/3 — Génération du script publicitaire TikTok...");
      await fetch(`/api/projects/${projectId}/script`, { method: "POST" });

      router.push(`/projects/${projectId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
      setSubmitting(false);
      setStatusMessage(null);
    }
  }

  return (
    <form onSubmit={handleLaunch} className="grid gap-8 lg:grid-cols-12">
      {/* Left: Photo paste / upload / camera dropzone */}
      <div className="lg:col-span-7">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) selectFile(dropped);
          }}
          className={`glass-card relative flex min-h-[380px] flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center transition ${
            dragActive
              ? "border-violet-400 bg-violet-500/10"
              : "border-slate-700 hover:border-violet-500/60"
          }`}
        >
          {previewUrl ? (
            <div className="relative w-full max-w-sm">
              <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Aperçu produit"
                  className="max-h-[340px] w-full object-contain"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setPreviewUrl(null);
                  try {
                    sessionStorage.removeItem(PENDING_PHOTO_KEY);
                  } catch {
                    // ignore
                  }
                }}
                className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg hover:bg-rose-500"
                aria-label="Retirer l’image"
              >
                <X className="h-4 w-4" />
              </button>
              <p className="mt-3 text-xs text-slate-400">
                {file?.name} • {((file?.size ?? 0) / 1024 / 1024).toFixed(2)} Mo
              </p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600/25 to-blue-600/25 text-violet-300">
                <ImageIcon className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-white">
                Collez ou importez la photo de votre produit
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-400">
                Appuyez sur <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">Ctrl+V</kbd> pour coller directement une image, glissez-déposez un fichier, ou ouvrez la caméra.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handlePasteButton}
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-500/50 bg-violet-500/15 px-5 py-3 text-sm font-semibold text-violet-200 transition hover:bg-violet-500/25"
                >
                  <ClipboardPaste className="h-4 w-4" />
                  Coller une photo
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-500/50 bg-blue-500/15 px-5 py-3 text-sm font-semibold text-blue-200 transition hover:bg-blue-500/25"
                >
                  <Camera className="h-4 w-4" />
                  Prendre une photo
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
                >
                  <Upload className="h-4 w-4" />
                  Importer un fichier
                </button>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                JPEG, PNG ou WebP • Redimensionné automatiquement pour mobile
              </p>
              <p className="mt-1.5 max-w-sm text-[11px] text-amber-300/80">
                Astuce téléphone : si l’appareil photo ferme l’onglet, prenez la photo dans votre galerie puis cliquez sur <strong>« Importer un fichier »</strong>.
              </p>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              e.target.value = "";
              void selectFile(f);
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              e.target.value = "";
              void selectFile(f);
            }}
          />
        </div>
        {processingPhoto && (
          <p className="mt-2 flex items-center justify-center gap-2 text-xs text-violet-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Optimisation de la photo en cours...
          </p>
        )}
      </div>

      {/* Right: Ad settings */}
      <div className="glass-card flex flex-col gap-5 rounded-3xl p-6 lg:col-span-5">
        <div>
          <h3 className="text-lg font-bold text-white">Personnalisation rapide</h3>
          <p className="text-xs text-slate-400">
            Vous pourrez tout ajuster ensuite (prix, marque, script et vidéo).
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
            Nom du produit (optionnel)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex : Sérum Éclat Vitamine C"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Format
            </label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            >
              <option value="9:16">9:16 (TikTok / Reels)</option>
              <option value="1:1">1:1 (Carré)</option>
              <option value="16:9">16:9 (YouTube)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Durée
            </label>
            <select
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value) as DurationSeconds)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            >
              <option value={10}>10 secondes</option>
              <option value={15}>15 secondes</option>
              <option value={30}>30 secondes</option>
              <option value={60}>60 secondes</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
            Style publicitaire
          </label>
          <div className="grid grid-cols-2 gap-2">
            {AD_STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStyle(s.id as AdStyle)}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                  style === s.id
                    ? "border-violet-500 bg-violet-500/20 text-white"
                    : "border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-slate-600"
                }`}
              >
                <span className="block font-semibold">{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Langue
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
              Couleur de marque
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5">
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

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-3 text-xs text-violet-200">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{statusMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !file}
          className="btn-primary mt-auto flex w-full items-center justify-center gap-2 rounded-xl py-4 text-sm font-bold"
        >
          {submitting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <>
              <Sparkles className="h-5 w-5" />
              Analyser & créer ma pub TikTok
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
