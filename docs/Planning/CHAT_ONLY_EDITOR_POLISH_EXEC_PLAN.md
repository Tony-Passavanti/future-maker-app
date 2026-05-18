# Chat-only editor and application polish

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

This plan follows `docs/development/PLANS.md`. Every implementation slice inside this plan must still start with the concise TDD plan required by `AGENTS.md`: behavior, zone, test level, first failing test, why it fails now, out of scope, and files likely to change.

## Purpose / Big Picture

Future Maker Studio should feel like a kid directs an AI assistant to shape a game, not like a conventional property inspector with chat bolted on. After this work, the editor will keep preview, play mode, project rename, and Chatty, but it will remove direct game-authoring controls such as scene name, player speed, jump height, color inputs, manual save buttons, and legacy Platformer tuning controls. The only user-visible path for changing game content will be Chatty, including the existing generated-image approve/retry/cancel flow.

The second half of the work is a visual and UX polish pass across the application. The result should look modern, professional, and cohesive with the existing Future Maker Studio brand: restrained app chrome, readable layouts, polished empty/loading/error states, a stronger chat-first editor, and responsive pages that do not overlap or feel like a quick demo.

## Progress

- [x] (2026-05-17 16:55-04:00) Read `AGENTS.md`, `Todo.md`, `docs/development/tdd-rules.md`, `docs/development/workflow.md`, `docs/development/PLANS.md`, and `docs/development/brand.md`.
- [x] (2026-05-17 16:55-04:00) Created the long-running integration branch `feat/chat-only-editor-polish` from `main`.
- [x] (2026-05-17 16:55-04:00) Read relevant Pixi/new-engine planning docs: `docs/Planning/NEW_ENGINE_V1_BUILD_PLAN.md`, `docs/Planning/NEW_ENGINE_IMPLEMENTATION_SLICES.md`, `docs/Planning/PIXI_JSON_GAME_DOCUMENT_CONTRACT.md`, `docs/Planning/PIXI_JSON_GAME_CUSTOMIZATION_EXECUTION_GUIDE.md`, and `docs/Planning/V1_EDITOR_DEMO_ENHANCEMENTS.md`.
- [x] (2026-05-17 16:55-04:00) Audited the current editor code and found direct mutation controls in `components/game-engine/GameEditor.tsx` and `components/platformer/PlatformerEditor.tsx`.
- [x] (2026-05-17 16:55-04:00) Wrote this ExecPlan as the active plan for the initiative.
- [x] (2026-05-17 17:34-04:00) Slice S1 removed visible Pixi V1 manual game controls, passed local verification, received GitHub reviewer `+1`, and squash-merged PR #135 into `feat/chat-only-editor-polish`.
- [x] (2026-05-17 17:50-04:00) Slice S2 removed visible legacy Platformer manual game controls, passed local verification, received GitHub reviewer `+1`, and squash-merged PR #136 into `feat/chat-only-editor-polish`.
- [x] (2026-05-17 18:55-04:00) Slice S3 polished the chat-first editor and Chatty UX, passed local verification, received GitHub reviewer `+1`, and squash-merged PR #137 into `feat/chat-only-editor-polish`.
- [x] (2026-05-17 19:15-04:00) Slice S4 polished the app shell, account hub, and game library, passed local verification, received GitHub reviewer `+1`, and squash-merged PR #138 into `feat/chat-only-editor-polish`.
- [x] (2026-05-17 19:42-04:00) Slice S5 polished auth and onboarding surfaces, passed local verification, received GitHub reviewer `+1`, and squash-merged PR #139 into `feat/chat-only-editor-polish`.
- [x] (2026-05-17 20:24-04:00) Slice S6 polished admin review surfaces, passed local verification, had no final local review findings, waited the required reviewer window with no GitHub comments, and squash-merged PR #140 into `feat/chat-only-editor-polish`.
- [x] (2026-05-17 21:11-04:00) Slice S7 updated product docs, completed full Vitest, lint, typecheck, diff-check, combined Playwright validation, and Browser visual QA, waited the required reviewer window with no GitHub comments, and squash-merged PR #141 into `feat/chat-only-editor-polish`.

