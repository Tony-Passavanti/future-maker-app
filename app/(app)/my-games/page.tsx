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
    <main className="flex flex-1 flex-col items-center gap-6 p-6">
      <div className="flex w-full max-w-3xl items-center justify-between">
        <h1 className="text-2xl font-semibold">My Games</h1>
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
                <Card>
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
        <p className="text-muted-foreground text-sm">No games yet.</p>
      )}
    </main>
  );
}
