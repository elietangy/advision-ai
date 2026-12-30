import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ProjectWorkspaceClient } from "@/components/ProjectWorkspaceClient";
import { getCurrentUser } from "@/lib/auth";
import { getUserProject } from "@/lib/projects";
import { getProviderCapabilities } from "@/lib/config";

export default async function ProjectPage(context: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?mode=login");

  const { id } = await context.params;
  const project = await getUserProject(id, user.id);
  if (!project) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-[#07090f]">
      <Navbar user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <ProjectWorkspaceClient
          initialProject={project}
          capabilities={getProviderCapabilities()}
          userCredits={user.creditsBalance}
          userPlan={user.plan}
        />
      </main>
      <Footer />
    </div>
  );
}