## Parallelization Plan

All slice branches target the integration branch `feat/chat-only-editor-polish`. No slice targets `main`. The integration branch must not be merged into `main` without Tony's explicit approval.

S1 and S2 are serialized first because they define the new product contract: game changes happen through Chatty. The design slices may run in parallel only after S1 and S2 have landed, and only in separate Git worktrees with the file ownership below. `docs/product/working-features.md` is locked to S7 to avoid repeated merge conflicts; earlier user-visible slice PRs must say `Working features update: deferred to S7 integration slice per ExecPlan.`

- Slice S0: Land the ExecPlan and integration branch
  Status: serial
  Depends on: none
  Parallel with: none
  Target base: `feat/chat-only-editor-polish`
  Owns: `docs/Planning/CHAT_ONLY_EDITOR_POLISH_EXEC_PLAN.md`
  Avoids: application code
  Shared-risk locks: planning docs for this initiative
  Dev-server port: none
  Validation: `git diff --check`
  Working features update: none; documentation-only planning

- Slice S1: Pixi V1 editor exposes Chatty as the only game-authoring interface
  Status: serial
  Depends on: S0
  Parallel with: none
  Target base and PR base: `feat/chat-only-editor-polish`
  Owns: `components/game-engine/GameEditor.tsx`, `components/game-engine/GameEditor.test.tsx`, Pixi editor E2E tests under `tests/e2e/pixi-*.spec.ts` and `tests/e2e/new-engine-*.spec.ts` that currently assert manual controls
  Avoids: `components/platformer/**`, auth pages, admin pages, global theme files, Supabase migrations
  Shared-risk locks: active Pixi editor layout and Pixi editor tests
  Dev-server port: 3001
  Validation: targeted Vitest for `components/game-engine`, targeted Playwright for Pixi editor/chat/play/image specs affected by removed controls, then `npm test`, `npm run lint`, and `npx tsc --noEmit`
  Working features update: deferred to S7

- Slice S2: Legacy Platformer editor exposes Chatty as the only game-authoring interface
  Status: serial
  Depends on: S1
  Parallel with: none
  Target base and PR base: `feat/chat-only-editor-polish`
  Owns: `components/platformer/PlatformerEditor.tsx`, `components/platformer/PlatformerEditor.test.tsx`, `components/Chatty.tsx` only if needed for legacy-only disabled-state cleanup, and legacy Platformer E2E tests that currently assert manual tuning
  Avoids: `components/game-engine/**`, Pixi Chatty tests, auth pages, admin pages, Supabase migrations
  Shared-risk locks: legacy Platformer editor surface
  Dev-server port: 3002
  Validation: targeted Vitest for `components/platformer/PlatformerEditor.test.tsx` and `components/Chatty.test.tsx`, targeted Playwright for legacy Platformer editor/chat specs affected by removed controls, then `npm test`, `npm run lint`, and `npx tsc --noEmit`
  Working features update: deferred to S7

- Slice S3: Chat-first editor and Chatty UX polish
  Status: parallel-eligible after S1 and S2
  Depends on: S1, S2
  Parallel with: S4, S5, S6
  Target base and PR base: `feat/chat-only-editor-polish`
  Owns: `components/game-engine/GameEditor.tsx`, `components/game-engine/PixiChattyPanel.tsx`, `components/Chatty.tsx`, editor-specific tests
  Avoids: `app/signup/**`, `app/login/**`, `app/onboarding/**`, `app/(app)/my-account/**`, `app/(app)/my-games/**`, `app/admin/**`, `docs/product/working-features.md`
  Shared-risk locks: editor and chat UI files
  Dev-server port: 3003
  Validation: targeted component tests for editor and Chatty, targeted Playwright for Pixi Chatty structured edit, image preview/accept/reject, full-screen play mode, then `npm test`, `npm run lint`, and `npx tsc --noEmit`
  Working features update: deferred to S7

