import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { GameEditor } from "@/components/game-engine/GameEditor";
import { PlatformerEditor } from "@/components/platformer/PlatformerEditor";
import { EditableProjectTitle } from "@/components/projects/EditableProjectTitle";
import { EditorSessionProvider } from "@/components/sessions/EditorSessionProvider";
import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import { loadGameDocumentForUser } from "@/lib/game-engine/saveDocument";
import { listGameDocumentVersionsForUser } from "@/lib/game-engine/versionHistory";
import { resolvePlatformerConfig } from "@/lib/platformer/config";
import { loadEditorProjectForUser } from "@/lib/projects/loadEditorProject";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ProjectEngineKind = "pixi" | "platformer";

// Server-side seed for the EditorSessionProvider's initial value.
// On a fresh navigation there is no row yet and this returns null;
// the client-side tracker opens a row on mount and populates the
// context. On a reload while a previous session row is still open
// (pagehide beacon hadn't completed yet) this returns that row, so
// the context never flickers through null on first paint.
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

  const { data, error } = await admin
    .from("sessions")
    .select("id")
    .eq("pseudonym_id", pseudonymId)
    .eq("project_id", projectId)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`Failed to load active session: ${error.message}`);
  }
  return data?.id ?? null;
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

  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    notFound();
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    notFound();
  }

  const admin = createAdminClient();
  const loadedProject = await loadEditorProjectForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId: id,
  });
  if (!loadedProject.ok) {
    if (loadedProject.error === "Project not found.") {
      notFound();
    }
    throw new Error(loadedProject.error);
  }

  const project = loadedProject.project;
  const initialSessionId = await findActiveSessionId(project.id);
  const engineKind = resolveProjectEngineKind(project);
  let editor: ReactNode;

  if (engineKind === "platformer") {
    editor = (
      <PlatformerEditor
        projectId={project.id}
        initialConfig={resolvePlatformerConfig(project.game_state)}
      />
    );
  } else {
    const savedDocument = await loadGameDocumentForUser(admin, {
      authUserId: userData.user.id,
      activeChildId,
      projectId: project.id,
    });
    if (!savedDocument.ok) {
      throw new Error(savedDocument.error);
    }
    const versionHistory = await listGameDocumentVersionsForUser(admin, {
      authUserId: userData.user.id,
      activeChildId,
      projectId: project.id,
    });
    if (!versionHistory.ok) {
      throw new Error(versionHistory.error);
    }

    editor = (
      <GameEditor
        projectId={project.id}
        initialDocument={savedDocument.document ?? createDefaultGameDocument()}
        initialVersionId={savedDocument.versionId}
        initialVersionHistory={versionHistory.versions}
      />
    );
  }

  return (
    <main className="bg-muted/20 flex flex-1 flex-col p-4 sm:p-6">
      <div data-platformer-editor-chrome className="mb-5">
        <Link
          href="/my-games"
          className="text-muted-foreground hover:text-primary mb-2 inline-flex w-fit items-center gap-1 text-sm font-medium transition-colors"
        >
          <ArrowLeft className="size-4" /> Back to games
        </Link>
        <EditableProjectTitle
          projectId={project.id}
          initialName={project.name}
        />
      </div>
      <EditorSessionProvider
        projectId={project.id}
        initialSessionId={initialSessionId}
      >
        {editor}
      </EditorSessionProvider>
    </main>
  );
}

function resolveProjectEngineKind(project: {
  genre: string;
  template_id: string | null;
}): ProjectEngineKind {
  if (project.template_id === "new-engine-v1" || project.genre === "top_down") {
    return "pixi";
  }

  if (
    project.template_id === "platformer-v1" ||
    project.genre === "platformer" ||
    (project.template_id === null && project.genre === "freeform")
  ) {
    return "platformer";
  }

  return "pixi";
}
