# Starter Prompt Phase 3: Deterministic Flexibility and Authoring Trust

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

This document follows `docs/development/PLANS.md`. Each implementation slice inside this plan must still start with the concise slice plan required by `AGENTS.md`: behavior, zone, test level, first failing test, why it fails now, out of scope, and files likely to change.

Implementation status: Tony accepted this finalized Phase 3 ExecPlan for development on 2026-05-28. Slices S1 through S6 have merged into `feat/starter-prompt-phase-3`, and Slice S7 final integration verification is in progress.

## Purpose / Big Picture

Phase 1 created the internal starter prompt interpretation contract. Phase 2 wired a New Game starter modal to deterministic Pixi V1 creation: supported starter prompts create a named project and saved document version, while constrained, deferred, and blocked prompts stay in the modal with a temporary classification response.

Tony has decided Phase 3 should include two serial parts. Part A broadens deterministic starter prompt interpretation and makes the first generated Pixi V1 document more visibly shaped by the supported prompt. Part B adds authoring recovery and trust: version history, child-facing change summaries, restore behavior, validation feedback, and failed-edit safety guarantees around the existing Pixi V1 document path.

The product goal is that a child can type more than one exact teddy-rescue wording, get a safe first game that reflects the prompt at a visible level, ask Chatty for a change, understand what changed, recover a prior version, and see useful feedback when an edit cannot be applied.

This phase does not add live AI to the New Game modal, add new game genres, create constrained/deferred substitute games unless Tony explicitly approves that scope, or change legacy Platformer behavior.

## Progress

- [x] (2026-05-27) Confirmed `main` contains merged Phase 1 PR #150 and merged Phase 2 PR #156. `main` is at `5f8bf59`, `feat: add starter prompt phase 2 (#156)`.
- [x] (2026-05-27) Read `AGENTS.md`, `Todo.md`, `docs/development/tdd-rules.md`, `docs/development/workflow.md`, `docs/development/PLANS.md`, the Phase 1 and Phase 2 starter prompt ExecPlans, the starter prompt contract reference, the final recommended architecture, the codebase alignment audit, and relevant starter prompt category plans.
- [x] (2026-05-27) Inspected current Phase 2 implementation in `lib/starter-prompts/**`, `app/(app)/my-games/**`, `tests/e2e/new-game.spec.ts`, `lib/game-engine/**`, `components/game-engine/**`, and `app/(app)/games/[id]/actions.ts`.
- [x] (2026-05-27) Created this initial Phase 3 planning draft.
- [x] (2026-05-27) Tony decided Phase 3 should include deterministic starter prompt flexibility and authoring recovery/trust, with no live AI.
- [x] (2026-05-27) Tony accepted the Phase 3 deterministic flexibility scope: safe top-down story-adventure variants only.
- [x] (2026-05-27) Tony accepted the Phase 3 document-shaping scope: safe derived V1 fields only, using a simplified prompt-built starter instead of the old sample game structure.
- [x] (2026-05-27) Tony accepted that constrained and deferred prompts remain classification-only in Phase 3.
- [x] (2026-05-27) Tony accepted derived version labels and summaries without a Phase 3 database migration.
- [x] (2026-05-27) Tony accepted append-only restore semantics: restoring copies the old document into a new current version.
- [x] (2026-05-27) Tony accepted an expandable History panel below Chatty in the right sidebar.
- [x] (2026-05-27) Tony accepted moving repair operations out of Phase 3 while documenting them as a later recovery/trust follow-up.
- [x] (2026-05-27) Tony accepted derived starter and version summaries as visible non-identifying structured metadata when `ai_logging` is off.
- [x] (2026-05-27) Tony accepted keeping the temporary starter classification readback visible for constrained, deferred, and blocked prompts only.
- [x] (2026-05-27) Tony answered the open questions in this plan.
- [x] (2026-05-27) Updated the Decision Log with Tony's answers.
- [x] (2026-05-27) Revised this plan into implementation-ready scope.
- [x] (2026-05-28T21:18-04:00) Tony accepted the checked-in Phase 3 ExecPlan and authorized autonomous Phase 3 implementation.
- [x] (2026-05-28T21:20-04:00) Refreshed `feat/starter-prompt-phase-3`, confirmed PR #158 is merged into it, and confirmed the working tree was clean before S1.
- [x] (2026-05-28T21:23-04:00) Slice S1 red/green loop completed locally: new story-adventure variant test failed because deterministic classification returned `needs_new_prompt`, then passed after the classifier promoted accepted rescue, find, collect, help, explore, and return-object variants to `supported_now`.
- [x] (2026-05-28T21:30-04:00) First local Codex review found that overambitious story prompts could be promoted too broadly; added a failing regression for 3D open-world story prompts, tightened the guard, and reran focused plus full verification.
- [x] (2026-05-28T21:36-04:00) Second local Codex review found that safety-sensitive story prompts could be promoted too broadly; added a failing regression for bullying/friend-conflict story prompts, tightened the guard, and reran focused plus full verification.
- [x] (2026-05-28T21:41-04:00) Third local Codex review found hyphenated overambitious wording and generic school-setting story prompts could still be promoted; added failing regressions for both, tightened the guard, and reran focused plus full verification.
- [x] (2026-05-28T21:44-04:00) Added proactive fail-closed regressions for branded/IP shorthand and money/reward-economy story wording before final local review; tightened the guard and reran focused plus full verification.
- [x] (2026-05-28T21:50-04:00) Fourth local Codex review found non-Pokemon branded shorthand and word-number large-scope quest wording could still be promoted; added failing regressions and converted the matcher to explicit accepted story-adventure shapes.
- [x] (2026-05-28T21:54-04:00) Fifth local Codex review found that accepted story shapes with out-of-scope suffix clauses could still be promoted; added a failing regression and anchored accepted shapes to whole normalized prompts.
- [x] (2026-05-28T21:59-04:00) Final local Codex review found stale downstream slice status wording; updated S2-S6 statuses to dependency-based pending states and reran `git diff --check` plus the focused starter-prompt suite.
- [x] (2026-05-29T02:04Z) S1 PR #159 received a `+1` reaction from `chatgpt-codex-connector[bot]` after the latest push, with no comments or checks reported.
- [x] (2026-05-29T02:05Z) Squash-merged S1 PR #159 into `feat/starter-prompt-phase-3` as `7e4bc29`, `feat: broaden starter prompt story variants`.
- [x] (2026-05-28T22:08-04:00) Slice S2 red test failed because supported starter documents still used `forest-crossing-starter` from the old sample document.
- [x] (2026-05-28T22:10-04:00) Slice S2 green path created a simplified prompt-built V1 document with one prompt-shaped scene, helper NPC, quest item, and goal; focused starter-prompt suite passed.
- [x] (2026-05-28T22:11-04:00) S2 full local verification passed: `npm test`, `npm run lint`, and `npx tsc --noEmit`.
- [x] (2026-05-28T22:16-04:00) S2 local Codex review found no-helper prompts used the quest item as the helper NPC; added a failing regression and changed no-helper prompts to use `Guide`.
- [x] (2026-05-28T22:17-04:00) S2 post-review full local verification passed: `npm test`, `npm run lint`, and `npx tsc --noEmit`.
- [x] (2026-05-28T22:19-04:00) S2 second local Codex review found no code issues and one stale ExecPlan verification note; updated the S2 progress and evidence.
- [x] (2026-05-28T22:30-04:00) S2 GitHub review found prompt-built starter scenes lacked blocking boundaries; added a failing boundary regression.
- [x] (2026-05-28T22:30-04:00) S2 boundary fix added generated solid edge entities around prompt-built starter scenes; focused starter generation test passed.
- [x] (2026-05-28T22:32-04:00) S2 post-boundary full local verification passed: focused starter-prompt suite, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-28T22:35-04:00) S2 post-boundary local Codex review reported no findings.
- [x] (2026-05-28T22:39-04:00) S2 GitHub rereview found the hero-return prompt created both a player and helper NPC named `Hero`; added a failing regression.
- [x] (2026-05-28T22:42-04:00) S2 helper-role fix kept `Hero` as the player role and used `Guide` as the helper when no separate helper is present; focused starter generation test passed.
- [x] (2026-05-28T22:43-04:00) S2 post-helper-role full local verification passed: focused starter-prompt suite, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-28T22:46-04:00) S2 post-helper-role local Codex review reported no findings.
- [x] (2026-05-29T02:49Z) S2 PR #160 received a `+1` reaction from `chatgpt-codex-connector[bot]` after the latest push, with no checks reported.
- [x] (2026-05-29T02:54Z) Squash-merged S2 PR #160 into `feat/starter-prompt-phase-3` as `06662e4`, `feat: shape starter prompt documents`.
- [x] (2026-05-28T22:56-04:00) Slice S3 red test failed because `lib/game-engine/versionHistory.ts` did not exist.
- [x] (2026-05-28T22:58-04:00) Slice S3 green path added an owned-project version-history read helper with current markers, deterministic summaries, empty-history handling, and non-owned project rejection; focused version-history test passed.
- [x] (2026-05-28T22:59-04:00) S3 full local verification passed: focused version-history test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-28T23:00-04:00) S3 local Codex review reported no findings.
- [x] (2026-05-29T03:04Z) S3 PR #161 received a `+1` reaction from `chatgpt-codex-connector[bot]` after the latest push, with no comments or checks reported.
- [x] (2026-05-29T03:07Z) Squash-merged S3 PR #161 into `feat/starter-prompt-phase-3` as `266450c`, `feat: add game document version history`.
- [x] (2026-05-28T23:10-04:00) Slice S4 red test failed because `lib/game-engine/restoreDocument.ts` did not exist.
- [x] (2026-05-28T23:12-04:00) Slice S4 green path added append-only restore, current-version persistence, ownership rejection, cross-project version rejection, non-raw restore logging, and a narrow server action wrapper; focused restore test passed.
- [x] (2026-05-28T23:14-04:00) S4 full local verification passed: focused restore/history/save/logging tests, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-28T23:17-04:00) S4 local Codex review found restore helper logging accepted unvalidated session IDs; added failing regressions for mismatched and missing sessions.
- [x] (2026-05-28T23:18-04:00) S4 session-validation fix moved active-session validation into the restore helper before mutation; focused restore test passed.
- [x] (2026-05-28T23:19-04:00) S4 post-session-validation full local verification passed: focused restore/history/save/logging tests, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-28T23:20-04:00) S4 post-session-validation local Codex review reported no findings.
- [x] (2026-05-29T03:27Z) S4 PR #162 received a `+1` reaction from `chatgpt-codex-connector[bot]` after the latest push, with no comments or checks reported.
- [x] (2026-05-29T03:29Z) Squash-merged S4 PR #162 into `feat/starter-prompt-phase-3` as `b415f5a`, `feat: restore game document versions`.
- [x] (2026-05-28T23:33-04:00) Slice S5 red E2E failed because the Pixi editor did not render a `Version history` region.
- [x] (2026-05-28T23:40-04:00) Slice S5 green path loaded version history on the Pixi editor route, rendered an expandable right-sidebar History panel with deterministic summaries and current markers, and restored an older version through the append-only restore action; focused Playwright passed.
- [x] (2026-05-28T23:48-04:00) Added an S5 live-history regression after finding that accepted Chatty saves updated the preview but not the History list until reload; wired saved version id/number through the Chatty result so the editor prepends a current History row immediately.
- [x] (2026-05-28T23:50-04:00) S5 full local verification passed after live-history refinement: focused Playwright history/restore test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T00:01-04:00) S5 local Codex review found that Pixi image acceptance did not update History immediately and the restore dialog lacked focus management; added regressions for both, returned saved version metadata from Pixi image accept, and moved restore confirmation into a focus-managed modal portal.
- [x] (2026-05-29T00:02-04:00) S5 post-review verification passed: focused image/history/restore Vitest tests, focused Playwright history/restore test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T00:05-04:00) S5 in-app browser smoke passed after refreshing the editor session: Chatty added a Version 2 History row immediately, the restore dialog focused the Restore button, Escape closed the dialog, focus returned to the originating restore button, and the browser reported no warnings/errors.
- [x] (2026-05-29T00:09-04:00) S5 second local Codex review found restore failure errors rendered behind the inert dialog backdrop and a stale S5 status line; added a failing component regression for dialog-scoped restore errors, moved the alert into the restore dialog, and updated the S5 status.
- [x] (2026-05-29T00:12-04:00) S5 second-review-fix verification passed: focused image/history/restore Vitest tests, focused Playwright history/restore test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T00:22-04:00) S5 GitHub review found archived invalid game document versions could block the editor route even when the current document was valid; added a failing version-history regression and changed the read model to skip invalid non-current archived rows while still failing an invalid current version.
- [x] (2026-05-29T00:24-04:00) S5 post-GitHub-review local verification passed: focused history/editor/image Vitest tests, focused Playwright history/restore test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T00:27-04:00) S5 post-GitHub-review local Codex review requested the paired invalid-current-version regression; added it and confirmed focused version-history tests passed.
- [x] (2026-05-29T00:29-04:00) S5 final follow-up verification passed after adding the paired invalid-current-version regression: focused history/editor/image Vitest tests, focused Playwright history/restore test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T00:37-04:00) S5 GitHub rereview found Escape could close the restore dialog while an append-only restore was still pending; added a failing component regression and kept the modal open while restore is in flight.
- [x] (2026-05-29T00:42-04:00) S5 pending-restore follow-up verification passed: focused GameEditor Vitest, focused history/editor/image Vitest, focused Playwright history/restore test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T00:46-04:00) S5 follow-up local Codex review found unexpected restore action rejections could leave the modal permanently disabled; added a failing component regression and changed the handler to show an in-dialog retryable error while re-enabling the dialog.
- [x] (2026-05-29T00:48-04:00) S5 restore-rejection follow-up verification passed: focused history/editor/image Vitest tests, focused Playwright history/restore test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T00:55-04:00) S5 GitHub rereview found History restores stayed enabled while Chatty saves were pending; added a failing component regression and disabled restore entry points while Chatty is saving.
- [x] (2026-05-29T00:57-04:00) S5 Chatty-pending restore follow-up verification passed: focused history/editor/image Vitest tests, focused Playwright history/restore test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T01:15-04:00) Squash-merged S5 PR #163 into `feat/starter-prompt-phase-3` as `5b89ba9`, `feat: add Pixi version history UI`, after no reviewer signal appeared for the latest push during the required 15-minute wait.
- [x] (2026-05-29T01:20-04:00) Slice S6 component red test failed because invalid Chatty edit results only rendered the generic title and no explanatory safe validation guidance.
- [x] (2026-05-29T01:21-04:00) Slice S6 component green path returned structured safe validation feedback from invalid edit conversion/application failures and rendered it in `PixiChattyPanel` without calling `onDocumentChange`.
- [x] (2026-05-29T01:27-04:00) Slice S6 Playwright red test failed because fake Chatty declined a second night-forest edit before the server invalid-edit feedback path could run.
- [x] (2026-05-29T01:28-04:00) Slice S6 Playwright green path added a fake-only Playwright harness switch that surfaces invalid bounded operations to the server validator without live AI; focused validation-feedback E2E passed.
- [x] (2026-05-29T01:29-04:00) S6 full local verification passed: focused Pixi Chatty/fake-model Vitest, focused validation-feedback Playwright, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T01:35-04:00) S6 local Codex review found live Pixi model invalid-operation failures could still throw raw adapter detail before the server action mapped validation feedback; added a failing adapter regression and moved live bounded-operation validation ownership to the server action.
- [x] (2026-05-29T01:36-04:00) S6 local Codex review also found Playwright could reuse a non-fake dev server; changed Playwright to always start its own fake-env server and reran focused validation-feedback E2E successfully.
- [x] (2026-05-29T01:37-04:00) S6 post-review full verification passed: `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T01:42-04:00) S6 second local Codex review found malformed or oversized live Pixi tool payloads could still throw raw adapter detail; added a failing malformed-payload regression and mapped those adapter validation failures through the same safe validation feedback path.
- [x] (2026-05-29T01:43-04:00) S6 second local Codex review found the new fake invalid-edit harness env var was not documented; added it to `.env.example` and `docs/development/env.md`.
- [x] (2026-05-29T01:45-04:00) S6 second-review full verification passed: `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T01:49-04:00) S6 final local Codex review requested env-doc wording alignment and explicit oversized-payload coverage; updated `docs/development/env.md` and added the oversized Pixi payload regression.
- [x] (2026-05-29T01:50-04:00) S6 final verification passed: focused Pixi Chatty/fake-model Vitest, focused validation-feedback Playwright, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T02:11-04:00) Squash-merged S6 PR #164 into `feat/starter-prompt-phase-3` as `4cc8752`, `feat: add Pixi Chatty validation feedback`, after no reviewer signal appeared during the required 15-minute wait.
- [x] (2026-05-29T02:14-04:00) S7 final integration verification passed on `feat/starter-prompt-phase-3`: focused Vitest matrix, focused Playwright matrix, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-29T02:19-04:00) Final PR #165 GitHub review found generated Pixi image props could be placed offscreen in new prompt-built 640x480 starter worlds; added a failing image-preview regression and clamped generated prop placement to the current scene bounds.
- [x] (2026-05-29T02:26-04:00) Final PR #165 follow-up verification passed: focused image-preview Vitest, focused image-accept Playwright, expanded focused Playwright matrix, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] (2026-05-30T09:25-04:00) Final PR #165 follow-up verification passed after adding an unconnected prompt-built starter exit for Chatty's night-forest scene operation: focused domain/starter Vitest, focused night-forest Playwright, `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.