- Slice S4: Protected app shell, account hub, and game library polish
  Status: parallel-eligible after S1 and S2
  Depends on: S1, S2
  Parallel with: S3, S5, S6
  Target base and PR base: `feat/chat-only-editor-polish`
  Owns: `components/AppShellHeader.tsx`, `components/UserMenu.tsx`, `components/AppRouteSkeletons.tsx`, `app/(app)/my-account/page.tsx`, `app/(app)/my-games/page.tsx`, `app/(app)/my-games/loading.tsx`, route tests for app shell, my-account, and my-games
  Avoids: editor components, auth pages, admin pages, `app/globals.css` unless the ExecPlan is updated to serialize token changes
  Shared-risk locks: protected shell and project-list surfaces
  Dev-server port: 3004
  Validation: targeted Playwright for app-shell, my-account, my-games, new-game, and skeleton tests, then `npm test`, `npm run lint`, and `npx tsc --noEmit`
  Working features update: deferred to S7

- Slice S5: Auth and onboarding polish
  Status: parallel-eligible after S1 and S2
  Depends on: S1, S2
  Parallel with: S3, S4, S6
  Target base and PR base: `feat/chat-only-editor-polish`
  Owns: `app/signup/**`, `app/login/**`, `app/onboarding/**`, `components/brand/**` only if needed, auth/onboarding tests
  Avoids: protected shell, editor components, admin pages, `docs/product/working-features.md`
  Shared-risk locks: public entry surfaces
  Dev-server port: 3005
  Validation: targeted Playwright for signup, login, onboarding, auth-pages-accessible, and wordmark regressions, then `npm test`, `npm run lint`, and `npx tsc --noEmit`
  Working features update: deferred to S7

- Slice S6: Admin review polish
  Status: parallel-eligible after S1 and S2
  Depends on: S1, S2
  Parallel with: S3, S4, S5
  Target base and PR base: `feat/chat-only-editor-polish`
  Owns: `app/admin/page.tsx`, `app/admin/sessions/[id]/page.tsx`, admin route tests, admin helper tests only if display shape needs new derived fields
  Avoids: editor components, auth pages, protected user app pages, Supabase migrations
  Shared-risk locks: admin surfaces
  Dev-server port: 3006
  Validation: targeted Vitest for `lib/admin/*.test.ts` if helpers change, targeted Playwright for `tests/e2e/admin-sessions.spec.ts`, then `npm test`, `npm run lint`, and `npx tsc --noEmit`
  Working features update: deferred to S7

- Slice S7: Combined visual QA, product docs, and integration fixes
  Status: serial
  Depends on: S3, S4, S5, S6
  Parallel with: none
  Target base and PR base: `feat/chat-only-editor-polish`
  Owns: `docs/product/working-features.md`, this ExecPlan, and small integration fixes discovered while validating the combined branch
  Avoids: broad redesigns not required to make the combined slices coherent
  Shared-risk locks: product docs and cross-surface integration fixes
  Dev-server port: 3007
  Validation: `npm test`, `npm run lint`, `npx tsc --noEmit`, relevant Playwright editor/auth/app/admin specs, and Browser visual QA at desktop and mobile widths for signup, login, onboarding, my-account, my-games, editor, image dialog, and admin session pages
  Working features update: owns the combined update

## Surprises & Discoveries

- Observation: The active V1 Pixi editor still has direct manual controls for scene name, background, player name, player color, player speed, and player jump height, plus a Save button.
  Evidence: `components/game-engine/GameEditor.tsx` renders the `Scene inspector` aside and calls `applyGameDocumentOperation` from input `onChange` handlers.

- Observation: The legacy Platformer editor still has direct manual controls for Level 1 name and character color, plus a Save button.
  Evidence: `components/platformer/PlatformerEditor.tsx` renders the `Manual tuning` section and calls `savePlatformerConfig`.

- Observation: Several current Pixi E2E tests rely on manual controls as test fixtures rather than product-critical behavior.
  Evidence: `tests/e2e/pixi-chatty-structured-edit.spec.ts`, `tests/e2e/pixi-full-screen-play-mode.spec.ts`, `tests/e2e/pixi-chatty-image-accept.spec.ts`, and `tests/e2e/pixi-chatty-night-forest.spec.ts` query labels such as `Player speed`.

