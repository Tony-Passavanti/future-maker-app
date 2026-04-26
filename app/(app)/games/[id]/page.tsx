import { notFound } from "next/navigation";

import { PlatformerPreview } from "@/components/platformer/PlatformerPreview";
import { createClient } from "@/lib/supabase/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    .select("id, name")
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
      <h1 className="mb-4 text-2xl font-semibold">{project.name}</h1>
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-5">
        <section
          data-testid="editor-preview-pane"
          aria-label="Game preview"
          className="bg-muted flex min-h-[420px] items-center justify-center rounded-lg border lg:col-span-3"
        >
          <PlatformerPreview />
        </section>
        <section
          data-testid="editor-chatty-pane"
          aria-label="Chatty"
          className="flex min-h-[320px] items-center justify-center rounded-lg border lg:col-span-2"
        >
          <p className="text-muted-foreground text-sm">
            Chatty lands with the AI edits.
          </p>
        </section>
      </div>
    </main>
  );
}
