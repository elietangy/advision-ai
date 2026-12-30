import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CreateStudioClient } from "@/components/CreateStudioClient";
import { getCurrentUser } from "@/lib/auth";

export default async function CreatePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?mode=login");

  return (
    <div className="flex min-h-screen flex-col bg-[#07090f]">
      <Navbar user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">
            Studio de création publicitaire
          </h1>
          <p className="mt-1 text-slate-400">
            Collez votre photo produit (<strong className="text-slate-200">Ctrl+V</strong>), importez un fichier ou utilisez la caméra mobile.
          </p>
        </div>
        <CreateStudioClient />
      </main>
      <Footer />
    </div>
  );
}
