# LLM-Interpreted Game Creation With a Plan Card

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. It must be maintained in accordance with
`docs/development/PLANS.md`. Each slice below still requires its own
`AGENTS.md` TDD slice plan (behavior, zone, test level, first failing test,
why it fails, out of scope, likely files) before any code is written.

## Purpose / Big Picture

Today a child creating a new game types an idea into the New Game modal on
`/my-games`, and a deterministic classifier in
`lib/starter-prompts/starterGeneration.ts` either recognizes the prompt shape
(story-adventure, key-door, catch/avoid, dodge/collect, soft-shooter,
maze-dot, customization-room) and creates a project instantly, or returns a
"needs a new prompt" classification. A child whose safe idea does not match a
recognized shape hits a wall. There is also no confirmation beat: supported
prompts create the game immediately, so the child never sees what the system
understood before it builds.

After this plan, two things change. First, every creation shows a **plan
card** — a kid-readable summary ("Here's what I understood: a game where a
ninja hamster collects cheese and dodges robot vacuums. Sound right?") with
**Make it!** and **Change my idea** buttons — before any project is created.
Second, when the deterministic classifier cannot support a safe prompt, a
consent-gated AI planner (Claude, via the same adapter pattern as the existing
Chatty edit path) interprets the idea and proposes a plan built from an
**existing hand-tuned template plus bounded customizations** (title, theme
palette, entity labels). The AI never invents mechanics, never emits arbitrary
document structure, and never sees a prompt the deterministic safety filter
blocked. This closes the biggest experience gap between the app and the
product vision while preserving the locked "AI edits are bounded and
schema-validated" architecture.

Observable outcome: a child types "a game where a robot dog rescues lost
socks in a laundry castle" (currently unsupported wording), sees a plan card
describing a rescue story-adventure with those labels, clicks **Make it!**,
and lands in the editor at `/games/[id]` playing a top-down game whose title,
quest item, and helper NPC echo their words.

## Progress

- [x] (2026-07-05) Plan authored.
- [ ] S1: Plan card confirmation step for the existing deterministic path.
- [ ] S2: AI planner adapter behind the starter plan contract, with fake client.
- [ ] S3: Bounded customization applier (title, palette theme, entity labels).
- [ ] S4: Wire the planner fallback into `createV1ProjectFromStarter`.
- [ ] S5: Interaction logging, env/docs updates, `working-features.md`.

## Parallelization Plan

S1, S2, and S3 are parallel-eligible after plan acceptance because they own
disjoint files. S4 is serial because it wires all three together inside the
shared server action. S5 is serial last because it owns shared-risk docs and
any migration.

- Slice S1: Plan card confirmation UI for deterministic creations
  Status: parallel-eligible
  Depends on: none
  Parallel with: S2, S3
  Target base / PR base: `main` (branch `feat/starter-plan-card`)
  Owns: `app/(app)/my-games/NewGameStarterModal.tsx`,
    `app/(app)/my-games/actions.ts`, `tests/e2e/new-game.spec.ts`
  Avoids: `lib/starter-prompts/plannerAnthropic.ts`, migrations
  Shared-risk locks: none
  Validation: `npm run verify`, `npx playwright test tests/e2e/new-game.spec.ts`
  Working features update: deferred to S5

- Slice S2: AI planner adapter + fake client
  Status: parallel-eligible
  Depends on: none
  Parallel with: S1, S3
  Target base / PR base: `main` (branch `feat/starter-planner-adapter`)
  Owns: `lib/starter-prompts/plannerAnthropic.ts` (new) and its test,
    `.env.example` planner fake flag line
  Avoids: `app/(app)/my-games/**`
  Shared-risk locks: none (`.env.example` is low-risk but coordinate)
  Validation: `npm run verify`
  Working features update: deferred to S5

- Slice S3: Bounded customization applier
  Status: parallel-eligible
  Depends on: none
  Parallel with: S1, S2
  Target base / PR base: `main` (branch `feat/starter-plan-customizations`)
  Owns: `lib/starter-prompts/applyPlanCustomizations.ts` (new) and its test
  Avoids: `app/(app)/my-games/**`, `lib/chatty/**`
  Shared-risk locks: none
  Validation: `npm run verify`
  Working features update: deferred to S5

- Slice S4: Wire planner fallback into the creation action
  Status: serial
  Depends on: S1, S2, S3
  Parallel with: none
  Target base / PR base: `main` (branch `feat/starter-planner-wiring`)
  Owns: `app/(app)/my-games/actions.ts`,
    `lib/starter-prompts/starterGeneration.ts`, `tests/e2e/new-game.spec.ts`
  Shared-risk locks: consent/safety boundary code paths (do not weaken)
  Validation: `npm run verify`, full `npx playwright test tests/e2e/new-game.spec.ts`
  Working features update: deferred to S5

- Slice S5: Logging, env docs, product docs
  Status: serial
  Depends on: S4
  Owns: `docs/product/working-features.md`, `docs/development/env.md`,
    any `supabase/migrations/**` needed for a new `ai_interactions`
    disposition value, `types/database.types.ts` if regenerated
  Shared-risk locks: migrations, generated DB types, working-features.md
  Validation: `npm run verify`, `supabase db reset`
  Working features update: owns it

Merge policy: one slice per PR, squash-merge to `main` after the local
`code-reviewer` subagent pass and the GitHub PR reviewer cycle described in
`AGENTS.md`.

## Surprises & Discoveries

- Observation: `lib/starter-prompts/plannerContract.ts` already exists with
  `buildFixtureStarterPromptPlan` and `validateStarterPromptPlan`, and the
  deterministic path already produces a validated `StarterPromptPlan` and a
  `childFacingSummary`. The contract seam for an AI planner was designed in
  advance; this plan fills it rather than inventing a new one.
  Evidence: `lib/starter-prompts/plannerContract.ts`,
  `StarterPromptClassification.childFacingSummary` in
  `lib/starter-prompts/starterGeneration.ts`.

## Decision Log

- Decision: The AI planner selects an existing template and fills bounded
  customization slots only. It cannot emit scenes, entities, systems, or any
  raw `GameDocument` structure.
  Rationale: preserves the locked architecture (AI output is always
  schema-validated and bounded), guarantees the "fun floor" of hand-tuned
  templates, and keeps prompt-injection surface at zero because the tool
  schema is closed (`additionalProperties: false`, enum template ids).
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Deterministic classification runs first; the AI planner is a
  fallback for safe-but-unsupported prompts only.
  Rationale: the deterministic path is free, instant, fully E2E-tested, and
  already covers the highest-volume prompt shapes. Model calls add cost and
  latency only where they add capability.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: The planner call is gated on active `ai_logging` consent, the same
  gate the Chatty edit path uses. Without consent, behavior is exactly today's
  deterministic-only behavior.
  Rationale: consistency with the existing consent boundary
  (`lib/consent/activeScopes.ts`); sending child prompt text to Anthropic is
  the same class of action as a Chatty model call. Never weaken consent
  boundaries (forbidden by `AGENTS.md`).
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Blocked prompts are decided by the existing deterministic filter
  (`lib/chatty/promptFilter.ts`) before any model call, unchanged.
  Rationale: matches the existing input-safety ordering; a blocked prompt must
  never reach a generative model.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Reuse model string `claude-sonnet-4-6` used by
  `lib/chatty/pixiAnthropic.ts`. Model upgrades are out of scope.
  Rationale: one model string to manage; changing models is an orthogonal
  decision.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: The plan card confirmation step applies to deterministic creations
  too, not just AI-planned ones.
  Rationale: the interpret-then-confirm beat is itself the AI-literacy lesson
  (the child learns the system interprets and can be redirected), and one
  creation flow is simpler than two.
  Date/Author: 2026-07-05 / Claude with Tony.

## Outcomes & Retrospective

(To be written as milestones complete.)

## Context and Orientation

This is a Next.js 16 App Router app (React 19, TypeScript strict, npm, Node
25 via `.nvmrc`) with Supabase (Postgres, Auth, Storage, row-level security).
There is no separate backend; server work happens in Next.js server actions.
Games are JSON documents (`GameDocument`, defined in
`lib/game-engine/types.ts`) rendered by a Pixi.js runtime and persisted in the
`game_documents` table plus append-only `game_document_versions`.

The creation flow today:

1. `/my-games` (`app/(app)/my-games/page.tsx`) renders a New Game button that
   opens `app/(app)/my-games/NewGameStarterModal.tsx`, a client component with
   Game name and Starter prompt fields.
2. Submitting calls the server action `createV1ProjectFromStarter` in
   `app/(app)/my-games/actions.ts`. It authenticates the parent, resolves the
   active child (`lib/projects/resolveActivePseudonym.ts`), and calls the
   starter generation entry point in
   `lib/starter-prompts/starterGeneration.ts`.
3. That module classifies the prompt deterministically (no model call) into
   `supported` / `constrained` / `deferred` / `blocked` using
   `lib/starter-prompts/fixtures.ts`, `templateCatalog.ts`,
   `capabilityRegistry.ts`, and the plan contract in `plannerContract.ts`.
   Supported prompts yield a `StarterPromptCreationOutcome` of kind `create`
   with a ready `GameDocument`; the action inserts a `projects` row, seeds the
   document version, and redirects to `/games/[id]`. Anything else returns a
   classification the modal displays, and no project is created.
4. Blocked prompts are detected with `lib/chatty/promptFilter.ts` (a
   deterministic regex list) and write an encrypted safety event
   (`lib/chatty/safetyEvent.ts`, AES-GCM via `lib/encryption.ts`).

Terms used below. A "plan card" is a UI element in the New Game modal showing
the child-facing summary of what will be built, with confirm/revise buttons.
The "planner" is a server-side adapter that sends the child's prompt and the
list of available template ids to Claude and receives one tool call whose JSON
is validated against a closed schema. A "closed schema" means a JSON Schema
with `additionalProperties: false` and enumerated values, so the model cannot
add fields or invent template ids. The "fake client" pattern means an
environment flag (like the existing `FMS_FAKE_CHATTY=1`) switches the adapter
to a deterministic local implementation so Playwright E2E tests never call a
real model; see `lib/chatty/pixiAnthropic.ts` and `playwright.config.ts` for
the existing example.

## Plan of Work

S1 changes the creation flow's shape: `createV1ProjectFromStarter` gains a
two-phase protocol. Phase one ("classify") returns the classification and
`childFacingSummary` without creating anything; phase two ("confirm") receives
the classification token/plan back and performs today's create-and-redirect.
The modal renders the plan card between phases. Existing E2E specs in
`tests/e2e/new-game.spec.ts` that assume immediate creation must be updated in
the same slice to click **Make it!**.

S2 adds `lib/starter-prompts/plannerAnthropic.ts`, modeled closely on
`lib/chatty/pixiAnthropic.ts`: an exported client type, a real Anthropic
implementation calling `claude-sonnet-4-6` with exactly one tool
(`propose_starter_plan`) whose input schema enumerates the template ids from
`templateCatalog.ts` and bounds every customization field (title max 60 chars,
palette theme from a fixed enum, entity labels max 40 chars each, summary max
280 chars), and a fake implementation selected by `FMS_FAKE_STARTER_PLANNER=1`
that maps marker phrases in the prompt to deterministic plans for E2E. The
adapter validates the tool output with `validateStarterPromptPlan` and returns
either a plan or a decline; malformed output is a decline, never an error
shown to the child.

S3 adds `lib/starter-prompts/applyPlanCustomizations.ts`: a pure function
taking the instantiated template `GameDocument` and the bounded customizations
and returning a new document with title, palette, and label changes applied.
Every label passes `filterChattyPrompt` and length caps; the result must pass
`normalizeGameDocument` (in `lib/game-engine/document.ts`) or the
customization is dropped in favor of template defaults.

S4 wires the fallback: in the classify phase, when the deterministic outcome
is not `create` and not `blocked`, and `ai_logging` is active for the child,
call the planner. A returned plan produces a plan card labeled as the AI's
interpretation; confirm instantiates the named template and applies
customizations via S3. A decline falls back to today's needs-new-prompt
response.

S5 logs planner calls as `ai_interaction` events through the existing
`lib/logEvent.ts` path (check whether the `ai_interactions` disposition values
are constrained by a migration; if so, add values such as `planner_accepted` /
`planner_declined` in a new migration and regenerate
`types/database.types.ts`), adds `FMS_FAKE_STARTER_PLANNER` to `.env.example`
and `docs/development/env.md`, and updates `docs/product/working-features.md`.

## Concrete Steps

All commands run from the repository root
(`C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app`).

    nvm use
    npm install
    supabase start
    npm run verify        # vitest + eslint + tsc; must be green before and after each slice
    npx playwright test tests/e2e/new-game.spec.ts

During S2/S4 development against the real model, set `ANTHROPIC_API_KEY` in
`.env.local`; for all automated tests set `FMS_FAKE_STARTER_PLANNER=1` (add it
to `playwright.config.ts` env alongside `FMS_FAKE_CHATTY`).

## Validation and Acceptance

Acceptance is behavioral. After S1: submitting a supported prompt ("catch
falling stars and avoid rocks") shows a plan card with a summary and does not
create a project until **Make it!** is clicked; **Change my idea** returns to
the editable prompt with nothing created (verify no new row in `projects`).
After S4: with `FMS_FAKE_STARTER_PLANNER=1`, a marker prompt the deterministic
classifier does not support (choose one and encode it in the fake, e.g. "a
robot dog rescues lost socks in a laundry castle") shows an AI plan card
naming the story-adventure template with those labels; confirming lands in
`/games/[id]` with the customized title visible and the document persisted in
`game_document_versions`. A blocked prompt ("a game with guns") still returns
the kid-friendly refusal, creates nothing, calls no model (assert the fake was
not invoked), and writes an encrypted safety event. With `ai_logging` consent
absent, the unsupported prompt behaves exactly as today (needs-new-prompt, no
model call). Run `npm run verify` and the E2E specs named per slice; every new
test must be shown failing before the implementation (TDD red output pasted in
the PR per the template).

## Idempotence and Recovery

Every slice is additive and flag-gated where behavior changes
(`FMS_FAKE_STARTER_PLANNER` for tests; the planner fallback itself activates
only for prompts that previously dead-ended, so no existing behavior is
removed except the immediate-create timing changed in S1). If S1's two-phase
protocol proves disruptive, it can be reverted independently — S2 and S3 are
pure additions with no callers until S4. Re-running `supabase db reset`
reapplies migrations cleanly. If a slice PR is abandoned, later slices must be
re-planned against `main`, and this document's Progress section updated.

## Interfaces and Dependencies

No new npm dependencies. In `lib/starter-prompts/plannerAnthropic.ts`, define:

    export type StarterPlannerResult =
      | { kind: "plan"; plan: StarterPromptPlan; childFacingSummary: string }
      | { kind: "decline"; reason: string };

    export type StarterPlannerClient = (input: {
      prompt: string;
      gameName: string;
      ageBand: StarterPromptAgeBand;
      availableTemplateIds: string[];
    }) => Promise<StarterPlannerResult>;

In `lib/starter-prompts/applyPlanCustomizations.ts`, define a pure function:

    export function applyPlanCustomizations(
      document: GameDocument,
      customizations: StarterPlanCustomizations,
    ): GameDocument;

`StarterPlanCustomizations` (in `lib/starter-prompts/types.ts`) carries only
`title?`, `paletteThemeId?` (enum), and `entityLabels?` (record of bounded
strings keyed by template slot). The Anthropic HTTP call mirrors
`lib/chatty/pixiAnthropic.ts` (fetch to `/v1/messages`, one forced tool call,
`ANTHROPIC_API_KEY` from env).

## Artifacts and Notes

Provenance: this initiative came from an architecture comparison (2026-07-05)
between this repo and an external proposal document; the confirmed direction
is the proposal's "interpretation, out loud" creation beat implemented on top
of this repo's existing deterministic template system rather than free-form
spec generation.