- Observation: Playwright reused an already-running Next dev server without the fake AI environment from `playwright.config.ts`, causing Chatty tests to hit a non-deterministic model path.
  Evidence: The first affected E2E run showed Chatty replies such as `I updated your game.` instead of the deterministic fake replies. Stopping the local port 3000 Next process allowed Playwright to boot with `FMS_FAKE_CHATTY=1` and `FMS_FAKE_IMAGE_GENERATION=1`.

- Observation: The night-forest E2E should drive the game from Play mode, not the editor preview.
  Evidence: After removing manual editor controls, the edit preview remains a read-only review surface. `tests/e2e/pixi-chatty-night-forest.spec.ts` now enters full-screen Pixi play mode before using keyboard input to reach the connected night forest scene.

- Observation: The legacy Platformer editor's direct controls were concentrated in one `Manual tuning` section, while the active routing E2E only needed a negative assertion update.
  Evidence: `components/platformer/PlatformerEditor.tsx` rendered Level 1 name, character color, and manual Save controls from that section; `tests/e2e/project-engine-routing.spec.ts` now verifies legacy projects expose Chatty and not the tuning controls.

- Observation: Several older legacy Platformer E2E specs still contain references to manual controls, but those specs are file-level skipped on the new-engine route branch.
  Evidence: `tests/e2e/chatty-dirty-state.spec.ts`, `tests/e2e/chatty-image-preview.spec.ts`, `tests/e2e/chatty-pending-state.spec.ts`, `tests/e2e/chatty-structured-edit.spec.ts`, `tests/e2e/editor-config.spec.ts`, and `tests/e2e/g6-polish.spec.ts` still query labels such as `Level 1 name` or `Character color`, and each file currently calls `test.skip(true, "... retired on the new-engine route branch.")`.

- Observation: S2 does not add an active legacy Platformer E2E that proves Chatty edits still persist after manual controls were removed.
  Evidence: The removed UI code was local manual tuning state/save behavior. The unchanged Chatty component and legacy server actions remain covered by existing unit tests, while active browser coverage now confirms legacy routes expose the Chatty pane and not manual controls.

- Observation: The Pixi Chatty panel read as a generic form after the manual editor was removed.
  Evidence: Before S3, `components/game-engine/PixiChattyPanel.tsx` rendered suggested prompt chips inside the transcript container and the transcript did not expose a named conversation log or empty state.

- Observation: The in-app browser visual QA at mobile width shows the polished Pixi editor stacks cleanly, but its own browser navigation overlay appears in screenshots.
  Evidence: Browser DOM snapshots at a 390px viewport showed only app content under `Pixi JSON game editor`, `Chatty conversation`, and `Example Chatty prompts`; the round overlay visible in screenshots was not present in the DOM.

- Observation: An ad hoc Browser prompt send after viewport reload returned `Active session not found`, while formal Pixi Chatty Playwright specs passed.
  Evidence: Browser QA used a manually created session on port 3008 and reloaded during viewport changes. The active E2E suite run for S3 passed `pixi-chatty-structured-edit.spec.ts` and `pixi-chatty-image-accept.spec.ts` against the configured test server.

- Observation: The local S3 reviewer found actionable accessibility issues in the first polish pass.
  Evidence: `components/game-engine/PixiChattyPanel.tsx` now makes the image preview dialog move focus inside the modal, trap Tab focus, restore focus when it closes after pending work finishes, and portal the dialog while marking every non-dialog body sibling inert/hidden. Chatty transcript messages now include screen-reader sender labels without changing visible reply text, long prompts/replies use explicit wrapping, and image-preview action failures render inside the active modal alert region instead of only in the hidden background form.

- Observation: The protected hub pages had sparse chrome and project cards before S4.
  Evidence: Before S4, `/my-games` cards rendered only the project name and no last-edited metadata or explicit open-editor action. S4 adds a scannable library header, project count, last-edited metadata, explicit open links, a matching account hub treatment, and loading skeletons aligned to the new layout.

