# Starter Prompt Phase 2: Modal Intake and Deterministic Pixi Starter Creation

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

This document follows `docs/development/PLANS.md`. Each implementation slice inside this plan must still start with the concise slice plan required by `AGENTS.md`: behavior, zone, test level, first failing test, why it fails now, out of scope, and files likely to change.

## Purpose / Big Picture

Future Maker Studio currently creates every new Pixi V1 project from the same default top-down adventure. After this Phase 2 work, a child will click `New Game`, see a starter modal with a game name field and a starter prompt field, and submit it to either create the first version of a supported Pixi top-down game or get a temporary classification response explaining why the prompt is constrained, deferred, or blocked. The full editor opens only when the deterministic starter interpreter returns a `supported_now` plan and the first saved document version has been created.

This phase deliberately does not call Anthropic, OpenAI, or any live AI provider. It uses the Phase 1 starter prompt contract, capability registry, template catalog, and planner validator to prove the user-facing New Game intake can be wired safely before model interpretation exists. The visible behavior is testable by entering a supported story-adventure prompt such as "a fairy adventure where i save a lost teddy" and seeing the editor open with the requested game name, or by entering a deferred prompt such as "make a bunny jump over puddles and get stars" and seeing the classification result without creating a project.

## Progress

- [x] (2026-05-22T01:48Z) Confirmed PR #150, `feat/starter-prompt-contract`, is merged into `main` at commit `63b3a0912fb4ee75927c228385a20035b3629e70`.
- [x] (2026-05-22T02:06Z) Read `AGENTS.md`, `Todo.md`, `docs/development/tdd-rules.md`, `docs/development/workflow.md`, `docs/development/PLANS.md`, the Phase 1 ExecPlan, the starter prompt contract reference, and the starter prompt research architecture and audit docs.
- [x] (2026-05-22T02:06Z) Recorded Tony's Phase 2 decisions for modal-based creation, no live AI, temporary classification responses for constrained/deferred prompts, and no `ai_logging` gate.
- [x] (2026-05-22T02:06Z) Created this initial Phase 2 ExecPlan as the active planning artifact.
- [x] (2026-05-22T02:14Z) Pushed and merged docs-only planning PR #152 into `feat/starter-prompt-phase-2` after the GitHub reviewer bot added a `+1` reaction and no checks were configured.
- [x] (2026-05-22T02:19Z) Slice S1: Added deterministic starter prompt interpretation and Pixi starter document generation helpers. Focused tests, Phase 1 starter contract tests, full `npm test`, lint, and TypeScript passed.
- [x] (2026-05-22T02:40Z) Slice S2: Added the server-side project creation helper that creates and saves a V1 project only for supported starter prompts. Focused action integration tests, starter prompt tests, full `npm test`, lint, and TypeScript passed.
- [x] (2026-05-22T03:03Z) Slice S3: Added the `/my-games` starter modal, starter server-action wrapper, E2E coverage, and product docs update. Focused `/my-games` and New Game Playwright, full `npm test`, lint, and TypeScript passed.
- [ ] Open the final integration PR from `feat/starter-prompt-phase-2` to `main`, complete checks and GitHub reviewer polling, and leave it unmerged for Tony's final review.

## Parallelization Plan

This Phase 2 plan is serial. The slices are small, and they all touch the same New Game path from `/my-games` through project creation and document persistence. Running them in parallel would create avoidable conflicts in `app/(app)/my-games/**`, starter prompt helper names, and E2E expectations.

The target integration branch is `feat/starter-prompt-phase-2`. Create it from the refreshed `main` that contains PR #150. The docs-only planning branch is `docs/starter-prompt-phase-2-plan`, and its PR targets `feat/starter-prompt-phase-2`. Every implementation slice branch starts from `feat/starter-prompt-phase-2` after the previous slice PR has been squash-merged into that integration branch. Do not push directly to `main`. Do not merge the final integration PR into `main`.

Slice S0: Add this Phase 2 ExecPlan.

Status: serial.

Depends on: Phase 1 merged into `main`.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-2`.

Owns: `docs/Planning/starter-prompt-research/starter-prompt-phase-2-execplan.md`.

Avoids: production code, tests, Supabase files, app UI, and `docs/product/working-features.md`.

Shared-risk locks: this ExecPlan.

Local dev-server port: not needed.

Validation commands: `git diff --check`.

Working features update: no update. This slice is documentation-only and adds no user-visible behavior.

Slice S1: Interpret starter prompts deterministically and build a supported Pixi starter document.

Status: serial.

Depends on: S0.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-2`.

