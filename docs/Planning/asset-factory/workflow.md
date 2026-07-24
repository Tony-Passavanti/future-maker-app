# Asset Factory Workflow

This document defines the first-pass workflow for filling the Future Maker
Studio asset warehouse with reusable, safe, style-compatible game assets.
The workflow is intentionally file-based. Agents pass structured files between
stages so humans can inspect, edit, retry, and eventually automate the process.

This is not an ExecPlan. It does not authorize implementation work or code
changes by itself. When this workflow later becomes an implementation initiative,
create or update an ExecPlan using `docs/development/PLANS.md`.

## Goals

The asset factory should produce a static curated catalog first, with metadata
shaped so it can move into a database registry later without redesigning asset
IDs, roles, tags, or usage contracts.

The factory should solve three product problems:

- starter games should not all use the same character and scenery
- Chatty should be able to select a good existing asset before generating a new
  project-local image
- future game templates should have reusable packs of characters, props,
  scenery, collectibles, hazards, and UI pieces

## Current Repository Context

The current Pixi V1 engine already has a bundled asset catalog in
`lib/game-engine/assets.ts`. Game documents carry an `assets` manifest using the
types in `lib/game-engine/types.ts`. Accepted Chatty-generated images are
stored as project-local public assets and referenced by ID in the game document.

The static factory should extend that direction. Shared warehouse assets should
be curated and reusable. Project-local generated assets should remain separate
unless a future policy explicitly allows shared reuse.

## Pipeline Overview

1. Game Brief Generation creates game ideas with enough gameplay detail to
   imply asset needs.
2. Asset Requirements Analysis reads those game briefs and writes raw asset
   needs without deduping aggressively.
3. Catalog Planning consolidates raw needs into reusable warehouse candidates,
   assigns stable IDs, chooses style contracts, and emits production manifests.
4. Specialist Production creates new image assets by category from the
   production manifest using the Codex image generation tool with the latest
   Codex-supported GPT Image model.
5. Normalization prepares files for runtime use by enforcing format, dimensions,
   padding, transparency, and naming rules.
6. QA Review validates style fit, safety, dimensions, nonblank output,
   animation contracts, tags, anchors, and sample rendering.
7. Retry Queue writes a durable handoff for every `needs-retry` asset, naming
   the owning specialist, retry attempt, source QA finding, and required
   production work.
8. Retry Pass routes queued retry work back to the owning specialist while
   preserving the original asset ID, then returns the asset through
   normalization and QA again.
9. Catalog Integration adds accepted assets to the static catalog manifest and
   records rejected assets with retry reasons.
10. Gap Reporting compares accepted catalog coverage against target role, theme,
    and style counts so the next batch can focus on real warehouse gaps.

## Source Files

Each batch lives under `docs/Planning/asset-factory/batches/<batch-id>/`.

The batch files are:

- `game-briefs.json`: game ideas and gameplay descriptions
- `raw-asset-needs.json`: direct asset needs extracted from game briefs
- `catalog-plan.json`: deduped warehouse plan and pack organization
- `production-manifest.json`: source of truth for production agents
- `qa-report.json`: validation results and retry instructions
- `retry-queue.json`: explicit handoffs for assets that must be retried by
  owning specialist agents
- `accepted-catalog-manifest.json`: accepted assets ready to integrate
- `warehouse-gaps.json`: coverage report for the next batch
- `batch.json`: batch owner, status, target counts, and timestamps

The repository-level
`docs/Planning/asset-factory/runtime-coverage-gaps.json` is generated after
runtime integration rather than stored inside one batch. It records which
bounded supported starter fixtures use shared art and which roles retain a
known-good fallback.

The schemas and conventions for those files are in
`docs/Planning/asset-factory/catalog-schema.md`.

## Agent Roles

Agent role contracts live in `docs/Planning/asset-factory/agents/`.

Use the agents in this order:

1. `game-brief-generator.md`
2. `asset-requirements-analyst.md`
3. `catalog-planner.md`
4. one or more specialist production agents
5. `asset-normalizer.md`
6. `qa-reviewer.md`
7. the owning specialist production agents for any `retry-queue.json` item
8. `asset-normalizer.md` for retried outputs
9. `qa-reviewer.md` for retried outputs
10. `catalog-integrator.md`