- Observation: Browser visual QA shows the S4 protected hub layout remains usable on desktop and mobile.
  Evidence: The in-app browser at default desktop width and at 390px displayed `/my-account` and `/my-games` without overlapping text. The mobile header hides the secondary nav, keeps the account trigger visible, stacks the summary cards, and keeps project metadata and actions visible.

- Observation: The public auth pages read as plain form cards before S5.
  Evidence: Before S5, `/signup` and `/login` had the logo, wordmark, a form card, and a footer link, but no supporting entry copy or branded frame explaining the parent-managed workspace.

- Observation: Browser visual QA shows the S5 auth and onboarding layout remains usable on desktop and mobile.
  Evidence: The in-app browser at default desktop width and 390px displayed `/signup`, `/login`, and `/onboarding` without overlapping text. Mobile signup and login now keep the form and submit button in the first viewport after compacting the supporting frame.

- Observation: The admin session list was harder to triage before S6.
  Evidence: Before S6, `/admin` only marked safety sessions with a `!` and destructive row text. S6 adds a session-review summary, explicit `Needs review`/`Clear` status badges, clearer review actions, and a more structured detail timeline.

- Observation: Browser admin QA could inspect the updated admin DOM but screenshot capture timed out in the in-app browser.
  Evidence: Browser DOM snapshots at desktop and 390px confirmed the `/admin` summary, safety status row, review action, and `/admin/sessions/[id]` detail content. Repeated `tab.screenshot` calls timed out with a CDP capture timeout, so screenshot evidence was unavailable for this slice.

- Observation: The product working-features document lagged behind the merged chat-only editor contract before S7.
  Evidence: `docs/product/working-features.md` still described Pixi inspector controls, manual Platformer tuning controls, manual Save behavior, and the old admin `!` safety indicator after S1-S6 had already removed or replaced those surfaces.

- Observation: Browser visual QA needed `localhost:3007` for interactive editor checks.
  Evidence: When the Browser tab used `127.0.0.1:3007`, Next.js 16 dev-origin protection blocked `/_next/webpack-hmr` for that host and the editor session stayed in its starting state. Reopening the same project through `http://localhost:3007` let the editor session become ready and allowed the image-preview dialog check to complete.

- Observation: Browser visual QA captured the full S7 surface set without app-overlap defects.
  Evidence: Saved screenshots covered desktop and mobile views for signup, login, onboarding, my-account, my-games empty and populated states, the chat-only editor, the generated-image dialog, `/admin`, and `/admin/sessions/[id]`. The in-app browser's own floating dev/automation overlays were visible in some screenshots but were not present in the app DOM.

## Decision Log

- Decision: Use `feat/chat-only-editor-polish` as the integration branch for this initiative.
  Rationale: Tony requested a large scope of work whose slices merge into a new feature branch instead of `main`. The repository workflow permits long-running integration branches when Tony or a planning doc names one.
  Date/Author: 2026-05-17 / Codex

- Decision: Treat Chatty as the only game-content authoring path, including the generated-image approval dialog that starts from a Chatty prompt.
  Rationale: This directly implements Tony's request while preserving the existing child-safety posture: prompts still go through consent checks, safety filtering, bounded operation schemas, document validation, and logging.
  Date/Author: 2026-05-17 / Codex

- Decision: Keep project rename outside the chat-only restriction.
  Rationale: Renaming a project changes project metadata in `projects.name`; it is not a game document/config edit. The rename path is already RLS-scoped and does not bypass game-content safety boundaries.
  Date/Author: 2026-05-17 / Codex

- Decision: Keep play mode and in-game interactions outside the chat-only restriction.
  Rationale: Playing, moving the character, and opening chests mutate runtime state or log play events; they do not author the saved game document. They are required for kids to test what Chatty created.
  Date/Author: 2026-05-17 / Codex

- Decision: Supersede earlier V1 planning language that allowed narrow manual controls for the active editor.
  Rationale: `docs/Planning/NEW_ENGINE_V1_BUILD_PLAN.md` and the Pixi execution guide allowed limited manual controls during V1. Tony's new product direction is more specific and current: visible game-content changes should be Chatty-only.
  Date/Author: 2026-05-17 / Codex

