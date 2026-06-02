# Starter Prompt Phase 5: Key-Door Story Puzzle Depth

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

This document follows `docs/development/PLANS.md`. Each implementation slice inside this plan must still start with the concise slice plan required by `AGENTS.md`: behavior, zone, test level, first failing test, why it fails now, out of scope, and files likely to change.

Implementation status: Tony accepted this ExecPlan in chat. Slices S1 through S6 have merged into `feat/starter-prompt-phase-5`, and Slice S7 final integration verification is underway before opening the final PR to `main`.

## Purpose / Big Picture

Phase 5 makes the Pixi V1 prompt-to-play path support a small story-puzzle loop: the player finds a key, uses it to unlock a door or gate, and completes a clear objective. This phase keeps the product promise "say it, play it, change it" while staying inside the existing versioned `game-document-v1` and `pixi-top-down-v1` architecture.

After the core slices land, a child should be able to create a narrow key-door story-puzzle from the New Game modal, play it in the existing editor and full-screen play mode, pick up the key, open the gate, and finish the quest. Later slices in this same phase can let Chatty add or adjust the key-door loop, surface safe validation feedback when the loop is broken, repair one concrete missing-key problem, and add bounded AI-generated support text only after the gameplay loop exists.

Phase 5 does not introduce child-authored dialogue, persistent play progress, live AI interpretation in New Game, arbitrary puzzle solving, a generic RPG engine, or a separate puzzle engine. Runtime progress such as inventory, opened doors, hints, and quest completion remains in memory for the current play session only.

## Progress

