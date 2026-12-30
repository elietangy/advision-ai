import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-800/80 bg-[#06080d] py-10">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2.5 text-sm text-slate-400">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-500">
            <Sparkles className="h-4 w-4 text-white" />
          </span>
          <span>
            <strong className="text-slate-200">AdVision AI</strong> — Studio SaaS de publicités vidéo courtes.
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-slate-400">
          <Link href="/pricing" className="hover:text-white">
            Tarifs
          </Link>
          <Link href="/legal/cgu" className="hover:text-white">
            Conditions d’utilisation
          </Link>
          <Link href="/legal/confidentialite" className="hover:text-white">
            Confidentialité
          </Link>
        </div>
      </div>
    </footer>
  );
}
