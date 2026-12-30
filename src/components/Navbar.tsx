"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Sparkles, LayoutDashboard, PlusCircle, FolderOpen, CreditCard, Settings, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import type { UserDTO } from "@/lib/types";

interface NavbarProps {
  user?: UserDTO | null;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/me", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  const navItems = user
    ? [
        { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
        { href: "/create", label: "Créer une pub", icon: PlusCircle },
        { href: "/library", label: "Bibliothèque", icon: FolderOpen },
        { href: "/pricing", label: "Tarifs", icon: CreditCard },
        { href: "/settings", label: "Marque & Compte", icon: Settings },
      ]
    : [
        { href: "/#fonctionnalites", label: "Fonctionnalités", icon: Sparkles },
        { href: "/#modes", label: "Script & Vidéo", icon: PlusCircle },
        { href: "/pricing", label: "Tarifs", icon: CreditCard },
      ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#07090f]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-500 shadow-lg shadow-violet-600/30">
            <Sparkles className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-bold tracking-tight text-white">
            AdVision <span className="text-violet-400">AI</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-violet-500/15 text-violet-300"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-200">
                {user.creditsBalance} crédits • {user.plan.toUpperCase()}
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 px-3 py-1.5 text-sm text-slate-300 transition hover:border-slate-600 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth?mode=login"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:text-white"
              >
                Connexion
              </Link>
              <Link
                href="/auth?mode=register"
                className="btn-primary rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Commencer gratuitement
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 text-slate-200 md:hidden"
          aria-label="Ouvrir le menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="border-t border-slate-800 bg-[#0b0f1a] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-base font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Icon className="h-5 w-5 text-violet-400" />
                  {item.label}
                </Link>
              );
            })}
            {user ? (
              <button
                onClick={handleLogout}
                className="mt-2 flex items-center gap-3 rounded-xl border border-slate-700 px-4 py-3 text-left text-base font-medium text-rose-300"
              >
                <LogOut className="h-5 w-5" />
                Déconnexion ({user.creditsBalance} crédits)
              </button>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link
                  href="/auth?mode=login"
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-slate-700 py-3 text-center text-sm font-semibold text-slate-200"
                >
                  Connexion
                </Link>
                <Link
                  href="/auth?mode=register"
                  onClick={() => setOpen(false)}
                  className="btn-primary rounded-xl py-3 text-center text-sm font-semibold"
                >
                  Commencer
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
