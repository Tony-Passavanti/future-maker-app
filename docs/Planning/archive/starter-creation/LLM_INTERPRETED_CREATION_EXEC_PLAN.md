# LLM-Interpreted Game Creation With a Plan Card

> **Archived historical plan. Do not execute.** This initiative was completed
> in July 2026. Its deterministic-first direction for future free-form starter
> creation is superseded by
> `docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_1_EXEC_PLAN.md` and
> `docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_2_EXEC_PLAN.md`.

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. It must be maintained in accordance with
`docs/development/PLANS.md`. Each slice below still requires its own
`AGENTS.md` TDD slice plan (behavior, zone, test level, first failing test,
why it fails, out of scope, likely files) before any code is written.

## Purpose / Big Picture

Today a child creating a new game types a name plus an idea into the New Game
modal on `/my-games`, and a deterministic classifier in
`lib/starter-prompts/starterGeneration.ts` either recognizes the prompt shape
(story-adventure, key-door, catch/avoid, dodge/collect, soft-shooter,
maze-dot, customization-room) and creates a project instantly, or returns a
"needs a new prompt" classification. A child whose safe idea does not match a
recognized shape hits a wall. There is also no confirmation beat: supported
prompts create the game immediately, so the child never sees what the system
understood before it builds.

After this plan, three things change. First, the first modal step asks only for
the game idea, not a game name. Second, every creation shows a **plan card** —
a kid-readable summary ("Here's what I understood: a game where a ninja
hamster collects cheese and dodges robot vacuums. Sound right?"), an editable
recommended game name, and **Make it!** / **Change my idea** buttons — before
any project is created. Third, when the deterministic classifier cannot support
a safe prompt, a consent-gated AI planner (Claude, via the same adapter pattern
as the existing Chatty edit path) interprets the idea and proposes a plan built
from an **existing hand-tuned template plus bounded customizations** (theme
palette and entity labels). The AI never invents mechanics, never emits
arbitrary document structure, and never sees a prompt the deterministic safety
filter blocked. This closes the biggest experience gap between the app and the
product vision while preserving the locked "AI edits are bounded and
schema-validated" architecture.

Observable outcome: a child types "a game where a robot dog rescues lost
socks in a laundry castle" (currently unsupported wording), sees a plan card
describing a rescue story-adventure with those labels plus a recommended title
such as "Laundry Castle Rescue", optionally edits that name, clicks **Make
it!**, and lands in the editor at `/games/[id]` playing a top-down game whose
title, quest item, and helper NPC echo their words.

## Progress

- [x] (2026-07-05) Plan authored.
- [x] (2026-07-06) Tony accepted signed confirmation tokens, removal of the
  initial game-name field in favor of editable recommended names on the plan
  card, reuse of existing `response_disposition` values, and consent re-checks
  when confirming AI-origin plans.
- [x] (2026-07-06) Tony accepted the separate validated starter-planner
  proposal object for AI customizations.
- [x] (2026-07-06) S1 local implementation completed on branch
  `feat/starter-plan-card`, targeting integration branch
  `feat/llm-interpreted-creation`: plan card confirmation step with editable
  recommended game names for the existing deterministic path. Red/green E2E,
  `npm run verify`, targeted Playwright, and local code-reviewer pass are green.
- [x] (2026-07-06) S1 PR #216 squash-merged into
  `feat/llm-interpreted-creation` after the GitHub reviewer bot `+1` signal.
- [x] (2026-07-06) S2 local implementation completed on branch
  `feat/starter-planner-adapter`, targeting integration branch
  `feat/llm-interpreted-creation`: AI planner adapter behind the starter plan
  contract, with fake client and `.env.example` fake flag line. Red/green unit
  tests cover the initial adapter behavior plus local-review fixes for optional
  tool calls, invalid JSON, and oversized raw planner fields.
- [x] (2026-07-06) S2 PR #217 squash-merged into
  `feat/llm-interpreted-creation` after the GitHub reviewer bot `+1` signal.
- [x] (2026-07-06) S3 local implementation completed on branch
  `feat/starter-plan-customizations`, targeting integration branch
  `feat/llm-interpreted-creation`: bounded customization applier for palette
  themes and safe entity labels. Red/green unit test is green.
- [x] (2026-07-06) S3 PR #218 squash-merged into
  `feat/llm-interpreted-creation` after the GitHub reviewer bot `+1` signal.
- [x] (2026-07-06) S4 local implementation completed on branch
  `feat/starter-planner-wiring`, targeting integration branch
  `feat/llm-interpreted-creation`: planner fallback wired into the New Game
  classify/confirm flow with AI-origin plan cards, consent re-checks, and
  bounded customization application. Red/green unit and E2E tests are green.
- [x] (2026-07-06) S4 PR #219 squash-merged into
  `feat/llm-interpreted-creation` after the GitHub reviewer bot `+1` signal.
- [x] (2026-07-06) S5 local implementation completed on branch
  `feat/starter-planner-logging-docs`, targeting integration branch
  `feat/llm-interpreted-creation`: starter planner calls log `ai_interaction`
  events with planner status metadata, env docs include the fake starter
  planner flag, and `working-features.md` reflects the plan-card plus AI
  fallback flow. Red/green unit tests are green.
- [x] (2026-07-06) S5 PR #220 squash-merged into
  `feat/llm-interpreted-creation` after the GitHub reviewer bot `+1` signal.
- [x] (2026-07-06) Final integration PR #221 opened from
  `feat/llm-interpreted-creation` to `main` for Tony's final review; leave it
  unmerged until Tony explicitly approves merging the integration branch into
  `main`.
- [x] (2026-07-23) Reproduced a broader safe-miss routing gap with the exact
  submarine/sea-gems/sharks prompt. The word `drive` is rejected by a semantic
  pre-classifier gate, while `pilot` and `are` controls reach the classifier.
- [ ] Execute the serial C1-C4 follow-up in
  `docs/Planning/archive/starter-creation/STARTER_SAFE_MISS_CLASSIFIER_FOLLOWUP_EXEC_PLAN.md`
  before
  treating broad safe-miss routing as complete.

## Parallelization Plan

S1, S2, and S3 were originally parallel-eligible after plan acceptance because
they own disjoint files. Tony's execution request for this run overrides that
parallel option: execute every slice serially against the long-running
integration branch `feat/llm-interpreted-creation`. S4 is still serial because
it wires all three earlier slices together inside the shared server action. S5
is serial last because it owns shared-risk docs and env documentation.

- Slice S1: Plan card confirmation UI and editable recommended names for
  deterministic creations
  Status: parallel-eligible
  Depends on: none
  Parallel with: S2, S3
  Target base / PR base: `feat/llm-interpreted-creation` (branch
  `feat/starter-plan-card`)
  Owns: `app/(app)/my-games/NewGameStarterModal.tsx`,
    `app/(app)/my-games/actions.ts`,
    `app/(app)/my-games/starterActionState.ts`,
    `tests/e2e/new-game.spec.ts`
  Avoids: `lib/starter-prompts/plannerAnthropic.ts`, migrations
  Shared-risk locks: none
  Validation: `npm run verify`, `npx playwright test tests/e2e/new-game.spec.ts`
  Working features update: deferred to S5

- Slice S2: AI planner adapter + fake client
  Status: parallel-eligible
  Depends on: none
  Parallel with: S1, S3
  Target base / PR base: `feat/llm-interpreted-creation` (branch
  `feat/starter-planner-adapter`)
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
  Target base / PR base: `feat/llm-interpreted-creation` (branch
  `feat/starter-plan-customizations`)
  Owns: `lib/starter-prompts/applyPlanCustomizations.ts` (new) and its test
  Avoids: `app/(app)/my-games/**`, `lib/chatty/**`
  Shared-risk locks: none
  Validation: `npm run verify`
  Working features update: deferred to S5

- Slice S4: Wire planner fallback into the creation action
  Status: serial
  Depends on: S1, S2, S3
  Parallel with: none
  Target base / PR base: `feat/llm-interpreted-creation` (branch
  `feat/starter-planner-wiring`)
  Owns: `app/(app)/my-games/actions.ts`,
    `lib/starter-prompts/starterGeneration.ts`, `tests/e2e/new-game.spec.ts`
  Shared-risk locks: consent/safety boundary code paths (do not weaken)
  Validation: `npm run verify`, full `npx playwright test tests/e2e/new-game.spec.ts`
  Working features update: deferred to S5

- Slice S5: Logging, env docs, product docs
  Status: serial
  Depends on: S4
  Owns: `docs/product/working-features.md`, `docs/development/env.md`,
    `.env.example`
  Shared-risk locks: working-features.md and env docs
  Validation: `npm run verify`
  Working features update: owns it

Merge policy: one slice per PR, squash-merge each slice to
`feat/llm-interpreted-creation` after the local `code-reviewer` subagent pass
and the GitHub PR reviewer cycle described in `AGENTS.md`. After S5 merges,
open a final PR from `feat/llm-interpreted-creation` to `main`, complete the
same verification and reviewer loop, and leave it unmerged for Tony's final
review.

## Surprises & Discoveries

- Observation: `lib/starter-prompts/plannerContract.ts` already exists with
  `buildFixtureStarterPromptPlan` and `validateStarterPromptPlan`, and the
  deterministic path already produces a validated `StarterPromptPlan` and a
  `childFacingSummary`. The contract seam for an AI planner was designed in
  advance; this plan fills it rather than inventing a new one.
  Evidence: `lib/starter-prompts/plannerContract.ts`,
  `StarterPromptClassification.childFacingSummary` in
  `lib/starter-prompts/starterGeneration.ts`.

- Observation: a planner-output denylist is still reused as a raw-prompt
  eligibility gate, so an ambiguous gameplay verb can prevent structured
  interpretation entirely.
  Evidence: on 2026-07-23, the exact submarine prompt returned
  `not_attempted_ineligible` because it contained `drive`; otherwise identical
  `pilot` and `are` variants passed eligibility. The failure happened before the
  classifier and was not a template-capability decision.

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

- Decision: deterministic pre-model checks may make final routing decisions only
  for literal safety, privacy, consent, protected-IP, and clearly unsupported
  product boundaries; safe ambiguous gameplay language must reach the structured
  classifier when consent permits.
  Rationale: the deterministic parser remains a useful fast path, but semantic
  output terms such as `drive` cannot reliably distinguish an unsupported driving
  system from ordinary player-role wording. Letting safe misses reach the
  bounded classifier preserves fail-closed policy while removing prompt-wording
  as a hidden product gate.
  Date/Author: 2026-07-23 / Codex with Tony.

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

- Decision: The confirm step must use a short-lived signed starter-plan token,
  not a client-editable raw plan.
  Rationale: the browser can edit hidden fields and JSON payloads. The server
  must only create from a plan it produced, bound to the authenticated parent,
  active child, prompt, plan origin, and expiry. Reuse the existing
  domain-separated HMAC/HKDF pattern in `lib/chatty/imagePreview.ts` rather
  than trusting client state.
  Date/Author: 2026-07-06 / Tony with Codex.

- Decision: The New Game modal no longer asks for a game name in the first
  step. The plan card presents an editable recommended game name, and confirm
  saves the final reviewed name.
  Rationale: naming is part of the interpretation beat. The child should see
  what the system thinks the game is before the project exists, while retaining
  control to edit or replace the suggested name before creation.
  Date/Author: 2026-07-06 / Tony.

- Decision: Planner logging reuses the existing `response_disposition` enum
  values instead of adding planner-specific values such as
  `planner_accepted` or `planner_declined`.
  Rationale: avoids a migration and admin/reporting churn for a distinction
  that can live in the event payload. Use existing dispositions such as
  `accepted` and `unsupported`, with planner-specific metadata recorded in
  `payload`.
  Date/Author: 2026-07-06 / Tony with Codex.

- Decision: AI-origin plan confirmation re-checks active `ai_logging` consent
  before creation.
  Rationale: consent can change between the plan-card response and the confirm
  click. If `ai_logging` is revoked after a model-produced plan is shown, the
  server must not create from that AI plan; it should fall back to
  deterministic-only behavior.
  Date/Author: 2026-07-06 / Tony with Codex.

- Decision: AI customization data lives in a separate validated
  `StarterPlannerProposal` object beside `StarterPromptPlan`, not inside
  `StarterPromptPlan`.
  Rationale: `StarterPromptPlan` is the stable, closed, mechanics-level
  interpretation contract used by deterministic classification, fixtures, and
  safety validation. Keeping AI decoration fields separate avoids broadening
  that safety-critical schema while still letting the signed confirmation token
  carry both the validated plan and the validated proposal. The proposal owns
  `recommendedGameName` plus bounded customizations such as palette theme and
  entity-label overrides.
  Date/Author: 2026-07-06 / Tony with Codex.

## Outcomes & Retrospective

The first starter prompt routing and reliability follow-ups are tracked in
`docs/Planning/archive/starter-creation/STARTER_PROMPT_ROUTING_EXEC_PLAN.md` and
`docs/Planning/archive/starter-creation/STARTER_PLANNER_RELIABILITY_EXEC_PLAN.md`.
They established the
deterministic fast path, consent-gated structured classification, server-owned
plan assembly, and bounded retries, and they proved the protected rocket prompt
could create a game reliably. The 2026-07-23 submarine reproduction showed that
the broader safe-miss invariant is not yet complete: semantic pre-classifier
gating can still reject ordinary gameplay language, and the classifier is not
shown the same capability rules its output must satisfy. The remaining work is
defined in
`docs/Planning/archive/starter-creation/STARTER_SAFE_MISS_CLASSIFIER_FOLLOWUP_EXEC_PLAN.md`.

## Resolved Customization Contract

AI customization fields live in a separate validated proposal object, not inside
`StarterPromptPlan`. Current repo code defines `StarterPromptPlan` in
`lib/starter-prompts/types.ts`, and `validateStarterPromptPlan` intentionally
rejects any key outside the existing closed plan schema. This plan should keep
that closed schema intact.

Add `StarterPlannerProposal` as the AI planner's companion output. It carries
`recommendedGameName` and `customizations`. The signed confirmation token
includes both the validated `StarterPromptPlan` and validated
`StarterPlannerProposal`. Deterministic classification can either produce the
same proposal shape from existing plan fields or use a minimal proposal with a
recommended name and empty customizations. This keeps deterministic and AI paths
on one creation flow without pretending every plan has optional decoration
fields.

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
the child-facing summary of what will be built, an editable recommended game
name, and confirm/revise buttons.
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
two-phase protocol. Phase one ("classify") accepts only the starter prompt and
returns the classification, `childFacingSummary`, a recommended game name, and
a short-lived signed starter-plan token without creating anything. Phase two
("confirm") receives the signed token plus the final reviewed game name and
performs today's create-and-redirect. The server verifies the token, binds it
to the authenticated parent and active child, sanitizes the final game name,
and creates the project. The modal renders the plan card between phases.
Existing E2E specs in `tests/e2e/new-game.spec.ts` that assume immediate
creation must be updated in the same slice to click **Make it!**.

S2 adds `lib/starter-prompts/plannerAnthropic.ts`, modeled closely on
`lib/chatty/pixiAnthropic.ts`: an exported client type, a real Anthropic
implementation calling `claude-sonnet-4-6` with exactly one tool
(`propose_starter_plan`) whose input schema enumerates the template ids from
`templateCatalog.ts` and bounds every proposal field (recommended game name max
60 chars, palette theme from a fixed enum, entity labels max 40 chars each,
summary max 280 chars), and a fake implementation selected by
`FMS_FAKE_STARTER_PLANNER=1` that maps marker phrases in the prompt to
deterministic plans for E2E. The adapter validates the tool output with
`validateStarterPromptPlan` plus a new `validateStarterPlannerProposal`
function, and returns either a plan/proposal pair or a decline; malformed
output is a decline, never an error shown to the child.

S3 adds `lib/starter-prompts/applyPlanCustomizations.ts`: a pure function
taking the instantiated template `GameDocument` and the bounded customizations
and returning a new document with palette and label changes applied. The final
reviewed game name from the plan card, not a hidden AI title field, sets the
project name and document title. Every label passes `filterChattyPrompt` and
length caps; the result must pass `normalizeGameDocument` (in
`lib/game-engine/document.ts`) or the customization is dropped in favor of
template defaults.

S4 wires the fallback: in the classify phase, when the deterministic outcome
is not `create` and not `blocked`, and `ai_logging` is active for the child,
call the planner. A returned plan produces a plan card labeled as the AI's
interpretation with an editable recommended game name; confirm re-checks
`ai_logging` consent, verifies the signed token, instantiates the named
template, and applies customizations via S3. A decline falls back to today's
needs-new-prompt response.

S5 logs planner calls as `ai_interaction` events through the existing
`lib/logEvent.ts` path, reusing existing `response_disposition` values and
putting planner-specific status in the event payload. It also adds
`FMS_FAKE_STARTER_PLANNER` to `.env.example` and
`docs/development/env.md`, and updates `docs/product/working-features.md`.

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
falling stars and avoid rocks") shows a plan card with a summary and an
editable recommended game name, and does not create a project until **Make
it!** is clicked; **Change my idea** returns to the editable prompt with
nothing created (verify no new row in `projects`).
After S4: with `FMS_FAKE_STARTER_PLANNER=1`, a marker prompt the deterministic
classifier does not support (choose one and encode it in the fake, e.g. "a
robot dog rescues lost socks in a laundry castle") shows an AI plan card
naming the story-adventure template with those labels and a recommended game
name; confirming lands in `/games/[id]` with the reviewed name visible and the
document persisted in `game_document_versions`. A blocked prompt ("a game with
guns") still returns the kid-friendly refusal, creates nothing, calls no model
(assert the fake was not invoked), and writes an encrypted safety event. With
`ai_logging` consent absent, the unsupported prompt behaves exactly as today
(needs-new-prompt, no model call). If `ai_logging` is revoked after an AI plan
card is shown but before confirm, confirm must not create from the AI plan.
Run `npm run verify` and the E2E specs named per slice; every new test must be
shown failing before the implementation (TDD red output pasted in the PR per
the template).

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

    export type StarterPlannerProposal = {
      recommendedGameName: string;
      customizations: StarterPlanCustomizations;
    };

    export type StarterPlannerResult =
      | {
          kind: "plan";
          plan: StarterPromptPlan;
          childFacingSummary: string;
          proposal: StarterPlannerProposal;
        }
      | { kind: "decline"; reason: string };

    export type StarterPlannerClient = (input: {
      prompt: string;
      ageBand: StarterPromptAgeBand;
      availableTemplateIds: string[];
    }) => Promise<StarterPlannerResult>;

In `lib/starter-prompts/applyPlanCustomizations.ts`, define a pure function:

    export function applyPlanCustomizations(
      document: GameDocument,
      customizations: StarterPlanCustomizations,
    ): GameDocument;

`StarterPlanCustomizations` (in `lib/starter-prompts/types.ts`) carries only
`paletteThemeId?` (enum) and `entityLabels?` (record of bounded strings keyed
by template slot). The reviewed plan-card name, not this customization object,
sets the project name and document title. The Anthropic HTTP call mirrors
`lib/chatty/pixiAnthropic.ts` (fetch to `/v1/messages`, `ANTHROPIC_API_KEY`
from env), but offers one starter-planner tool with auto tool choice so
unsupported prompts can decline in text; accepted responses must contain
exactly one returned starter-planner `tool_use`.

## Artifacts and Notes

Provenance: this initiative came from an architecture comparison (2026-07-05)
between this repo and an external proposal document; the confirmed direction
is the proposal's "interpretation, out loud" creation beat implemented on top
of this repo's existing deterministic template system rather than free-form
spec generation.

Revision note, 2026-07-06 / Codex: Recorded Tony's decisions to use signed
starter-plan confirmation tokens, remove the first-step game-name field,
recommend editable names on the plan card, reuse existing
`response_disposition` values, and re-check `ai_logging` consent when
confirming AI-origin plans. Documented the implementation tradeoff between
extending `StarterPromptPlan` and keeping AI customizations in a separate
validated proposal object.

Revision note, 2026-07-06 / Codex: Recorded Tony's decision to use the separate
validated `StarterPlannerProposal` object for AI customizations instead of
extending `StarterPromptPlan`, and updated the interface notes accordingly.

Revision note, 2026-07-23 / Codex: Reopened the broader safe-miss acceptance
criterion after the submarine/sea-gems/sharks prompt was blocked before
classification by the ambiguous verb `drive`. Linked the focused C1-C4 follow-up
that separates literal pre-model policy from semantic output validation, aligns
classifier context with local capability validation, and adds bounded repair and
observability.
