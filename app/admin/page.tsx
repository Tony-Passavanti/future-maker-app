import { AlertTriangle, ArrowRight, Clock3, ShieldCheck } from "lucide-react";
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
  const flaggedCount = sessions.filter(
    (session) => session.hasSafetyEvent,
  ).length;
  const openCount = sessions.filter(
    (session) => session.endedAt === null,
  ).length;
  const eventCount = sessions.reduce(
    (total, session) => total + session.eventCount,
    0,
  );

  return (
    <main className="bg-muted/20 min-h-screen p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="border-border/70 bg-background rounded-lg border p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 space-y-2">
              <p className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase">
                Admin
              </p>
              <div className="space-y-1">
                <h1 className="font-heading text-3xl font-bold tracking-normal">
                  Session Review
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm">
                  Triage recent sessions, safety events, and AI responses.
                </p>
              </div>
            </div>
            <span className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-lg">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
          </div>
        </header>

        <section
          aria-label="Session review summary"
          className="grid gap-3 sm:grid-cols-3"
        >
          <SummaryMetric
            label="Needs review"
            value={flaggedCount}
            tone={flaggedCount > 0 ? "danger" : "neutral"}
          />
          <SummaryMetric label="Open sessions" value={openCount} />
          <SummaryMetric label="Logged events" value={eventCount} />
        </section>

        <section className="border-border/70 bg-background overflow-hidden rounded-lg border shadow-sm">
          {sessions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-muted/50 text-muted-foreground border-b text-xs uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Project
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Child pseudonym
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Opened
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Closed
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right font-medium"
                    >
                      Events
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right font-medium"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <tr
                      key={session.id}
                      className={cn(
                        "border-b last:border-0",
                        session.hasSafetyEvent && "bg-destructive/5",
                      )}
                    >
                      <td className="px-4 py-3">
                        <StatusBadge flagged={session.hasSafetyEvent} />
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {session.projectName}
                      </td>
                      <td className="max-w-72 px-4 py-3 font-mono text-xs break-all">
                        {session.pseudonymId}
                      </td>
                      <td className="text-muted-foreground px-4 py-3">
                        {formatTimestamp(session.startedAt)}
                      </td>
                      <td className="text-muted-foreground px-4 py-3">
                        {formatTimestamp(session.endedAt)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {session.eventCount}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/sessions/${session.id}`}
                          aria-label={`Review session for ${session.projectName}`}
                          className="text-primary focus-visible:ring-ring inline-flex items-center justify-end gap-1.5 rounded-md font-medium underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2"
                        >
                          Review session
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 p-8 text-center">
              <Clock3 className="text-muted-foreground size-8" aria-hidden />
              <p className="font-heading text-lg font-semibold">
                No sessions recorded yet
              </p>
              <p className="text-muted-foreground max-w-md text-sm">
                New sessions will appear here for admin review after players use
                the editor.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function SummaryMetric({
  label,
  tone = "neutral",
  value,
}: {
  label: string;
  tone?: "danger" | "neutral";
  value: number;
}) {
  return (
    <div
      className={cn(
        "border-border/70 bg-background rounded-lg border p-4 shadow-sm",
        tone === "danger" && "border-destructive/30 bg-destructive/5",
      )}
    >
      <p className="text-muted-foreground text-xs font-medium">{label}</p>
      <p
        className={cn(
          "font-heading mt-1 text-3xl font-semibold tabular-nums",
          tone === "danger" && "text-destructive",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function StatusBadge({ flagged }: { flagged: boolean }) {
  if (flagged) {
    return (
      <span className="border-destructive/30 bg-destructive/10 text-destructive inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium">
        <AlertTriangle className="size-3.5" aria-hidden="true" />
        Needs review
      </span>
    );
  }

  return (
    <span className="border-border/70 bg-muted/30 text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium">
      <ShieldCheck className="size-3.5" aria-hidden="true" />
      Clear
    </span>
  );
}
