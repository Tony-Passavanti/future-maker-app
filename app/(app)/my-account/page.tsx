import { ArrowRight, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  const childCount = children?.length ?? 0;

  return (
    <main className="bg-muted/20 flex flex-1 flex-col items-center p-4 sm:p-6">
      <div className="flex w-full max-w-6xl flex-col gap-6">
        <section className="border-border/70 bg-card rounded-lg border p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </span>
                <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                  Parent workspace
                </p>
              </div>
              <div className="space-y-1">
                <h1 className="font-heading text-3xl font-bold tracking-normal">
                  My Account
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm">
                  Choose a child profile to continue into their game library.
                </p>
              </div>
            </div>
            <div className="border-border/70 bg-muted/30 rounded-lg border px-3 py-2">
              <p className="text-muted-foreground text-xs">Child profiles</p>
              <p className="font-heading text-xl font-semibold">{childCount}</p>
            </div>
          </div>
        </section>

        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(children ?? []).map((child) => (
            <li key={child.id}>
              <Card className="border-border/70 h-full rounded-lg border shadow-sm">
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
                      <UserRound className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-lg font-semibold">
                        {child.display_name}
                      </CardTitle>
                      <p className="text-muted-foreground mt-1 text-sm">
                        Active child profile
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="mt-auto">
                  <Link
                    href="/my-games"
                    className={buttonVariants({
                      className: "w-full justify-between sm:w-auto",
                    })}
                  >
                    Play
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
