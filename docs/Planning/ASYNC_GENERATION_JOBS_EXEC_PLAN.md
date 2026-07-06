# Async Generation Jobs and Pending-Asset UX

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. It must be maintained in accordance with
`docs/development/PLANS.md`. Each slice below still requires its own
`AGENTS.md` TDD slice plan before any code is written.

## Purpose / Big Picture

Today, when a child asks Chatty for a generated image (for example "draw my
character as a ninja hamster"), the whole generation runs inside one
synchronous Next.js server action: the OpenAI call, storage write, and signed
URL creation all happen while the child stares at a pending spinner and the
serverless function burns its time budget. This caps us at one asset per
request, makes long generations race function timeouts on Vercel, and blocks
the roadmap items that need many assets per request (re-theming an arcade
game's player, collectible, hazard, and background in one go).

After this plan, generation requests become **jobs**: rows in a new
`generation_jobs` Postgres table that a worker processes outside the child's
request. The child gets an immediate "I'm drawing that…" reply and keeps
playing or editing; when the job finishes, the finished preview arrives in the
existing approval dialog (the accept/reject/retry gate is unchanged — that
review moment is core product UX, not plumbing). The same machinery gives us
retention cleanup (purging abandoned previews) and, in the final milestone,
multi-asset batch generation with a review tray.

Observable outcome: a child submits an image prompt, immediately sees a
pending state and can keep interacting; within seconds-to-a-minute the
approval dialog opens with the preview; accepting promotes it into the game
exactly as today. Meanwhile `generation_jobs` shows the row moving
`queued → running → succeeded`.

## Progress

- [x] (2026-07-05) Plan authored.
- [ ] S1: `generation_jobs` migration, RLS, generated types.
- [ ] S2: Job runner route handler + processor for single-image jobs (flag-gated).
- [ ] S3: Client pending UX with Supabase Realtime subscription + polling fallback.
- [ ] S4: `stale_preview_cleanup` job kind (retention for abandoned previews).
- [ ] S5: Multi-asset batch jobs + review tray (may split into its own ExecPlan).
- [ ] S6: Env docs, Vercel Cron setup notes, `working-features.md`.

## Parallelization Plan

This initiative is intentionally mostly serial: S2 depends on S1's schema, S3
depends on S2's job lifecycle, and S5 depends on everything before it. S4 is
parallel-eligible beside S3 because it only adds a job kind and touches no UI.

- Slice S1: Job table and policies
  Status: serial
  Depends on: none
  Target base / PR base: `main` (branch `feat/generation-jobs-schema`)
  Owns: `supabase/migrations/**` (new migration), `types/database.types.ts`
  Shared-risk locks: Supabase migrations, generated DB types
  Validation: `supabase db reset`, `npm run verify`
  Working features update: deferred to S6

- Slice S2: Worker route + single-image job processing
  Status: serial
  Depends on: S1
  Target base / PR base: `main` (branch `feat/generation-jobs-worker`)
  Owns: `app/api/jobs/run/route.ts` (new), `lib/jobs/**` (new),
    enqueue branch in `lib/chatty/imagePreview.ts` behind `FMS_ASYNC_IMAGE_JOBS`
  Shared-risk locks: none beyond its owned files
  Validation: `npm run verify` (integration tests hit local Supabase)
  Working features update: deferred to S6

- Slice S3: Pending UX + realtime delivery
  Status: serial
  Depends on: S2
  Parallel with: S4
  Target base / PR base: `main` (branch `feat/generation-jobs-ux`)
  Owns: `components/game-engine/PixiChattyPanel.tsx` job-pending states,
    `lib/jobs/useJobStatus.ts` (new client hook), relevant E2E specs
  Avoids: `supabase/migrations/**`
  Dev server port: 3000 (`npm run dev`)
  Validation: `npm run verify`, `npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts`
  Working features update: deferred to S6

- Slice S4: Stale preview cleanup job
  Status: parallel-eligible after S2
  Depends on: S2
  Parallel with: S3
  Target base / PR base: `main` (branch `feat/preview-cleanup-job`)
  Owns: cleanup processor in `lib/jobs/**`, its tests
  Avoids: `components/**`
  Validation: `npm run verify`
  Working features update: deferred to S6

- Slice S5: Multi-asset batch + review tray
  Status: serial
  Depends on: S3
  Target base / PR base: `main` (branch `feat/asset-batch-review-tray`)
  Owns: batch job kind, review tray UI component, new E2E spec
  Note: large; re-scope into its own ExecPlan if it exceeds ~3 slices of work.
  Working features update: deferred to S6

- Slice S6: Documentation and deployment notes
  Status: serial
  Depends on: S3 (minimum shippable), ideally S5
  Owns: `docs/product/working-features.md`, `docs/development/env.md`
  Shared-risk locks: working-features.md
  Working features update: owns it

Merge policy: one slice per PR, squash-merge to `main` after the local
`code-reviewer` pass and the GitHub PR reviewer cycle.

## Surprises & Discoveries

- Observation: Supabase Realtime is already enabled in `supabase/config.toml`,
  so job-status delivery to the browser needs no new infrastructure.
  Evidence: `[realtime] enabled = true` in `supabase/config.toml`.

## Decision Log

- Decision: Queue on Postgres (a `generation_jobs` table claimed with
  `FOR UPDATE SKIP LOCKED`), worker as a Next.js route handler
  (`app/api/jobs/run/route.ts`) authenticated by a shared-secret header,
  triggered by Vercel Cron in production and invoked directly in dev/tests.
  Rationale: zero new vendors and zero new runtimes. The generation code
  (`lib/imageGeneration/*`) is TypeScript in this repo; running the worker
  inside Next.js reuses it unchanged, keeps secrets in Vercel per the locked
  env policy, and Postgres gives transactional claim semantics for free.
  Alternatives considered: Supabase Edge Functions (would require porting
  model-calling code to Deno and duplicating env handling), Inngest or
  Trigger.dev (better retries/fan-out orchestration, but a new vendor and SDK
  for a need we do not have yet). Revisit if per-job runtime approaches the
  Vercel function budget or batch fan-out needs real orchestration.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Client progress via Supabase Realtime subscription on the child's
  own job rows, with a server-action polling fallback.
  Rationale: realtime is already enabled; RLS scopes rows by the JWT
  `pseudonym_id` claim exactly like `projects`; no WebSocket infra of our own.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: The approval gate is unchanged. Async delivery ends at the same
  approval dialog (or review tray in S5); nothing hot-swaps into a game
  without the child accepting it.
  Rationale: accept/reject/retry is a product requirement and a locked UX
  decision, not an implementation detail.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Job payloads may carry prompt text while the job is live (the
  worker needs it to call the image model); on terminal status, the payload's
  prompt text is nulled unless `ai_logging` consent is active. Research/event
  logging continues to use the existing `events` / `ai_interactions` path and
  is unaffected.
  Rationale: keeps `generation_jobs` operational rather than becoming an
  unconsented shadow log of child text; consistent with the COPPA-gated
  raw-text locked decision.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Async path ships behind `FMS_ASYNC_IMAGE_JOBS=1`; the synchronous
  path remains until the async path has soaked, then is removed in a cleanup
  slice.
  Rationale: parallel implementation during migration reduces risk
  (per `docs/development/PLANS.md` guidance on parallel implementations).
  Date/Author: 2026-07-05 / Claude with Tony.

## Outcomes & Retrospective

(To be written as milestones complete.)

## Context and Orientation

This is a Next.js 16 App Router app (React 19, TypeScript, npm, Node 25) with
Supabase (Postgres, Auth, Storage, RLS). Server work happens in server actions
and (rarely) route handlers under `app/api/`; the only existing route handler
is `app/api/sessions/close/route.ts`, a useful pattern reference including its
auth handling.

The synchronous image flow this plan replaces lives in
`lib/chatty/imagePreview.ts`. Today it: checks consent (`ai_logging`) and the
prompt safety filter (`lib/chatty/promptFilter.ts`); enforces a rolling rate
limit (5 requests per 15 minutes) via the `image_generation_requests` table;
calls `lib/imageGeneration/generateImagePreview.ts` (OpenAI `gpt-image-1`,
1024×1024, PNG, or a deterministic fake when `FMS_FAKE_IMAGE_GENERATION=1`);
stores bytes in the **private** Supabase Storage bucket `image-previews` via
`lib/imageGeneration/storeGeneratedImage.ts`; and returns a signed preview URL
plus an HMAC-signed preview token. The child's accept action verifies the
token and promotes the object into the **public** `game-assets` bucket, then
writes the asset into the Pixi `GameDocument` manifest (persisted through
`game_documents` / append-only `game_document_versions`). Reject deletes the
staged preview. All of that per-asset logic is kept; only the *when and where
it runs* changes.

Terms. A "job" is a row in `generation_jobs` describing work to do
(`kind` + JSON `payload`), who owns it (`pseudonym_id`, `project_id`,
`session_id`), and its lifecycle (`status`: `queued`, `running`, `succeeded`,
`failed`, `cancelled`, plus `attempts`, timestamps, `result`, `error`).
"Claiming" means the worker atomically flips `queued → running` using
`SELECT … FOR UPDATE SKIP LOCKED` inside a transaction so two workers never
grab the same row — this is a standard Postgres queue idiom: rows locked by
one transaction are silently skipped by others instead of blocking. "Vercel
Cron" is Vercel's scheduled-invocation feature that can hit an HTTP endpoint
on a schedule (configured in `vercel.json`, which does not exist yet in this
repo and will be added in S6's deployment notes).

## Plan of Work

S1 adds the migration creating `generation_jobs` with the columns above,
indexes on `(status, created_at)` and `(pseudonym_id, created_at)`, RLS
enabled with exactly one policy: owner SELECT where `pseudonym_id` equals the
JWT `pseudonym_id` claim (mirror `projects_owner_select` in migration
`20260425000001`). No INSERT/UPDATE/DELETE policies — only the service-role
client (which bypasses RLS, `lib/supabase/admin.ts`) writes jobs. Add the
table to Realtime publication in the same migration. Regenerate
`types/database.types.ts`.

S2 adds `lib/jobs/` with three modules: `enqueue.ts` (service-role insert,
returns job id), `claim.ts` (transactional claim of up to N queued jobs), and
`processors/imagePreviewGeneration.ts`, which reuses
`generateImagePreview` + `storeGeneratedImage` and writes the signed preview
URL + preview token into `result`. Failures increment `attempts`; after 3
attempts the job is `failed` with a child-safe error message in `result`. Then
add `app/api/jobs/run/route.ts`: POST only, rejects requests whose
`x-jobs-secret` header does not equal `FMS_JOBS_RUNNER_SECRET`, claims and
processes up to a small batch (start with 3) within a bounded time budget, and
returns counts. In `lib/chatty/imagePreview.ts`, when `FMS_ASYNC_IMAGE_JOBS=1`,
the generate action performs the same consent/safety/rate-limit checks and
then enqueues instead of generating inline, returning `{ ok: true, jobId }`.

S3 adds the pending UX: `PixiChattyPanel` renders a "drawing" transcript state
for an in-flight job, a client hook (`lib/jobs/useJobStatus.ts`) subscribes to
the job row via the browser Supabase client (`lib/supabase/browser.ts`)
Realtime channel with a 5-second polling fallback through a small server
action, and on `succeeded` the existing approval dialog opens using the
`result` preview URL and token. E2E: with `FMS_FAKE_IMAGE_GENERATION=1` and
`FMS_ASYNC_IMAGE_JOBS=1`, the Playwright spec submits an image prompt, then
triggers processing by POSTing to `/api/jobs/run` with the dev secret, and
asserts the dialog opens and accept promotes to `game-assets` (reuse the flow
of `tests/e2e/pixi-chatty-image-accept.spec.ts`).

S4 adds `processors/stalePreviewCleanup.ts`: deletes `image-previews` objects
older than a TTL (48 hours) that were never promoted, plus their terminal job
rows past a retention window. Enqueued by the runner itself when invoked with
a `?maintenance=1` flag so cron drives it too.

S5 (large; consider splitting) adds `kind: "asset_batch"` whose payload names
multiple asset briefs (arcade roles: player, collectible, hazard, background —
role handling exists in `lib/chatty/arcadeImageAssets.ts`); the processor
enqueues child jobs and the parent completes when all children are terminal. A
review tray panel in the editor lists ready candidates, each going through the
same accept/reject/retry actions.

S6 documents: `FMS_JOBS_RUNNER_SECRET`, `FMS_ASYNC_IMAGE_JOBS` in
`.env.example` + `docs/development/env.md`; a `vercel.json` cron entry hitting
`/api/jobs/run` every minute (production note — actual Vercel config is
Tony's, per the locked rule that agents do not touch production settings);
`working-features.md` update.

## Concrete Steps

From the repository root:

    nvm use && npm install
    supabase start
    supabase db reset          # after S1, confirms migration applies
    npm run verify
    # exercise the worker locally after S2:
    #   set FMS_JOBS_RUNNER_SECRET=dev-secret in .env.local, npm run dev, then
    curl -X POST http://localhost:3000/api/jobs/run -H "x-jobs-secret: dev-secret"

Expected worker response shape: `{"claimed":1,"succeeded":1,"failed":0}`.

## Validation and Acceptance

After S3, with fakes on: submit "draw my character as a ninja" in the editor;
the transcript immediately shows a drawing/pending message and the input is
usable; POST `/api/jobs/run`; the approval dialog opens with the fake preview;
Accept writes the asset into the document manifest and it survives reload.
Verify in SQL that the job row is `succeeded` and, with `ai_logging` revoked
for a test child, that terminal payloads have prompt text nulled. Rate limit:
the sixth request in 15 minutes is refused before any job is enqueued. Safety:
a blocked prompt enqueues nothing and writes an encrypted safety event exactly
as today. All slice test commands: `npm run verify` plus the E2E specs named
in the Parallelization Plan; each new test must fail before its implementation
(paste red output in the PR).

## Idempotence and Recovery

Migrations are forward-only; `supabase db reset` reapplies them. The worker is
safe to invoke repeatedly (claiming skips locked/absent work; processing an
already-terminal job is a no-op). If a worker dies mid-job, the row stays
`running`; add a reaper rule in S4 (running > 10 minutes → `queued` with
attempts+1). The flag `FMS_ASYNC_IMAGE_JOBS` off restores the synchronous path
instantly at any point before the cleanup slice removes it.

## Interfaces and Dependencies

No new npm dependencies (Supabase JS client already provides Realtime). In
`lib/jobs/types.ts`, define:

    export type GenerationJobKind =
      | "image_preview_generation"
      | "stale_preview_cleanup"
      | "asset_batch";

    export type GenerationJobStatus =
      | "queued" | "running" | "succeeded" | "failed" | "cancelled";

    export type GenerationJob = {
      id: string;
      kind: GenerationJobKind;
      status: GenerationJobStatus;
      pseudonymId: string;
      projectId: string | null;
      sessionId: string | null;
      payload: Record<string, unknown>;
      result: Record<string, unknown> | null;
      error: string | null;
      attempts: number;
      createdAt: string;
      startedAt: string | null;
      finishedAt: string | null;
    };

Processors are `(job, deps) => Promise<JobOutcome>` pure-ish functions taking
injected Supabase/service clients so they unit-test like the existing
`lib/chatty/imagePreview.ts` tests (mock external I/O only, never the unit
under test).

## Artifacts and Notes

Provenance: from the 2026-07-05 architecture comparison; this is the
"generation plane" of the external proposal reduced to the smallest
infrastructure that unlocks parallel/queued generation on the existing
Vercel + Supabase stack. The proposal's placeholder-first creation pattern
becomes reachable once S5's batch jobs exist.