- Decision: Defer `docs/product/working-features.md` updates to S7.
  Rationale: This initiative may run parallel design slices after the chat-only foundation lands. Deferring the product-doc update avoids conflicts and lets the final slice describe the combined post-merge behavior accurately.
  Date/Author: 2026-05-17 / Codex

## Outcomes & Retrospective

S1 and S2 have landed on the integration branch, so the active Pixi V1 editor and legacy Platformer editor no longer present direct game-editing controls. S3 has landed, so the active editor now feels intentionally chat-first, with a clearer workspace, named example prompts, a conversation log empty state, and browser-checked responsive layout. S4 has landed, so protected hub pages are more scannable and polished. S5 has landed, so auth and onboarding feel like a cohesive branded entry flow. S6 has landed, so admin review surfaces are easier to triage with summary metrics, explicit safety status badges, clearer review actions, and a more structured detail timeline. S7 has landed, so `docs/product/working-features.md` now describes the combined post-merge behavior and the integration branch has completed combined validation.

## Context and Orientation

This repository is a Next.js App Router application using React, TypeScript, Tailwind v4, shadcn-style UI components, Supabase, Vitest, and Playwright. Node is pinned to `25.0.0`.

The protected app route group lives under `app/(app)`. The shared protected header is `components/AppShellHeader.tsx`. The account hub is `app/(app)/my-account/page.tsx`; the game library is `app/(app)/my-games/page.tsx`; the editor route is `app/(app)/games/[id]/page.tsx`.

The editor route loads an owned project, determines whether it is a Pixi V1 project or a legacy Platformer project, opens an editor session through `EditorSessionProvider`, and renders one of two editor components. New projects currently use the Pixi V1 path. Legacy Platformer code remains for existing or seeded Platformer rows.

The Pixi V1 editor is `components/game-engine/GameEditor.tsx`. It renders a Pixi preview through `components/game-engine/GameCanvas.tsx`, a Chatty panel through `components/game-engine/PixiChattyPanel.tsx`, and chat-first scene summary chrome without direct game-content controls. Pixi game documents are saved through versioned `game_documents` / `game_document_versions`; Chatty sends prompts to `sendPixiChattyMessage` in `app/(app)/games/[id]/actions.ts`, which uses structured operations and saves accepted document versions.

The legacy Platformer editor is `components/platformer/PlatformerEditor.tsx`. It renders a preview through `components/platformer/PlatformerPreview.tsx` and Chatty through `components/Chatty.tsx`, with no visible manual tuning controls. Platformer Chatty and image paths live in `app/(app)/games/[id]/legacyPlatformerActions.ts`.

Chatty means the in-app AI assistant. It must remain bounded: prompts pass through consent and safety checks, model outputs become structured operations, operations are validated, and accepted changes are persisted through existing server-side paths. Chatty must not write code, patch Pixi runtime files, bypass validation, or bypass logging.

Manual game controls means visible form controls or buttons that directly edit saved game content or editable document/config state. Examples currently in scope for removal are `Scene name`, `World background`, `Player`, `Player color`, `Player speed`, `Player jump height`, `Level 1 name`, `Character color`, and manual game `Save` buttons. The project title rename control is not a manual game control under this plan.

## Plan of Work

Slice S1 starts with the Pixi V1 editor because it is the active path for newly created projects. Write a failing component or Playwright test asserting that the Pixi editor does not expose direct game-edit labels and still exposes Chatty and Play. Then remove the inspector input controls, direct `applyGameDocumentOperation` calls from visible inputs, manual-operation logging from the component, and the manual Save UI. Keep the preview, Play button, session gating, Chatty panel, and Chatty document-change callback. Update affected Pixi E2E tests so they verify Chatty changes via preview host attributes or persisted document state, not manual input values.

Slice S2 applies the same product contract to the legacy Platformer editor. Write a failing component or Playwright test asserting no `Manual tuning`, `Level 1 name`, `Character color`, or manual game `Save` controls are visible. Remove those controls and their local dirty-state behavior while keeping preview, play mode, Chatty, image approval, and session logging. Update affected legacy tests so they use Chatty-driven changes or negative assertions.