- [x] (2026-05-30T16:47:23-04:00) Refreshed the main worktree and confirmed `main` matched `origin/main` at `ba5a36b`, which includes Phase 4 and the post-MVP cleanup backlog.
- [x] (2026-05-30T16:47:23-04:00) Read the required workflow docs: `AGENTS.md`, `Todo.md`, `docs/development/tdd-rules.md`, `docs/development/workflow.md`, and `docs/development/PLANS.md`.
- [x] (2026-05-30T16:47:23-04:00) Read the active starter prompt roadmap and category plans: `docs/Planning/starter-prompt-research/final-recommended-architecture.md`, `docs/Planning/starter-prompt-research/starter-prompt-phase-4-execplan.md`, `docs/Planning/starter-prompt-research/category-plans/category-07-story-adventure-rpg-plan.md`, `docs/Planning/starter-prompt-research/category-plans/category-06-puzzle-logic-plan.md`, `docs/Planning/starter-prompt-research/starter-prompt-contract-reference.md`, and `docs/product/working-features.md`.
- [x] (2026-05-30T16:47:23-04:00) Tony accepted the Phase 5 planning decisions: key-door item quest first, deterministic text first, live AI dialogue later, one bounded missing-key repair, runtime-only progress, narrow deterministic starter prompt support, and serial integration branch execution.
- [x] (2026-05-30T16:47:23-04:00) Created the local integration branch `feat/starter-prompt-phase-5` from current `main`.
- [x] (2026-05-30T16:47:23-04:00) Inspected the current Pixi V1 contracts in `lib/game-engine/types.ts`, `lib/game-engine/document.ts`, `lib/game-engine/runtime.ts`, `lib/game-engine/operations.ts`, `lib/game-engine/render.ts`, `lib/game-engine/domainOperations.ts`, and `lib/starter-prompts/**`.
- [x] (2026-05-30T16:47:23-04:00) Created this initial Phase 5 ExecPlan draft.
- [x] (2026-05-30T17:07:19-04:00) Started Slice S1 on `feat/phase-5-key-door-primitives` and added key-door document/runtime primitives: `inventoryPickup`, `collectItem`, goal `requiredItemId`, same-scene item-source validation, pickup collection runtime behavior, locked-goal prompts, and primitive document operations for pickups and item-gated goals.
- [x] (2026-05-30T17:34:03-04:00) Merged Slice S1 PR #174 into `feat/starter-prompt-phase-5` after local verification, local Codex review with no findings, no configured GitHub checks, and the required 15-minute GitHub reviewer wait with no comments.
- [x] (2026-05-30T17:41:30-04:00) Started Slice S2 on `feat/phase-5-key-door-starter-prompts` and added deterministic `pixi-key-door-story-puzzle` classification/generation for narrow key-door prompts plus New Game E2E coverage for the persisted document.
- [x] (2026-05-30T18:45:27-04:00) Merged Slice S2 PR #175 into `feat/starter-prompt-phase-5` after local verification, follow-up fixes for the GitHub reviewer’s multi-room prompt finding, an explicit Codex review request with no major issues, and no configured GitHub checks.
- [x] (2026-05-30T18:48:11-04:00) Started Slice S3 on `feat/phase-5-key-door-chatty-edits` and added the first bounded Chatty key-door edit locally: `add-key-door-quest` converts to existing V1 document operations that add a key item, place a visible key pickup, and gate the existing goal.
- [x] (2026-05-30T19:16:37-04:00) Merged Slice S3 PR #176 into `feat/starter-prompt-phase-5` after local verification, a follow-up fix for occupied key pickup fallback positions, a fresh GitHub reviewer pass with no major issues, and no configured GitHub checks.
- [x] (2026-05-30T19:25:33-04:00) Started Slice S4 on `feat/phase-5-key-door-validation-feedback` and added key-door-specific validation feedback mapping locally for missing same-scene required key sources.
- [x] (2026-05-30T19:47:54-04:00) Merged Slice S4 PR #177 into `feat/starter-prompt-phase-5` after local verification, local Codex review with no findings, no configured GitHub checks, and the required 15-minute GitHub reviewer wait with no comments.
- [x] (2026-05-30T19:58:51-04:00) Started Slice S5 on `feat/phase-5-key-door-repair` and added the first bounded repair operation locally for missing or unavailable key-door key sources.
- [x] (2026-05-30T20:10:50-04:00) Addressed local review findings for Slice S5: repair is no longer exposed as an automatic Chatty tool operation, the Pixi Chatty panel requires an explicit `Add visible key` click before saving, and missing inventory item repair now handles existing dangling pickups or rewards that already reference the missing key ID.
- [x] (2026-05-30T20:27:00-04:00) Merged Slice S5 PR #178 into `feat/starter-prompt-phase-5` as `c0a4ac9`, adding the confirmed key-door repair flow.
- [x] (2026-05-30T23:05:13-04:00) Started Slice S6 on `feat/phase-5-safe-support-text`; the first red test failed because `set-key-door-support-text` was not a supported domain operation.
- [x] (2026-05-30T23:11:10-04:00) Slice S6 focused unit tests passed for support-text safety, document operations, domain conversion, the Pixi fake/live model adapter boundary, and sanitized Chatty logging summaries.
- [x] (2026-05-30T23:17:00-04:00) Slice S6 focused Playwright coverage passed for the fake-Chatty key-door support-text save path, including sanitized `edit_delta` logging and persisted guide dialogue lines.
- [x] (2026-05-30T23:40:54-04:00) Merged Slice S6 PR #179 into `feat/starter-prompt-phase-5` as `1b8d959`, adding bounded key-door guide support text.
- [x] (2026-05-30T23:46:00-04:00) Started Slice S7 final integration verification on the merged integration branch. The first Playwright matrix run exposed a cold New Game create redirect wait in `tests/e2e/new-game.spec.ts`; no product behavior changed.
- [x] (2026-05-30T23:48:20-04:00) Updated the New Game E2E post-create URL waits to 15 seconds and reran the Phase 5 Playwright matrix successfully: `tests/e2e/new-game.spec.ts`, `tests/e2e/pixi-chatty-structured-edit.spec.ts`, and `tests/e2e/pixi-validation-feedback.spec.ts` all passed, 13 tests total.
- [x] (2026-05-30T23:50:05-04:00) Ran final local integration gates on the merged Phase 5 state: `npm test` passed with 57 files and 448 tests, `npm run lint` passed, and `npx tsc --noEmit` passed.
- [x] (2026-06-02T08:26:19-04:00) Fixed a manual-test follow-up where `showDialogue` interactions displayed only their prompt label after pressing Enter. Runtime now shows the dialogue lines and keeps them visible while the player remains near the same guide or sign.

## Parallelization Plan

Phase 5 should run serially. The early slices touch shared-risk files in the Pixi document schema, validator, runtime, operation layer, starter prompt interpretation, Chatty tool schema, Playwright tests, and `docs/product/working-features.md`. Running those slices in parallel would make it easy for one slice to promise a document shape, runtime behavior, or Chatty operation that another slice has not finished validating.

All implementation slice branches start from `feat/starter-prompt-phase-5`. All implementation PRs target `feat/starter-prompt-phase-5`. Do not push directly to `main`. After all slices land in the integration branch, open the final PR from `feat/starter-prompt-phase-5` to `main`, complete required checks and the GitHub reviewer cycle, fix or respond to findings, and leave the PR open and unmerged for Tony unless Tony explicitly approves merging it.

- Slice S0: Add this Phase 5 ExecPlan.
  Status: serial.
  Depends on: Tony's Phase 5 planning decisions.
  Parallel with: none.
  Target base and PR base: `main` if this plan lands before the integration branch is published, otherwise `feat/starter-prompt-phase-5`.
  Owns: `docs/Planning/starter-prompt-research/starter-prompt-phase-5-execplan.md`.
  Avoids: all production code, tests, package files, Supabase files, and `docs/product/working-features.md`.
  Shared-risk locks: none beyond this planning file.
  Dev-server port: not required.
  Validation commands: `git diff --check`.
  Working features update: no, because this is documentation-only planning.