The specialist agents may run in parallel after the catalog planner creates a
production manifest, as long as each agent owns separate asset IDs and output
directories.

## Style Contracts

Style contracts live in `docs/Planning/asset-factory/style-contracts/`.

Start with:

- `pixi-top-down-adventure-v1.md` for the current walkable-map adventure style
- `pixi-overhead-arcade-v1.md` for Galaga-like, catch/avoid, shooter, and fixed
  playfield games

Galaga is top-down in the broad camera sense, but it belongs to the overhead
arcade contract because its anchors, collision expectations, animation needs,
and backgrounds differ from the current Pixi adventure map.

## Shared Warehouse Policy

Shared catalog assets must be system-authored, licensed for use, or explicitly
reviewed for warehouse inclusion. Do not promote kid-generated project assets
into the shared warehouse by default.

During internal prototype, planning, and non-commercial demo work, accepted
factory assets may be generated, integrated into local/static game catalogs, and
used in games when they pass QA and carry complete generation metadata. Mark
those assets with the pending internal prototype license type recorded in
`docs/Planning/asset-factory/imagine-gen-license.md`.

Before the app goes live publicly or commercially, generated shared warehouse
assets must be reviewed against the actual approved Codex image generation and
GPT Image usage terms.
`license.type` must then match the approved terms recorded in
`docs/Planning/asset-factory/imagine-gen-license.md`. Do not ship public or
commercial generated warehouse assets while that license file is missing, stale,
or still marked pending.

Shared warehouse assets must not include:

- copyrighted characters or franchise references
- logos, brand marks, or readable text inside images
- personal names, personal identifiers, or project-private prompt content
- realistic gore, weapons emphasis, sexual content, or unsafe child-directed
  material
- hidden watermarks or signatures

## Image Generation Requirement

New image content produced by this factory must come from the Codex image
generation tool using the latest Codex-supported GPT Image model. As of the
2026-06-03 check against official OpenAI image generation docs, the target
model is `gpt-image-2`. For metadata, record this as
`generation.tool: "codex-image-gen"`, `generation.model: "gpt-image-2"`,
`generation.credentialSource: "codex-managed"`, and
`generation.appRuntimeApiKeyUsed: false`, then preserve the actual model, model
version or snapshot, and request IDs from the production run. Asset production
agents must not create production art by hand, with Python, with Pillow, with
SVG, with canvas, with HTML/CSS rendering, with procedural drawing, with
screenshots, or with any other manual image construction process.

The asset factory must not call the app's OpenAI image-generation server
actions, must not read or depend on `.env.local`, and must not use the app's
`OPENAI_API_KEY` or any other local app runtime credential. Those app
credentials are reserved for user-requested images created inside the running
Future Maker Studio app, such as Chatty image previews. Factory production runs
inside Codex and uses Codex-managed image generation access.

At the start of every new production batch, the catalog planner or production
lead must re-check official OpenAI/Codex model availability. If a newer
Codex-supported image generation model is available, use it and record that
actual model in every generated asset's `generation` metadata. Do not silently
fall back to an older model for cost, convenience, or prompt familiarity.

Existing checked-in assets may be referenced as catalog reuse candidates, but
specialist production agents do not create new shared warehouse art from code or
manual drawing. The only permitted non-model image operations are post-generation
normalization steps that preserve the generated subject: resizing, padding,
trimming bounds, deterministic alpha extraction from a simple requested
background, converting approved file formats, aligning frames, and validating
files. If normalization would require redrawing, repainting, compositing a new
subject, or inventing missing details, the asset must be sent back for another
Codex image generation attempt.

Current official OpenAI docs state that `gpt-image-2` does not support
transparent backgrounds directly. Runtime sprites, props, effects, and HUD
icons still need transparent backgrounds after normalization. For those assets,
production prompts should request an isolated subject on a simple solid
background, and the normalizer may remove only that background when doing so
does not alter the generated subject. If clean alpha extraction is not possible,
QA must mark the asset `needs-retry` or `blocked`.

## Production Rules

Every production request must name:

- asset ID
- role
- target style contract
- source need IDs
- default size
- default anchor
- tags and aliases
- file output expectations
- Codex image generation tool prompt, GPT Image model, credential boundary, and
  generation provenance
