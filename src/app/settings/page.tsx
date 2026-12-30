import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SettingsClient } from "@/components/SettingsClient";
import { getCurrentUser } from "@/lib/auth";
import { dbAll } from "@/lib/db";
import type { BrandDTO } from "@/lib/types";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?mode=login");

  const rows = await dbAll<{
    id: string;
    name: string;
    logo_url: string | null;
    primary_color: string;
    secondary_color: string;
    default_language: "fr" | "en";
    default_tone: BrandDTO["defaultTone"];
    website_url: string | null;
    is_default: number | boolean;
    created_at: string | Date;
  }>(
    `SELECT id, name, logo_url, primary_color, secondary_color, default_language, default_tone, website_url, is_default, created_at
     FROM brands WHERE user_id = ? ORDER BY is_default DESC, created_at DESC`,
    [user.id]
  );

  const brands: BrandDTO[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    logoUrl: r.logo_url,
    primaryColor: r.primary_color,
    secondaryColor: r.secondary_color,
    defaultLanguage: r.default_language,
    defaultTone: r.default_tone,
    websiteUrl: r.website_url,
    isDefault: Boolean(r.is_default),
    createdAt:
      typeof r.created_at === "string"
        ? r.created_at
        : new Date(r.created_at).toISOString(),
  }));

  return (
    <div className="flex min-h-screen flex-col bg-[#07090f]">
      <Navbar user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="mb-6 text-3xl font-bold text-white">Paramètres du compte & marque</h1>
        <SettingsClient user={user} initialBrands={brands} />
      </main>
      <Footer />
    </div>
  );
}
