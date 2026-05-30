# Starter Prompt Phase 4: High-Frequency Shared Game Systems

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

This document follows `docs/development/PLANS.md`. Each implementation slice inside this plan must still start with the concise slice plan required by `AGENTS.md`: behavior, zone, test level, first failing test, why it fails now, out of scope, and files likely to change.

Implementation status: Tony accepted this Phase 4 ExecPlan in chat on 2026-05-30 and authorized continuing from this session. This plan is now implementation-ready for Slice S1 as long as the branch, validation, and stop-condition rules below are followed.

## Purpose / Big Picture

Phase 4 makes the existing Pixi V1 prompt-to-play path handle the most common short arcade requests from the starter prompt corpus. After this phase, a child should be able to create a small single-player catch/avoid game such as catching falling stars while avoiding rocks, play it in the existing Pixi editor and full-screen play mode, see bounded score and lives, retry after losing, then later use timers, deterministic spawners with difficulty presets, and checkpoints as those slices land.

The important product promise remains "say it, play it, change it." Phase 4 does not create a separate arcade engine. It extends the current `game-document-v1` document, validator, operation layer, versioned persistence, and Pixi runtime so arcade loops become reusable primitives that future prompt categories can also use.

## Progress

- [x] (2026-05-30T10:46:12-04:00) Refreshed `main` from `origin/main`, confirmed it was up to date, and confirmed the requested working tree was clean before planning.
- [x] (2026-05-30T10:46:12-04:00) Read the required workflow docs: `AGENTS.md`, `Todo.md`, `docs/development/tdd-rules.md`, `docs/development/workflow.md`, and `docs/development/PLANS.md`.
- [x] (2026-05-30T10:46:12-04:00) Read the required product and starter-prompt planning docs: `docs/product/working-features.md`, `docs/Planning/starter-prompt-research/final-recommended-architecture.md`, `docs/Planning/starter-prompt-research/starter-prompt-phase-3-execplan.md`, `docs/Planning/starter-prompt-research/starter-prompt-contract-reference.md`, `docs/Planning/starter-prompt-research/codebase-alignment-audit.md`, `docs/Planning/starter-prompt-research/category-plans/category-01-arcade-action-plan.md`, and `docs/Planning/starter-prompt-research/categories/category-01-arcade-action.md`.
- [x] (2026-05-30T10:46:12-04:00) Read the starter-prompt category index and searched adjacent category docs for recurring score, timer, lives, spawner, difficulty, and checkpoint needs.
- [x] (2026-05-30T10:46:12-04:00) Inspected current Pixi V1 and starter-prompt implementation files under `lib/game-engine/**`, `components/game-engine/**`, `app/(app)/games/[id]/**`, `lib/starter-prompts/**`, and `tests/e2e/**`.
- [x] (2026-05-30T10:46:12-04:00) Created the local integration branch `feat/starter-prompt-phase-4` from clean `main`.
- [x] (2026-05-30T10:46:12-04:00) Created this initial Phase 4 ExecPlan.
- [x] (2026-05-30T11:00:00-04:00) Tony accepted this ExecPlan in chat and authorized continuing from this session.
- [x] (2026-05-30T11:03:00-04:00) Published `feat/starter-prompt-phase-4` to `origin` so slice branches can target it.
- [x] (2026-05-30T12:32:23-04:00) Slice S1 landed catch/avoid score, lives, and retry primitives via PR #166, squash-merged into `feat/starter-prompt-phase-4`.
- [x] (2026-05-30T12:44:48-04:00) Slice S2 red test captured the current unsupported arcade starter prompt behavior.
- [x] (2026-05-30T12:44:48-04:00) Slice S2 implemented the narrow `pixi-catch-avoid-arcade` starter capability/template, deterministic document builder, corpus fixture, and New Game E2E coverage.
- [x] (2026-05-30T12:44:48-04:00) Slice S2 focused starter-prompt Vitest suite and `tests/e2e/new-game.spec.ts` both passed locally.
- [x] (2026-05-30T13:01:38-04:00) Slice S2 landed first supported arcade starter prompt generation and fixtures via PR #167, squash-merged into `feat/starter-prompt-phase-4`.
- [x] (2026-05-30T13:15:39-04:00) Slice S3 red tests captured the missing arcade lives Chatty/domain operation path.
- [x] (2026-05-30T13:15:39-04:00) Slice S3 implemented bounded `set-arcade-lives` document/domain/model support and focused E2E coverage for "Change lives to 5".
- [x] (2026-05-30T13:15:39-04:00) Slice S3 focused domain/operation/model tests, typecheck, and `tests/e2e/pixi-chatty-structured-edit.spec.ts` passed locally.
- [x] (2026-05-30T13:24:38-04:00) Slice S3 landed the bounded arcade lives Chatty edit via PR #168, squash-merged into `feat/starter-prompt-phase-4`.
- [x] (2026-05-30T13:35:45-04:00) Slice S4 red test captured the missing arcade timer document/runtime state.
- [x] (2026-05-30T13:35:45-04:00) Slice S4 implemented bounded arcade timer document/runtime/HUD support and a bounded Chatty timer edit path.
- [x] (2026-05-30T13:35:45-04:00) Slice S4 focused unit/component tests and focused arcade timer Chatty E2E passed locally.
- [x] (2026-05-30T13:42:55-04:00) Slice S4 full local gates passed: `npm test`, `npm run lint`, `npx tsc --noEmit`, `git diff --check`, and `tests/e2e/pixi-chatty-structured-edit.spec.ts`.
- [x] (2026-05-30T13:51:53-04:00) Slice S4 local pre-commit Codex review found a missing `timer.endBehavior: "complete"` runtime test; the test was added and all local gates passed again.
- [x] (2026-05-30T14:09:41-04:00) Slice S4 landed bounded arcade timer support via PR #169, squash-merged into `feat/starter-prompt-phase-4`.
- [x] (2026-05-30T14:21:59-04:00) Slice S5 red test captured missing deterministic spawner and difficulty runtime behavior.
- [x] (2026-05-30T14:21:59-04:00) Slice S5 implemented bounded spawner/difficulty document/runtime support, starter defaults, and bounded Chatty difficulty/spawn-rate edits.
- [x] (2026-05-30T14:21:59-04:00) Slice S5 focused unit tests and focused arcade difficulty Chatty E2E passed locally.
- [x] (2026-05-30T14:24:42-04:00) Slice S5 full local gates passed: `npm test`, `npm run lint`, `npx tsc --noEmit`, `git diff --check`, and `tests/e2e/pixi-chatty-structured-edit.spec.ts`.
- [x] (2026-05-30T14:31:25-04:00) Slice S5 local pre-commit Codex review found the arcade template catalog still said spawners were deferred; the catalog/test were updated and all local gates passed again.
- [x] (2026-05-30T14:48:48-04:00) Slice S5 landed deterministic spawners and difficulty presets via PR #170, squash-merged into `feat/starter-prompt-phase-4`.
- [x] (2026-05-30T14:58:13-04:00) Slice S6 red test captured missing retry-from-checkpoint runtime behavior.
- [x] (2026-05-30T14:58:13-04:00) Slice S6 implemented arcade checkpoint document validation, runtime activation/retry state, and a bounded Chatty checkpoint edit.
- [x] (2026-05-30T15:00:09-04:00) Slice S6 focused checkpoint Vitest coverage and focused Chatty checkpoint E2E passed locally.
- [x] (2026-05-30T15:18:40-04:00) Slice S6 full local gates passed: `npm test`, `npm run lint`, `npx tsc --noEmit`, `git diff --check`, and `tests/e2e/pixi-chatty-structured-edit.spec.ts`.
- [x] (2026-05-30T15:31:07-04:00) Slice S6 landed checkpoints via PR #171, squash-merged into `feat/starter-prompt-phase-4`.
- [x] (2026-05-30T15:35:45-04:00) Final integration verification passed locally on `feat/starter-prompt-phase-4`.
- [x] (2026-05-30T15:42:05-04:00) Final integration PR #172 GitHub review found a timerless spawner ticking bug; a red/green GameRenderer regression fixed it.
- [x] (2026-05-30T15:46:12-04:00) Final integration verification passed again after the PR #172 reviewer fix.
- [x] (2026-05-30T15:55:37-04:00) Final integration PR #172 from `feat/starter-prompt-phase-4` to `main` was opened, reviewed, fixed/responded to, and left open unmerged for Tony.

