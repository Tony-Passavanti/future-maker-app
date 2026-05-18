import { ArrowLeft, Bot, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAdminUser } from "@/lib/admin/auth";
import {
  getAdminSessionDetail,
  type AdminTimelineEntry,
} from "@/lib/admin/sessionDetail";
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

function entryLabel(entry: AdminTimelineEntry): string {
  if (entry.kind === "ai_interaction") {
    return entry.model.includes("image") ? "Image generation" : "Chatty";
  }
  if (entry.kind === "safety_event") {
    return "Safety event";
  }
  return entry.eventType.replaceAll("_", " ");
}

function JsonBlock({ value }: { value: unknown }) {
  if (value === null || value === undefined) return null;
  return (
    <pre className="bg-muted text-muted-foreground overflow-x-auto rounded-md p-3 text-xs whitespace-pre-wrap">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function TimelineEntry({ entry }: { entry: AdminTimelineEntry }) {
  const isSafetyEvent = entry.kind === "safety_event";

  return (
    <li
      className={cn(
        "border-b px-4 py-4 last:border-0",
        isSafetyEvent && "bg-destructive/5",
      )}
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              isSafetyEvent
                ? "bg-destructive/10 text-destructive"
                : "bg-primary/10 text-primary",
            )}
          >
            {isSafetyEvent ? (
              <ShieldAlert className="size-4" aria-hidden="true" />
            ) : (
              <Bot className="size-4" aria-hidden="true" />
            )}
          </span>
          <h2 className="font-heading text-base font-semibold tracking-normal">
            {entryLabel(entry)}
          </h2>
        </div>
        <time className="text-muted-foreground text-xs">
          {formatTimestamp(entry.occurredAt)}
        </time>
      </div>

      <div className="mt-3 flex flex-col gap-3 text-sm">
        {entry.kind === "ai_interaction" ? (
          <>
            {entry.promptText ? (
              <div>
                <p className="text-muted-foreground text-xs font-medium">
                  Prompt
                </p>
                <p>{entry.promptText}</p>
              </div>
            ) : null}
            {entry.responseText ? (
              <div>
                <p className="text-muted-foreground text-xs font-medium">
                  Response
                </p>
                <p>{entry.responseText}</p>
              </div>
            ) : null}
            <p className="text-muted-foreground text-xs">
              {entry.model} / {entry.responseDisposition ?? "unclassified"}
            </p>
            <JsonBlock value={entry.editDelta} />
          </>
        ) : null}

        {entry.kind === "safety_event" ? (
          <>
            <p className="text-muted-foreground text-xs">
              {entry.guardrailType} / {entry.layer} / {entry.severity}
            </p>
            {entry.triggerContent ? (
              <div>
                <p className="text-muted-foreground text-xs font-medium">
                  Trigger content
                </p>
                <p>{entry.triggerContent}</p>
              </div>
            ) : null}
            {entry.triggerContentError ? (
              <p className="text-destructive text-sm">
                {entry.triggerContentError}
              </p>
            ) : null}
            {entry.systemResponse ? (
              <div>
                <p className="text-muted-foreground text-xs font-medium">
                  System response
                </p>
                <p>{entry.systemResponse}</p>
              </div>
            ) : null}
          </>
        ) : null}

        {entry.kind === "event" ? <JsonBlock value={entry.payload} /> : null}
      </div>
    </li>
  );
}

export default async function AdminSessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminUser();
  const { id } = await params;
  const detail = await getAdminSessionDetail(createAdminClient(), id);
  if (!detail) {
    notFound();
  }

  return (
    <main className="bg-muted/20 min-h-screen p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <Link
          href="/admin"
          className="text-muted-foreground focus-visible:ring-ring inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-medium underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to sessions
        </Link>

        <header className="border-border/70 bg-background flex flex-col gap-4 rounded-lg border p-4 shadow-sm sm:p-5">
          <div>
            <p className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase">
              Admin
            </p>
            <h1 className="font-heading text-3xl font-bold tracking-normal">
              Session Detail
            </h1>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-muted-foreground text-xs">Project</dt>
              <dd className="font-medium">{detail.projectName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Opened</dt>
              <dd>{formatTimestamp(detail.startedAt)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Closed</dt>
              <dd>{formatTimestamp(detail.endedAt)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Child pseudonym</dt>
              <dd className="font-mono text-xs break-all">
                {detail.pseudonymId}
              </dd>
            </div>
          </dl>
        </header>

        <section
          aria-labelledby="response-counts-title"
          className="border-border/70 bg-background rounded-lg border p-4 shadow-sm"
        >
          <div className="mb-3">
            <h2
              id="response-counts-title"
              className="font-heading text-lg font-semibold tracking-normal"
            >
              Response counts
            </h2>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {detail.responseCounts.map((responseCount) => (
              <div
                key={responseCount.key}
                className="border-border/70 bg-muted/20 rounded-md border p-3"
              >
                <dt className="text-muted-foreground text-xs">
                  {responseCount.label}
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {responseCount.count}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-border/70 bg-background overflow-hidden rounded-lg border shadow-sm">
          {detail.timeline.length > 0 ? (
            <ol>
              {detail.timeline.map((entry) => (
                <TimelineEntry key={entry.eventId} entry={entry} />
              ))}
            </ol>
          ) : (
            <div className="text-muted-foreground p-6 text-sm">
              No events were recorded for this session.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