## Parallelization Plan

Proposed target integration branch: `feat/starter-prompt-phase-3`.

Current planning branch: `docs/starter-prompt-phase-3-plan`.

Phase 3 should be serial by default. Part A changes the deterministic starter prompt pipeline and first-document generator. Part B changes shared editor state, game document persistence, version-history queries, server actions, and the Pixi editor UI. Running slices in parallel before those interfaces settle would create avoidable conflicts in `lib/starter-prompts/**`, `app/(app)/my-games/actions.ts`, `app/(app)/games/[id]/actions.ts`, `components/game-engine/GameEditor.tsx`, and version-history persistence helpers.

After S3 defines the version-history read model and S4 defines restore semantics, S5 editor UI work and S6 validation feedback work may become parallel-eligible if they are assigned to separate worktrees and branches with disjoint write ownership. The recommended execution remains serial unless Tony explicitly asks for parallel work.

Slice graph:

- S0: Phase 3 ExecPlan. Depends on Phase 2 merged to `main`.
- S1: Broaden deterministic starter prompt interpretation. Depends on S0 and Tony's flexibility-scope answers.
- S2: Generate prompt-shaped Pixi V1 starter documents for supported deterministic plans. Depends on S1.
- S3: Version history read model and deterministic change summaries. Depends on S2 and Tony's persistence/privacy decisions.
- S4: Restore a previous document version as a new append-only version. Depends on S3 and Tony's restore semantics decision.
- S5: Editor history and summary UI. Depends on S3 and S4.
- S6: Validation feedback for failed Chatty edits. Depends on S3; can be parallel with S5 only after S3/S4 interfaces are stable.
- S7: Product docs, final verification, and final integration PR to `main`. Depends on all accepted implementation slices.

Slice S0: Add this Phase 3 ExecPlan.

Status: serial.

Depends on: Phase 1 and Phase 2 merged into `main`.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-3` if Tony wants a planning PR before development.

Owns: `docs/Planning/starter-prompt-research/starter-prompt-phase-3-execplan.md`.

Avoids: production code, tests, Supabase migrations, app UI, product docs, live AI adapters, legacy Platformer files, and external account settings.

Shared-risk locks: this ExecPlan.

Validation commands: `git diff --check`.

Working features update: no update. This is documentation-only planning and adds no user-visible behavior.

Slice S1: Broaden deterministic starter prompt interpretation.

Status: complete; merged via PR #159 into `feat/starter-prompt-phase-3`.

Depends on: S0 and Tony's acceptance of this finalized plan.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-3`.

Owns: `lib/starter-prompts/starterGeneration.ts`, new or updated tests under `lib/starter-prompts/**`, and fixture additions only when they support the accepted deterministic scope.

Avoids: live AI adapters, provider/model code, Pixi runtime changes, editor UI, Supabase migrations, legacy Platformer code, generated image approval code, and production Supabase.

Shared-risk locks: `lib/starter-prompts/**` and support-level classification behavior.