## Parallelization Plan

This initiative should run serially unless this plan is revised after S2. The early slices all touch shared-risk files such as `lib/game-engine/types.ts`, `lib/game-engine/document.ts`, `lib/game-engine/runtime.ts`, `lib/game-engine/render.ts`, `lib/starter-prompts/**`, `components/game-engine/GameCanvas.tsx`, `components/game-engine/GameEditor.tsx`, and `docs/product/working-features.md`. The required order is catch/avoid first, then timer, then spawners and difficulty, then checkpoints. Running those slices in parallel would invite merge conflicts and unsupported product promises.

All implementation slice branches start from `feat/starter-prompt-phase-4`. All implementation PRs target `feat/starter-prompt-phase-4`. Do not push directly to `main`. Do not merge anything into `main`. After all slices land in the integration branch, open the final PR from `feat/starter-prompt-phase-4` to `main`, complete required checks and the GitHub reviewer cycle, fix or respond to findings, and leave the PR open and unmerged for Tony.

- Slice S1: Add catch/avoid score, lives, and retry primitives.
  Status: serial.
  Depends on: Tony accepting this ExecPlan.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-4`.
  Owns: `lib/game-engine/types.ts`, `lib/game-engine/document.ts`, `lib/game-engine/runtime.ts`, `lib/game-engine/render.ts`, `lib/game-engine/GameRenderer.ts`, their focused tests, and `components/game-engine/GameCanvas.tsx` only if a React HUD is needed.
  Avoids: `lib/starter-prompts/**` except for no-op type imports that are impossible to avoid, `app/(app)/my-games/**`, `lib/chatty/**`, legacy Platformer files, Supabase migrations, and generated DB types.
  Shared-risk locks: Pixi document schema, runtime state, renderer view, and any game-engine validation bounds.
  Dev-server port: not required for the red/green loop; use Playwright's configured web server if an E2E smoke is added.
  Validation commands: focused Vitest for document/runtime/render/GameRenderer tests touched by the slice, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes, because score/lives/retry are user-visible when a document uses them.

- Slice S2: Support the first catch/avoid starter prompt shape.
  Status: serial.
  Depends on: S1.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-4`.
  Owns: `lib/starter-prompts/capabilityRegistry.ts`, `lib/starter-prompts/templateCatalog.ts`, `lib/starter-prompts/fixtures.ts`, `lib/starter-prompts/starterGeneration.ts`, their tests, `app/(app)/my-games/actions.ts` only if creation wiring needs a new helper call, `tests/e2e/new-game.spec.ts`, and `docs/product/working-features.md`.
  Avoids: renderer internals except for S1-public helpers, Chatty edit files, legacy Platformer files, Supabase migrations, and generated DB types.
  Shared-risk locks: starter prompt support taxonomy, template availability, and product documentation.
  Dev-server port: Playwright default through `playwright.config.ts`.
  Validation commands: focused starter-prompt Vitest suite, `npx playwright test tests/e2e/new-game.spec.ts`, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S3: Add bounded Chatty edits for existing arcade loop fields.
  Status: serial.
  Depends on: S2.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-4`.
  Owns: `lib/game-engine/domainOperations.ts`, `lib/chatty/pixiAnthropic.ts`, `app/(app)/games/[id]/actions.ts`, `components/game-engine/PixiChattyPanel.tsx`, focused tests for those files, and `docs/product/working-features.md`.
  Avoids: timer, spawner, difficulty, and checkpoint behavior that has not landed; legacy Platformer files; Supabase migrations; generated DB types.
  Shared-risk locks: Chatty operation schema, fake Chatty adapter, server validation feedback, and AI interaction logging shape.
  Dev-server port: Playwright default through `playwright.config.ts` if E2E coverage is added.
  Validation commands: focused Pixi Chatty/domain operation Vitest tests, focused E2E for an arcade Chatty edit if added, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S4: Add timer support.
  Status: serial.
  Depends on: S3.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-4`.
  Owns: game-engine type, validator, runtime, renderer or HUD view, starter prompt capability/template updates that depend on timer, Chatty timer edit operations, tests, and `docs/product/working-features.md`.
  Avoids: spawner/difficulty and checkpoint behavior except for validation that timer composes with existing catch/avoid loops.
  Shared-risk locks: runtime clock semantics and any changes to `GameRuntimeView`.
  Dev-server port: Playwright default through `playwright.config.ts` if E2E coverage is added.
  Validation commands: focused timer Vitest tests, focused starter-prompt and Pixi Chatty tests for timer support, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S5: Add deterministic spawners and difficulty presets.
  Status: serial.
  Depends on: S4.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-4`.
  Owns: game-engine type, validator, runtime stepping, deterministic pseudo-random helper if needed, starter generation defaults, Chatty operations for make easier/harder and tune spawn rate, focused tests, and `docs/product/working-features.md`.
  Avoids: checkpoints except for preserving current retry behavior.
  Shared-risk locks: deterministic spawning, fairness bounds, difficulty preset definitions, and high-frequency runtime object budgets.
  Dev-server port: Playwright default through `playwright.config.ts` if E2E coverage is added.
  Validation commands: focused spawner/difficulty Vitest tests, focused starter-prompt and Pixi Chatty tests for difficulty edits, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S6: Add checkpoints.
  Status: serial.
  Depends on: S5.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-4`.
  Owns: game-engine type, validator, runtime checkpoint state, retry/reset behavior, starter or Chatty operations that create checkpoints, focused tests, and `docs/product/working-features.md`.
  Avoids: full platformer traversal, racing laps, persistent play-state tables, and legacy Platformer files.
  Shared-risk locks: retry/checkpoint semantics and compatibility with append-only authored document versions.
  Dev-server port: Playwright default through `playwright.config.ts` if E2E coverage is added.
  Validation commands: focused checkpoint Vitest tests, focused E2E if a user-visible checkpoint path is added, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S7: Final integration verification and PR to `main`.
  Status: serial.
  Depends on: S1 through S6 merged into `feat/starter-prompt-phase-4`.
  Parallel with: none.
  Target base: `main`; PR head: `feat/starter-prompt-phase-4`.
  Owns: final ExecPlan progress, final product docs corrections, and integration-only fixes discovered during full verification.
  Avoids: new product scope.
  Shared-risk locks: integration branch PR to `main`.
  Dev-server port: Playwright default through `playwright.config.ts`.
  Validation commands: focused Phase 4 Vitest and Playwright matrix, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: owns any final correction if earlier user-visible slices missed documentation, but earlier slices should update the file themselves.

## Surprises & Discoveries

- Observation: the starter-prompt contract already contains `planned-arcade-loop` and the `arcade-score-timer-loop` capability, but that capability is deferred because score, timer, lives, and difficulty systems do not exist in Pixi V1 yet.
  Evidence: `lib/starter-prompts/capabilityRegistry.ts` lists `arcade-score-timer-loop` with required runtime systems `score`, `timer`, `lives`, and `difficulty-scaling`; `lib/starter-prompts/templateCatalog.ts` marks `planned-arcade-loop` as `planned`.

- Observation: Phase 3 finished the trust foundation Phase 4 needs.
  Evidence: `docs/product/working-features.md` reflects starter prompt Phase 3 final PR on `feat/starter-prompt-phase-3`, including version history, append-only restore, safe validation feedback, atomic failed-edit behavior, prompt-built starter worlds, and the isolated Pixi V1 Chatty path.

- Observation: current Pixi V1 runtime state is in-memory and separate from authored documents, which is the right place for score, lives, timers, spawned runtime instances, and checkpoint state.
  Evidence: `lib/game-engine/runtime.ts` creates `GameRuntimeState` from `GameDocument`, mutates runtime sets such as `collectedEntityIds`, `collectedItemIds`, and `openedInteractionIds`, and does not write play state back into the authored document.

- Observation: the existing `hazard` component only supports `effect: "restart"`, which is too coarse for lives-based arcade play.
  Evidence: `lib/game-engine/types.ts` defines `HazardComponent` with only `effect: "restart"`, and `lib/game-engine/runtime.ts` immediately returns the player to the first spawn when that trigger is touched.

- Observation: the default document currently has 24 entities in its first scene, so validation tests that append an arcade object should compute the appended entity index instead of hard-coding one.
  Evidence: the S1 focused test initially expected `scenes[0].entities[26]...`; Vitest showed the actual appended path was `scenes[0].entities[24]...`.

- Observation: `plannerContract.test.ts` has index-sensitive fixture assertions, so newly promoted starter fixtures should be appended near the relevant age-band tail unless the test is intentionally updated.
  Evidence: the first S2 placement of `age-8-10-018` shifted an existing fixture index and broke a planner contract assertion unrelated to arcade support.

## Decision Log

- Decision: Use `feat/starter-prompt-phase-4` as the long-running integration branch for this initiative.
  Rationale: Tony explicitly named this branch, and the work spans multiple implementation PRs that should target an integration branch before the final reviewed PR to `main`.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: The first implementation primitive is a catch/avoid arcade loop with bounded score, lives, and retry.
  Rationale: Tony accepted Codex's recommendation that this is the first Phase 4 primitive. It addresses the largest prompt category with the smallest useful arcade loop while preserving the current Pixi V1 path.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: Build Phase 4 inside Pixi V1 `game-document-v1` and `pixi-top-down-v1`, not as a separate arcade engine.
  Rationale: The final recommended architecture says arcade-heavy prompt demand should influence reusable runtime modules rather than force a disconnected engine. Existing persistence, validation, Chatty, asset approval, and version history already depend on the Pixi V1 document path.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: Do not mark the existing timer-named arcade capability as fully supported before timer exists.
  Rationale: `arcade-score-timer-loop` currently promises timer and difficulty systems. The first catch/avoid slice should either add a narrower capability such as `arcade-catch-avoid-loop` and a template such as `pixi-catch-avoid-arcade`, or leave `planned-arcade-loop` unavailable until S4. This plan recommends the narrower capability/template so the first playable arcade prompt can become supported without overpromising timer behavior.
  Date/Author: 2026-05-30, Codex; accepted by Tony on 2026-05-30.

- Decision: Run Phase 4 slices serially at first.
  Rationale: The required order is sequential and the early work edits shared-risk files across the document schema, runtime, renderer, starter prompt taxonomy, Chatty operation schema, and product docs.
  Date/Author: 2026-05-30, Codex; accepted by Tony on 2026-05-30.

- Decision: Treat this ExecPlan as the active accepted Phase 4 plan and continue implementation from the current chat.
  Rationale: Tony reviewed the plan and said it looks good, then explicitly told Codex to continue from this chat. Keeping the work in the same session reduces handoff risk because the branch, required reading, and plan context are already loaded.
  Date/Author: 2026-05-30, Tony and Codex.

## Outcomes & Retrospective

Slice S1 shipped the Pixi V1 catch/avoid arcade foundation: bounded arcade-loop document fields, validator coverage for score/lives/falling-object constraints, transient runtime score/lives/game-over/retry state, autonomous falling-object ticking, and a small React HUD/retry prompt. It deliberately did not add starter prompt generation, Chatty edits, timer, spawners, difficulty presets, or checkpoints. Local validation before merge passed focused game-engine/component tests, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`; the GitHub reviewer bot added `+1` after the latest push with no comments. The expected overall outcome remains a reviewed integration branch that adds reusable Pixi V1 arcade primitives in the order Tony specified: catch/avoid score/lives/retry, timer, deterministic spawners with difficulty presets, and checkpoints. The final integration PR to `main` must be reviewed and left open for Tony instead of merged by the agent.

Slice S2 shipped the first supported arcade starter prompt shape. The New Game modal can now create a `pixi-catch-avoid-arcade` Pixi V1 document for "catch falling stars and avoid rocks" and the representative basket/eggs/rocks corpus prompt. The slice added the narrow `arcade-catch-avoid-loop` supported capability, the available arcade template, deterministic starter generation, fixture coverage, and a Playwright golden path that verifies the editor loads the arcade scene and persisted document. It deliberately kept Chatty arcade edits, timers, spawners/difficulty, checkpoints, leaderboards, sharing, live AI starter interpretation, and legacy Platformer behavior deferred. Local validation before merge passed focused starter-prompt tests, `tests/e2e/new-game.spec.ts`, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`; the local pre-commit Codex review had no findings, and the GitHub reviewer bot added `+1` after the latest push with no comments.

Slice S3 shipped the first bounded arcade Chatty edit: changing the starting lives count on existing Pixi arcade-loop documents. The slice added a `set-arcade-lives` document operation, domain operation, closed Chatty tool schema entry, fake adapter mapping, logging summary, focused unit coverage, and a Playwright path that creates an arcade game, changes lives to 5 through Chatty, verifies accepted logging, checks the saved document, and confirms reload persistence. It deliberately kept make easier/harder, timer edits, spawn-rate edits, falling-object speed tuning, checkpoints, generated starter art, live AI in New Game, and legacy Platformer behavior deferred. Local validation before merge passed focused domain/operation/model tests, `tests/e2e/pixi-chatty-structured-edit.spec.ts`, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`; the local pre-commit Codex review had no findings, and the GitHub reviewer bot added `+1` after the latest push with no comments.

Slice S4 shipped bounded arcade timer support. Arcade-loop documents can now include an optional bounded countdown timer with `game-over` or `complete` end behavior; runtime state initializes and decrements the timer while play is stepping, retry resets it, and the Pixi canvas exposes the remaining time through data attributes and the compact arcade HUD. The slice also added a bounded `set-arcade-timer` document/domain/Chatty operation, fake Chatty mapping for requests such as "Set the timer to 45 seconds", logging summaries, focused unit/component coverage, and a Playwright path that verifies the timer edit saves, logs, and persists after reload. It deliberately kept spawners, difficulty presets, make easier/harder, spawn-rate tuning, checkpoints, generated starter art, live AI starter interpretation, and legacy Platformer behavior deferred. Local validation before merge passed focused timer/domain/model/component tests, `tests/e2e/pixi-chatty-structured-edit.spec.ts`, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`; local pre-commit Codex review found a P3 missing `complete` timer test, which was fixed before merge. No GitHub reviewer comments or bot reaction appeared within the required wait window, so PR #169 was squash-merged into the integration branch after more than 15 minutes with no reported checks or comments.

Slice S5 shipped deterministic falling-object spawners and bounded arcade difficulty presets. Arcade-loop documents can now define `easy`, `normal`, or `hard` difficulty multipliers and attach spawner components to falling catch/avoid objects; runtime state starts spawned objects inactive, releases them on deterministic lane sequences, respects active-object caps, applies speed/spawn-rate multipliers, and resets spawner state on retry. The slice updated the generated arcade starter to use normal difficulty and deterministic spawners for the catch and avoid objects, added bounded `set-arcade-difficulty` and `set-arcade-spawn-rate` document/domain/Chatty operations, and covered a Chatty "Make the arcade harder" path through save, logging, and reload. It deliberately kept checkpoints, leaderboards, sharing/public publishing, generated starter art, live AI starter interpretation, manual game-content controls, and legacy Platformer behavior deferred. Local validation before merge passed focused spawner/difficulty runtime, document, operation, domain, Chatty, starter generation, and template catalog tests; `tests/e2e/pixi-chatty-structured-edit.spec.ts`; `npm test`; `npm run lint`; `npx tsc --noEmit`; and `git diff --check`. Local pre-commit Codex review found a P3 stale template-catalog constraint that still said spawners were deferred; the catalog and test were fixed before merge. No GitHub reviewer comments or bot reaction appeared within the required wait window, so PR #170 was squash-merged into the integration branch after more than 15 minutes with no reported checks or comments.

Slice S6 shipped arcade checkpoints. Arcade-loop documents can now enable checkpoint support, checkpoint entities validate against trigger colliders and same-scene spawns, runtime state records the latest active checkpoint during play, and retry resumes from that checkpoint without saving play-session progress into authored document versions. The slice also added a bounded `add-arcade-checkpoint` document/domain/Chatty operation, fake Chatty mapping for requests such as "Add a checkpoint", logging summaries, safe duplicate-checkpoint validation feedback, and a Playwright path that verifies the checkpoint edit saves, logs, and persists after reload. It deliberately kept full platformer traversal, persistent play-state saves, racing laps, multiplayer, leaderboards, sharing/public publishing, generated starter art, manual game-content controls, provider/model changes, and legacy Platformer behavior out of scope. Local validation before merge passed focused checkpoint runtime, document, operation, domain, and Chatty tests; `tests/e2e/pixi-chatty-structured-edit.spec.ts`; `npm test`; `npm run lint`; `npx tsc --noEmit`; and `git diff --check`. Local pre-commit Codex review found a P3 generic `entityId` validation message for duplicate checkpoint IDs; the validation helper and focused test were fixed before merge. The GitHub reviewer bot added `+1` after the latest push with no comments, so PR #171 was squash-merged into the integration branch.

After each slice lands, add a short retrospective entry here naming what shipped, what remained deferred, what tests proved the behavior, and whether any validation or GitHub review feedback changed the plan.

## Context and Orientation

Future Maker Studio is a Next.js application where parents create accounts, onboard one child profile, and create private child projects. New Pixi V1 projects use `projects` rows plus versioned `game_documents` and immutable `game_document_versions` rows in Supabase. The current editor route is `app/(app)/games/[id]/page.tsx`. It loads an owned project and renders `components/game-engine/GameEditor.tsx` for `new-engine-v1` / `top_down` projects. Legacy Platformer projects route to `components/platformer/PlatformerEditor.tsx` and are out of scope for Phase 4.

A `GameDocument` is the authored JSON game definition. It lives in `lib/game-engine/types.ts`. It currently has `schemaVersion`, `engine`, `engineVersion`, `id`, `title`, `startSceneId`, `metadata`, `assets`, `scenes`, `systems`, and `inventory`. The validator in `lib/game-engine/document.ts` normalizes unknown input into that type, rejects invalid references, and strips unsupported shapes by returning validation issues instead of trusting model output.

Runtime state means play-session state that exists only while a game is running in the browser. It is created by `createRuntimeState(document)` in `lib/game-engine/runtime.ts` and stepped by `stepRuntime(document, runtime, options)`. Current runtime state tracks the active scene, player position, collected entities, collected inventory items, opened interactions, active prompts, and whether the current play is completed. Phase 4 should extend runtime state for score, lives, timer, spawned objects, difficulty, and checkpoints without saving those transient play values into authored document versions.

The renderer path has two layers. `lib/game-engine/render.ts` converts a document plus runtime state into a render frame. `lib/game-engine/GameRenderer.ts` mounts Pixi, handles keyboard input, calls `stepRuntime`, renders frames, and exposes a `GameRuntimeView` to React. `components/game-engine/GameCanvas.tsx` wraps the Pixi host and currently exposes runtime view values as data attributes for tests. Phase 4 may add visible score/lives/timer/retry HUD in `GameCanvas.tsx` or as Pixi render items, but the implementation should keep UI text readable and testable.

The starter prompt path lives in `lib/starter-prompts/**`. `capabilityRegistry.ts` declares what the app supports now or defers. `templateCatalog.ts` declares starter templates, currently including available `pixi-top-down-adventure` and planned `planned-arcade-loop`. `fixtures.ts` contains representative prompt expectations copied from the research corpus. `starterGeneration.ts` deterministically classifies the New Game starter prompt and builds a Pixi document only when validation says the plan is `supported_now`. Unsupported, constrained, deferred, and blocked prompts stay in the New Game modal and do not create projects.

The Chatty edit path for Pixi V1 lives in `components/game-engine/PixiChattyPanel.tsx`, `app/(app)/games/[id]/actions.ts`, `lib/chatty/pixiAnthropic.ts`, and `lib/game-engine/domainOperations.ts`. Chatty emits bounded domain operations, the server converts those operations to document operations, applies and validates them atomically, saves a new document version only on success, logs the interaction through consent-aware event helpers, and returns safe validation feedback on invalid edits. Phase 4 must preserve this path: Chatty can only expose arcade edits when the underlying document, runtime, and validator support already exists.

Version history and restore already exist from Phase 3. `lib/game-engine/saveDocument.ts` saves normalized documents through the `save_game_document_version` RPC. `lib/game-engine/versionHistory.ts` lists version summaries. `lib/game-engine/restoreDocument.ts` restores by copying an older document snapshot into a new current version rather than mutating old rows. Phase 4 must keep restore append-only and ensure any failed arcade edit leaves the live document and saved version unchanged.

The arcade category is the largest starter-prompt category: 389 of 1500 prompts. Its plan describes short-session loops based on catching, dodging, collecting, scoring, lives, timers, escalating speed, and fast feedback. The first Phase 4 supported shape should stay narrow: a single-player catch/avoid loop with a movable player at the bottom, falling collectible objects that add score, falling hazard objects that cost lives, a bounded fail state, and a retry action.

## Plan of Work

First, land the arcade loop foundation. Extend `lib/game-engine/types.ts` with the minimum document concepts needed for catch/avoid: an arcade system entry, bounded score and lives configuration, a retry configuration, and a way for falling collectible and hazard entities to identify their score or life effect. Extend `lib/game-engine/document.ts` to normalize and validate those fields with small numeric ranges. Extend `lib/game-engine/runtime.ts` so fixed authored falling objects move deterministically, collectibles increase score, hazards decrease lives, losing all lives enters a retryable game-over state, and retry resets score, lives, object positions, and status. Extend `lib/game-engine/render.ts`, `lib/game-engine/GameRenderer.ts`, and `components/game-engine/GameCanvas.tsx` only enough to display or expose score, lives, game-over, and retry state. Write the failing runtime or component test first, show the red output, implement the minimum green path, then update `docs/product/working-features.md`.

Second, make the first arcade starter prompt supported only after the foundation exists. Add a template such as `pixi-catch-avoid-arcade` and a capability such as `arcade-catch-avoid-loop`, or an equivalent narrower contract, while leaving timer and difficulty-specific capability promises deferred until their slices land. Promote one or more representative corpus prompts from `docs/Planning/starter-prompt-research/categories/category-01-arcade-action.md` into supported-now fixture expectations only when the generated document validates and plays. Good first corpus fixtures include `age-8-10-018`, "make a game where i move a basket to catch eggs but not rocks", and `age-8-10-001`, "make a game where a tiny robot catches falling stars and if one hits the floor you lose a heart". Add deterministic starter generation for the likely paraphrase "catch falling stars and avoid rocks" in tests even if that exact wording is not a corpus fixture. Add a Playwright golden path in `tests/e2e/new-game.spec.ts` or a new focused E2E that creates the arcade game from the New Game modal and verifies the editor loads a Pixi arcade document.

Third, add Chatty edits for fields that already exist after S1 and S2. Examples are "change lives to 5", "make the rocks slower", or "make the player faster" if the operation can be represented without timer, spawners, or difficulty presets. Extend `lib/chatty/pixiAnthropic.ts` tool schema and fake adapter with new bounded domain operations. Extend `lib/game-engine/domainOperations.ts` to convert them into document operations. Ensure `app/(app)/games/[id]/actions.ts` still validates atomically before saving and still returns safe validation feedback on invalid operations. Do not expose "make harder", "adjust timer", or "tune spawn rate" until the later slices provide those underlying systems.

Fourth, add timer support. Extend the arcade document config with a bounded timer duration and an end behavior such as `complete` or `game-over`. Runtime should count down during play, pause naturally when the runtime is not stepping, and expose remaining time through `GameRuntimeView`. Rendering or React HUD should show the timer. Add starter prompt fixture behavior only for timer prompts that can be represented by the new timer path. Add Chatty operation support for "adjust timer" after the validator and runtime are green.

Fifth, add deterministic spawners and difficulty presets. A spawner is a document-defined rule that creates or recycles falling arcade objects during runtime. Deterministic means the same document, seed, inputs, and elapsed time produce the same object sequence in tests. Difficulty presets should be named bounded values such as `easy`, `normal`, and `hard`, with documented caps for speed, spawn interval, active objects, score target, and hitbox forgiveness. Add Chatty operations for "make easier", "make harder", and "tune spawn rate" only after those presets and spawners validate and run.

Sixth, add checkpoints. For Phase 4, a checkpoint is not full platformer traversal or persistent cross-session progress. It is a document-authored or runtime-activated restart point inside the current Pixi V1 play session. When retrying after a loss, the runtime should reset to the latest active checkpoint if checkpoints are enabled, otherwise to the ordinary start state. Validate checkpoint references and ensure they do not imply online saves, leaderboards, racing laps, or legacy Platformer changes.

Finally, integrate. Keep this ExecPlan updated at every slice boundary. After S1 through S6 are merged into `feat/starter-prompt-phase-4`, run the full verification matrix on the integration branch, open the final PR to `main`, complete required GitHub checks and reviewer polling, fix or respond to findings, and leave the reviewed final PR unmerged for Tony.

## Concrete Steps

Start every session from the canonical repository:

    cd "C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app"
    git fetch --all --prune
    git switch main
    git pull --ff-only
    git status --short --branch

Expected clean output before creating or refreshing the integration branch:

    ## main...origin/main

After Tony accepts this plan, create or refresh the integration branch. If the branch already exists locally or remotely, fast-forward it instead of recreating it. Do not discard local work.

    git switch feat/starter-prompt-phase-4
    git status --short --branch

If the branch does not exist yet:

    git switch -c feat/starter-prompt-phase-4

For each implementation slice, create a slice branch or separate worktree from the integration branch. Use separate worktrees if more than one agent ever works concurrently, even though this plan is currently serial.

    cd "C:\Users\Tony Passavanti\code\future-maker-studio"
    git -C future-maker-app fetch origin
    git -C future-maker-app switch feat/starter-prompt-phase-4
    git -C future-maker-app pull --ff-only origin feat/starter-prompt-phase-4
    git -C future-maker-app worktree add -b feat/arcade-catch-avoid .\future-maker-app-arcade-catch-avoid feat/starter-prompt-phase-4

Inside each slice worktree, state the `AGENTS.md` slice plan before code changes. Write the failing test first, run it, and paste the failing output in the PR description and in this ExecPlan's `Artifacts and Notes` section if the output changes the plan. Implement the minimum code needed for green. Run the focused test. Then run:

    npm test
    npm run lint
    npx tsc --noEmit
    git diff --check

Before committing any non-documentation slice, run the local Codex review required by `docs/development/workflow.md` against the complete local diff. Triage findings in the main session. Commit with Conventional Commits. Push the slice branch, open a PR targeting `feat/starter-prompt-phase-4`, complete required checks and GitHub reviewer polling, fix or respond to relevant feedback, and squash-merge only into `feat/starter-prompt-phase-4`.

For documentation-only changes to this plan, `git diff --check` is sufficient unless the changed docs include generated examples that need a stronger validation command.

## Validation and Acceptance

The whole phase is accepted when the final integration branch demonstrates these user-visible behaviors without weakening existing safety, consent, persistence, or validation guarantees:

- A supported catch/avoid starter prompt creates a Pixi V1 project from the New Game modal instead of returning a retry classification.
- The generated arcade document validates through `normalizeGameDocument`.
- In Pixi play mode, the player can catch good falling objects for score and avoid bad falling objects that cost lives.
- Score is bounded and visible or testable through the runtime view.
- Lives are bounded and visible or testable through the runtime view.
- Losing all lives enters a retryable state, and retry resets the loop without creating a new authored document version.
- Accepted Chatty arcade edits create new append-only document versions and show child-facing summaries.
- Unsupported or invalid Chatty arcade edits return safe validation feedback, do not mutate the live document, and do not append a new saved version.
- Timer support works only after S4 and is not promised before S4 lands.
- Spawner and difficulty support works only after S5 and is not promised before S5 lands.
- Checkpoint support works only after S6 and does not imply full Platformer traversal, racing laps, or persistent play progress.
- `docs/product/working-features.md` accurately describes each user-visible Phase 4 behavior after the slice that adds it.

Required full-suite validation before each non-documentation PR:

    npm test
    npm run lint
    npx tsc --noEmit
    git diff --check

Expected successful summaries should look like the existing project pattern:

    npm test: Test Files <N> passed, Tests <N> passed
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

Focused tests should be added as the slices are implemented. Expected names can change during TDD, but the plan should maintain equivalent coverage:

- S1: `lib/game-engine/document.test.ts` rejects invalid arcade bounds; `lib/game-engine/runtime.test.ts` proves catch increases score, hazards reduce lives, game-over is retryable, and retry resets score/lives/object state; `lib/game-engine/render.test.ts` or `components/game-engine/GameCanvas.test.tsx` proves score/lives/retry state is visible or exposed.
- S2: `lib/starter-prompts/fixtures.test.ts`, `capabilityRegistry.test.ts`, `templateCatalog.test.ts`, and `starterGeneration.test.ts` prove arcade fixtures are supported only after the template and runtime capability exist; `tests/e2e/new-game.spec.ts` or a focused new E2E proves the New Game modal creates the arcade project.
- S3: `lib/game-engine/domainOperations.test.ts`, `lib/chatty/pixiAnthropic.test.ts`, `components/game-engine/PixiChattyPanel.test.tsx`, and a focused E2E if needed prove Chatty can adjust existing arcade fields and invalid edits are safe and atomic.
- S4: timer-focused document, runtime, render, starter prompt, and Chatty tests prove bounded countdown behavior and timer edits.
- S5: spawner and difficulty tests prove deterministic sequences, bounded active objects, capped rates, and age-appropriate preset behavior.
- S6: checkpoint tests prove retry resumes from a checkpoint only when configured and falls back to the start state otherwise.
- S7: run the full focused Phase 4 matrix plus all required full-suite commands on `feat/starter-prompt-phase-4` before opening or updating the final PR to `main`.

## Idempotence and Recovery

All Phase 4 document and runtime changes should be additive and validated. If a slice fails halfway, leave the current branch in place, inspect `git status --short`, and either continue the red/green loop or make a new commit that fixes the problem. Do not run destructive git commands. Do not reset, checkout away, or discard uncommitted user work without Tony's explicit instruction.

The runtime should be replayable in tests. Clamp `deltaMs` as the current runtime does, bound all arcade numeric fields, and prefer deterministic seeds over `Math.random()`. If a deterministic spawner needs pseudo-randomness, use a tiny local deterministic helper that accepts an explicit seed from the document and returns the same sequence in tests. Do not add a dependency for this unless a later accepted plan revision proves it is necessary.

Document versions remain append-only. Accepted Chatty edits and restore actions may create new versions. Runtime retry, score changes during play, lives lost during play, timer countdown, and checkpoint activation are transient play state and must not create document versions by themselves. If a save fails, return an error and keep the live document unchanged unless an earlier accepted slice explicitly documents a different already-validated behavior.

If a prompt fixture is promoted too early, revert the fixture expectation in a normal follow-up commit or PR and record the reason in `Surprises & Discoveries`. A starter prompt is `supported_now` only when the document builder, validator, runtime behavior, and user-visible path all exist.

If a GitHub reviewer or test reveals that a slice changes product scope, safety, privacy, persistence, live-AI, provider/model choice, or UX beyond this plan, stop and ask Tony the specific decision question. Record Tony's answer in `Decision Log` before continuing.

## Artifacts and Notes

Initial planning evidence:

    git status --short --branch
    ## main...origin/main

    git fetch --all --prune
    From https://github.com/Tony-Passavanti/future-maker-app
     - [deleted]         (none)     -> origin/feat/starter-prompt-phase-3

    git pull --ff-only
    Already up to date.

    git switch -c feat/starter-prompt-phase-4
    Switched to a new branch 'feat/starter-prompt-phase-4'

Relevant current code facts:

    lib/game-engine/types.ts:
      GameSystem currently supports top-down-movement, collection, interaction, and goal.
      HazardComponent currently supports only effect: "restart".
      RuntimeStatus currently supports ready, playing, and completed.

    lib/starter-prompts/capabilityRegistry.ts:
      arcade-score-timer-loop is deferred because score, timer, lives, and difficulty systems do not exist yet.

    lib/starter-prompts/templateCatalog.ts:
      planned-arcade-loop is planned, not available for supported-now starter plans.

    lib/starter-prompts/fixtures.ts:
      age-5-7-010 currently expects arcade-action with supported_with_constraints and planned-arcade-loop.
      age-8-10-050 includes leaderboard/name display and must remain deferred behind sharing policy even after local arcade scoring exists.

Future slice agents must paste their red and green outputs here when those outputs explain a design change, reveal a surprise, or serve as recovery evidence after a failure.

S1 PR evidence:

    PR: https://github.com/Tony-Passavanti/future-maker-app/pull/166
    Merge commit on feat/starter-prompt-phase-4: bb979e6608db1daad42611855cd5438dfec66482
    GitHub reviewer signal: chatgpt-codex-connector[bot] +1 at 2026-05-30T16:31:41Z

S2 PR evidence:

    PR: https://github.com/Tony-Passavanti/future-maker-app/pull/167
    Merge commit on feat/starter-prompt-phase-4: c176572
    GitHub reviewer signal: chatgpt-codex-connector[bot] +1 at 2026-05-30T16:59:27Z

S3 PR evidence:

    PR: https://github.com/Tony-Passavanti/future-maker-app/pull/168
    Merge commit on feat/starter-prompt-phase-4: 23a3556
    GitHub reviewer signal: chatgpt-codex-connector[bot] +1 at 2026-05-30T17:23:42Z

S4 PR evidence:

    PR: https://github.com/Tony-Passavanti/future-maker-app/pull/169
    Merge commit on feat/starter-prompt-phase-4: 2c373688237935e6f51d8bebf14177bc9b1a9332
    GitHub reviewer signal: no comments, reviews, checks, or reactions after the 15-minute wait window; PR was clean and squash-merged at 2026-05-30T18:09:17Z.

S5 PR evidence:

    PR: https://github.com/Tony-Passavanti/future-maker-app/pull/170
    Merge commit on feat/starter-prompt-phase-4: 64bf7cd441fd93104370328863bbf5bcc3fa1cc6
    GitHub reviewer signal: no comments, reviews, checks, or reactions after the 15-minute wait window; PR was clean and squash-merged at 2026-05-30T18:48:28Z.

S6 PR evidence:

    PR: https://github.com/Tony-Passavanti/future-maker-app/pull/171
    Merge commit on feat/starter-prompt-phase-4: f55308f66a8938ce66f1d68e316d84c13f4e1744
    GitHub reviewer signal: chatgpt-codex-connector[bot] +1 at 2026-05-30T19:29:02Z.

Final integration PR evidence:

    PR: https://github.com/Tony-Passavanti/future-maker-app/pull/172
    Head commit reviewed after fix: 9f32d3ccb05e043b94cbae71ce77215eee44f703
    GitHub reviewer signal after fix: chatgpt-codex-connector[bot] +1 at 2026-05-30T19:54:05Z.
    State: open and unmerged for Tony's final review.

S1 local TDD evidence:

    npx vitest run lib/game-engine/runtime.test.ts -t "tracks score, lives, game over, and retry for catch/avoid arcade loops"
    Test Files 1 failed (1)
    Tests 1 failed | 18 skipped (19)
    AssertionError: expected false to be true
    Failing point: normalizeGameDocument(createCatchAvoidArcadeDocument()).ok

    npx vitest run lib/game-engine/runtime.test.ts -t "tracks score, lives, game over, and retry for catch/avoid arcade loops"
    Test Files 1 passed (1)
    Tests 1 passed | 18 skipped (19)

    npx vitest run lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts lib/game-engine/GameRenderer.test.ts components/game-engine/GameCanvas.test.tsx
    Test Files 4 passed (4)
    Tests 68 passed (68)

    npm test
    Test Files 55 passed (55)
    Tests 382 passed (382)

    npm run lint
    eslint exited 0

    npx tsc --noEmit
    exited 0

    git diff --check
    exited 0

S2 local TDD evidence:

    npx vitest run lib/starter-prompts/starterGeneration.test.ts -t "creates a supported catch/avoid arcade Pixi document for falling stars and rocks"
    Test Files 1 failed (1)
    Tests 1 failed | 19 skipped (20)
    AssertionError: expected 'needs_new_prompt' to be 'create'

    npx vitest run lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts
    Test Files 5 passed (5)
    Tests 64 passed (64)

    npx playwright test tests/e2e/new-game.spec.ts
    3 passed

S3 local TDD evidence:

    npx vitest run lib/game-engine/domainOperations.test.ts -t "changes arcade starting lives with a bounded domain operation"
    Test Files 1 failed (1)
    Tests 1 failed | 14 skipped (15)
    AssertionError: expected false to be true

    npx vitest run lib/chatty/pixiAnthropic.test.ts -t "maps an arcade lives request to a bounded Pixi domain operation"
    Test Files 1 failed (1)
    Tests 1 failed | 9 skipped (10)
    Expected kind: "operations"; received kind: "decline"

    npx vitest run lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/chatty/pixiAnthropic.test.ts
    Test Files 3 passed (3)
    Tests 41 passed (41)

    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts
    2 passed

S4 local TDD evidence:

    npx vitest run lib/game-engine/runtime.test.ts -t "counts down arcade timers"
    Test Files 1 failed (1)
    Tests 1 failed | 19 skipped (20)
    AssertionError: expected runtime arcade state to include timerMsRemaining: 1000

    npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts components/game-engine/GameCanvas.test.tsx
    Test Files 6 passed (6)
    Tests 100 passed (100)

    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts -g "arcade timer"
    1 passed

    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts
    3 passed

    Local pre-commit Codex review:
    P3 finding: add coverage for `timer.endBehavior: "complete"`.
    Resolution: added `lib/game-engine/runtime.test.ts` coverage for completed timer expiry.

    npx vitest run lib/game-engine/runtime.test.ts -t "arcade .*timer|complete timer"
    Test Files 1 passed (1)
    Tests 2 passed | 19 skipped (21)

    npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts components/game-engine/GameCanvas.test.tsx
    Test Files 6 passed (6)
    Tests 101 passed (101)

    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts
    3 passed

    npm test
    Test Files 55 passed (55)
    Tests 399 passed (399)

    npm run lint
    eslint exited 0

    npx tsc --noEmit
    exited 0

    git diff --check
    exited 0

S5 local TDD evidence:

    npx vitest run lib/game-engine/runtime.test.ts -t "spawns arcade falling objects"
    Test Files 1 failed (1)
    Tests 1 failed | 21 skipped (22)
    AssertionError: expected true to be false
    Failing point: createRuntimeState(...).entitiesById["falling-star"].active

    npx vitest run lib/game-engine/runtime.test.ts -t "spawns arcade falling objects"
    Test Files 1 passed (1)
    Tests 1 passed | 21 skipped (22)

    npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts
    Test Files 6 passed (6)
    Tests 121 passed (121)

    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts -g "arcade difficulty"
    1 passed

    Local pre-commit Codex review:
    P3 finding: update `pixi-catch-avoid-arcade` template constraints because S5 now adds deterministic spawners.
    Resolution: updated `lib/starter-prompts/templateCatalog.ts` and `templateCatalog.test.ts`.

    npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts
    Test Files 7 passed (7)
    Tests 128 passed (128)

    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts
    4 passed

    npm test
    Test Files 55 passed (55)
    Tests 405 passed (405)

    npm run lint
    eslint exited 0

    npx tsc --noEmit
    exited 0

    git diff --check
    exited 0

S6 local TDD evidence:

    npx vitest run lib/game-engine/runtime.test.ts -t "retries from the active arcade checkpoint"
    Test Files 1 failed (1)
    Tests 1 failed | 22 skipped (23)
    AssertionError: expected { x: 96, y: 320 } to deeply equal { x: 320, y: 320 }
    Failing point: afterRetry.player.position

    npx vitest run lib/game-engine/runtime.test.ts -t "retries from the active arcade checkpoint"
    Test Files 1 passed (1)
    Tests 1 passed | 22 skipped (23)

    npx vitest run lib/game-engine/document.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts -t "checkpoint|arcade checkpoint"
    Test Files 4 passed (4)
    Tests 4 passed | 78 skipped (82)

    npx vitest run lib/game-engine/document.test.ts -t "checkpoint"
    Test Files 1 passed (1)
    Tests 2 passed | 29 skipped (31)

    npx vitest run lib/game-engine/operations.test.ts -t "duplicate arcade checkpoint"
    Test Files 1 failed (1)
    Tests 1 failed | 16 skipped (17)
    Expected duplicate checkpoint error path/message for checkpointId but received path entityId and message "Operation entityId must be unique."

    npx vitest run lib/game-engine/operations.test.ts -t "duplicate arcade checkpoint"
    Test Files 1 passed (1)
    Tests 1 passed | 16 skipped (17)

    npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts
    Test Files 5 passed (5)
    Tests 107 passed (107)

    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts
    5 passed

    npm test
    Test Files 55 passed (55)
    Tests 412 passed (412)

    npm run lint
    eslint exited 0

    npx tsc --noEmit
    exited 0

    git diff --check
    exited 0

    Local pre-commit Codex review:
    P2 finding: `npm test` was not green because an unrelated Supabase-backed Platformer fixture returned "An invalid response was received from the upstream server."
    Resolution: reran the failing file and full `npm test`; both passed.
    P3 finding: duplicate checkpoint entity validation reused the generic `entityId` path/message instead of `checkpointId`.
    Resolution: added focused duplicate-checkpoint validation coverage and fixed `validateUniqueEntityId` to accept a field label.

Final integration local verification:

    npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts components/game-engine/GameCanvas.test.tsx lib/game-engine/GameRenderer.test.ts
    Test Files 10 passed (10)
    Tests 165 passed (165)

    npx playwright test tests/e2e/new-game.spec.ts tests/e2e/pixi-chatty-structured-edit.spec.ts
    8 passed

    npm test
    Test Files 55 passed (55)
    Tests 412 passed (412)

    npm run lint
    eslint exited 0

    npx tsc --noEmit
    exited 0

    git diff --check
    exited 0

Final PR #172 review fix evidence:

    GitHub reviewer finding:
    P2: Timerless arcade games with spawner components start all spawner entities inactive, so `GameRenderer.shouldTickWithoutInput()` does not schedule animation frames until the player presses input.

    npx vitest run lib/game-engine/GameRenderer.test.ts -t "runs inactive arcade spawners without held input"
    Test Files 1 failed (1)
    Tests 1 failed | 15 skipped (16)
    AssertionError: expected [] to have a length of 1 but got +0

    npx vitest run lib/game-engine/GameRenderer.test.ts -t "runs inactive arcade spawners without held input"
    Test Files 1 passed (1)
    Tests 1 passed | 15 skipped (16)

    npx vitest run lib/game-engine/GameRenderer.test.ts
    Test Files 1 passed (1)
    Tests 16 passed (16)

    npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts components/game-engine/GameCanvas.test.tsx lib/game-engine/GameRenderer.test.ts
    Test Files 10 passed (10)
    Tests 166 passed (166)

    npx playwright test tests/e2e/new-game.spec.ts tests/e2e/pixi-chatty-structured-edit.spec.ts
    8 passed

    npm test
    Test Files 55 passed (55)
    Tests 413 passed (413)

    npm run lint
    eslint exited 0

    npx tsc --noEmit
    exited 0

    git diff --check
    exited 0

## Interfaces and Dependencies

Do not add runtime dependencies in Phase 4 unless a later accepted plan revision proves they are necessary. Use TypeScript, existing Vitest, existing Playwright, existing Pixi.js, existing Supabase helpers, existing document persistence helpers, existing event logging helpers, and existing shadcn/React UI patterns.

The exact TypeScript names may evolve during TDD, but the end state should expose concepts equivalent to these.

In `lib/game-engine/types.ts`, extend runtime status:

    export type RuntimeStatus = "ready" | "playing" | "completed" | "game-over";

Add an arcade system entry to `GameSystem`. Keep it narrow and bounded:

    export type ArcadeLoopMode = "catch-avoid";

    export type ArcadeDifficultyPreset = "easy" | "normal" | "hard";

    export type GameSystem =
      | existing systems
      | {
          id: "arcade-loop";
          enabled: boolean;
          mode: ArcadeLoopMode;
          score: {
            start: number;
            min: number;
            max: number;
            winScore?: number;
          };
          lives: {
            start: number;
            min: number;
            max: number;
          };
          retry: {
            enabled: true;
          };
          timer?: {
            durationMs: number;
            endBehavior: "complete" | "game-over";
            warningMs?: number;
          };
          difficulty?: {
            preset: ArcadeDifficultyPreset;
            speedMultiplier: number;
            spawnRateMultiplier: number;
          };
          checkpoints?: {
            enabled: boolean;
          };
        };

Add components equivalent to:

    export type ArcadeObjectComponent = {
      role: "catch" | "avoid";
      scoreDelta: number;
      lifeDelta: number;
      resetOnContact: boolean;
    };

    export type FallingMotionComponent = {
      speedY: number;
      resetY: number;
      bottomY: number;
      laneX: number;
    };

    export type SpawnerComponent = {
      seed: string;
      intervalMs: number;
      maxActive: number;
      lanes: number[];
      objectRole: "catch" | "avoid";
    };

    export type CheckpointComponent = {
      checkpointId: string;
      spawnId: string;
    };

S1 needs only `ArcadeObjectComponent` and `FallingMotionComponent` or equivalent fixed falling-object primitives. S4 adds `timer`. S5 adds `SpawnerComponent` and `difficulty`. S6 adds `CheckpointComponent`.

Recommended validation bounds:

- Score values are integers. `score.min` is at least 0. `score.max` is at most 9999. `score.start` must be between min and max.
- Lives values are integers. `lives.min` is 0. `lives.start` is between 1 and 9. `lives.max` is between start and 9.
- Falling speed is between 40 and 500 pixels per second before difficulty multipliers.
- Timer duration is between 10000 and 300000 milliseconds.
- Spawner interval is between 250 and 5000 milliseconds.
- Spawner `maxActive` is between 1 and 30, with the first catch/avoid starter using a smaller budget.
- Difficulty presets are exactly `easy`, `normal`, and `hard`. Do not add "nightmare" or other labels in Phase 4, even when prompts ask for them. If older-child copy mentions "nightmare", explain that hard mode stays cartoon and fair.

In `lib/game-engine/runtime.ts`, extend `GameRuntimeState` with an arcade state equivalent to:

    export type GameRuntimeState = {
      existing fields...
      arcade?: {
        score: number;
        lives: number;
        retryCount: number;
        timerMsRemaining?: number;
        activeCheckpointId?: string;
      };
    };

Runtime behavior requirements:

- `createRuntimeState` reads the enabled arcade system, initializes score and lives, initializes timer only when S4 has added it, and records original falling-object positions so retry can restore them.
- `stepRuntime` updates falling objects after player movement, then processes arcade contacts.
- Catch objects add bounded score and reset or deactivate according to their document config.
- Avoid objects apply bounded life loss and reset or deactivate according to their document config.
- When lives reach 0, status becomes `game-over` and no further score or life changes occur until retry.
- Retry is a runtime input behavior. If existing `RuntimeInputState` does not have a suitable field, add a bounded field such as `retry: boolean` and map Enter or Space in `GameRenderer.ts` only when the runtime is in `game-over`.

In `lib/game-engine/GameRenderer.ts`, extend `GameRuntimeView` with fields equivalent to:

    arcadeScore: number | null;
    arcadeLives: number | null;
    arcadeTimerMsRemaining: number | null;
    arcadeStatus: "ready" | "playing" | "completed" | "game-over";

In `components/game-engine/GameCanvas.tsx`, expose these values through data attributes and render a compact, readable HUD if that is the chosen UI path. The HUD may use React overlay text rather than Pixi text if that is simpler. It must not overlap incoherently with the canvas or editor chrome on mobile or desktop.

In `lib/starter-prompts/capabilityRegistry.ts`, do not mark timer, spawner, difficulty, leaderboard, sharing, or checkpoint capabilities as supported before their slices land. The first supported arcade starter should use a narrow capability such as:

    {
      id: "arcade-catch-avoid-loop",
      name: "Arcade catch and avoid loop",
      status: "supported_now",
      categoryIds: ["arcade-action"],
      requiredRuntimeSystems: ["score", "lives", "retry", "falling-objects"],
      rationale:
        "Pixi V1 supports a bounded catch/avoid loop with score, lives, and retry.",
      childFacingSubstitute: null,
    }

In `lib/starter-prompts/templateCatalog.ts`, the first available arcade template should be equivalent to:

    {
      id: "pixi-catch-avoid-arcade",
      name: "Pixi Catch/Avoid Arcade",
      availability: "available",
      engine: "pixi-top-down-v1",
      categoryIds: ["arcade-action"],
      capabilityIds: [
        "arcade-catch-avoid-loop",
        "pixi-basic-movement",
        "pixi-bundled-asset-library"
      ],
      ageBands: ["5-7", "8-10", "11-13", "14-17"],
      summaryPattern:
        "Make a small arcade game where the player catches good falling objects, avoids bad falling objects, earns score, and retries after losing lives.",
      constraints: [
        "Single-player only.",
        "No leaderboard, online sharing, or public score display.",
        "No timer until timer support lands."
      ],
    }

In `lib/starter-prompts/starterGeneration.ts`, the first arcade builder should create a bounded document with:

- A small world that fits the current Pixi camera model.
- A player or basket near the bottom with horizontal movement as the primary control.
- At least one catch object and one avoid object.
- An enabled `arcade-loop` system with score, lives, and retry.
- Bundled or primitive-safe assets only. Generated starter art remains out of scope unless routed through the existing approve/retry/cancel asset pipeline.
- No raw prompt text stored in the document.

In `lib/chatty/pixiAnthropic.ts` and `lib/game-engine/domainOperations.ts`, add new domain operations only when their runtime support exists. Examples by slice:

    S3:
      set-arcade-lives
      set-falling-object-speed

    S4:
      set-arcade-timer

    S5:
      set-arcade-difficulty
      set-arcade-spawn-rate

    S6:
      add-arcade-checkpoint

Every operation must have `additionalProperties: false` in the model tool schema, bounded numeric ranges, fake adapter coverage for Playwright, server-side conversion validation, and atomic apply/save behavior. Never give the model raw JSON patch, code execution, package/import, SQL, storage, or provider tools.

## Out Of Scope For Phase 4

The following are out of scope unless Tony explicitly approves a plan change:

- Live AI in the New Game modal or starter prompt interpreter.
- New provider or model decisions.
- Production Vercel, production Supabase, external account settings, production secrets, or GitHub Actions secrets.
- Legacy Platformer behavior changes.
- Full platformer traversal, racing physics, rhythm timing, pet care, tycoon or management simulation, multiplayer, leaderboards, sharing, public publishing, or social features.
- Manual game-content editing controls.
- Generated starter art outside the existing approve/retry/cancel asset pipeline.
- Any weakening of privacy, consent, pseudonymization, safety logging, or encryption boundaries.

## Change Notes

- 2026-05-30, Codex: Created the initial Phase 4 ExecPlan after Tony authorized Phase 4 planning and implementation preparation. The plan is intentionally blocked on Tony acceptance before production code changes.
- 2026-05-30, Codex: Recorded Tony's chat acceptance and marked the plan implementation-ready for Slice S1.
- 2026-05-30, Codex: Recorded Slice S2 in-progress evidence for the first supported catch/avoid arcade starter prompt and New Game E2E path.
- 2026-05-30, Codex: Marked Slice S2 complete after PR #167 was reviewed and squash-merged into `feat/starter-prompt-phase-4`.
- 2026-05-30, Codex: Recorded Slice S3 in-progress evidence for the first bounded arcade Chatty edit, changing lives on existing arcade-loop documents.
- 2026-05-30, Codex: Marked Slice S3 complete after PR #168 was reviewed and squash-merged into `feat/starter-prompt-phase-4`.
- 2026-05-30, Codex: Marked Slice S4 complete after PR #169 was reviewed or waited through the required no-signal window and squash-merged into `feat/starter-prompt-phase-4`.
- 2026-05-30, Codex: Marked Slice S5 complete after PR #170 was reviewed or waited through the required no-signal window and squash-merged into `feat/starter-prompt-phase-4`.
- 2026-05-30, Codex: Recorded Slice S6 in-progress evidence for arcade checkpoints, runtime retry from the active checkpoint, and the bounded Chatty checkpoint edit.
- 2026-05-30, Codex: Marked Slice S6 complete after PR #171 was reviewed and squash-merged into `feat/starter-prompt-phase-4`.
- 2026-05-30, Codex: Recorded final integration local verification before opening the final PR to `main`.
- 2026-05-30, Codex: Recorded final PR #172 review feedback and the timerless spawner ticking regression fix.
- 2026-05-30, Codex: Recorded final integration verification after the PR #172 reviewer fix.
- 2026-05-30, Codex: Marked final PR #172 reviewed and left open, unmerged, for Tony.
