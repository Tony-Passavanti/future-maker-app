import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PlatformerEditor } from "@/components/platformer/PlatformerEditor";
import { EditableProjectTitle } from "@/components/projects/EditableProjectTitle";
import { resolvePlatformerConfig } from "@/lib/platformer/config";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function findActiveSessionId(projectId: string) {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return null;
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return null;
  }

  const admin = createAdminClient();
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });

  const baseSessionQuery = () =>
    admin
      .from("sessions")
      .select("id")
      .eq("pseudonym_id", pseudonymId)
      .is("ended_at", null)
      .order("started_at", { ascending: false })
      .limit(1);

  const { data, error } = await baseSessionQuery()
    .filter("project_id", "eq", projectId)
    .maybeSingle();
  if (!error) {
    return data?.id ?? null;
  }
  if (!error.message.includes('column "project_id"')) {
    throw new Error(`Failed to load active session: ${error.message}`);
  }

  const { data: fallbackData, error: fallbackError } =
    await baseSessionQuery().maybeSingle();
  if (fallbackError) {
    throw new Error(`Failed to load active session: ${fallbackError.message}`);
  }
  return fallbackData?.id ?? null;
}

export default async function EditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Bail before hitting Postgres on a malformed slug — projects.id is a
  // uuid column and an invalid string would surface as a 500.
  if (!UUID_RE.test(id)) {
    notFound();
  }

  // RLS scopes the read to the active child's projects (slice E3a). A
  // non-owner request returns no row, which we surface as 404.
  const supabase = await createClient();
  const { data: project, error } = await supabase
    .from("projects")
    .select("id, name, game_state")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    throw new Error(`Failed to load project: ${error.message}`);
  }
  if (!project) {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col p-6">
      <div data-platformer-editor-chrome>
        <Link
          href="/my-games"
          className="text-muted-foreground hover:text-foreground mb-2 inline-flex w-fit items-center gap-1 text-sm"
        >
          <ArrowLeft className="size-4" /> Back to games
        </Link>
        <EditableProjectTitle
          projectId={project.id}
          initialName={project.name}
        />
      </div>
      <PlatformerEditor
        projectId={project.id}
        initialConfig={resolvePlatformerConfig(project.game_state)}
        activeSessionId={await findActiveSessionId(project.id)}
      />
    </main>
  );
}
