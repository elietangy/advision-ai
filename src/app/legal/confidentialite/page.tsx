import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";

export default async function PrivacyPage() {
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-screen flex-col bg-[#07090f]">
      <Navbar user={user} />
      <main className="mx-auto max-w-4xl flex-1 px-4 py-12 text-slate-300 sm:px-6">
        <h1 className="text-3xl font-bold text-white">
          Politique de Confidentialité (Modèle à personnaliser)
        </h1>
        <p className="mt-4 text-sm text-amber-300">
          Note : À compléter avec votre raison sociale, adresse, DPO et durée de conservation avant ouverture commerciale (RGPD).
        </p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-white">1. Données collectées</h2>
            <p>Nom, adresse e-mail, mot de passe chiffré (scrypt), informations de marque et médias importés volontairement pour créer vos publicités.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">2. Séparation et sécurité</h2>
            <p>Chaque compte utilisateur accède exclusivement à ses propres projets, scripts et vidéos. Les sessions utilisent des cookies HttpOnly sécurisés.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">3. Suppression des données</h2>
            <p>Vous pouvez supprimer définitivement n’importe quel projet (ainsi que sa photo et sa vidéo MP4 associée) directement depuis l’interface.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