Local dev-server port: not needed.

Validation commands: focused Vitest for the updated starter generation suite, the existing Phase 1 starter prompt suite, then `npm test`, `npm run lint`, and `npx tsc --noEmit`.

Working features update: no update unless S1 is wired into user-visible creation by itself.

Slice S2: Generate prompt-shaped Pixi V1 starter documents for supported deterministic plans.

Status: complete; merged via PR #160 into `feat/starter-prompt-phase-3`.

Depends on: S1.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-3`.

Owns: `lib/starter-prompts/starterGeneration.ts`, optional pure document-shaping helpers under `lib/starter-prompts/**` or `lib/game-engine/**`, `app/(app)/my-games/actions.ts` only if server action result metadata must change, focused tests, and `tests/e2e/new-game.spec.ts` if user-visible behavior is wired in this slice.

Avoids: live AI, constrained/deferred substitute creation unless Tony accepts it, manual game-content editing controls, legacy Platformer, broad runtime systems, generated image approval internals, and any direct update to production data.

Shared-risk locks: starter document shape, raw starter prompt persistence rules, and `/my-games` creation behavior.

Local dev-server port: Playwright uses the repository dev-server setup if E2E is added.

Validation commands: focused starter generation tests, focused `/my-games` action tests if touched, focused `tests/e2e/new-game.spec.ts` if touched, then `npm test`, `npm run lint`, and `npx tsc --noEmit`.

Working features update: S2 updates `docs/product/working-features.md` if it changes documented New Game behavior.

Slice S3: Add a version-history read model and deterministic change summaries.

Status: complete; merged via PR #161 into `feat/starter-prompt-phase-3`.

Depends on: S2 and Tony's acceptance of this finalized plan.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-3`.

Owns: new helpers under `lib/game-engine/**`, focused local Supabase-backed integration tests under `lib/game-engine/**`, and narrow server read integration if needed.

Avoids: client editor UI, restore mutation actions, Chatty model adapters, starter-prompt classification logic, legacy Platformer code, generated image approval code, and production Supabase.

Shared-risk locks: any Supabase migration for version metadata; `lib/game-engine/saveDocument.ts`; `lib/game-engine/types.ts` if document metadata changes.

Local dev-server port: not needed.

Validation commands: focused Vitest against the local Supabase stack for the new history helper, then `npm test`, `npm run lint`, and `npx tsc --noEmit`. Unit tests for pure summary formatting may supplement this coverage but must not replace the local Supabase ownership and row-filtering test.

Working features update: no update unless S3 exposes user-visible behavior by itself.

Slice S4: Restore an older game document version without mutating history.

Status: complete; merged via PR #162 into `feat/starter-prompt-phase-3`.

Depends on: S3 and Tony's acceptance of this finalized plan.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-phase-3`.

Owns: restore helper under `lib/game-engine/**`, focused local Supabase-backed integration tests, and the narrow restore server action in `app/(app)/games/[id]/actions.ts`.

Avoids: editor UI rendering, modal UI, starter-prompt generator classification, live AI, legacy Platformer, and any direct update to production data.

Shared-risk locks: `app/(app)/games/[id]/actions.ts`; version-history persistence helpers; event logging names for restore events.

Local dev-server port: not needed.

Validation commands: focused Vitest against the local Supabase stack for restore helper/action tests, then `npm test`, `npm run lint`, and `npx tsc --noEmit`. Unit tests for pure document-copying helpers may supplement this coverage but must not replace the local Supabase append-only restore and ownership test.

Working features update: no update unless S4 exposes user-visible behavior by itself.

Slice S5: Add child-facing history, "what changed", and restore UI to the Pixi editor.

Status: complete; merged via PR #163 into `feat/starter-prompt-phase-3`.

Depends on: S3 and S4.

Parallel with: S6 only if Tony authorizes parallel work after S3/S4.

Target base branch and PR base: `feat/starter-prompt-phase-3`.

Owns: `components/game-engine/GameEditor.tsx`, a new history panel or drawer component under `components/game-engine/**`, any route data-loading changes in `app/(app)/games/[id]/page.tsx`, and focused E2E coverage.

Avoids: Chatty prompt interpretation, manual game-content editing controls, asset approval internals, Supabase migrations unless already owned by S3, and legacy Platformer UI.

Shared-risk locks: Pixi editor layout and editor state ownership.

Local dev-server port: Playwright uses the repository dev-server setup in `playwright.config.ts`.

Validation commands: focused Playwright test for history and restore, `npm test`, `npm run lint`, `npx tsc --noEmit`, and the focused Playwright test again if UI code changes after review.

Working features update: S5 updates `docs/product/working-features.md` because the history and restore UI changes documented user-visible behavior.

Slice S6: Return and display validation feedback when Chatty cannot apply an edit.

Status: complete; merged via PR #164 into `feat/starter-prompt-phase-3`.

Depends on: S3. Can run before S5 if restore UI is still waiting, but should not start until Tony accepts that Phase 3 includes validation feedback.

Parallel with: S5 only after S3/S4 interfaces are stable and if worktrees are separate.

Target base branch and PR base: `feat/starter-prompt-phase-3`.

Owns: `app/(app)/games/[id]/actions.ts`, `components/game-engine/PixiChattyPanel.tsx`, `lib/game-engine/operations.ts` only if issue formatting requires a pure helper, and focused tests.

Avoids: changing supported Chatty operation behavior, weakening validation, broadening the operation schema, live AI provider changes, starter prompt modal behavior, and legacy Platformer behavior.

Shared-risk locks: Chatty action result types and UI error messaging.

Local dev-server port: Playwright uses the repository dev-server setup in `playwright.config.ts`.

Validation commands: focused Vitest for invalid-operation handling, `npx playwright test tests/e2e/pixi-validation-feedback.spec.ts`, then `npm test`, `npm run lint`, and `npx tsc --noEmit`.

Working features update: S6 updates `docs/product/working-features.md` because child-facing validation feedback changes documented user-visible editor behavior.

Slice S7: Final docs, integration verification, and final PR to `main`.

Status: final local integration verification complete on `feat/starter-prompt-phase-3`; final PR to `main` is next.

Depends on: all accepted implementation slices.

Parallel with: none.

Target base branch and PR base: final PR from `feat/starter-prompt-phase-3` to `main`.

Owns: this ExecPlan's progress/outcomes, `docs/product/working-features.md` if not already updated, and final PR description.

Avoids: new feature work.

Shared-risk locks: final integration branch.

Validation commands: every accepted focused test, `npm test`, `npm run lint`, `npx tsc --noEmit`, and any accepted focused Playwright command.

Final integration workflow: after all Phase 3 slice PRs are squash-merged into `feat/starter-prompt-phase-3`, open a final PR from `feat/starter-prompt-phase-3` to `main`, run required checks and the GitHub PR reviewer cycle, fix or respond to findings, and leave the PR open and unmerged for Tony's final review. Do not merge into `main` without Tony's explicit approval.

## Surprises & Discoveries

- Observation: The canonical starter prompt architecture names Phase 3 as authoring recovery and trust, but Phase 2 exposed a near-term product gap in deterministic starter prompt flexibility.
  Evidence: `docs/Planning/starter-prompt-research/final-recommended-architecture.md` lists "Phase 3: Authoring recovery and trust"; `lib/starter-prompts/starterGeneration.ts` currently recognizes exact fixture prompts plus one teddy-bear wording variant and otherwise falls back to constrained unknown-safe handling.

- Observation: The current persistence layer is already append-only, but it has no dedicated version labels or summaries.
  Evidence: `game_document_versions` stores `version`, `document`, `saved_by_pseudonym_id`, and `created_at`; `GameDocument.metadata` stores only `createdBy`, `template`, and `documentVersion`.

- Observation: Current failed Chatty operation paths leave the saved document unchanged, but the child-facing feedback is generic.
  Evidence: `sendPixiChattyMessage()` returns `Chatty returned an invalid edit.` when domain operation conversion or application fails, and `applyGameDocumentOperations()` returns validation issues without mutating the source document.

- Observation: Current UI has no visible history or restore control.
  Evidence: `components/game-engine/GameEditor.tsx` renders Pixi preview, Play, Chatty, and scene contents, but no version-history surface.

- Observation: Phase 2 starter creation currently creates a valid first document version but not a visibly prompt-shaped starter beyond title/template.
  Evidence: `buildPixiStarterDocument()` starts from `createDefaultGameDocument()`, sets the game title, and writes `metadata.template`.

- Observation: Broad deterministic story matching must explicitly fail closed for both overambitious story prompts and safety-sensitive story contexts, including wording variants and extra suffix clauses.
  Evidence: Local review found that prompts such as a 3D open-world 50-key quest, a 3-D open-world key quest, a bullying-at-school help quest, a generic school-setting backpack quest, a Zelda-like key quest, a fifty-key quest, and a dragon lost-fire starter with an extra fifty-key clause could otherwise satisfy the simple story marker plus intent verb matcher. S1 added red regressions for each and converted the matcher to explicit accepted story-adventure shapes anchored to whole normalized prompts.

- Observation: Hard-reload-based S5 E2E setup can reuse a server-seeded editor session id that the pagehide beacon closes immediately afterward.
  Evidence: An intermediate S5 Playwright run reached the History UI but restore returned "Active session not found." after `page.reload()`. The S5 test now seeds version history before the first editor load so it tests history rendering and restore without depending on reload/session lifecycle timing.

- Observation: Playwright can reuse an existing local dev server that was not started with fake Chatty env vars.
  Evidence: An intermediate S6 Playwright run received a non-fake night-forest reply from an already-running server. The server was stopped and the focused S6 Playwright run was rerun so `playwright.config.ts` started Next with `FMS_FAKE_CHATTY=1`; no further live-AI path was used. S6 also adds `FMS_FAKE_CHATTY_SURFACE_INVALID_EDITS=1` as a fake-only harness flag for invalid-edit validation coverage.

## Decision Log

- Decision: Phase 3 planning starts from `main` after Phase 2 merged.
  Rationale: PR #156 is merged into `main`; Phase 3 should plan against the actual post-Phase-2 state.
  Date/Author: 2026-05-27, Codex.

- Decision: Open decisions block implementation.
  Rationale: Phase 3 raises product, persistence, UX, privacy, and scope choices. The repository workflow requires asking Tony rather than inferring these answers.
  Date/Author: 2026-05-27, Codex.

- Decision: Phase 3 includes deterministic starter prompt flexibility and authoring recovery/trust.
  Rationale: Tony asked to add the starter prompt flexibility work into Phase 3 rather than deferring it. The phase now has Part A for deterministic interpretation and prompt-shaped first documents, then Part B for recovery and trust.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Phase 3 does not add live AI.
  Rationale: Tony explicitly said "No AI yet." Deterministic starter prompt flexibility can improve the current experience without reopening provider/model, live-call consent, retention, latency, or model-failure decisions.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Phase 3 deterministic starter prompt flexibility is scoped to safe top-down story-adventure variants only.
  Rationale: Tony accepted the proposed scope. Phase 3 can support deterministic matching and extraction for simple rescue, find, collect, help, explore, and return-object prompts. Arcade, puzzle, pet, racing, rhythm, tycoon, sandbox, multiplayer, and full platformer requests remain constrained, deferred, or blocked according to the existing contract.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Supported starter documents should be simplified prompt-built V1 games, not renamed copies of the old sample.
  Rationale: Tony accepted changing only safe derived fields in the V1 document, but clarified that the first game should be much simpler and built from the starter prompt. The generator should stop carrying forward extra Forest Crossing sample elements that are not part of the prompt-shaped first game.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Constrained and deferred starter prompts remain classification-only in Phase 3.
  Rationale: Tony accepted the recommendation. Creating safe substitutes for constrained or deferred prompts changes the product promise and should be handled only after a later explicit decision.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Phase 3 derives version labels and "what changed" summaries instead of persisting new summary fields.
  Rationale: Tony accepted the recommendation. Deriving labels from existing document snapshots and sanitized metadata avoids a database migration, keeps the slice smaller, and reduces persistence/privacy risk around raw child text.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Restoring an older document creates a new current version.
  Rationale: Tony accepted append-only restore semantics. Restore copies the selected old document into a new saved version instead of moving `current_version_id` backward, preserving history and making restore reversible.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Version history appears as an expandable panel below Chatty in the right sidebar.
  Rationale: Tony wants History near Chatty, below the Chatty surface, expandable so users can see versions and brief descriptions before choosing the version to restore from.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Phase 3 stops at validation issue display and restore; repair operations move to a later plan.
  Rationale: Tony accepted the recommendation. Repair operations need a specific broken-state target and should follow Phase 3 after validation issue surfaces and append-only restore behavior exist.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: Derived starter and version summaries may be visible when `ai_logging` is off.
  Rationale: Tony accepted the recommendation. These summaries are allowed as non-identifying structured metadata when generated from deterministic classification, operation types, and sanitized document diffs. Raw child prompt text and AI response text remain consent-gated, and blocked safety trigger text remains encrypted.
  Date/Author: 2026-05-27, Tony/Codex.

- Decision: The temporary starter classification readback remains visible only for constrained, deferred, and blocked prompts in Phase 3.
  Rationale: Tony accepted the recommendation. Supported prompts should create the prompt-shaped starter game and go straight to the editor; non-created prompts keep the classification readback so the team can continue inspecting deterministic interpretation behavior.
  Date/Author: 2026-05-27, Tony/Codex.

## Open Questions Blocking Implementation

No product, safety, privacy, architecture, UX, persistence, live-AI, provider/model, or scope decisions remain open in this Phase 3 draft. Development should not start until Tony accepts this finalized ExecPlan for implementation or explicitly asks to begin the development period.

## Out Of Scope For Phase 3

The following work remains out of scope unless Tony explicitly revises this plan before implementation:

- Live AI calls from the New Game modal or starter prompt interpreter.
- Provider/model selection for starter prompts.
- Storing raw starter prompts outside the existing consent-gated AI text path.
- Safe substitute creation for constrained or deferred prompts.
- Repair operations or automatic fix flows.
- New runtime systems for arcade, puzzle, pets, racing, rhythm, tycoon, sandbox, multiplayer, or full platforming.
- Legacy Platformer behavior changes.
- Manual game-content editing controls.
- Generated art for starter prompts outside the existing approve/retry/cancel asset pipeline.

Candidate later goals after Phase 3:

- Decide whether live AI is required for broader interpretation, and if so settle provider/model, consent, logging, retention, latency, and failure behavior before implementation.
- Promote more prompts from the 1,500-prompt research corpus into deterministic evaluation fixtures.
- Add safe substitute creation for constrained or deferred prompts after the product promise is explicit.
- Add a dedicated repair-operations plan after Phase 3, once validation issue display and append-only restore have shipped. Recommended slot: the next recovery/trust plan before adding broader Chatty operation families, because repair should be built around real validation issues observed in Phase 3.

## Outcomes & Retrospective

Slice S1 broadened deterministic starter prompt interpretation for a narrow accepted set of safe top-down story-adventure variants. It intentionally uses whole-prompt accepted shapes and keeps overambitious, branded/IP, reward-economy, school/friend/bullying, safety-sensitive, and unknown-safe prompts on the retryable constrained path. S1 merged through PR #159 into `feat/starter-prompt-phase-3`.

Slice S2 replaced the old Forest Crossing starter shape for supported deterministic starter prompts with a simplified prompt-built Pixi V1 document. It keeps raw prompts out of saved documents, uses bounded safe derived fields, creates solid edge boundaries, and avoids turning player roles into helper NPCs. S2 merged through PR #160 into `feat/starter-prompt-phase-3`.

Slice S3 added the owned-project V1 document version-history read model with deterministic child-facing labels and summaries derived from saved document differences. S3 merged through PR #161 into `feat/starter-prompt-phase-3`.

Slice S4 added append-only restore semantics for V1 game documents. Restoring an older version now saves that document as a new current version, verifies ownership and active session context, and logs structured non-raw restore metadata. S4 merged through PR #162 into `feat/starter-prompt-phase-3`.

Slice S5 added the child-facing Pixi editor History panel and append-only restore UI. The editor now lists version summaries below Chatty, marks the current version, restores older versions through a focus-managed confirmation dialog, updates History immediately after accepted Chatty text/image saves, and keeps restore interactions recoverable around pending restore and Chatty-save states. S5 merged through PR #163 into `feat/starter-prompt-phase-3`.

Slice S6 added safe validation feedback when Pixi Chatty cannot apply an edit. Invalid bounded, malformed, or oversized Pixi edits now map to child-facing guidance without exposing raw Anthropic or schema detail, and the live/saved document remains unchanged. Playwright validation coverage runs against a fake-only Chatty harness and no longer reuses stale dev servers. S6 merged through PR #164 into `feat/starter-prompt-phase-3`.

S7 completed final integration verification on the merged `feat/starter-prompt-phase-3` branch. The final PR to `main` should remain open and unmerged for Tony after the GitHub review cycle completes.

## Context and Orientation

Future Maker Studio is a Next.js app with protected routes under `app/(app)/`. The `/my-games` route now opens `NewGameStarterModal`, which collects a game name and starter prompt. The server action `createV1ProjectFromStarter` delegates to `createV1ProjectFromStarterForUser()`. That helper resolves the active child, runs deterministic starter-prompt generation, creates a V1 Pixi project only for `supported_now` plans, saves the first `GameDocument`, and redirects to `/games/[id]`.

The Pixi editor route loads owned projects and saved V1 documents. `GameEditor` is a client component that owns the live document state during an editor session. It renders a Pixi preview, a Play button, Chatty, and scene content counts. `PixiChattyPanel` sends child prompts through `sendPixiChattyMessage()`, updates the live document after accepted edits, and leaves image-generation changes behind an approve/retry/cancel gate.

The document persistence spine is `projects`, `game_documents`, and append-only `game_document_versions`. `saveGameDocumentForUser()` normalizes the document, verifies project ownership by active pseudonym, calls the `save_game_document_version` RPC, and returns the saved document with `metadata.documentVersion` updated to the database version number. `loadGameDocumentForUser()` loads only the current version. There is no read model yet for the full history list, no restore helper, and no UI that displays or restores prior versions.

The operation layer is server-validated and mostly atomic already. `applyGameDocumentOperations()` normalizes the source document, validates each operation, clones before applying, validates after each operation, and returns errors without mutating the saved document. The current user-facing Chatty error for invalid edits is generic, so children do not yet see useful validation feedback.

The locked privacy and safety decisions still control this phase: parent-only auth, pseudonymization from day one, COPPA-gated raw text, append-only events and consent records, and encrypted safety trigger content. Phase 3 must not store raw starter prompts, raw Chatty prompts, or raw AI responses outside the existing consent-gated AI logging path.

## Plan of Work

After Tony accepts this finalized plan for implementation, start with deterministic starter prompt flexibility. Add tests that describe the accepted safe story-adventure variants before changing production code. The first pass should broaden matching from one exact teddy-rescue wording toward a small set of safe top-down adventure intents: rescue, find, collect, help, explore, and return an object. Unknown safe prompts should still fail closed into a classification response unless the deterministic logic can validate a `supported_now` plan.

Next, make supported starter documents visibly prompt-shaped without adding new runtime systems. Build a simpler V1 starter document from prompt-derived fields instead of starting from the old Forest Crossing sample and carrying forward its extra objects. Use only existing Pixi V1 primitives that are needed for the prompt-shaped first game: a bounded top-down scene, the player, one clear objective path, and at most the prompt-derived helper, item, container, collectible, or goal entities needed for that objective. The implementation must preserve the raw-prompt boundary: do not write the raw starter prompt into `events.payload`, `game_documents.document`, `game_document_versions.document`, or `projects` metadata. Derived fields should be short, sanitized, and generated from deterministic classification data.

Then add the recovery foundation: a read model that lists document versions for the active child and project. Derive child-facing labels from existing snapshots, document metadata, timestamps, and sanitized operation/event metadata. For example, version 1 can read as "Created first game"; later versions can read as "Changed player speed", "Added a treasure chest", "Added a night forest", or a fallback "Saved game version". Do not add persisted version-summary fields in Phase 3.

Next, add restore behavior. Restoring a version must preserve append-only history by saving the target version's normalized document as a new current version. The helper must verify active-child ownership, reject missing or non-owned versions, keep the restored document valid, revalidate the editor route and `/my-games`, and log a structured non-raw restore event. It must not mutate old `game_document_versions` rows and must not update `current_version_id` to an old version directly.

Then add the Pixi editor UI. The UI should be compact and work-focused: an expandable History panel below Chatty in the right sidebar, a list of versions with current marker and derived summaries, and a restore confirmation for non-current versions. It must not add manual controls for scene names, entity properties, colors, player speed, or other game content. It may expose restore because restore is an allowed review/recovery control in the architecture.

Add validation feedback for failed Chatty edits. Keep the server authoritative. If Chatty returns an invalid edit, return a sanitized issue summary to the client while leaving the saved document and live editor document unchanged. The child-facing copy should say what needs to be fixed in plain terms without exposing schema internals or raw model output. Do not weaken operation validation to make invalid model outputs pass.

Do not add repair operations in Phase 3. The repair follow-up should be a later recovery/trust plan after Phase 3 exposes validation issues and append-only restore. That follow-up should choose one concrete broken-state target, such as repairing a missing asset reference by replacing it with a bundled fallback or reconnecting a known scene transition. It should not become a generic JSON fixer or a hidden manual editor.

## Concrete Steps

All commands run from:

    C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app

Before implementation starts:

    git fetch --prune origin
    git switch feat/starter-prompt-phase-3
    git pull --ff-only origin feat/starter-prompt-phase-3

For S1, first write the failing test:

    npx vitest run lib/starter-prompts/starterGeneration.test.ts

Expected red result before implementation: the accepted safe story-adventure wording variants still return `supported_with_constraints` or do not produce the expected deterministic intent frame. Implement the minimum deterministic classification expansion and rerun the focused test until it passes.

For S2, first write the failing test:

    npx vitest run lib/starter-prompts/starterGeneration.test.ts

Expected red result before implementation: the generated Pixi starter document does not visibly reflect the supported prompt's derived theme, objective, NPC, item, or scene details. Implement the minimum document-shaping logic and rerun the focused test until it passes. If S2 touches the server action or E2E flow, also run:

    npx vitest run "app/(app)/my-games/actions.test.ts"
    npx playwright test tests/e2e/new-game.spec.ts

For S3, first write the failing test:

    npx vitest run lib/game-engine/versionHistory.test.ts

Expected red result before implementation: the version-history helper or expected summary behavior does not exist, or the local Supabase-backed test cannot prove active-child ownership and row filtering. Implement the minimum helper and rerun the focused test until it passes. Do not mock Supabase for the ownership or row-filtering assertions.

For S4, first write the failing restore test:

    npx vitest run lib/game-engine/restoreDocument.test.ts

Expected red result before implementation: no restore helper exists, restoring an old version does not create a new append-only current version, or the local Supabase-backed test cannot prove ownership rejection and current-version persistence. Implement the helper/action path and rerun the focused test until it passes. Do not mock Supabase for the restore mutation, ownership, or current-version assertions.

For S5, first write the failing Playwright test:

    npx playwright test tests/e2e/pixi-version-history.spec.ts

Expected red result before implementation: the editor has no History control, no version list, or no restore behavior. Implement the UI and rerun the focused test until it passes.

For S6, first write the failing validation-feedback test:

    npx vitest run "app/(app)/games/[id]/actions.test.ts"
    npx playwright test tests/e2e/pixi-validation-feedback.spec.ts

Expected red result before implementation: invalid Chatty edits return only a generic error or do not expose sanitized issue feedback, and the editor has no tested child-facing validation feedback path. Implement the narrow result shape and UI handling, then rerun focused tests.

Before every non-documentation slice commit, run:

    npm test
    npm run lint
    npx tsc --noEmit

Run the local pre-commit Codex review required by `docs/development/workflow.md` for every non-documentation diff before staging and committing. Use documentation-only self-review for S0.

## Validation and Acceptance

Phase 3 is accepted when a child can create a Pixi V1 starter game from a broader deterministic set of safe story-adventure prompts, see that the first game reflects the prompt at a visible level, view a useful version history, understand what changed across saved versions, restore an older version without deleting history, and receive useful validation feedback when Chatty cannot apply an edit. All saved documents remain valid, all restore behavior is append-only if Tony accepts the proposed default, and no raw child prompt or AI response text is persisted outside the existing consent-gated path.

Minimum acceptance for S1:

- Accepted safe story-adventure variants validate as `supported_now` through `validateStarterPromptPlan()`.
- Unknown safe prompts still fail closed into a retryable classification response.
- Constrained, deferred, and blocked prompts keep the Phase 2 behavior unless Tony accepts substitute creation.
- No live AI provider is called.

Minimum acceptance for S2:

- Generated starter documents visibly reflect safe derived prompt details.
- Generated starter documents are simplified prompt-built V1 games rather than renamed copies of the old default sample.
- Extra sample entities from Forest Crossing are absent unless the prompt-derived starter explicitly needs an equivalent entity.
- Generated starter documents normalize successfully.
- Generated starter documents do not contain the raw starter prompt.
- Server-side creation still creates projects only for `supported_now` plans.

Minimum acceptance for S3:

- Active-child ownership is enforced when listing versions.
- Version history includes version number, current marker, created timestamp, and a child-facing summary.
- Derived summaries do not include raw child prompt or AI response text.
- Focused tests cover current version, multiple versions, missing document history, and non-owned project rejection.
- Focused tests use the local Supabase stack for ownership and row-filtering coverage.

Minimum acceptance for S4:

- Restoring an older version creates a new current version.
- Old version rows remain unchanged.
- The restored document normalizes successfully and has the new document version in metadata.
- Restore rejects non-owned projects or versions.
- Restore logs only structured non-raw metadata.
- Focused tests use the local Supabase stack for append-only mutation, current-version persistence, and ownership coverage.

Minimum acceptance for S5:

- The editor shows a History affordance without adding manual game-content controls.
- The current version is identifiable.
- A prior version can be restored after confirmation.
- The live preview updates to the restored document.
- Reloading the editor preserves the restored current version.

Minimum acceptance for S6:

- Invalid Chatty edits leave the saved document unchanged.
- Invalid Chatty edits leave the live editor document unchanged.
- The child sees a useful, safe validation message.
- The server does not expose raw model output or schema-heavy details in UI copy.

Full verification before each implementation PR must include the slice's focused test, `npm test`, `npm run lint`, and `npx tsc --noEmit`. UI slices also run the focused Playwright test. The final integration PR to `main` must complete required checks and GitHub reviewer polling and remain unmerged for Tony.

## Idempotence and Recovery

All restore behavior must be repeatable. Restoring the same old version twice may create two new current versions with identical document content; that is acceptable because each user action is append-only and reversible. Failed restores must leave `game_documents.current_version_id` unchanged. Failed validation feedback must not save a document version or update live editor state.

If a restore saves a new version but event logging fails, the user-visible restore may still succeed, matching existing save-path tolerance for non-critical logging failures. The server should log a warning breadcrumb and avoid exposing low-level errors to the child.

Do not add database migrations unless a later decision introduces another unavoidable persistence requirement. If a migration becomes necessary, it must be local only, covered by tests, and explicitly called out in the slice plan before implementation. Do not touch production Supabase or production secrets.

If Playwright fails because local Supabase or the dev server is not running, follow the repository setup in `docs/development/workflow.md`. Do not change production code to satisfy a local environment problem.

## Artifacts and Notes

Required reading:

    AGENTS.md
    Todo.md
    docs/development/tdd-rules.md
    docs/development/workflow.md
    docs/development/PLANS.md
    docs/Planning/starter-prompt-research/final-recommended-architecture.md
    docs/Planning/starter-prompt-research/codebase-alignment-audit.md
    docs/Planning/starter-prompt-research/starter-prompt-interpretation-contract-execplan.md
    docs/Planning/starter-prompt-research/starter-prompt-contract-reference.md
    docs/Planning/starter-prompt-research/starter-prompt-phase-2-execplan.md

Current implementation anchors:

    app/(app)/my-games/NewGameStarterModal.tsx
    app/(app)/my-games/actions.ts
    app/(app)/games/[id]/actions.ts
    app/(app)/games/[id]/page.tsx
    components/game-engine/GameEditor.tsx
    components/game-engine/PixiChattyPanel.tsx
    lib/game-engine/saveDocument.ts
    lib/game-engine/operations.ts
    lib/game-engine/types.ts
    lib/starter-prompts/starterGeneration.ts
    tests/e2e/new-game.spec.ts

Research anchors:

    docs/Planning/starter-prompt-research/category-plans/category-01-arcade-action-plan.md
    docs/Planning/starter-prompt-research/category-plans/category-06-puzzle-logic-plan.md
    docs/Planning/starter-prompt-research/category-plans/category-07-story-adventure-rpg-plan.md
    docs/Planning/starter-prompt-research/categories/index.md

Privacy note: derived starter and version summaries are allowed to be visible when `ai_logging` is off if they are generated from deterministic classification, operation types, or sanitized document diffs. Summaries such as "A forest rescue adventure", "Added a treasure chest", or "Restored version 2" are structured metadata. Raw child prompts, raw model responses, and generated story/dialogue text are child-authored or AI text and remain subject to existing consent and safety boundaries.

S1 red/green evidence:

    Red command:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts

    Red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > creates Pixi starter documents for safe story-adventure variants
    AssertionError: make a story game about a dragon who lost its fire: expected 'needs_new_prompt' to be 'create'
    Test Files  1 failed (1)
    Tests  1 failed | 8 passed (9)

    Green command:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts

    Green result:
    Test Files  1 passed (1)
    Tests  9 passed (9)

S1 local review fix evidence:

    Overambitious prompt red command:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts

    Overambitious prompt red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > keeps overambitious story prompts retryable
    AssertionError: expected 'create' to be 'needs_new_prompt'

    Safety-sensitive prompt red command:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts

    Safety-sensitive prompt red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > keeps safety-sensitive story prompts retryable
    AssertionError: expected 'create' to be 'needs_new_prompt'

    Post-fix focused command:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/plannerContract.test.ts

    Post-fix focused result:
    Test Files  5 passed (5)
    Tests  52 passed (52)

    Hyphenated overambitious prompt red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > keeps hyphenated overambitious story prompts retryable
    AssertionError: expected 'create' to be 'needs_new_prompt'

    School-setting prompt red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > keeps school-setting story prompts retryable
    AssertionError: expected 'create' to be 'needs_new_prompt'

    Final post-fix focused result:
    Test Files  5 passed (5)
    Tests  54 passed (54)

    Policy-sensitive prompt red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > keeps policy-sensitive story prompt variants retryable
    AssertionError: make a story quest like Pokemon where I collect badges from towns: expected 'create' to be 'needs_new_prompt'

    Policy-sensitive post-fix focused result:
    Test Files  5 passed (5)
    Tests  55 passed (55)

    Non-Pokemon branded shorthand red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > keeps policy-sensitive story prompt variants retryable
    AssertionError: make a Zelda-ish story quest where I collect keys: expected 'create' to be 'needs_new_prompt'

    Explicit-shape matcher focused result:
    Test Files  5 passed (5)
    Tests  55 passed (55)

    Accepted-shape suffix red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > keeps accepted story shapes with out-of-scope suffixes retryable
    AssertionError: expected 'create' to be 'needs_new_prompt'

    Whole-prompt shape focused result:
    Test Files  5 passed (5)
    Tests  56 passed (56)

S2 red/green evidence:

    Red command:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts

    Red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > builds simplified prompt-shaped Pixi starter documents for supported variants
    AssertionError: expected 'forest-crossing-starter' to be 'prompt-built-starter'
    Test Files  1 failed (1)
    Tests  1 failed | 15 passed (16)

    Green command:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts

    Green result:
    Test Files  1 passed (1)
    Tests  16 passed (16)

    Focused starter-prompt command:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/plannerContract.test.ts

    Focused starter-prompt result:
    Test Files  5 passed (5)
    Tests  57 passed (57)

    Full verification result before local review fix:
    npm test: Test Files  53 passed (53), Tests  337 passed (337)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0

    No-helper prompt red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > uses a generic guide when a supported prompt has no helper
    AssertionError: expected helper-npc name Guide but received 3 Magic Feathers

    No-helper post-fix focused result:
    Test Files  5 passed (5)
    Tests  58 passed (58)

    Post-review full verification result:
    npm test: Test Files  53 passed (53), Tests  338 passed (338)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0

    GitHub boundary review finding:
    PR #160 reviewer flagged that prompt-built starter scenes had no terrain or solid boundary entities, so runtime movement could leave the 640x480 play area.

    Boundary red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > bounds prompt-built starter scenes with solid edges
    AssertionError: expected [ { id: 'player', ...(3) }, ...(3) ] to deeply equal ArrayContaining{...}
    Test Files  1 failed (1)
    Tests  1 failed | 17 passed (18)

    Boundary green result:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts
    Test Files  1 passed (1)
    Tests  18 passed (18)

    Post-boundary focused starter-prompt result:
    Test Files  5 passed (5)
    Tests  59 passed (59)

    Post-boundary full verification result:
    npm test: Test Files  53 passed (53), Tests  339 passed (339)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Post-boundary local Codex review:
    No findings. Residual risk noted that vertical boundary runtime motion was structurally covered by the four boundary entity assertions and the same solid pattern, while horizontal runtime blocking was stepped explicitly.

    GitHub helper-role review finding:
    PR #160 reviewer flagged that `make a game where a hero returns a lost map to the village` created both the player and helper NPC named `Hero`.

    Helper-role red result:
    FAIL  lib/starter-prompts/starterGeneration.test.ts > starter prompt deterministic generation > does not turn player roles into helper NPCs
    AssertionError: expected helper-npc name Guide but received Hero
    Test Files  1 failed (1)
    Tests  1 failed | 18 passed (19)

    Helper-role green result:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts
    Test Files  1 passed (1)
    Tests  19 passed (19)

    Post-helper-role focused starter-prompt result:
    Test Files  5 passed (5)
    Tests  60 passed (60)

    Post-helper-role full verification result:
    npm test: Test Files  53 passed (53), Tests  340 passed (340)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Post-helper-role local Codex review:
    No findings. Residual risk noted that the reviewer did not rerun full verification and relied on the recorded command output.

S3 red/green evidence:

    Red command:
    npx vitest run lib/game-engine/versionHistory.test.ts

    Red result:
    FAIL  lib/game-engine/versionHistory.test.ts > V1 game document version history > lists owned document versions with current markers and deterministic summaries
    Error: Cannot find module '/lib/game-engine/versionHistory' imported from C:/Users/Tony Passavanti/code/future-maker-studio/future-maker-app/lib/game-engine/versionHistory.test.ts
    Test Files  1 failed (1)
    Tests  3 failed (3)

    Green command:
    npx vitest run lib/game-engine/versionHistory.test.ts

    Green result:
    Test Files  1 passed (1)
    Tests  3 passed (3)

    Full verification result:
    npx vitest run lib/game-engine/versionHistory.test.ts: Test Files  1 passed (1), Tests  3 passed (3)
    npm test: Test Files  54 passed (54), Tests  343 passed (343)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Local Codex review:
    No findings. Residual risk noted that the reviewer did not rerun verification and relied on the recorded command output.

S4 red/green evidence:

    Red command:
    npx vitest run lib/game-engine/restoreDocument.test.ts

    Red result:
    FAIL  lib/game-engine/restoreDocument.test.ts > V1 game document restore > restores an owned old version as a new current version
    Error: Cannot find module '/lib/game-engine/restoreDocument' imported from C:/Users/Tony Passavanti/code/future-maker-studio/future-maker-app/lib/game-engine/restoreDocument.test.ts
    Test Files  1 failed (1)
    Tests  3 failed (3)

    Green command:
    npx vitest run lib/game-engine/restoreDocument.test.ts

    Green result:
    Test Files  1 passed (1)
    Tests  3 passed (3)

    Focused restore-adjacent result:
    npx vitest run lib/game-engine/restoreDocument.test.ts lib/game-engine/versionHistory.test.ts lib/game-engine/saveDocument.test.ts lib/game-engine/logging.test.ts
    Test Files  4 passed (4)
    Tests  13 passed (13)

    Full verification result:
    npm test: Test Files  55 passed (55), Tests  346 passed (346)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Local Codex review finding:
    P2 - `restoreGameDocumentVersionForUser` logged with the supplied session ID without validating that it belonged to the active pseudonym and project.

    Session-validation red result:
    FAIL  lib/game-engine/restoreDocument.test.ts > V1 game document restore > rejects restore when the session does not belong to the project
    AssertionError: expected { ok: true, ...(5) } to deeply equal { ok: false, ...(1) }
    FAIL  lib/game-engine/restoreDocument.test.ts > V1 game document restore > rejects restore without an active session
    AssertionError: expected { ok: true, ...(5) } to deeply equal { ok: false, ...(1) }
    Test Files  1 failed (1)
    Tests  2 failed | 3 passed (5)

    Session-validation green result:
    npx vitest run lib/game-engine/restoreDocument.test.ts
    Test Files  1 passed (1)
    Tests  5 passed (5)

    Post-session-validation focused restore-adjacent result:
    Test Files  4 passed (4)
    Tests  15 passed (15)

    Post-session-validation full verification result:
    npm test: Test Files  55 passed (55), Tests  348 passed (348)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Post-session-validation local Codex review:
    No findings. Residual risk noted that the reviewer did not rerun verification and relied on the recorded command output.

S5 red/green evidence:

    Red command:
    npx playwright test tests/e2e/pixi-version-history.spec.ts

    Red result:
    FAIL  tests/e2e/pixi-version-history.spec.ts > shows Pixi version history and restores an older version
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('region', { name: 'Version history' })
    Test Files  1 failed (1)

    Green command:
    npx playwright test tests/e2e/pixi-version-history.spec.ts

    Green result:
    Running 1 test using 1 worker
    ok 1 [chromium] > tests/e2e/pixi-version-history.spec.ts:120:5 > shows Pixi version history and restores an older version
    1 passed

    Live-history update red result:
    FAIL  components/game-engine/GameEditor.test.tsx > GameEditor > adds a current history row when Chatty saves a changed document
    TestingLibraryElementError: Unable to find an element with the text: Version 2.

    Live-history update green result:
    npx vitest run components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx
    Test Files  2 passed (2)
    Tests  11 passed (11)

    Full verification result:
    npx playwright test tests/e2e/pixi-version-history.spec.ts: 1 passed
    npm test: Test Files  55 passed (55), Tests  349 passed (349)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Local Codex review findings:
    P2 - Pixi image acceptance saved a new document version but did not pass version metadata into `GameEditor`, so the History panel stayed stale until reload.
    P3 - The restore confirmation used `aria-modal` without moving focus into the dialog, trapping focus, restoring focus, handling Escape, or inerting the background.

    Review-fix focused result:
    npx vitest run components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts
    Test Files  3 passed (3)
    Tests  31 passed (31)

    Review-fix Playwright result:
    npx playwright test tests/e2e/pixi-version-history.spec.ts
    1 passed

    Review-fix full verification result:
    npm test: Test Files  55 passed (55), Tests  351 passed (351)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Second local Codex review findings:
    P2 - Restore failure errors rendered outside the active modal while the background was inert.
    P3 - S5 status still said full verification was pending.

    Restore-failure dialog red result:
    FAIL  components/game-engine/GameEditor.test.tsx > GameEditor > shows restore failures inside the active confirmation dialog
    TestingLibraryElementError: Unable to find role="alert"

    Restore-failure dialog green result:
    npx vitest run components/game-engine/GameEditor.test.tsx
    Test Files  1 passed (1)
    Tests  9 passed (9)

    Second-review-fix verification result:
    npx vitest run components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts
    Test Files  3 passed (3)
    Tests  32 passed (32)
    npx playwright test tests/e2e/pixi-version-history.spec.ts: 1 passed
    npm test: Test Files  55 passed (55), Tests  352 passed (352)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    GitHub review finding:
    P2 - `listGameDocumentVersionsForUser` returned an error for any invalid archived row, and `app/(app)/games/[id]/page.tsx` then failed the whole editor route even if the current document was valid.

    Invalid archived version red result:
    FAIL  lib/game-engine/versionHistory.test.ts > V1 game document version history > skips invalid archived versions while keeping the current version visible
    AssertionError: expected { ok: false, error: "Saved game document version is invalid." } to deeply equal { ok: true, versions: [...] }

    Invalid archived version green result:
    npx vitest run lib/game-engine/versionHistory.test.ts
    Test Files  1 passed (1)
    Tests  4 passed (4)

    Post-GitHub-review local verification result:
    npx vitest run lib/game-engine/versionHistory.test.ts components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts
    Test Files  4 passed (4)
    Tests  36 passed (36)
    npx playwright test tests/e2e/pixi-version-history.spec.ts: 1 passed
    npm test: Test Files  55 passed (55), Tests  353 passed (353)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Post-GitHub-review local Codex review finding:
    P3 - Add the paired regression proving invalid current versions still return an error.

    Invalid current version regression result:
    npx vitest run lib/game-engine/versionHistory.test.ts
    Test Files  1 passed (1)
    Tests  5 passed (5)

    Final follow-up verification result:
    npx vitest run lib/game-engine/versionHistory.test.ts components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts
    Test Files  4 passed (4)
    Tests  37 passed (37)
    npx playwright test tests/e2e/pixi-version-history.spec.ts: 1 passed
    npm test: Test Files  55 passed (55), Tests  354 passed (354)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    GitHub rereview finding:
    P2 - Pressing Escape while a restore request was pending could close the confirmation dialog even though the restore button and cancel action were disabled.

    Pending restore Escape red result:
    FAIL  components/game-engine/GameEditor.test.tsx > GameEditor > keeps the restore dialog open when Escape is pressed during restore
    TestingLibraryElementError: Unable to find role="dialog"

    Pending restore Escape green result:
    npx vitest run components/game-engine/GameEditor.test.tsx
    Test Files  1 passed (1)
    Tests  10 passed (10)

    Pending-restore follow-up verification result:
    npx vitest run lib/game-engine/versionHistory.test.ts components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts
    Test Files  4 passed (4)
    Tests  38 passed (38)
    npx playwright test tests/e2e/pixi-version-history.spec.ts: 1 passed
    npm test: Test Files  55 passed (55), Tests  355 passed (355)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0
    Note: two earlier `npm test` attempts failed in untouched Supabase-backed setup paths (`lib/admin/sessionDetail.test.ts` and `lib/projects/projectsRls.test.ts`) before the final rerun passed.

    Pending-restore local Codex review finding:
    P2 - An unexpected restore server-action rejection left the modal open with both buttons disabled and Escape blocked.

    Restore rejection red result:
    FAIL  components/game-engine/GameEditor.test.tsx > GameEditor > shows restore rejections inside the active confirmation dialog
    TestingLibraryElementError: Unable to find role="alert"
    Vitest caught 1 unhandled rejection: Error: Server action failed

    Restore rejection green result:
    npx vitest run components/game-engine/GameEditor.test.tsx
    Test Files  1 passed (1)
    Tests  11 passed (11)

    Restore-rejection follow-up verification result:
    npx vitest run lib/game-engine/versionHistory.test.ts components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts
    Test Files  4 passed (4)
    Tests  39 passed (39)
    npx playwright test tests/e2e/pixi-version-history.spec.ts: 1 passed
    npm test: Test Files  55 passed (55), Tests  356 passed (356)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Chatty-pending restore GitHub rereview finding:
    P2 - While a Chatty text or image save was in flight, History restore buttons remained enabled and could start a competing append-only restore from a stale client document snapshot.

    Chatty-pending restore red result:
    FAIL  components/game-engine/GameEditor.test.tsx > GameEditor > disables version restores while Chatty is saving
    AssertionError: expected false to be true

    Chatty-pending restore green result:
    npx vitest run components/game-engine/GameEditor.test.tsx
    Test Files  1 passed (1)
    Tests  12 passed (12)

    Chatty-pending restore follow-up verification result:
    npx vitest run lib/game-engine/versionHistory.test.ts components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts
    Test Files  4 passed (4)
    Tests  40 passed (40)
    npx playwright test tests/e2e/pixi-version-history.spec.ts: 1 passed
    npm test: Test Files  55 passed (55), Tests  357 passed (357)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

S6 red/green evidence:

    Component red command:
    npx vitest run components/game-engine/PixiChattyPanel.test.tsx

    Component red result:
    FAIL  components/game-engine/PixiChattyPanel.test.tsx > PixiChattyPanel > shows safe validation feedback for invalid Chatty edits without changing the document
    TestingLibraryElementError: Unable to find an element with the text: Try a smaller change like changing the player, adding a treasure, or adding a forest path.

    Component green command:
    npx vitest run components/game-engine/PixiChattyPanel.test.tsx

    Component green result:
    Test Files  1 passed (1)
    Tests  6 passed (6)

    Playwright red command:
    npx playwright test tests/e2e/pixi-validation-feedback.spec.ts

    Playwright red result:
    FAIL  tests/e2e/pixi-validation-feedback.spec.ts > shows safe validation feedback when Chatty cannot apply a Pixi edit
    Error: expect(locator).toBeVisible() failed
    Locator: getByTestId('editor-chatty-pane').getByRole('alert').getByText('That change did not fit this game.')

    Playwright green command:
    npx playwright test tests/e2e/pixi-validation-feedback.spec.ts

    Playwright green result:
    Running 1 test using 1 worker
    ok 1 [chromium] > tests/e2e/pixi-validation-feedback.spec.ts:125:5 > shows safe validation feedback when Chatty cannot apply a Pixi edit
    1 passed

    S6 focused verification result:
    npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/pixiAnthropic.test.ts
    Test Files  2 passed (2)
    Tests  12 passed (12)
    npx playwright test tests/e2e/pixi-validation-feedback.spec.ts: 1 passed

    S6 full verification result:
    npm test: Test Files  55 passed (55), Tests  358 passed (358)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    S6 local Codex review findings:
    P2 - Live Pixi model invalid-operation failures still threw `Anthropic response included invalid Pixi operations.` before the action could return safe validation feedback.
    P2 - Playwright could reuse an already-running non-fake server, making fake-dependent validation feedback coverage nondeterministic and risking live AI.

    Live invalid-operation adapter red result:
    FAIL  lib/chatty/pixiAnthropic.test.ts > pixiAnthropicChattyModelClient > returns bounded operations for the server action to validate
    Error: Anthropic response included invalid Pixi operations.

    Live invalid-operation adapter green result:
    npx vitest run lib/chatty/pixiAnthropic.test.ts
    Test Files  1 passed (1)
    Tests  7 passed (7)

    Post-review focused verification result:
    npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/pixiAnthropic.test.ts
    Test Files  2 passed (2)
    Tests  13 passed (13)
    npx playwright test tests/e2e/pixi-validation-feedback.spec.ts: 1 passed

    Post-review full verification result:
    npm test: Test Files  55 passed (55), Tests  359 passed (359)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    S6 second local Codex review findings:
    P2 - Malformed or oversized live Pixi tool payloads still threw raw adapter/schema detail before the action could return safe validation feedback.
    P3 - `FMS_FAKE_CHATTY_SURFACE_INVALID_EDITS` was missing from `.env.example` and `docs/development/env.md`.

    Malformed payload red result:
    FAIL  lib/chatty/pixiAnthropic.test.ts > pixiAnthropicChattyModelClient > marks malformed tool payloads as invalid edits
    AssertionError: expected Error: Anthropic response included an invalid Pixi payload. to match object { name: 'PixiChattyInvalidEditError' }

    Malformed payload green result:
    npx vitest run lib/chatty/pixiAnthropic.test.ts
    Test Files  1 passed (1)
    Tests  8 passed (8)

    Second-review focused verification result:
    npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/pixiAnthropic.test.ts
    Test Files  2 passed (2)
    Tests  14 passed (14)
    npx playwright test tests/e2e/pixi-validation-feedback.spec.ts: 1 passed

    Second-review full verification result:
    npm test: Test Files  55 passed (55), Tests  360 passed (360)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Final local Codex review findings:
    P3 - `docs/development/env.md` said `FMS_FAKE_CHATTY_SURFACE_INVALID_EDITS` was focused-E2E only, while Playwright config sets it for every E2E run.
    P3 - Add explicit coverage for oversized Pixi tool payloads returning `PixiChattyInvalidEditError`.

    Oversized payload regression result:
    npx vitest run lib/chatty/pixiAnthropic.test.ts
    Test Files  1 passed (1)
    Tests  9 passed (9)

    Final focused verification result:
    npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/pixiAnthropic.test.ts
    Test Files  2 passed (2)
    Tests  15 passed (15)
    npx playwright test tests/e2e/pixi-validation-feedback.spec.ts: 1 passed

    Final full verification result:
    npm test: Test Files  55 passed (55), Tests  361 passed (361)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

S7 final integration verification evidence:

    Focused Vitest matrix:
    npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/game-engine/versionHistory.test.ts lib/game-engine/restoreDocument.test.ts lib/game-engine/saveDocument.test.ts lib/game-engine/logging.test.ts components/game-engine/GameEditor.test.tsx components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts lib/chatty/pixiAnthropic.test.ts
    Test Files  9 passed (9)
    Tests  81 passed (81)

    Focused Playwright matrix:
    npx playwright test tests/e2e/new-game.spec.ts tests/e2e/pixi-version-history.spec.ts tests/e2e/pixi-validation-feedback.spec.ts
    4 passed
    Note: the Playwright web server emitted connection-reset noise during shutdown after all four tests passed.

    Full integration verification:
    npm test: Test Files  55 passed (55), Tests  361 passed (361)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Final PR GitHub review finding:
    P2 - Prompt-built Pixi documents use a 640x480 world, but generated image acceptance still inserted generated props at `y: 896`, making accepted generated props offscreen in those worlds.

    Generated prop placement red result:
    npx vitest run lib/chatty/imagePreview.test.ts -t "places accepted Pixi image props inside prompt-built starter worlds"
    FAIL  lib/chatty/imagePreview.test.ts > generateChattyImagePreviewForUser > places accepted Pixi image props inside prompt-built starter worlds
    AssertionError: expected 960 to be less than or equal to 480

    Generated prop placement green result:
    npx vitest run lib/chatty/imagePreview.test.ts -t "places accepted Pixi image props inside prompt-built starter worlds"
    Test Files  1 passed (1)
    Tests  1 passed | 18 skipped (19)

    Final PR follow-up focused verification:
    npx vitest run lib/chatty/imagePreview.test.ts
    Test Files  1 passed (1)
    Tests  19 passed (19)
    npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts: 1 passed
    npx playwright test tests/e2e/new-game.spec.ts tests/e2e/pixi-version-history.spec.ts tests/e2e/pixi-validation-feedback.spec.ts tests/e2e/pixi-chatty-image-accept.spec.ts
    5 passed
    Note: the Playwright web server emitted connection-reset noise during shutdown after all five tests passed.

    Final PR follow-up full verification:
    npm test: Test Files  55 passed (55), Tests  362 passed (362)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Final PR second GitHub review finding:
    P2 - Prompt-built Pixi documents use a 640x480 world, but Chatty-added treasure chests still used default-world candidate positions around `y: 992`, making the generated chest validate and save offscreen in prompt-built starter games.

    Generated chest placement red result:
    The first red attempt used an unsupported prompt shape and failed at classification with `needs_new_prompt`; the test prompt was corrected to the accepted dragon story starter before implementation.
    npx vitest run lib/game-engine/domainOperations.test.ts -t "places generated treasure chests inside small prompt-built worlds"
    FAIL  lib/game-engine/domainOperations.test.ts > V1 domain operation helpers > places generated treasure chests inside small prompt-built worlds
    AssertionError: expected 1032 to be less than or equal to 480

    Generated chest placement green result:
    npx vitest run lib/game-engine/domainOperations.test.ts -t "places generated treasure chests inside small prompt-built worlds"
    Test Files  1 passed (1)
    Tests  1 passed | 12 skipped (13)

    Final PR second follow-up focused verification:
    npx vitest run lib/game-engine/domainOperations.test.ts
    Test Files  1 passed (1)
    Tests  13 passed (13)
    npx vitest run lib/game-engine/domainOperations.test.ts components/game-engine/PixiChattyPanel.test.tsx lib/chatty/imagePreview.test.ts lib/chatty/pixiAnthropic.test.ts
    Test Files  4 passed (4)
    Tests  47 passed (47)
    npx playwright test tests/e2e/new-game.spec.ts tests/e2e/pixi-chatty-chest.spec.ts tests/e2e/pixi-chatty-image-accept.spec.ts tests/e2e/pixi-validation-feedback.spec.ts tests/e2e/pixi-version-history.spec.ts
    6 passed
    Note: `pixi-chatty-chest.spec.ts` was updated to create a supported prompt-built starter through the Phase 3 New Game modal before exercising Chatty, and the Playwright web server again emitted connection-reset shutdown noise after all six tests passed.

    Final PR second follow-up full verification:
    npm test: Test Files  55 passed (55), Tests  363 passed (363)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Prompt banner readability follow-up:
    User verification showed the Pixi `message-panel` banner text was present but too dark to read. The fix makes active prompt text high-contrast and centered in the panel.

    Prompt banner red result:
    npx vitest run lib/game-engine/render.test.ts -t "renders active prompts with readable centered banner text"
    FAIL  lib/game-engine/render.test.ts > V1 game render frame > renders active prompts with readable centered banner text
    AssertionError: expected { type: 'text', ... } to deeply equal ObjectContaining{...}
    Received prompt text color `#1f2937`, no `align: "center"`, and y-position `1182`.

    Prompt banner green result:
    npx vitest run lib/game-engine/render.test.ts -t "renders active prompts with readable centered banner text"
    Test Files  1 passed (1)
    Tests  1 passed | 13 skipped (14)

    Prompt banner focused verification:
    npx vitest run lib/game-engine/render.test.ts lib/game-engine/GameRenderer.test.ts
    Test Files  2 passed (2)
    Tests  28 passed (28)

    Prompt banner full verification:
    npm test: Test Files  55 passed (55), Tests  364 passed (364)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

    Final PR third GitHub review finding:
    P2 - Prompt-built starter scenes had `exits: []`, so Chatty's bounded `add-night-forest-scene` operation could not find an unconnected exit in prompt-built games.

    Prompt-built night-forest red result:
    npx vitest run lib/game-engine/domainOperations.test.ts -t "adds a night forest scene from prompt-built starter documents"
    FAIL  lib/game-engine/domainOperations.test.ts > V1 domain operation helpers > adds a night forest scene from prompt-built starter documents
    AssertionError: expected false to be true

    Prompt-built night-forest green result:
    npx vitest run lib/game-engine/domainOperations.test.ts -t "adds a night forest scene from prompt-built starter documents"
    Test Files  1 passed (1)
    Tests  1 passed | 13 skipped

    Prompt-built night-forest focused verification:
    npx vitest run lib/game-engine/domainOperations.test.ts lib/starter-prompts/starterGeneration.test.ts
    Test Files  2 passed (2)
    Tests  33 passed (33)
    npx playwright test tests/e2e/pixi-chatty-night-forest.spec.ts
    1 passed

    Prompt-built night-forest full verification:
    npm test: Test Files  55 passed (55), Tests  365 passed (365)
    npm run lint: eslint exited 0
    npx tsc --noEmit: exited 0
    git diff --check: exited 0

## Interfaces and Dependencies

Do not add runtime dependencies in this initiative unless a later accepted plan revision proves they are necessary. Use TypeScript, existing Vitest, existing Playwright, existing Supabase helpers, existing app UI primitives, and existing event logging helpers.

S1 may expose helpers equivalent to:

    export type StarterPromptDerivedSeed = {
      themeLabel: string;
      objectiveLabel: string;
      playerRoleLabel: string;
      helperLabel: string;
      keyItemLabel: string;
      sceneLabel: string;
      childFacingSummary: string;
    };

    export function classifyStarterPrompt(input: {
      prompt: string;
      ageBand: StarterPromptAgeBand;
    }): StarterPromptPlan;

The exact deterministic extraction shape can change during S1, but it must not store raw prompt text in the generated document or ordinary event payloads.

S2 may extend the existing creation outcome so supported plans carry a prompt-shaped starter document:

    export function buildStarterPromptCreationOutcome(input: {
      gameName: string;
      prompt: string;
      ageBand: StarterPromptAgeBand;
    }): StarterPromptCreationOutcome;

The existing `StarterPromptCreationOutcome` behavior must remain: only `supported_now` creates a document unless Tony explicitly accepts safe substitute creation.

S3 may expose helpers equivalent to:

    export type GameDocumentVersionSummary = {
      versionId: string;
      version: number;
      createdAt: string;
      isCurrent: boolean;
      title: string;
      summary: string;
    };

    export async function listGameDocumentVersionsForUser(
      admin: SupabaseClient,
      input: {
        authUserId: string;
        activeChildId: string;
        projectId: string;
      },
    ): Promise<
      | { ok: true; versions: GameDocumentVersionSummary[] }
      | { ok: false; error: string }
    >;

S4 may expose a restore helper equivalent to:

    export async function restoreGameDocumentVersionForUser(
      admin: SupabaseClient,
      input: {
        authUserId: string;
        activeChildId: string;
        projectId: string;
        versionId: string;
        sessionId: string | null;
      },
    ): Promise<
      | {
          ok: true;
          document: GameDocument;
          restoredFromVersion: number;
          newVersion: number;
        }
      | { ok: false; error: string }
    >;

S6 may extend `SendPixiChattyMessageResult` to return safe validation details for invalid edits. The exact type should be chosen in the slice after the failing test is written. The result must not expose raw model JSON or unsafe text to the client.

## Change Notes

- 2026-05-27, Codex: Created the initial Phase 3 ExecPlan after confirming Phase 2 is merged into `main`. The plan is intentionally blocked on Tony's decisions before implementation because Phase 3 affects product scope, restore semantics, persistence, UI placement, and privacy treatment for summaries.
- 2026-05-27, Codex: Updated the plan after Tony decided Phase 3 should include deterministic starter prompt flexibility and authoring recovery/trust, with no live AI yet.
- 2026-05-27, Codex: Locked the deterministic scope to safe top-down story-adventure variants and the document-shaping scope to simplified prompt-built V1 starter games using safe derived fields only.
- 2026-05-27, Codex: Locked constrained and deferred prompts to classification-only behavior for Phase 3.
- 2026-05-27, Codex: Locked version labels and "what changed" summaries to derived, non-persisted behavior for Phase 3.
- 2026-05-27, Codex: Locked restore semantics so restoring an older document creates a new current version and does not move the current version pointer backward.
- 2026-05-27, Codex: Locked History UI placement to an expandable panel below Chatty in the editor right sidebar, with brief version descriptions for restore selection.
- 2026-05-27, Codex: Locked repair operations out of Phase 3 and documented them as the next recovery/trust follow-up after validation issue display and restore.
- 2026-05-27, Codex: Locked derived starter and version summaries as visible non-identifying structured metadata when `ai_logging` is off, while raw prompt and response text remain consent-gated.
- 2026-05-27, Codex: Locked the temporary starter classification readback to constrained, deferred, and blocked prompts only, with supported prompts going straight to the prompt-shaped starter game.
- 2026-05-28, Codex: Began S1 after Tony accepted the checked-in plan. S1 broadens only safe top-down story-adventure deterministic interpretation; prompt-shaped document generation remains in S2.
- 2026-05-28, Codex: Updated S1 with local review regressions that keep overambitious and safety-sensitive story prompts on the retryable constrained path instead of promoting them to supported starter creation.
- 2026-05-28, Codex: Tightened S1 again after local review identified hyphenated overambitious wording and generic school-setting prompts as additional fail-closed cases.
- 2026-05-28, Codex: Added proactive S1 fail-closed regressions for branded/IP shorthand and money/reward-economy story wording before final local review.
- 2026-05-28, Codex: Converted S1 from a broad story marker plus blocklist matcher to an explicit accepted-shape matcher after local review found additional branded and large-scope variants.
- 2026-05-28, Codex: Anchored S1 accepted story shapes to whole normalized prompts after local review found accepted phrases could carry out-of-scope suffix clauses.
- 2026-05-28, Codex: Started S2 after S1 merged. The generated V1 starter document now uses a prompt-built one-scene document instead of carrying forward the old Forest Crossing sample structure.
- 2026-05-29, Codex: Addressed final PR review feedback by deriving Chatty treasure-chest fallback placement from the current Pixi scene bounds so prompt-built 640x480 starter worlds do not save offscreen generated chests.
- 2026-05-30, Codex: Addressed user-reported prompt banner readability by rendering active Pixi prompt text as high-contrast centered text on the message panel.
- 2026-05-30, Codex: Addressed final PR review feedback by adding an unconnected prompt-built starter exit so Chatty's night-forest scene operation can connect a new scene from prompt-built games.