Slice S3 makes the editor feel intentionally chat-first rather than merely missing a side panel. Refine the editor layout, Chatty transcript, prompt entry, suggestion chips, image preview dialog, pending states, and empty states. Use lucide icons where commands benefit from icons. Keep the surface dense and useful, not marketing-like. Do not put cards inside cards, do not use decorative orbs/blobs, and keep text from overlapping at mobile and desktop widths.

Slice S4 improves protected app chrome and project navigation. Polish the header, account hub, my-games list, cards, empty states, and loading skeletons. Keep the design utilitarian and scannable. This slice should make repeated app use feel cleaner without changing auth, project ownership, or creation semantics.

Slice S5 improves public entry surfaces. Polish signup, login, and onboarding while honoring `docs/development/brand.md`: rocket logo sizing, wordmark use, DM Sans and Bricolage Grotesque, brand color contrast, and restrained page layouts. Preserve all auth and consent behavior.

Slice S6 improves admin review surfaces. Make `/admin` and `/admin/sessions/[id]` easier to scan with better hierarchy, status treatment, responsive table handling, and empty/error states. Preserve the admin allowlist, service-role server-only boundary, and read-only behavior.

Slice S7 validates the combined branch, updates `docs/product/working-features.md`, updates this ExecPlan with outcomes, and fixes small integration issues discovered during full visual QA. This slice should include Browser visual checks at desktop and mobile widths for the core surfaces.

Before changing any Next.js route, API, convention, or file structure, the implementing agent must read the relevant guide under `node_modules/next/dist/docs/` as required by `AGENTS.md`. The current plan does not require route restructuring, but route page components are still App Router code and should be handled conservatively.

## Concrete Steps

Work from `C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app`.

For each implementation slice:

1. Ensure the integration branch is current:

   git switch feat/chat-only-editor-polish
   git fetch origin
   git status --short --branch

2. Create a slice branch from the integration branch:

   git switch -c feat/<slice-slug>

3. State the slice TDD plan in chat before code changes. Use the fields from `AGENTS.md`.

4. Write the first failing test, run the targeted command, and capture the red output.

5. Implement the minimum code for green, run the targeted command again, and capture the green output.

6. Run required verification for the slice:

   npm test
   npm run lint
   npx tsc --noEmit

7. For slices with Playwright coverage, run the named specs. Playwright may start the dev server through the existing config, or the agent may start `npm run dev -- -p <slice-port>` when needed.

8. For non-documentation slices, run the local Codex review loop before staging or committing:

   git diff HEAD --stat
   git diff HEAD --check
   git diff HEAD
   git diff feat/chat-only-editor-polish...HEAD --stat
   git diff feat/chat-only-editor-polish...HEAD

9. Triage every review finding, fix blocking-correct findings, rerun affected tests, and repeat review if code changes after review.

10. Commit using Conventional Commits, push the slice branch, open a PR targeting `feat/chat-only-editor-polish`, wait for checks and GitHub reviewer automation, address comments, then squash-merge into `feat/chat-only-editor-polish` when gates pass.

11. After the slice PR merges, update local `feat/chat-only-editor-polish` and update this ExecPlan's `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` sections as needed.

## Validation and Acceptance

The initiative is accepted when all of the following are true on `feat/chat-only-editor-polish`:

- New Pixi projects open an editor that shows preview, play mode, and Chatty, but no direct game-content controls such as scene/player inputs or manual game Save.
- Legacy Platformer projects, if reachable, show preview, play mode, and Chatty, but no direct Platformer tuning controls or manual game Save.
- Chatty can still make supported Pixi changes such as "Make the character faster", "Make the character jump higher", "Add a treasure chest with a gem", "Add a night forest", and approved generated image additions.
- Chatty-driven edits still persist and reload through the versioned document path.
- Safety, consent, pseudonymization, session, and encrypted safety logging behavior is unchanged or strengthened.
- Project rename still works as project metadata.
- Full-screen play mode still hides editor chrome, returns to edit mode, preserves Chatty draft text, and logs play start/end events.
- Signup, login, onboarding, my-account, my-games, editor, image dialog, and admin pages look polished at desktop and mobile widths, with no incoherent text overlap.
- `docs/product/working-features.md` describes the post-merge chat-only editor and polished app surfaces.
- Required verification passes:

       npm test
       npm run lint
       npx tsc --noEmit
       npx playwright test <affected specs>

