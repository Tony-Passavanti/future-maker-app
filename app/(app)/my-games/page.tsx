import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

import { createPlatformerProject } from "./actions";

export default async function MyGamesPage() {
  // Auth + active-child gates live in proxy.ts. The projects_owner_select
  // RLS policy scopes the read to the active child via the JWT
  // pseudonym_id claim — no service role needed here.
  const supabase = await createClient();
  const { data: projects, error } = await supabase
    .from("projects")
    .select("id, name, last_edited_at")
    .order("last_edited_at", { ascending: false });
  if (error) {
    throw new Error(`Failed to load projects: ${error.message}`);
  }

  return (
    <main className="flex flex-1 flex-col items-center gap-6 bg-muted/20 p-4 sm:p-6">
      <div className="flex w-full max-w-3xl items-center justify-between">
        <h1 className="font-heading text-3xl font-bold tracking-normal">
          My Games
        </h1>
        <form action={createPlatformerProject}>
          <Button type="submit">New Game</Button>
        </form>
      </div>
      {projects && projects.length > 0 ? (
        <ul className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/games/${project.id}`}
                className="block focus:outline-none focus-visible:ring-2"
              >
                <Card className="rounded-lg border border-border/70 shadow-sm">
                  <CardHeader>
                    <CardTitle>{project.name}</CardTitle>
                  </CardHeader>
                  <CardContent />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="w-full max-w-3xl rounded-lg border border-dashed border-brand-blue/35 bg-card p-6 text-center shadow-sm">
          <div className="font-heading mx-auto mb-4 flex size-12 items-center justify-center rounded-lg bg-brand-blue/10 text-lg font-bold text-brand-blue-strong">
            FMS
          </div>
          <h2 className="font-heading text-2xl font-bold tracking-normal">
            Ready to make your first game?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Start with a Platformer and customize it with Chatty.
          </p>
        </div>
      )}
    </main>
  );
}
