import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function MyAccountPage() {
  // Auth + child-profile gates live in proxy.ts. Any request that reaches this
  // page is an authenticated parent with an active child profile.
  const supabase = await createClient();

  const { data: children, error } = await supabase
    .from("child_profiles")
    .select("id, display_name")
    .is("deleted_at", null)
    .order("created_at", { ascending: true });
  if (error) {
    throw new Error(`Failed to load child profiles: ${error.message}`);
  }

  return (
    <main className="flex flex-1 flex-col items-center gap-6 bg-muted/20 p-4 sm:p-6">
      <div className="flex w-full max-w-3xl items-center justify-between">
        <h1 className="font-heading text-3xl font-bold tracking-normal">
          My Account
        </h1>
      </div>
      <ul className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
        {(children ?? []).map((child) => (
          <li key={child.id}>
            <Card className="rounded-lg border border-border/70 shadow-sm">
              <CardHeader className="pb-1">
                <CardTitle className="text-lg font-semibold">
                  {child.display_name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Link
                  href="/my-games"
                  className={buttonVariants({ className: "w-full sm:w-auto" })}
                >
                  Play
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
