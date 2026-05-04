import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAdminUser } from "@/lib/admin/auth";
import {
  getAdminSessionDetail,
  type AdminTimelineEntry,
} from "@/lib/admin/sessionDetail";
import { createAdminClient } from "@/lib/supabase/admin";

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
    <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap text-muted-foreground">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function TimelineEntry({ entry }: { entry: AdminTimelineEntry }) {
  return (
    <li className="border-b px-4 py-4 last:border-0">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="font-heading text-base font-semibold tracking-normal">
          {entryLabel(entry)}
        </h2>
        <time className="text-xs text-muted-foreground">
          {formatTimestamp(entry.occurredAt)}
        </time>
      </div>

      <div className="mt-3 flex flex-col gap-3 text-sm">
        {entry.kind === "ai_interaction" ? (
          <>
            {entry.promptText ? (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Prompt
                </p>
                <p>{entry.promptText}</p>
              </div>
            ) : null}
            {entry.responseText ? (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Response
                </p>
                <p>{entry.responseText}</p>
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">
              {entry.model} / {entry.responseDisposition ?? "unclassified"}
            </p>
            <JsonBlock value={entry.editDelta} />
          </>
        ) : null}

        {entry.kind === "safety_event" ? (
          <>
            <p className="text-xs text-muted-foreground">
              {entry.guardrailType} / {entry.layer} / {entry.severity}
            </p>
            {entry.triggerContent ? (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Trigger content
                </p>
                <p>{entry.triggerContent}</p>
              </div>
            ) : null}
            {entry.triggerContentError ? (
              <p className="text-sm text-destructive">
                {entry.triggerContentError}
              </p>
            ) : null}
            {entry.systemResponse ? (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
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
    <main className="min-h-screen bg-muted/20 p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <Link
          href="/admin"
          className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
        >
          Back to sessions
        </Link>

        <header className="flex flex-col gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              Admin
            </p>
            <h1 className="font-heading text-3xl font-bold tracking-normal">
              Session Detail
            </h1>
          </div>

          <dl className="grid gap-3 rounded-lg border bg-background p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Project</dt>
              <dd className="font-medium">{detail.projectName}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Opened</dt>
              <dd>{formatTimestamp(detail.startedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Closed</dt>
              <dd>{formatTimestamp(detail.endedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Child pseudonym</dt>
              <dd className="font-mono text-xs break-all">{detail.pseudonymId}</dd>
            </div>
          </dl>
        </header>

        <section
          aria-labelledby="response-counts-title"
          className="rounded-lg border bg-background p-4"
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
                className="rounded-md border bg-muted/20 p-3"
              >
                <dt className="text-xs text-muted-foreground">
                  {responseCount.label}
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {responseCount.count}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="overflow-hidden rounded-lg border bg-background">
          {detail.timeline.length > 0 ? (
            <ol>
              {detail.timeline.map((entry) => (
                <TimelineEntry key={entry.eventId} entry={entry} />
              ))}
            </ol>
          ) : (
            <div className="p-6 text-sm text-muted-foreground">
              No events were recorded for this session.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
