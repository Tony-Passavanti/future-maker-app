import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

import { createV1Project } from "./actions";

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
    <main className="bg-muted/20 flex flex-1 flex-col items-center gap-6 p-4 sm:p-6">
      <div className="flex w-full max-w-3xl items-center justify-between">
        <h1 className="font-heading text-3xl font-bold tracking-normal">
          My Games
        </h1>
        <form action={createV1Project}>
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
                <Card className="border-border/70 rounded-lg border shadow-sm">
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
        <div className="border-brand-blue/35 bg-card w-full max-w-3xl rounded-lg border border-dashed p-6 text-center shadow-sm">
          <div className="font-heading bg-brand-blue/10 text-brand-blue-strong mx-auto mb-4 flex size-12 items-center justify-center rounded-lg text-lg font-bold">
            FMS
          </div>
          <h2 className="font-heading text-2xl font-bold tracking-normal">
            Ready to make your first game?
          </h2>
          <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm">
            Start with a top-down adventure and shape it with AI.
          </p>
        </div>
      )}
    </main>
  );
}