- character identity lock for every player-character, arcade-player-object, and
  NPC
- acceptance criteria

No specialist should produce an asset from prose alone. If the manifest is
missing required fields, the specialist should return a blocked item in the QA
report instead of guessing.

## Retry Rules

QA may mark an asset `needs-retry` when the concept is acceptable but production
or normalization failed. When QA marks any asset `needs-retry`, QA must also
create or update `retry-queue.json`. A retry is not considered routed merely
because `qa-report.json` contains `retryInstructions`.

Each retry queue item must name:

- retry work item ID
- asset ID
- owning specialist agent
- current status
- next retry attempt number
- source QA result or finding
- instructions the specialist must execute
- required output gates before the item can leave retry

The owning specialist agent must read `retry-queue.json`, regenerate the asset
with the Codex image generation tool using the latest Codex-supported GPT Image
model, preserve the original `assetId`, append new generation request
provenance, and return the asset through normalization and QA again.

Each asset gets at most three retry attempts per batch. After three failed
attempts, QA must mark the asset `rejected` or `blocked` with a clear reason.
Retry attempts may change prompts, pose instructions, or framing, but they must
not change the asset ID, source need IDs, pack ID, role, style contract, or
character identity lock without sending the item back to Catalog Planning.

Catalog Integration may proceed for accepted assets in the same batch, but it
must not treat a `needs-retry` asset as fully handled unless the corresponding
retry queue item is either `accepted-after-retry`, `deferred`, `rejected`, or
`blocked`. A queued or in-progress retry asset must remain out of
`accepted-catalog-manifest.json`.

## QA Gates

An asset is accepted only when:

- file names match the asset ID and frame contract
- file type is allowed by the target engine
- expected transparency is present for sprites and props
- image is nonblank and not mostly empty padding
- dimensions fit the contract or have an explicit reason
- visual style matches the style contract
- default anchor and size are plausible in a sample scene
- tags, aliases, role, and pack membership are present
- generation provenance confirms the Codex image generation tool and the
  recorded GPT Image model were used for new image content
- generation metadata confirms Codex-managed credentials were used and the app
  runtime API key was not used
- player-character, arcade-player-object, and NPC frames preserve the same
  identity lock across pose, direction, and animation changes
- safety and IP checks pass

Character assets must also satisfy their animation contract. A partial character
set should be marked as incomplete rather than silently accepted as a full
player-character asset.

## Static Catalog Now, Registry Later

For now, accepted assets can be represented as static metadata and files. Design
the metadata as if it will later become rows in a database registry.

Stable fields that should survive the database move:

- `assetId`
- `packId`
- `role`
- `styleContract`
- `src`
- `animations`
- `defaultSize`
- `defaultAnchor`
- `tags`
- `aliases`
- `license`
- `generation`
- `status`
- `source`

Future registry fields can add ownership, review state, moderation state,
embedding/search metadata, storage object IDs, generated prompt provenance, and
usage analytics without changing how game documents reference assets.

## Gap Reporting

After Catalog Integration, create or update `warehouse-gaps.json` for the batch.
The gap report compares accepted assets against target counts by role, style
contract, and theme tags. The Game Brief Generator should use this report as an
input for the next batch instead of inventing ideas without warehouse coverage
context.

After runtime integration, run
`node scripts/asset-factory/report-runtime-coverage.mjs` and verify it with
`node scripts/asset-factory/report-runtime-coverage.mjs --check`. The next Game
Brief Generator must read both the newest batch's `warehouse-gaps.json` and the
repository-level `runtime-coverage-gaps.json`. Prefer future briefs that address
reported fallback roles without copying any private prompt or identity data
into factory inputs.

## First Batch Guidance

The first useful batch should favor visible variety without overloading the
animation pipeline.

Recommended first batch:

- 4 to 6 complete player-character sets
- 8 to 12 NPC or static character variants
- 30 to 50 props, interactables, collectibles, and hazards
- 2 to 3 terrain/scenery packs
- 8 to 12 UI/HUD assets

If production time is constrained, prioritize props, collectibles, hazards, and
scenery before additional fully animated player-character sets.