- Slice S1: Add key-door item quest document and runtime primitives.
  Status: serial.
  Depends on: Tony accepting this ExecPlan.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-5`.
  Owns: `lib/game-engine/types.ts`, `lib/game-engine/document.ts`, `lib/game-engine/runtime.ts`, `lib/game-engine/render.ts`, `lib/game-engine/operations.ts`, focused tests next to those modules, and `components/game-engine/GameCanvas.tsx` only if a small objective/hint HUD is needed.
  Avoids: `lib/starter-prompts/**`, Chatty model adapter files, Supabase migrations, generated DB types, legacy Platformer files, and live provider behavior.
  Shared-risk locks: Pixi document schema, runtime state, item/goal validation, and render-frame test attributes.
  Dev-server port: not required for the red/green loop; use Playwright's configured web server only if the slice adds E2E smoke coverage.
  Validation commands: focused Vitest for document, operation, runtime, and render behavior touched by the slice; then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes, because item-gated objective behavior is user-visible when a document uses it.

- Slice S2: Support narrow key-door story-puzzle starter prompts.
  Status: serial.
  Depends on: S1.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-5`.
  Owns: `lib/starter-prompts/capabilityRegistry.ts`, `lib/starter-prompts/templateCatalog.ts`, `lib/starter-prompts/fixtures.ts`, `lib/starter-prompts/starterGeneration.ts`, their focused tests, `tests/e2e/new-game.spec.ts`, and `docs/product/working-features.md`.
  Avoids: Chatty edit files, legacy Platformer files, Supabase migrations, generated DB types, and live AI provider paths.
  Shared-risk locks: starter prompt support taxonomy, template availability, deterministic classification, and product documentation.
  Dev-server port: Playwright default through `playwright.config.ts`.
  Validation commands: focused starter prompt Vitest suite, `npx playwright test tests/e2e/new-game.spec.ts`, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S3: Add bounded Chatty edits for key-door story-puzzle documents.
  Status: merged into `feat/starter-prompt-phase-5` in PR #176.
  Depends on: S2.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-5`.
  Owns: `lib/game-engine/domainOperations.ts`, `lib/game-engine/operations.ts` only for new document operations, `lib/chatty/pixiAnthropic.ts`, related Chatty tests, `tests/e2e/pixi-chatty-structured-edit.spec.ts`, and `docs/product/working-features.md`.
  Avoids: live New Game AI interpretation, child-authored dialogue, Supabase migrations, generated DB types, and legacy Platformer files.
  Shared-risk locks: Chatty operation schema, fake Chatty adapter, server validation feedback, and AI interaction logging summaries.
  Dev-server port: Playwright default through `playwright.config.ts`.
  Validation commands: focused domain, operation, and Chatty model tests; `npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts`; then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S4: Add story-puzzle validation feedback for broken key-door loops.
  Status: merged into `feat/starter-prompt-phase-5` in PR #177.
  Depends on: S3.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-5`.
  Owns: `lib/game-engine/document.ts`, `lib/game-engine/operations.ts`, validation feedback mapping used by `app/(app)/games/[id]/actions.ts`, component tests for validation display, `tests/e2e/pixi-validation-feedback.spec.ts`, and `docs/product/working-features.md`.
  Avoids: repair mutations, AI-generated dialogue, persistent play state, Supabase migrations, and generated DB types.
  Shared-risk locks: validation issue codes/messages and safe child-facing validation feedback.
  Dev-server port: Playwright default through `playwright.config.ts`.
  Validation commands: focused validation and feedback tests, `npx playwright test tests/e2e/pixi-validation-feedback.spec.ts`, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S5: Add one bounded repair operation for missing or unavailable key-door references.
  Status: merged into `feat/starter-prompt-phase-5` in PR #178.
  Depends on: S4.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-5`.
  Owns: `lib/game-engine/operations.ts`, `lib/game-engine/domainOperations.ts`, `components/game-engine/PixiChattyPanel.tsx` only if confirmation UI changes are needed, `app/(app)/games/[id]/actions.ts` only if a dedicated repair action is needed, focused tests, `tests/e2e/pixi-validation-feedback.spec.ts` or a new focused repair E2E, and `docs/product/working-features.md`.
  Avoids: generic JSON repair, automatic hidden mutation, child-authored dialogue, live New Game AI, persistent play state, Supabase migrations, generated DB types, and legacy Platformer files.
  Shared-risk locks: append-only repair save behavior, repair confirmation copy, and validation-to-repair mapping.
  Dev-server port: Playwright default through `playwright.config.ts`.
  Validation commands: focused repair operation and action tests, focused repair E2E, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S6: Add bounded AI-generated support text after the gameplay loop exists.
  Status: merged into `feat/starter-prompt-phase-5` in PR #179.
  Depends on: S5.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-5`.
  Owns: `lib/chatty/pixiAnthropic.ts`, any new text-safety helper and tests, `lib/game-engine/operations.ts` only for bounded text-setting operations, `components/game-engine/PixiChattyPanel.tsx` only if response copy changes, relevant E2E coverage, and `docs/product/working-features.md`.
  Avoids: child-authored dialogue editors, unbounded dialogue graphs, relationship memory, alternate endings, live AI in New Game, provider/model changes, Supabase migrations, generated DB types, and legacy Platformer files.
  Shared-risk locks: live AI text safety, `ai_logging` model-call gate, output filtering, consent-aware logging, and admin-visible text boundaries.
  Dev-server port: Playwright default through `playwright.config.ts`.
  Validation commands: focused fake-adapter/model tests, output safety tests, consent-gate tests if any model call boundary changes, focused E2E with `FMS_FAKE_CHATTY=1`, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: yes.

- Slice S7: Final integration verification and product documentation.
  Status: underway on `feat/starter-prompt-phase-5`.
  Depends on: S1 through S6.
  Parallel with: none.
  Target base and PR base: `feat/starter-prompt-phase-5`.
  Owns: `docs/product/working-features.md`, this ExecPlan's retrospective sections, and integration fixes discovered while validating the combined behavior.
  Avoids: new feature scope beyond the plan.
  Shared-risk locks: product documentation and final integration branch state.
  Dev-server port: Playwright default through `playwright.config.ts`.
  Validation commands: focused Phase 5 Vitest and Playwright matrix, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
  Working features update: owns the final combined update if earlier slices intentionally defer any part.

## Surprises & Discoveries

- Observation: the current Pixi V1 document model already has `item`, `npc`, `container`, `dialogue`, and `inventory` concepts, and runtime state already tracks `collectedItemIds`.
  Evidence: `lib/game-engine/types.ts` defines `InventoryDefinition`, `InventoryItemDefinition`, `ContainerComponent.rewardItemIds`, and `GameRuntimeState.collectedItemIds`; `lib/game-engine/runtime.ts` adds container rewards into `collectedItemIds`.

- Observation: item pickup outside a container is not yet first-class.
  Evidence: `InteractionComponent.action` currently supports only `showDialogue` and `openContainer`; collectible entities mark `collectedEntityIds` but do not add an inventory item.

- Observation: goals and exits are not yet item-gated.
  Evidence: `GoalComponent` only stores optional `targetSceneId` and `targetSpawnId`; runtime completes or transitions on goal trigger without checking inventory.

- Observation: starter prompt generation currently blocks or constrains many Phase 5 keywords.
  Evidence: `lib/starter-prompts/starterGeneration.ts` includes `door`, `doors`, `dialogue`, `puzzle`, `riddle`, and related terms in `UNSUPPORTED_STORY_ADVENTURE_TERMS`.

- Observation: the current template catalog already has a planned puzzle room and a constrained simple puzzle capability, but neither is available for generation.
  Evidence: `lib/starter-prompts/templateCatalog.ts` contains `planned-puzzle-room`; `lib/starter-prompts/capabilityRegistry.ts` contains `simple-puzzle-interactions` with `supported_with_constraints`.

- Observation: the structured-edit Playwright file can hit a cold create-game navigation timeout when run from a fresh dev server.
  Evidence: the S6 run initially left the first story-game test on `/my-games` after the default 5 second `toHaveURL` wait, while all warmed follow-up cases passed; the slice made that file's post-create URL waits explicit at 15 seconds.

- Observation: the New Game Playwright file has the same cold create-game redirect timing risk.
  Evidence: the first S7 Playwright matrix run left the retry-prompt create test on `/my-games` after the default 5 second `toHaveURL` wait, while the create completed under the longer wait; S7 made the New Game post-create URL waits explicit at 15 seconds.

- Observation: `showDialogue` interactions were wired as proximity prompts but did not have an Enter/interaction branch.
  Evidence: manual testing near the key-door guide showed the panel text stayed on `Hint` after pressing Enter; the red unit test expected the guide's dialogue line and received the prompt label instead.

## Decision Log

- Decision: Phase 5 opens with a key-door item quest loop.
  Rationale: This is the smallest vertical slice that exercises both story-adventure depth and puzzle logic while producing a playable result with clear validation and repair targets.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: Phase 5 starts with deterministic and templated story-support text only.
  Rationale: Child-authored dialogue and freeform dialogue editing introduce a higher-risk text surface. The key-door loop can be useful with bounded labels, hints, and prompts derived from structured document fields.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: Live AI-generated dialogue or support text is deferred until after the key-door loop exists.
  Rationale: Model-generated story text needs strict output safety checks, length and count limits, fake-adapter coverage, and the existing `ai_logging` model-call gate. It should not block the first gameplay slice.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: Phase 5 includes one bounded repair operation after validation exists.
  Rationale: Phase 3 deferred repairs until validation feedback existed, and Phase 5 gives a concrete target: a locked door whose required key is missing, not placed, or unavailable. The repair must add or reconnect one reachable key and save through the normal append-only version path.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: Phase 5 keeps play progress runtime-only.
  Rationale: Inventory possession, opened doors, quest progress, hints, and puzzle state should reset with the current play session for now. This avoids a new persistence table, RLS surface, and version-compatibility decisions.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: Phase 5 adds deterministic New Game support only for narrow key-door story-puzzle prompts.
  Rationale: The New Game flow should demonstrate the prompt-to-play promise, but larger RPGs, branching dialogue, relationship memory, puzzle makers, programming puzzles, multi-room dungeons, and live-AI New Game interpretation remain too broad for this phase.
  Date/Author: 2026-05-30, Tony and Codex.

- Decision: Phase 5 uses `feat/starter-prompt-phase-5` as a serial integration branch.
  Rationale: The workflow already allows named integration branches, and Phase 5 touches shared-risk files across schema, runtime, starter prompts, Chatty, E2E tests, and product documentation.
  Date/Author: 2026-05-30, Tony and Codex.

## Outcomes & Retrospective

Slices S1 through S6 have landed on `feat/starter-prompt-phase-5`, so Phase 5 now has playable key-door primitives, deterministic key-door starter prompt creation, bounded Chatty key-door quest edits, safe key-door validation feedback, a confirmed missing-key repair flow, and bounded key-door guide support text. The phase stayed inside the existing Pixi V1 document/runtime architecture, kept play progress runtime-only, kept live AI out of New Game, and did not introduce child-authored dialogue editing or a new provider dependency. S7 final verification found one test-only cold redirect wait issue in the New Game Playwright spec and fixed it by using the same explicit 15 second post-create wait already needed by the Chatty flow. Manual follow-up testing then found that guide/sign dialogue prompts showed only their prompt label; the runtime now opens and persists the dialogue text while the player stays near the same target. The final retrospective should be updated again after the final integration PR to `main` is reviewed.

## Context and Orientation

Future Maker Studio is a Next.js application where parents create accounts, onboard one child profile, and create private child projects. New Pixi V1 projects use `projects` rows plus versioned `game_documents` and immutable `game_document_versions` rows in Supabase. The current editor route is `app/(app)/games/[id]/page.tsx`; it loads an owned project and renders `components/game-engine/GameEditor.tsx` for `new-engine-v1` / `top_down` projects. Legacy Platformer projects still route to `components/platformer/PlatformerEditor.tsx` and are out of scope for Phase 5.

A `GameDocument` is the authored JSON game definition. It lives in `lib/game-engine/types.ts`. It currently has `schemaVersion`, `engine`, `engineVersion`, `id`, `title`, `startSceneId`, `metadata`, `assets`, `scenes`, `systems`, and `inventory`. The validator in `lib/game-engine/document.ts` normalizes unknown input into that type, validates references, and returns issues instead of trusting model output.

Runtime state is play-session state that exists only while a game is running in the browser. It is created by `createRuntimeState(document)` in `lib/game-engine/runtime.ts` and stepped by `stepRuntime(document, runtime, options)`. Current runtime state tracks the active scene, player position, collected entities, collected inventory items, opened interactions, active prompts, completion status, and optional arcade state. Phase 5 should extend this runtime state only as needed for key-door progress, and that state must remain in memory rather than being written to Supabase.

The renderer path has two layers. `lib/game-engine/render.ts` converts a document plus runtime state into a render frame. `lib/game-engine/GameRenderer.ts` mounts Pixi, handles keyboard input, calls `stepRuntime`, renders frames, and exposes a `GameRuntimeView` to React. `components/game-engine/GameCanvas.tsx` wraps the Pixi host and exposes runtime values through data attributes for tests. Phase 5 may add objective, hint, inventory, or locked-door status to this view, but it should keep the UI compact and readable.

The starter prompt path lives in `lib/starter-prompts/**`. `capabilityRegistry.ts` declares what the app supports now or defers. `templateCatalog.ts` declares starter templates. `fixtures.ts` contains representative prompt expectations copied from the research corpus. `starterGeneration.ts` deterministically classifies New Game starter prompts and builds a Pixi document only when validation says the plan is `supported_now`. Unsupported, constrained, deferred, and blocked prompts stay in the New Game modal and do not create projects. Phase 5 should not add live AI to this path.

The Chatty edit path for Pixi V1 lives in `components/game-engine/PixiChattyPanel.tsx`, `app/(app)/games/[id]/actions.ts`, `lib/chatty/pixiAnthropic.ts`, and `lib/game-engine/domainOperations.ts`. Chatty emits bounded domain operations, the server converts those operations to document operations, applies and validates them atomically, saves a new document version only on success, logs the interaction through consent-aware helpers, and returns safe validation feedback on invalid edits. Phase 5 must preserve this path.

Version history and restore already exist from Phase 3. `lib/game-engine/saveDocument.ts` saves normalized documents through the `save_game_document_version` RPC. `lib/game-engine/versionHistory.ts` lists version summaries. `lib/game-engine/restoreDocument.ts` restores by copying an older document snapshot into a new current version rather than mutating old rows. Phase 5 must keep restore append-only and ensure failed key-door edits and repairs leave the live document and saved version unchanged.

Phase 4 added arcade loops inside the same document and runtime path. The important carry-forward lesson is to add reusable systems inside Pixi V1 rather than creating separate engines for each prompt category. Phase 5 should do the same for story-puzzle depth.

## Plan of Work

First, add the document and runtime primitives for the key-door loop. The minimal model should reuse existing `inventory.items`, `GameRuntimeState.collectedItemIds`, and the existing top-down movement system. Add a first-class item pickup path for visible keys. One acceptable implementation is an `InventoryPickupComponent` with an `itemId`, paired with a new `InteractionComponent.action` value such as `collectItem`. When the player interacts with the key, runtime adds the item ID to `collectedItemIds`, hides or deactivates the pickup entity, and exposes enough runtime view state for tests to prove the item was collected.

Also add an item-gated objective or door. Prefer extending `GoalComponent` over adding a new engine: a goal can gain a required item field such as `requiredItemId`, plus deterministic text such as `lockedPrompt` and `successPrompt`. If the player touches or interacts with the goal without the item, runtime should show the locked prompt and leave the game incomplete. If the item is present, runtime should complete the game or transition through the target scene, using the same completion and transition pathways that already exist. This keeps the first key-door shape playable without adding a separate collision mode for physical doors. If implementation discovers that a separate `LockedDoorComponent` is simpler, update this plan before writing code and explain why in the Decision Log.

The first slice should validate references and bounds. An item pickup must reference an inventory item. A required goal item must reference an inventory item. A document should be invalid when a required item has no reachable pickup or container reward in the same starter scene unless a later slice explicitly relaxes this. Validation messages should be precise enough to map to safe child-facing feedback later, for example `missing_required_item_source` for "The locked gate needs a key, but the key is not placed anywhere yet." Keep raw schema detail out of the child-facing text.

Second, add deterministic New Game support for narrow key-door story-puzzle prompts. Add a supported capability such as `pixi-key-door-story-puzzle` and an available template such as `pixi-key-door-story-puzzle`. The starter generator should recognize prompts such as "make a game where I find a key to unlock a door", "make a fairy quest where I find a silver key and open the garden gate", "make a tiny dungeon where I collect a key and escape", and "make a treasure room with a locked door and a clue". It should create one bounded top-down scene with player, key pickup, locked goal/gate, short objective text, and safe bundled assets. Bigger RPG, branching dialogue, relationship memory, arbitrary puzzle-maker, programming-puzzle, multi-room dungeon, and live-AI New Game prompts should remain constrained or deferred.

Third, add bounded Chatty edits after the deterministic starter works. The first operations should be simple and structural: add a key-door quest to an existing story adventure, rename the key or gate using sanitized short text, add or change a deterministic hint, or make an existing goal require a key. The fake Chatty adapter must cover the exact test prompts used by Playwright. The live adapter schema must use `additionalProperties: false`, bounded enum values, max text lengths, and server-side conversion validation before saving.

Fourth, deepen validation feedback. Surface safe feedback when a key-door edit would make the document invalid: required key missing from inventory, key inventory item present but no pickup or container reward places it in the scene, required goal reference missing, required objective impossible to complete, or the key/door pair exceeds document budgets. The live document must remain unchanged and no new saved version may be appended on invalid edits. Reuse the Phase 3 validation-feedback pattern and do not weaken validation to make model outputs pass.

Fifth, add one repair operation. The repair should be specific: when validation says a locked goal requires a key that is missing or unavailable, the app may offer a confirmation that adds or reconnects one key pickup in a reachable place. The repair saves through the normal append-only document version path and receives the same local and GitHub review treatment as other code. It must not be automatic without user confirmation, and it must not become a generic JSON fixer.

Sixth, if Tony keeps S6 in scope after reviewing the core gameplay slices, add bounded AI-generated support text. This is not child-authored dialogue. It may generate one to three short NPC or hint lines from existing structured document data. It must require the existing `ai_logging` model-call gate, run deterministic prompt safety before the call, filter or validate model output before persistence, enforce strict length and count caps, use fake adapter coverage in tests, log through the existing consent-aware `ai_interaction` path, and block or drop unsafe text without mutating the document.

Finally, run final integration verification on `feat/starter-prompt-phase-5`, update `docs/product/working-features.md` to describe the combined post-merge behavior, update this ExecPlan's retrospective sections, and open a final PR to `main`. Leave that final PR unmerged unless Tony explicitly approves merging it.

## Concrete Steps

Work from the main repository worktree unless a slice uses a separate worktree. Before starting implementation, publish or refresh the integration branch:

    cd C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app
    git fetch origin
    git switch feat/starter-prompt-phase-5
    git status --short --branch

For each implementation slice, create a slice branch from the integration branch:

    git switch feat/starter-prompt-phase-5
    git pull --ff-only origin feat/starter-prompt-phase-5
    git switch -c feat/phase-5-slice-name

Before writing code for each slice, state the required `AGENTS.md` slice plan in chat: behavior, zone, test level, first failing test, why it fails now, out of scope, and files likely to change. Then follow red, green, refactor exactly. For Zone 1 pure logic, write the Vitest test first and paste failing output. For Zone 3 UI or E2E, write the Playwright or component test first and paste failing output. For any database or auth change, use the local Supabase integration rules, though this Phase 5 plan currently expects no migrations.

For documentation-only changes to this plan, `git diff --check` is sufficient unless the changed docs include generated examples that need a stronger validation command.

## Validation and Acceptance

The whole phase is accepted when the final integration branch demonstrates these user-visible behaviors without weakening existing safety, consent, persistence, or validation guarantees:

- A child can create a narrow key-door story-puzzle from the New Game modal using a supported deterministic prompt and land in the Pixi V1 editor.
- The generated game can be played: the player sees a clear objective, picks up the key, reaches the locked door or gate, unlocks it by having the key, and completes the objective.
- Runtime inventory, opened-door state, hints, and quest completion reset with the play session and are not persisted to Supabase as play progress.
- Larger story and puzzle requests still return constrained or deferred starter prompt responses instead of overpromising.
- Chatty can apply bounded key-door edits only after the underlying document and runtime support exists.
- Invalid key-door edits return safe validation feedback, do not mutate the live document, and do not append a saved version.
- The missing-key repair operation applies only to the concrete validated broken state, asks for confirmation if the UI flow needs one, and saves a normal append-only version.
- Bounded AI-generated text, if S6 lands, requires `ai_logging`, uses fake tests, enforces strict limits, validates output before persistence, and never introduces child-authored dialogue editing.

Required full-suite validation before each non-documentation PR:

    npm test
    npm run lint
    npx tsc --noEmit
    git diff --check

The focused Phase 5 validation matrix should include the specific tests introduced by each slice. Expected examples:

    npx vitest run lib/game-engine/document.test.ts -t "rejects a locked goal whose required key is not available"
    npx vitest run lib/game-engine/runtime.test.ts -t "requires a collected key before completing a locked goal"
    npx vitest run lib/game-engine/operations.test.ts -t "adds a key-door quest operation atomically"
    npx vitest run lib/starter-prompts/starterGeneration.test.ts -t "creates a key-door story puzzle starter"
    npx playwright test tests/e2e/new-game.spec.ts
    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts
    npx playwright test tests/e2e/pixi-validation-feedback.spec.ts

After every user-visible slice, update `docs/product/working-features.md` in the same PR unless this plan is revised to assign the update to S7. If a slice changes only internal validation or docs, say explicitly in the PR description why the working-features update is not needed.

## Idempotence and Recovery

All document changes should be additive and validated. If a slice fails halfway, leave the current branch in place, inspect `git status --short`, and either continue the red/green loop or make a new commit that fixes the problem. Do not run destructive git commands. Do not reset, checkout away, or discard uncommitted user work without Tony's explicit instruction.

The key-door runtime state must be recreated from the saved document on reload. That means retrying a play session or reloading the editor should not require database cleanup. If a bad document is produced during development, fix the generator or operation and rerun the test; do not patch test fixtures by weakening validation.

The repair operation must be safe to retry. If the user applies the same repair twice, the second attempt should either no-op with safe feedback or add a uniquely identified second key only when validation still says a key is unavailable. It must never mutate historical `game_document_versions` rows.

## Artifacts and Notes

Initial branch state for this plan:

    git status --short --branch
    ## main...origin/main

    git log --oneline --decorate -3
    ba5a36b (HEAD -> main, origin/main) docs: add post-mvp cleanup backlog (#173)
    2159a17 feat: add shared arcade systems (#172)
    32afa70 feat: complete starter prompt phase 3 (#165)

Key current implementation facts:

- `GameRuntimeState.collectedItemIds` already exists and is populated by container rewards.
- `InteractionComponent.action` currently supports `showDialogue` and `openContainer`.
- `GoalComponent` currently completes or transitions without checking inventory.
- `starterGeneration.ts` currently treats `door`, `dialogue`, `puzzle`, and related terms as unsupported for deterministic story generation.
- `planned-puzzle-room` exists in the template catalog but is not available.

## Interfaces and Dependencies

Do not add runtime dependencies in Phase 5 unless a later accepted plan revision proves they are necessary. Use TypeScript, existing Vitest, existing Playwright, existing Pixi.js, existing Supabase helpers, existing document persistence helpers, existing event logging helpers, and existing shadcn/React UI patterns.

The preferred first document interface is:

    EntityComponents gains an optional inventoryPickup component.

    InventoryPickupComponent has:
      itemId: string

    InteractionComponent action adds:
      collectItem

    GoalComponent gains optional item gating:
      requiredItemId?: string
      lockedPrompt?: string
      successPrompt?: string

    GameSystem may gain a quest/objective system only if the slice needs a stable document location for objective and hint text. If added, keep it small:
      id: "story-quest"
      enabled: boolean
      objective: {
        id: string
        label: string
        hint?: string
        completionEntityId: string
        requiredItemIds: string[]
      }

Use the existing `inventory.items` array for item definitions. The key entity should reference an inventory item ID and should not store arbitrary user text. The starter generator should derive short sanitized labels such as "Silver Key" or "Garden Gate" from deterministic prompt classification, not store raw starter prompt text in the document.

The preferred first document operations are:

    add-inventory-pickup
    set-goal-required-item
    add-key-door-quest
    repair-missing-key-for-goal
    set-dialogue-lines

The exact operation names can change during S1/S3 if the failing test shows a clearer local pattern, but the operation set must stay bounded and must not become JSON Patch or arbitrary script execution.

The preferred first domain operations are:

    add-key-door-quest
    change-key-door-hint
    rename-key-door-item
    repair-missing-key-for-goal
    set-key-door-support-text

Every Chatty tool schema entry must use `additionalProperties: false`, bounded text lengths, bounded enum values, and server-side conversion validation. Fake adapter coverage is required before Playwright can rely on a Chatty prompt. Live adapter failures must return safe validation feedback rather than raw model or schema details.

Safety and privacy boundaries:

- Parent-only auth, pseudonymization, consent-gated raw text, append-only events and consent records, and encrypted safety trigger content remain locked decisions.
- New Game remains deterministic in Phase 5.
- Live AI-generated support text is allowed only after the key-door loop exists and only through the existing `ai_logging` model-call gate.
- Child-authored dialogue editors, relationship memory, open-ended NPC chat, online chat, sharing, leaderboards, persistent progress, arbitrary puzzle programming, and generic JSON repair are out of scope.

## Change Notes

- 2026-05-30, Codex: Created the initial Phase 5 ExecPlan draft after Tony accepted the Phase 5 planning decisions in chat. The plan is intentionally serial and starts with a key-door item quest loop before starter prompt support, Chatty edits, repair, or bounded AI-generated support text.
- 2026-05-30, Codex: Implemented the first S1 primitive layer locally. This slice intentionally added `add-inventory-pickup` and `set-goal-required-item`, but not the higher-level `add-key-door-quest` or `repair-missing-key-for-goal` operations; those remain for later Chatty/repair slices after starter prompt support and validation feedback are in place.
- 2026-05-30, Codex: Implemented the first S2 deterministic starter path locally. The supported prompt shape is deliberately narrow: one visible key pickup, one item-gated goal, deterministic prompt text, no child-authored dialogue, no arbitrary puzzle rules, and no persistent runtime progress.
- 2026-05-30, Codex: Implemented the first S3 Chatty edit locally. The supported edit shape is deliberately narrow: a single `add-key-door-quest` domain operation with no freeform labels or dialogue text; it adds one deterministic key item and pickup, gates one existing unlocked goal, and uses a bundled signpost visual for the gate when available.
- 2026-05-30, Codex: Implemented the first S4 validation feedback mapping locally. Missing same-scene item sources for item-gated goals now map to child-safe key-door guidance instead of generic invalid-edit copy; the slice intentionally does not repair the document or add new key-door mutation paths.
- 2026-05-30, Codex: Implemented the first S5 repair operation locally. The repair is intentionally bounded to one item-gated goal, adds one same-scene `collectItem` pickup when no key source exists, optionally creates the missing inventory item from an existing asset, handles dangling same-scene sources for missing items, requires an explicit panel button click before save, and still requires the repaired document to pass normal V1 normalization before it can be saved.
- 2026-05-30, Codex: Implemented the first S6 bounded support-text path locally. The slice adds one `set-key-door-support-text` domain operation that maps to a `set-dialogue-lines` document operation for an existing guide in a playable key-door scene. Model output is capped at one to three plain-text lines of 80 characters each, unsafe or linked text is rejected before saving, fake Chatty covers the Playwright prompt, and `ai_interaction.edit_delta` stores only text lengths and counts.
- 2026-05-30, Codex: Started S7 final integration verification after S6 merged. The final Phase 5 Playwright matrix passed after a test-only New Game redirect wait fix, and the full local Vitest, lint, and typecheck gates passed on the merged integration state.
- 2026-06-02, Codex: Fixed the guide/sign dialogue runtime interaction after Tony's manual test showed Enter kept the on-screen prompt at `Hint`. The runtime now records the opened dialogue target, renders its dialogue lines, and keeps that text visible until the player leaves or targets a different interaction.
