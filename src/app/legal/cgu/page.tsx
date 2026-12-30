import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";

export default async function CguPage() {
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-screen flex-col bg-[#07090f]">
      <Navbar user={user} />
      <main className="mx-auto max-w-4xl flex-1 px-4 py-12 text-slate-300 sm:px-6">
        <h1 className="text-3xl font-bold text-white">
          Conditions Générales d’Utilisation (Modèle à personnaliser)
        </h1>
        <p className="mt-4 text-sm text-amber-300">
          Note : Ce document est un modèle de départ à faire valider par un conseiller juridique avant commercialisation.
        </p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-white">1. Objet du service</h2>
            <p>AdVision AI permet aux utilisateurs d’importer une photo produit afin de générer des scripts publicitaires et des vidéos promotionnelles courtes.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">2. Droits sur les contenus importés</h2>
            <p>L’utilisateur garantit disposer des droits nécessaires sur les photos, logos et informations commerciales transmis à la plateforme.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">3. Vérification des allégations publicitaires</h2>
            <p>Les suggestions IA (hypothèses, arguments, scripts) doivent toujours être vérifiées par l’utilisateur avant publication afin de respecter la réglementation publicitaire.</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">4. Crédits et abonnements</h2>
            <p>Le coût en crédits est affiché avant chaque génération. En cas d’échec technique de génération, les crédits débités pour la tâche sont remboursés automatiquement.</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
