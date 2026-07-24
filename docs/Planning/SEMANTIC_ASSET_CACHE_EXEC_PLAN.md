# Semantic Asset Cache Over the Shared Catalog

> **Superseded on 2026-07-24.** Do not execute this plan as written. Its
> Chatty catalog-offer UX and pgvector-first storage assumptions have been
> replaced by
> `docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_1_EXEC_PLAN.md` and
> `docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_2_EXEC_PLAN.md`.
> This file remains checked in as historical design evidence.

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. It must be maintained in accordance with
`docs/development/PLANS.md`. Each slice below still requires its own
`AGENTS.md` TDD slice plan before any code is written.

## Purpose / Big Picture

Every generated image costs real money and 5–30 seconds of child attention,
and the app already owns a growing library of pre-cleared, house-style assets:
the bundled catalog in `lib/game-engine/assetCatalog.ts` /
`lib/game-engine/assets.ts`, fed by accepted asset-factory batches
(moon-garden, coral-cove, and future batches under
`docs/Planning/asset-factory/`). Today that catalog is only reachable through
exact tag/alias matching in bounded Chatty operations ("place a mushroom
decoration"); a child asking Chatty to "draw a glowing blue crystal" triggers
a fresh OpenAI generation even though the crystal-pond batch already contains
a near-perfect match.

After this plan, image-flavored requests are first matched **semantically**
against the shared catalog using text embeddings. On a strong match, the child
is offered the catalog asset instantly ("I found this in our art collection —
want to use it, or should I draw a new one?") with the same accept path used
today; declining falls through to normal generation. Version 1 deliberately
restricts the reuse pool to bundled/shared-warehouse catalog assets — never
another child's generated images — because catalog assets are already
safety-cleared, license-cleared, and style-consistent.

Observable outcome: with fakes on, a Chatty prompt semantically close to a
seeded catalog entry shows the instant catalog offer (no generation call);
accepting places the catalog asset through the existing manifest-copy path;
a dissimilar prompt goes straight to generation as today.

## Progress

- [x] (2026-07-05) Plan authored.
- [x] (2026-07-24) Plan superseded before implementation by the two-phase
      AI-first semantic starter creation initiative.
- [ ] S1: pgvector migration + `catalog_asset_embeddings` table.
- [ ] S2: Embedding adapter + catalog ingestion script.
- [ ] S3: Similarity lookup module + threshold tests.
- [ ] S4: Catalog-offer UX in the Chatty image flow.
- [ ] S5: Env docs, ingestion runbook, `working-features.md`.

## Parallelization Plan

Serial by design: each slice consumes the previous slice's artifact (schema →
embeddings → lookup → UX → docs), and the initiative is small enough that
parallel coordination would cost more than it saves.

- Slice S1: owns `supabase/migrations/**` (new), `types/database.types.ts`.
  Shared-risk locks: migrations, generated DB types.
  Base: `main`, branch `feat/asset-embeddings-schema`.
- Slice S2: owns `lib/semanticCache/embeddings.ts` (new),
  `scripts/embedCatalogAssets.ts` (new), `.env.example` fake-flag line.
  Base: `main`, branch `feat/catalog-embeddings-ingest`.
- Slice S3: owns `lib/semanticCache/lookup.ts` (new) + tests.
  Base: `main`, branch `feat/semantic-lookup`.
- Slice S4: owns the offer branch in `lib/chatty/imagePreview.ts`,
  `components/game-engine/PixiChattyPanel.tsx` offer UI, E2E spec.
  Base: `main`, branch `feat/catalog-offer-ux`.
  Dev server port 3000.
- Slice S5: owns `docs/product/working-features.md`,
  `docs/development/env.md`. Shared-risk locks: working-features.md.

Validation for every slice: `npm run verify`; S4 adds
`npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts` plus a new
catalog-offer spec. Merge policy: one slice per PR, squash-merge to `main`
after local `code-reviewer` review and the GitHub PR reviewer cycle.

## Surprises & Discoveries

(Record measured similarity scores between test prompts and catalog entries
here — they are the evidence for threshold choices.)

## Decision Log

- Decision: Preserve this plan as historical evidence but do not implement its
  Chatty offer flow or pgvector-first schema. The replacement initiative uses
  typed starter-game roles, compatibility filters, coherent asset-set
  resolution, and a generated local index for the current catalog size. Date:
  2026-07-24.

- Decision: V1 reuse pool is the shared catalog only (bundled +
  shared-warehouse provenance). Reusing one child's generated assets for
  another child is explicitly deferred.
  Rationale: catalog assets are pre-cleared for safety, license, and style.
  Cross-child reuse of generated images raises privacy questions (a generated
  image can encode a child's prompt content) that deserve their own decision
  with Tony before any implementation.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Embeddings via OpenAI `text-embedding-3-small` (1536 dimensions).
  Rationale: the repo already carries `OPENAI_API_KEY`; the model is
  inexpensive (fractions of a cent per thousand requests) and more than
  adequate for short asset descriptions. Alternative embedding providers are a
  swap behind the adapter type if quality disappoints.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Similarity search in Postgres via the `pgvector` extension, which
  Supabase ships natively; no external vector database.
  Rationale: the catalog is hundreds of rows, not millions — a sequential scan
  with cosine distance is already fast; pgvector keeps everything in the
  existing stack, RLS-governed, and testable against local Supabase.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: The cache produces an *offer*, never a silent substitution. The
  child always chooses between the catalog match and fresh generation.
  Rationale: choice-and-iteration is the pedagogy; silent substitution would
  also make "draw me something new like X" impossible to express.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Starting similarity threshold 0.45 cosine similarity for offering,
  tuned with recorded examples during S3.
  Rationale: placeholder judgment; the S3 test suite embeds a dozen
  prompt/asset pairs and records scores so the threshold is chosen on
  evidence, not vibes. Update this entry with the final value.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Embedding lookups run synchronously inside the existing image
  action (an embedding call is ~tens of milliseconds), independent of the
  async-jobs initiative in
  `docs/Planning/ASYNC_GENERATION_JOBS_EXEC_PLAN.md`. If that plan lands
  first, the lookup happens at enqueue time and a hit avoids enqueueing a
  generation job at all.
  Rationale: no ordering dependency between the two plans.
  Date/Author: 2026-07-05 / Claude with Tony.

## Outcomes & Retrospective

(To be written as milestones complete.)

## Context and Orientation

This is a Next.js 16 App Router app with Supabase (Postgres, Auth, Storage,
RLS) and npm/Node 25. Games are `GameDocument` JSON (types in
`lib/game-engine/types.ts`) with an asset manifest; each manifest entry can
carry provenance (`source.type`: `bundled`, `shared-warehouse`, or
`project-generated`, see `GameAssetSource`). The shared catalog lives in
`lib/game-engine/assetCatalog.ts` (entries with ids, roles, tags, aliases,
style contracts) and `lib/game-engine/assets.ts`
(`copySharedCatalogAssetToManifest`, which is the existing, tested path for
placing a catalog asset into a document). Catalog art files are static files
under `public/game-engine-assets/**`. New catalog batches arrive through the
asset-factory workflow documented in `docs/Planning/asset-factory/`.

The image request flow this plan hooks into is `lib/chatty/imagePreview.ts`:
consent gate (`ai_logging`), prompt safety filter, rolling rate limit, OpenAI
`gpt-image-1` call (`lib/imageGeneration/generateImagePreview.ts`, faked by
`FMS_FAKE_IMAGE_GENERATION=1`), staging in the private `image-previews`
bucket, child approval dialog, promotion to the public `game-assets` bucket on
accept.

Terms. An "embedding" is a fixed-length vector of numbers a model produces
from text such that semantically similar texts get nearby vectors; "cosine
similarity" is the standard nearness measure (1.0 identical direction, 0.0
unrelated). "pgvector" is a Postgres extension adding a `vector` column type
and distance operators (`<=>` is cosine distance), enabled per-database with
`create extension vector`. "Ingestion" means the one-time (per batch) job of
computing and storing embeddings for every catalog entry.

## Plan of Work

S1 adds a migration: `create extension if not exists vector;` and table
`catalog_asset_embeddings` (`catalog_asset_id` text primary key,
`style_contract` text, `role` text, `source_text` text — the human-readable
description that was embedded, `embedding vector(1536)`, `embedded_at`
timestamptz). RLS enabled, no anon/authenticated policies (service-role reads
only — lookups happen in server code). Regenerate `types/database.types.ts`
(note: generated types may represent `vector` as `string`; that is fine, the
lookup module uses raw RPC/SQL).

S2 adds `lib/semanticCache/embeddings.ts`: an `EmbeddingClient` type, real
implementation calling OpenAI `/v1/embeddings` with
`model: "text-embedding-3-small"`, and a deterministic fake
(`FMS_FAKE_EMBEDDINGS=1`) that hashes input tokens into a stable pseudo-vector
so similar-by-construction test strings land near each other (documented in
the fake's test). Then `scripts/embedCatalogAssets.ts` (run with
`npx tsx scripts/embedCatalogAssets.ts`, or `node --experimental-strip-types`
per repo convention — match how existing `scripts/` files run): iterates
catalog entries, builds `source_text` as "<role>: <name>; tags: <tags>;
style: <style contract>", embeds, and upserts rows. Idempotent by primary
key; re-run after every accepted asset-factory batch (add this step to
`docs/Planning/asset-factory/workflow.md` in S5).

S3 adds `lib/semanticCache/lookup.ts`:
`findCatalogMatch({ text, role?, styleContract? })` embeds the query, runs a
cosine-distance query filtered by role/style when provided, and returns the
top entry with its similarity when above the threshold constant. Integration
tests (Zone 2, real local Supabase like `lib/game-engine/saveDocument.test.ts`)
seed embeddings with the fake client and assert: near match returned, far
match rejected, role filter respected. Record real measured scores in
Surprises & Discoveries.

S4 wires the offer: in the image request path, before reserving a rate-limit
slot or calling generation, run `findCatalogMatch` with the request text and
the arcade/decoration role already derived by the existing flow
(`lib/chatty/imageAssetKinds.ts` / `lib/chatty/arcadeImageAssets.ts`). On a
hit, return a new response kind that `PixiChattyPanel` renders as a catalog
offer card: the asset's image (its public static path), **Use this one**
(placing it through `copySharedCatalogAssetToManifest` and the existing
document-operation save path — no storage promotion needed, it is a bundled
asset), and **Draw something new** (proceeding to the normal generation flow).
The E2E spec drives both branches with `FMS_FAKE_EMBEDDINGS=1`.

S5 documents everything: env flags, ingestion runbook line in the
asset-factory workflow doc, `working-features.md` update.

## Concrete Steps

From the repository root:

    nvm use && npm install && supabase start
    supabase db reset                       # after S1
    npx tsx scripts/embedCatalogAssets.ts   # after S2 (FMS_FAKE_EMBEDDINGS=1 for a dry run)
    npm run verify
    npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts

Expected ingestion output: one line per catalog entry, e.g.
`embedded gem-01 (collectible, pixi-top-down-adventure-v1)` and a final count.

## Validation and Acceptance

After S4, with `FMS_FAKE_EMBEDDINGS=1` and seeded embeddings: a prompt
constructed to be near a seeded entry (the fake makes this deterministic)
shows the catalog offer card without consuming a rate-limit slot (assert
`image_generation_requests` unchanged) and without calling generation (assert
the image fake was not invoked); **Use this one** places the asset and the
manifest entry has `source.type = "shared-warehouse"` provenance and survives
reload; **Draw something new** produces the normal preview dialog. A prompt
far from all entries skips the offer entirely. `npm run verify` green; each
new test shown failing first (TDD red output in the PR).

## Idempotence and Recovery

Ingestion is an idempotent upsert; re-running is always safe. The lookup is
read-only; if the embeddings table is empty or the embedding call fails, the
flow must fall through to normal generation (test this explicitly — cache
outage must never block a child from creating). Dropping the table and
re-running ingestion is the full recovery path.

## Interfaces and Dependencies

No new npm runtime dependencies (`fetch` for embeddings; pgvector is a
database extension). In `lib/semanticCache/embeddings.ts`:

    export type EmbeddingClient = (input: { text: string }) => Promise<number[]>;

In `lib/semanticCache/lookup.ts`:

    export type CatalogMatch = {
      catalogAssetId: string;
      role: string;
      styleContract: string;
      similarity: number;
    };

    export function findCatalogMatch(input: {
      text: string;
      role?: string;
      styleContract?: string;
    }): Promise<CatalogMatch | null>;

Env: `FMS_FAKE_EMBEDDINGS` (tests), existing `OPENAI_API_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`.

## Artifacts and Notes

Provenance: from the 2026-07-05 architecture comparison. The external proposal
called for a semantic cache over *generated* assets; this plan lands the same
cost/latency win with a safer v1 scope (pre-cleared catalog only) and records
the cross-child reuse question as an explicit deferred decision.
