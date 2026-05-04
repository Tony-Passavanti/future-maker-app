import Link from "next/link";

import { requireAdminUser } from "@/lib/admin/auth";
import { listAdminSessions } from "@/lib/admin/sessions";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

function formatTimestamp(value: string | null): string {
  if (!value) return "Open";
  return `${new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value))} UTC`;
}

export default async function AdminSessionsPage() {
  await requireAdminUser();
  const sessions = await listAdminSessions(createAdminClient());

  return (
    <main className="min-h-screen bg-muted/20 p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="flex flex-col gap-1">
          <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            Admin
          </p>
          <h1 className="font-heading text-3xl font-bold tracking-normal">
            Session Review
          </h1>
        </header>

        <section className="overflow-hidden rounded-lg border bg-background">
          {sessions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
                  <tr>
                    <th scope="col" className="w-10 px-4 py-3 font-medium">
                      <span className="sr-only">Safety event</span>
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Child pseudonym
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Project
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Opened
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Closed
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Events
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <tr
                      key={session.id}
                      className={cn(
                        "border-b last:border-0",
                        session.hasSafetyEvent && "text-destructive",
                      )}
                    >
                      <td className="px-4 py-3 text-center font-bold">
                        {session.hasSafetyEvent ? (
                          <span aria-label="Safety event triggered">!</span>
                        ) : null}
                      </td>
                      <td className="max-w-72 px-4 py-3 font-mono text-xs break-all">
                        {session.pseudonymId}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <Link
                          href={`/admin/sessions/${session.id}`}
                          className="underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {session.projectName}
                        </Link>
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3",
                          !session.hasSafetyEvent && "text-muted-foreground",
                        )}
                      >
                        {formatTimestamp(session.startedAt)}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3",
                          !session.hasSafetyEvent && "text-muted-foreground",
                        )}
                      >
                        {formatTimestamp(session.endedAt)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {session.eventCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-sm text-muted-foreground">
              No sessions have been recorded yet.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