Use the lowest meaningful test level per `docs/development/tdd-rules.md`. Most visible editor and design changes are Zone 3 UI work and should use Playwright E2E for golden paths plus targeted component tests for regressions. Pure helper changes remain Zone 1 Vitest. Do not weaken assertions to make the chat-only requirement easier to pass.

## Idempotence and Recovery

The plan is safe to resume from the integration branch. If a slice branch becomes stale, update `feat/chat-only-editor-polish` from its remote, then recreate or rebase the slice branch only with non-destructive Git commands. Do not run `git reset --hard`, force-push, discard uncommitted work, push to `main`, or merge the integration branch into `main` without Tony's fresh explicit approval.

If unrelated dirty files appear, do not revert them. If they do not overlap the slice ownership, leave them alone. If they overlap and make authorship unclear, stop and report the exact files.

If a Playwright or Supabase-backed test fails for a reason unrelated to the slice, rerun once and inspect enough to classify the failure. If it still appears unrelated and cannot be isolated without changing scope, stop and document the blocker in this plan.

## Artifacts and Notes

Initial audit commands and findings:

    rg -n "saveGameDocument\(|logV1ManualOperationEvent|savePlatformerConfig\(|Manual tuning|Scene inspector|Player speed|Player jump height|pixi-editor-controls" app components lib tests

Relevant current files:

    components/game-engine/GameEditor.tsx
    components/game-engine/PixiChattyPanel.tsx
    components/platformer/PlatformerEditor.tsx
    components/Chatty.tsx
    app/(app)/games/[id]/page.tsx
    app/(app)/games/[id]/actions.ts
    app/(app)/games/[id]/legacyPlatformerActions.ts
    docs/product/working-features.md

Tests known to need updates because they currently depend on manual controls:

    components/game-engine/GameEditor.test.tsx
    components/platformer/PlatformerEditor.test.tsx
    tests/e2e/pixi-editor-controls.spec.ts
    tests/e2e/pixi-editor-save.spec.ts
    tests/e2e/pixi-chatty-structured-edit.spec.ts
    tests/e2e/pixi-full-screen-play-mode.spec.ts
    tests/e2e/pixi-chatty-image-accept.spec.ts
    tests/e2e/pixi-chatty-night-forest.spec.ts
    tests/e2e/editor-config.spec.ts
    tests/e2e/g6-polish.spec.ts
    tests/e2e/chatty-pending-state.spec.ts

## Interfaces and Dependencies

No new runtime dependency is approved by this plan. Use existing React, Next.js, Tailwind, shadcn-style components, lucide-react icons, Sonner, Pixi, Vitest, and Playwright. If an implementation slice discovers that a new package is required, update this plan's Decision Log before installing and follow the dependency documentation expectations in the repository workflow.

The Chatty interfaces must remain structured and bounded. Pixi Chatty calls go through `sendPixiChattyMessage`, `generatePixiChattyImagePreview`, `acceptPixiChattyImagePreview`, and `rejectPixiChattyImagePreview` in `app/(app)/games/[id]/actions.ts`. Legacy Platformer Chatty calls go through `sendChattyMessage`, `generateChattyImagePreview`, `acceptChattyImagePreview`, and `rejectChattyImagePreview` in `app/(app)/games/[id]/legacyPlatformerActions.ts`.

The editor components may keep local React state for displaying the latest document/config returned by Chatty, but visible user controls must not directly author game content. Chatty callbacks such as `onDocumentChange` and `onConfigChange` are the intended state-update path for game changes.

Revision note, 2026-05-17 / Codex: Initial plan created from Tony's request to remove the manual game editor pane, make Chatty the only game-change interface, improve visual design and UX polish, and merge all slices into a new feature branch instead of `main`.