Owns: `lib/starter-prompts/**` for new interpreter/generator helpers and tests, and narrow additions to `lib/game-engine/types.ts`, `lib/game-engine/document.ts`, or `lib/game-engine/defaultDocument.ts` only if the failing test proves the saved document needs non-raw starter classification metadata.

Avoids: `app/**`, `components/**`, `supabase/**`, live AI adapters, legacy Platformer files, generated image approval code, and `docs/product/working-features.md`.

Shared-risk locks: `lib/starter-prompts/**` and any optional `GameDocument.metadata` extension.

Local dev-server port: not needed.

Validation commands: focused Vitest for the new starter prompt generation test, then the existing Phase 1 starter prompt suite, then `npm test`, `npm run lint`, and `npx tsc --noEmit`.

Working features update: no update. This slice adds internal logic only.

Slice S2: Create a V1 project from a starter prompt only when the deterministic plan is supported now.

Status: serial.

Depends on: S1.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-2`.

Owns: `app/(app)/my-games/actions.ts`, `app/(app)/my-games/actions.test.ts`, and any helper under `lib/starter-prompts/**` needed by the action tests.

Avoids: `/my-games` UI rendering, client components, `tests/e2e/**`, legacy Platformer actions, Chatty edit actions, image generation, Supabase migrations, and `docs/product/working-features.md`.

Shared-risk locks: `app/(app)/my-games/actions.ts`.

Local dev-server port: not needed.

Validation commands: `npx vitest run app/(app)/my-games/actions.test.ts`, focused starter prompt tests touched by S2, then `npm test`, `npm run lint`, and `npx tsc --noEmit`.

Working features update: no update. The server path is not user-visible until S3 wires the modal.

Slice S3: Replace immediate New Game creation with a modal that collects game name and starter prompt.

Status: serial.

Depends on: S2.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-2`.

Owns: `app/(app)/my-games/page.tsx`, new client component files under `app/(app)/my-games/` or `components/my-games/`, `tests/e2e/new-game.spec.ts`, `tests/e2e/my-games.spec.ts` if expectations must change, and `docs/product/working-features.md`.

Avoids: global app shell, auth routes, editor route behavior after a supported project opens, Chatty panel behavior, image generation, legacy Platformer code, and Supabase migrations.

Shared-risk locks: `/my-games` UI and `docs/product/working-features.md`.

Local dev-server port: Playwright manages the dev server through `playwright.config.ts`; no separate manual port is needed.

Validation commands: `npx playwright test tests/e2e/new-game.spec.ts`, any focused component test added for the modal, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and the Playwright command again if code changes after review.

Working features update: S3 owns the update because it changes the documented New Game behavior.

Final integration workflow: after S3 merges into `feat/starter-prompt-phase-2`, update this ExecPlan's outcomes, ensure the integration branch is pushed, open a PR from `feat/starter-prompt-phase-2` to `main`, run required checks and the GitHub PR reviewer cycle, fix or respond to findings, and leave the PR unmerged for Tony's final review. Do not merge the final PR into `main` without Tony's explicit approval.

## Surprises & Discoveries

- Observation: Phase 1 landed on `main` before Phase 2 began.
  Evidence: `gh pr view 150` reported `state: MERGED`, `mergedAt: 2026-05-22T01:48:34Z`, and merge commit `63b3a0912fb4ee75927c228385a20035b3629e70`; `git log` showed that commit at `HEAD -> main, origin/main`.

- Observation: The current New Game action always creates the same default Pixi document.
  Evidence: `app/(app)/my-games/actions.ts` calls `createDefaultGameDocument()` and saves it immediately after inserting a `top_down` / `new-engine-v1` project.

- Observation: Projectless starter prompt safety logging needs a dedicated path if S2 logs blocked starter prompts before a project exists.
  Evidence: `lib/chatty/safetyEvent.ts` can call the `log_safety_event` RPC with `sessionId: null`, but its current helper requires a `projectId` because Chatty and image generation already have a project. The Phase 2 action must not invent a project just to log a blocked prompt.

- Observation: Phase 1 fixture notes are internal contract notes, not child-facing modal copy.
  Evidence: The first S1 local pre-commit review found that a fixture-backed retry response exposed phrases such as `Pixi V1` and policy-oriented language. The S1 fix added `keeps retry copy child-facing for non-created prompts`, which failed before generated child-facing retry copy replaced fixture notes and passed after the fix.

## Decision Log

- Decision: Phase 2 starts from the completed Phase 1 internal contract on `main`.
  Rationale: Tony asked Phase 2 to build after PR #150. The branch was merged into `main`, so the correct base is current `main`.
  Date/Author: 2026-05-22, Codex.

- Decision: The New Game flow uses a starter modal with game name and starter prompt fields.
  Rationale: Tony specified the desired flow: click `New Game`, show a modal, submit game name plus starter prompt, then open the editor with the first version of the new game.
  Date/Author: 2026-05-22, Tony/Codex.

- Decision: Phase 2 does not use live AI.
  Rationale: Tony asked whether live AI was required for classification. It is not required for a first deterministic pass, and avoiding live AI keeps this phase testable and avoids provider/model decisions.
  Date/Author: 2026-05-22, Tony/Codex.

- Decision: Constrained, deferred, or blocked starter prompts do not create a project in Phase 2.
  Rationale: Tony wants a temporary response that reads back the starter prompt classification so the team can see how interpretation is working, then lets the user enter a new prompt.
  Date/Author: 2026-05-22, Tony/Codex.

- Decision: Starter prompt creation is not blocked by missing `ai_logging` consent.
  Rationale: Tony does not want a parent's privacy preference to prevent kids from using the app. This remains safe only because Phase 2 has no live AI calls and must not persist raw starter-prompt text in logs or document metadata when `ai_logging` is off.
  Date/Author: 2026-05-22, Tony/Codex.

- Decision: Phase 2 may persist the game name and non-identifying starter classification metadata, but not raw starter-prompt text outside consent-gated AI logging.
  Rationale: The game name is a user-visible project field that already exists. Classification fields such as category, support level, template ID, capability IDs, and child-facing summary are derived metadata. The raw starter prompt is child-authored text and must not be stored in ordinary events or document metadata without the same consent discipline used for AI prompt text.
  Date/Author: 2026-05-22, Codex.

- Decision: Supported starter prompt creation is limited to `supported_now` plans from the current Phase 1 contract.
  Rationale: Tony explicitly does not want constrained or deferred prompts to generate substitute games yet. The first generation path should therefore only create a project when the deterministic result validates as `supported_now`.
  Date/Author: 2026-05-22, Codex.

## Outcomes & Retrospective

Slice S1 added `lib/starter-prompts/starterGeneration.ts` and `lib/starter-prompts/starterGeneration.test.ts`. The deterministic helper recognizes Phase 1 fixture-like starter prompts, blocks unsafe prompt text through the existing deterministic prompt filter, validates every produced plan through `validateStarterPromptPlan()`, and creates a Pixi V1 starter document only when the plan is `supported_now`. Deferred, constrained, and blocked prompts return retryable classification responses with generated child-facing summary text instead of documents. Generated documents set the submitted game name as the document title and do not persist the raw starter prompt text.

Slice S2 added `createV1ProjectFromStarterForUser()` in `app/(app)/my-games/actions.ts` and extended `app/(app)/my-games/actions.test.ts`. The helper resolves the active child's pseudonym and age band, runs deterministic starter generation, returns classification-only retry responses for constrained or deferred prompts without inserting a project, logs blocked starter prompts as encrypted projectless safety events, and creates a named V1 project plus document version only for `supported_now` prompts. The tests prove creation works without an `ai_logging` consent record and that saved document JSON does not contain the raw starter prompt.

Slice S3 replaces the direct `/my-games` New Game form with a client starter modal. The modal collects a game name and starter prompt, submits through `createV1ProjectFromStarter`, keeps retryable classification responses in the modal, and redirects to `/games/[id]` only when the deterministic starter helper creates a supported V1 project. `tests/e2e/new-game.spec.ts` now covers deferred prompt classification and supported named starter creation. A GitHub review follow-up added a client-safe action-state mapper so low-level project creation failures are logged server-side instead of returned to the modal.

## Context and Orientation

Future Maker Studio is a Next.js 16.2 app with protected app routes under `app/(app)/`. The `/my-games` page is the current New Game entry point. It renders a server component in `app/(app)/my-games/page.tsx` and imports `createV1Project` from `app/(app)/my-games/actions.ts`. The current action resolves the active child, inserts a `projects` row with `genre = "top_down"` and `template_id = "new-engine-v1"`, creates `createDefaultGameDocument()` from `lib/game-engine/defaultDocument.ts`, saves the document through `saveGameDocumentForUser()` in `lib/game-engine/saveDocument.ts`, then redirects to `/games/[id]`.

The Pixi V1 game document is defined in `lib/game-engine/types.ts`. A document has `schemaVersion`, `engine`, `engineVersion`, `id`, `title`, `startSceneId`, `metadata`, `assets`, `scenes`, `systems`, and `inventory`. `lib/game-engine/document.ts` validates and normalizes documents before persistence. `saveGameDocumentForUser()` writes a normalized snapshot through the `save_game_document_version` RPC into `game_documents` and `game_document_versions`.

The Phase 1 starter prompt contract lives under `lib/starter-prompts/`. `types.ts` defines the plain TypeScript shape for categories, age bands, support levels, safety dispositions, intent frames, capabilities, templates, plans, and fixtures. `capabilityRegistry.ts` records supported-now, constrained, deferred, and blocked capabilities. `templateCatalog.ts` records the available `pixi-top-down-adventure` template and planned templates. `plannerContract.ts` validates untrusted starter plans and includes `buildFixtureStarterPromptPlan()` for deterministic test plans. `fixtures.ts` contains representative prompt fixtures copied from the research corpus.

In this plan, "starter prompt" means the short game idea the child types into the New Game modal. "Supported now" means the Phase 1 validator accepts the plan with support level `supported_now`, an available template, supported-now capabilities, and `allowed` safety disposition. "Classification response" means a temporary UI response shown in the modal for non-created prompts; it should display the support level, primary category, safety disposition, selected template or no-template sentinel, and child-facing summary so the team can review deterministic interpretation behavior.

## Plan of Work

First, add a pure deterministic starter prompt generation layer. It should accept a trimmed starter prompt, a game name, and a starter age band. It should return a validated starter prompt plan using the existing Phase 1 registry and template catalog. It should not call a network provider. The first implementation can be intentionally conservative: exact or pattern-based recognition for Phase 1 fixture-like prompts, a supported story-adventure path for the current Pixi top-down adventure template, and constrained/deferred/blocked classifications for prompts that match existing deferred or blocked fixture capabilities. Unknown safe prompts should not overpromise; they should return a classification response rather than creating a project unless the logic can validate a `supported_now` plan.

The same layer should build a Pixi V1 `GameDocument` only for `supported_now` plans. Start from `createDefaultGameDocument()` so the first generated game is playable immediately. Set the document title from the submitted game name after trimming and bounding it. If the slice persists starter classification metadata in `GameDocument.metadata`, store only derived non-identifying fields: category, support level, safety disposition, template ID, capability IDs, and child-facing summary. Do not store the raw starter prompt in the document.

Next, add a server action path for the modal. The testable helper should be callable with an admin Supabase client and explicit `authUserId` / `activeChildId`, like the existing `createV1ProjectForUser()` helper. It should validate the submitted game name and starter prompt. It should resolve the active child's pseudonym. It should derive the starter age band from the child profile birth year when available, falling back to the existing child age bracket if needed. It should run the deterministic interpreter. If the support level is not `supported_now`, it returns a classification response and does not insert a `projects` row. If the prompt is blocked for safety, it should use an encrypted safety-event path that does not require a project or editor session. If the plan is `supported_now`, it inserts the project, saves the generated document as version 1, revalidates `/my-games`, and redirects the user into `/games/[id]`.

Finally, replace the direct New Game form with a client modal. The modal should have two inputs: game name and starter prompt. It should submit through the server action. On a non-created response, it should keep the modal open, show the classification result, and let the user edit the prompt and submit again. On a supported response, the action redirects to the editor. The modal must not add manual game-content editing controls. It is an intake form only.

## Concrete Steps

All commands run from:

    C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app

Before S1, make sure the integration branch exists and contains S0:

    git fetch --prune origin
    git switch feat/starter-prompt-phase-2
    git pull --ff-only origin feat/starter-prompt-phase-2

For S1, first write the failing test:

    npx vitest run lib/starter-prompts/starterGeneration.test.ts

Expected red result before implementation: Vitest reports that the starter generation module or expected exports do not exist. Then implement the deterministic interpreter and document builder, rerun the same test, and expect it to pass. Also run the Phase 1 starter prompt tests:

    npx vitest run lib/starter-prompts/fixtures.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/plannerContract.test.ts

For S2, first write the failing action test:

    npx vitest run app/(app)/my-games/actions.test.ts

Expected red result before implementation: the new helper for starter prompt creation does not exist, or constrained/deferred prompt submission still creates a project. Then implement the action path and rerun the command until it passes.

For S3, read the relevant local Next.js docs before changing route or server action wiring. Use files under `node_modules/next/dist/docs/` that describe App Router forms, Server Actions, and `redirect`. Then write the failing Playwright test:

    npx playwright test tests/e2e/new-game.spec.ts

Expected red result before implementation: clicking `New Game` creates a project immediately or no starter modal appears. Then implement the modal and rerun the Playwright test until it passes.

Before every non-documentation slice commit, run:

    npm test
    npm run lint
    npx tsc --noEmit

Run the local pre-commit Codex review required by `docs/development/workflow.md` for every non-documentation diff before staging and committing. Use documentation-only self-review for S0.

## Validation and Acceptance

The full Phase 2 plan is accepted when a parent with an active child can visit `/my-games`, click `New Game`, enter a game name and supported starter prompt, submit the modal, and land in `/games/[id]` with a saved Pixi V1 game document whose title matches the submitted game name. It is also accepted when the same modal returns a classification response for constrained, deferred, or blocked prompts without creating a project and allows another prompt attempt.

Minimum acceptance for S1:

- A deterministic supported story-adventure starter prompt validates through `validateStarterPromptPlan()`.
- The generated `GameDocument` normalizes successfully with `normalizeGameDocument()`.
- The generated document uses the submitted game name as the title.
- The generated document does not contain the raw starter prompt text.
- Constrained, deferred, and blocked fixture-like prompts return classification responses instead of generated documents.

Minimum acceptance for S2:

- `createV1ProjectFromStarterForUser()` creates and saves a V1 project only for a `supported_now` plan.
- The saved document version is version 1 and contains the generated document title.
- Constrained and deferred prompt submissions return classification details and leave `projects` unchanged.
- Blocked starter prompts return classification details and log encrypted safety content without requiring an editor session or an existing project.
- The server action does not require `ai_logging` consent before deterministic interpretation or supported project creation.

Minimum acceptance for S3:

- `/my-games` shows a `New Game` button that opens a starter modal instead of creating a project immediately.
- The modal has a game name input and a starter prompt input.
- Submitting a constrained or deferred prompt keeps the modal open and shows the classification result.
- Submitting a supported story-adventure prompt redirects to the editor.
- `docs/product/working-features.md` documents the new starter modal behavior and test command.

Full verification before each implementation PR must include the slice's focused test, `npm test`, `npm run lint`, and `npx tsc --noEmit`. S3 also runs the focused Playwright test. The final integration PR to `main` must complete required checks and GitHub reviewer polling and remain unmerged for Tony.

## Idempotence and Recovery

All planned changes are additive or narrow replacements around the New Game flow. If a supported starter creation fails after inserting a `projects` row but before saving the first document version, the action must delete that project row, matching the existing cleanup behavior in `createV1ProjectForUser()`. Re-running the modal submission should then be safe.

The deterministic interpreter must fail closed. If it cannot prove that a prompt is `supported_now`, it should return a classification response and avoid project creation. This may feel conservative, but it preserves the product promise while live AI and richer starter generation are still out of scope.

Do not add database migrations in Phase 2 unless implementation discovers an unavoidable persistence requirement. A migration would change the risk profile and require updating this ExecPlan before proceeding. Do not add dependencies. Do not call live AI providers. Do not touch production Vercel, production Supabase, external account settings, production secrets, or GitHub Actions secrets.

If local Supabase is not running, start it for the existing integration tests. If Playwright fails because the dev server is already using its configured port, follow the repository's Playwright/dev-server policy rather than changing production code.

## Artifacts and Notes

Phase 1 reference files:

    docs/Planning/starter-prompt-research/starter-prompt-interpretation-contract-execplan.md
    docs/Planning/starter-prompt-research/starter-prompt-contract-reference.md
    lib/starter-prompts/types.ts
    lib/starter-prompts/fixtures.ts
    lib/starter-prompts/capabilityRegistry.ts
    lib/starter-prompts/templateCatalog.ts
    lib/starter-prompts/plannerContract.ts

Current New Game path:

    app/(app)/my-games/page.tsx
    app/(app)/my-games/actions.ts
    app/(app)/my-games/actions.test.ts
    tests/e2e/new-game.spec.ts

Current Pixi document path:

    lib/game-engine/types.ts
    lib/game-engine/defaultDocument.ts
    lib/game-engine/document.ts
    lib/game-engine/saveDocument.ts

Important privacy note: Phase 2 must not write raw starter prompt text into `events.payload`, `game_documents.document`, `game_document_versions.document`, or `projects` metadata. If a later phase adds live AI logging for starter prompts, it must use `ai_interactions.prompt_text` / `response_text` so `logEvent()` can apply the existing `ai_logging` consent gate. Blocked safety triggers remain encrypted at rest through `safety_events.trigger_content_encrypted`.

## Interfaces and Dependencies

Do not add runtime dependencies in this initiative. Use TypeScript, existing Vitest, existing Playwright, existing Supabase helpers, and existing UI primitives.

S1 should expose pure helpers equivalent to:

    export type StarterPromptCreationOutcome =
      | {
          kind: "create";
          plan: StarterPromptPlan;
          document: GameDocument;
          classification: StarterPromptClassification;
        }
      | {
          kind: "needs_new_prompt";
          plan: StarterPromptPlan;
          classification: StarterPromptClassification;
        };

    export type StarterPromptClassification = {
      supportLevel: StarterPromptSupportLevel;
      primaryCategory: StarterPromptCategoryId;
      safetyDisposition: StarterPromptSafetyDisposition;
      templateId: string;
      capabilityIds: string[];
      childFacingSummary: string;
      deferredRequests: string[];
      blockedReasons: string[];
    };

    export function classifyStarterPrompt(input: {
      prompt: string;
      ageBand: StarterPromptAgeBand;
    }): StarterPromptPlan;

    export function buildStarterPromptCreationOutcome(input: {
      gameName: string;
      prompt: string;
      ageBand: StarterPromptAgeBand;
    }): StarterPromptCreationOutcome;

The exact names may change during S1 if the failing test suggests a clearer shape, but the behavior must remain: only `supported_now` returns a document, and every other valid classification returns a retryable response.

S2 should expose a server-testable helper equivalent to:

    export type CreateV1ProjectFromStarterResult =
      | {
          ok: true;
          projectId: string;
          name: string;
        }
      | {
          ok: false;
          reason: "needs_new_prompt";
          classification: StarterPromptClassification;
        }
      | {
          ok: false;
          reason: "invalid_input" | "server_error";
          error: string;
        };

    export async function createV1ProjectFromStarterForUser(
      admin: SupabaseClient,
      input: {
        authUserId: string;
        activeChildId: string;
        gameName: string;
        starterPrompt: string;
      },
    ): Promise<CreateV1ProjectFromStarterResult>;

The client server action for S3 can wrap this helper, parse `FormData`, and call `redirect()` only on the `ok: true` creation result.

## Change Notes

- 2026-05-22, Codex: Created the initial Phase 2 ExecPlan after confirming PR #150 was merged and after Tony answered the UX, live-AI, constrained/deferred handling, and `ai_logging` gate decisions. The plan is intentionally serial and deterministic so New Game starter prompts become actionable without live model or privacy-policy scope expansion.
- 2026-05-22, Codex: Completed S1 deterministic starter generation. The implementation intentionally creates a document only for `supported_now` validated plans and returns classification-only retry responses for constrained, deferred, blocked, or unknown-safe prompts.
- 2026-05-22, Codex: Completed S2 server-side starter project creation. The implementation keeps raw starter prompts out of saved documents and ordinary event payloads, and logs blocked prompt text only through encrypted safety-event storage.
- 2026-05-22, Codex: Completed S3 UI wiring. The `/my-games` New Game button now opens a starter modal, non-created prompts display classification fields for another attempt, and supported prompts create a named V1 project and redirect to the editor.
- 2026-05-22, Codex: Addressed the S3 GitHub reviewer finding by adding a tested client-safe server-error mapper for starter project action state.
- 2026-05-22, Codex: Addressed the final PR GitHub reviewer finding by catching unexpected starter action exceptions and mapping them to the same recoverable, client-safe modal error state, with direct action-level regression coverage.
- 2026-05-22, Codex: Reworked the final PR exception handling into an explicit `try/catch` after the GitHub reviewer repeated the same concern on the follow-up push.
- 2026-05-22, Codex: Moved the successful starter action redirect outside the `try/catch` after Playwright caught Next's `NEXT_REDIRECT` being converted into a recoverable modal error.
- 2026-05-22, Codex: Addressed the final PR locale-normalization reviewer finding by switching starter fixture matching from host-locale lowercasing to locale-insensitive lowercasing with regression coverage.
- 2026-05-25, Codex: Added narrow deterministic support for the user-entered fairy rescue wording variant "lost teddy bear" so the sample creates a starter game instead of falling through to constrained unknown-safe handling.
