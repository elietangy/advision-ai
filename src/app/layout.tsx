import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AdVision AI — Transformez une photo produit en publicité vidéo TikTok & Reels",
  description:
    "Plateforme SaaS pour commerçants, entrepreneurs et créateurs : analyse photo IA, scripts publicitaires TikTok/Reels/Shorts et génération vidéo MP4 verticale.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#07090f] text-slate-50 font-sans">
        {children}
      </body>
    </html>
  );
}
