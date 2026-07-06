import { ArrowRight, Clock3, Gamepad2, Sparkles } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

import { DeleteProjectButton } from "./DeleteProjectButton";
import { NewGameStarterModal } from "./NewGameStarterModal";

export default async function MyGamesPage() {
  // Auth + active-child gates live in proxy.ts. The projects_owner_select
  // RLS policy scopes the read to the active child via the JWT pseudonym_id
  // claim; no service role needed here.
  const supabase = await createClient();
  const { data: projects, error } = await supabase
    .from("projects")
    .select("id, name, last_edited_at")
    .order("last_edited_at", { ascending: false });
  if (error) {
    throw new Error(`Failed to load projects: ${error.message}`);
  }

  const projectCount = projects?.length ?? 0;

  return (
    <main className="bg-muted/20 flex flex-1 flex-col items-center p-4 sm:p-6">
      <div className="flex w-full max-w-6xl flex-col gap-6">
        <section className="border-border/70 bg-card rounded-lg border p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
                  <Gamepad2 className="size-4" aria-hidden="true" />
                </span>
                <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                  Game library
                </p>
              </div>
              <div className="space-y-1">
                <h1 className="font-heading text-3xl font-bold tracking-normal">
                  My Games
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm">
                  Pick up recent projects or start a top-down adventure from a
                  starter prompt.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="border-border/70 bg-muted/30 rounded-lg border px-3 py-2">
                <p className="text-muted-foreground text-xs">Projects</p>
                <p className="font-heading text-xl font-semibold">
                  {projectCount}
                </p>
              </div>
              <NewGameStarterModal />
            </div>
          </div>
        </section>

        {projects && projects.length > 0 ? (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <li key={project.id} className="group/project-card">
                <Card className="border-border/70 h-full rounded-lg border shadow-sm">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="truncate text-lg font-semibold">
                          {project.name}
                        </CardTitle>
                        <p className="text-muted-foreground mt-1 text-sm">
                          Top-down adventure
                        </p>
                      </div>
                      <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                        <Sparkles className="size-4" aria-hidden="true" />
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="mt-auto space-y-4">
                    <p className="text-muted-foreground flex items-center gap-2 text-sm">
                      <Clock3 className="size-4" aria-hidden="true" />
                      {formatLastEdited(project.last_edited_at)}
                    </p>
                    <div className="pointer-events-none grid grid-cols-2 gap-2 opacity-0 transition-opacity [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100 group-hover/project-card:pointer-events-auto group-hover/project-card:opacity-100 group-focus-within/project-card:pointer-events-auto group-focus-within/project-card:opacity-100">
                      <Link
                        href={`/games/${project.id}`}
                        aria-label={`Open ${project.name}`}
                        className={buttonVariants({
                          variant: "outline",
                          className: "w-full justify-between px-3",
                        })}
                      >
                        Open editor
                        <ArrowRight data-icon="inline-end" />
                      </Link>
                      <DeleteProjectButton
                        projectId={project.id}
                        projectName={project.name}
                      />
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <section className="border-brand-blue/35 bg-card rounded-lg border border-dashed p-6 text-center shadow-sm">
            <div className="font-heading bg-brand-blue/10 text-brand-blue-strong mx-auto mb-4 flex size-12 items-center justify-center rounded-lg text-lg font-bold">
              FMS
            </div>
            <h2 className="font-heading text-2xl font-bold tracking-normal">
              Ready to make your first game?
            </h2>
            <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm">
              Start with a top-down adventure and shape it in the editor.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}

function formatLastEdited(lastEditedAt: string | null): string {
  if (!lastEditedAt) {
    return "Last edited recently";
  }

  const lastEditedDate = new Date(lastEditedAt);
  if (Number.isNaN(lastEditedDate.getTime())) {
    return "Last edited recently";
  }

  return `Last edited ${new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(lastEditedDate)}`;
}
