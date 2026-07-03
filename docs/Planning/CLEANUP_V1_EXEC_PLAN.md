# Cleanup V1: Play Space, Game Deletion, Navigation, and Chatty Copy

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds. This document follows `docs/development/PLANS.md`.

## Purpose / Big Picture

This cleanup initiative removes small but visible sources of friction in Future Maker Studio. After this work, full-screen play mode will use the screen instead of leaving most of it black, parents will be able to delete games from `/my-games`, adult-account pages will avoid a misleading direct `My Games` header link, and the editor will stop repeating the same Chatty guidance in adjacent panels.

The work uses a long-running integration branch named `feat/cleanup-v1`. Each cleanup issue is delivered as its own slice branch and pull request into `feat/cleanup-v1`. When every slice has merged, open a final pull request from `feat/cleanup-v1` to `main`, complete checks and the GitHub reviewer loop, and leave that final pull request unmerged for Tony's final review.

## Progress

- [x] (2026-07-03 00:00 EDT) Tony approved the cleanup scope: full-screen play viewport sizing, delete games from `/my-games`, adult account navigation cleanup, and redundant Chatty messaging removal.
- [x] (2026-07-03 00:00 EDT) Open GitHub issues were checked; the repository had no open issues to include.
- [x] (2026-07-03 00:00 EDT) Excluded editor-mode playability and generated asset rights/licensing from this cleanup branch.
- [x] (2026-07-03 00:00 EDT) Created `feat/cleanup-v1` from the latest fetched `origin/main` and prepared this ExecPlan as the first branch commit.
- [x] (2026-07-03 00:00 EDT) Completed S1 implementation locally: red tests proved play mode stayed capped at natural size, then green tests verified play mode scales to the overlay.
- [x] (2026-07-03 00:00 EDT) Completed S2 implementation locally: red tests proved the delete helper and card control were missing, then green tests verified active-child deletion, another-child rejection, V1 document cascade cleanup, and the confirmed `/my-games` delete flow.
- [x] (2026-07-03 00:00 EDT) Completed S3 implementation locally: red E2E proved the primary `My Games` nav appeared on `/my-account`, then green E2E verified the nav link is hidden there while the child card `Play` link and `/my-games` primary nav remain.
- [x] (2026-07-03 00:00 EDT) Completed S4 implementation locally: red component coverage proved the redundant Chatty mini-header rendered, then green coverage verified the panel keeps the empty-state guidance without the repeated adjacent header copy.
- [x] (2026-07-03 10:25 EDT) Merged S1, S2, S3, and S4 slice PRs into `feat/cleanup-v1` after local review, GitHub reviewer polling, and clean reviewer results.
- [x] (2026-07-03 10:27 EDT) Opened final PR #208 from `feat/cleanup-v1` to `main`.
- [x] (2026-07-03 10:50 EDT) Addressed final PR #208 reviewer findings by making project storage cleanup best-effort after database deletion and trapping keyboard focus inside the delete confirmation dialog.
- [x] (2026-07-03 11:10 EDT) Addressed the next final PR #208 reviewer finding by changing `sessions.project_id` to `ON DELETE SET NULL`, preserving session rows and event timelines when a game is deleted.
- [ ] Complete the GitHub review loop on final PR #208 and leave it unmerged.

## Parallelization Plan

This initiative will run serially. The slices are small, but they touch shared UI areas, shared Playwright suites, and `docs/product/working-features.md`, which is a shared-risk file under `docs/development/workflow.md`. Serial execution avoids unnecessary merge conflicts and keeps each issue as one focused PR.

Slice S1: Full-screen play viewport sizing.
Status: serial.
Depends on: the integration branch setup.
Parallel with: none.
Target base and PR base: `feat/cleanup-v1`.
Owns: `components/game-engine/GameCanvas.tsx`, `components/game-engine/GameCanvas.test.tsx`, `components/game-engine/GameEditor.tsx`, `components/game-engine/GameEditor.test.tsx`, `tests/e2e/pixi-full-screen-play-mode.spec.ts`, and the relevant section of `docs/product/working-features.md`.
Avoids: `/my-games` delete flow, app shell navigation, Chatty copy changes, Supabase migrations, generated DB types, dependency files.
Shared-risk locks: `docs/product/working-features.md`.
Local dev-server port: Playwright may use the configured test web server; if starting manually, use `npm run dev -- -p 3001`.
Validation commands: `npx vitest run components/game-engine/GameCanvas.test.tsx components/game-engine/GameEditor.test.tsx`, `npx playwright test tests/e2e/pixi-full-screen-play-mode.spec.ts`, `npm run lint`, `npx tsc --noEmit`, and `npm test` when local Supabase is available.
Working features update: update in this slice because it changes user-visible play behavior.

Slice S2: Delete games from `/my-games`.
Status: serial.
Depends on: S1 merged into `feat/cleanup-v1`.
Parallel with: none.
Target base and PR base: `feat/cleanup-v1`.
Owns: `lib/projects/deleteProject.ts`, `lib/projects/deleteProject.test.ts`, `app/(app)/my-games/actions.ts`, `app/(app)/my-games/actions.test.ts`, `app/(app)/my-games/page.tsx`, a new client component under `app/(app)/my-games/` if needed, `tests/e2e/my-games.spec.ts`, and the relevant section of `docs/product/working-features.md`.
Avoids: full-screen play implementation, app shell navigation, Chatty copy, unrelated project creation logic, Supabase migrations unless tests prove a missing database constraint.
Shared-risk locks: project deletion behavior and `docs/product/working-features.md`.
Local dev-server port: Playwright may use the configured test web server; if starting manually, use `npm run dev -- -p 3001`.
Validation commands: `npx vitest run lib/projects/deleteProject.test.ts app/(app)/my-games/actions.test.ts`, `npx playwright test tests/e2e/my-games.spec.ts`, `npm run lint`, `npx tsc --noEmit`, and `npm test` when local Supabase is available.
Working features update: update in this slice because it changes user-visible My Games behavior.

Slice S3: Adult account navigation cleanup.
Status: serial.
Depends on: S2 merged into `feat/cleanup-v1`.
Parallel with: none.
Target base and PR base: `feat/cleanup-v1`.
Owns: `components/AppShellHeader.tsx`, a small client navigation component if needed, `tests/e2e/app-shell.spec.ts`, and the relevant section of `docs/product/working-features.md`.
Avoids: User menu sign-out behavior, child profile Play buttons, `/my-games` page internals, full-screen play, Chatty copy.
Shared-risk locks: global app shell navigation and `docs/product/working-features.md`.
Local dev-server port: Playwright may use the configured test web server; if starting manually, use `npm run dev -- -p 3001`.
Validation commands: `npx playwright test tests/e2e/app-shell.spec.ts tests/e2e/my-account.spec.ts`, `npm run lint`, `npx tsc --noEmit`, and `npm test` when local Supabase is available.
Working features update: update in this slice because it changes user-visible navigation.

Slice S4: Remove redundant Chatty messaging.
Status: serial.
Depends on: S3 merged into `feat/cleanup-v1`.
Parallel with: none.
Target base and PR base: `feat/cleanup-v1`.
Owns: `components/game-engine/PixiChattyPanel.tsx`, `components/game-engine/PixiChattyPanel.test.tsx`, optionally `tests/e2e/pixi-editor-shell.spec.ts` if E2E copy assertions need updating, and the relevant section of `docs/product/working-features.md`.
Avoids: Chatty model routing, server actions, image generation behavior, validation feedback content, full-screen play, `/my-games`, app shell navigation.
Shared-risk locks: V1 Chatty panel UI and `docs/product/working-features.md`.
Local dev-server port: Playwright may use the configured test web server; if starting manually, use `npm run dev -- -p 3001`.
Validation commands: `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`, `npx playwright test tests/e2e/pixi-editor-shell.spec.ts` if changed, `npm run lint`, `npx tsc --noEmit`, and `npm test` when local Supabase is available.
Working features update: update in this slice because it changes user-visible editor copy.

Final integration step: after S1 through S4 are merged into `feat/cleanup-v1`, open a pull request from `feat/cleanup-v1` to `main`. Run `npm test`, `npm run lint`, and `npx tsc --noEmit` locally when possible. Wait for GitHub checks and the GitHub PR code reviewer according to `docs/development/workflow.md`. Resolve or respond to findings. Leave the final PR open and unmerged until Tony explicitly approves the merge to `main`.

## Surprises & Discoveries

- Observation: GitHub currently reports no open issues for `Tony-Passavanti/future-maker-app`.
  Evidence: `gh issue list --state open --limit 100 --json ...` returned `[]`, and `gh search issues --repo Tony-Passavanti/future-maker-app --state open ...` also returned `[]`.
- Observation: The likely full-screen sizing bug is in two places: `GameEditor.tsx` constrains the play wrapper to `max-w-[calc((100vh-2rem)*16/9)]`, and `GameCanvas.tsx` clamps play-mode scale to at most `1`.
  Evidence: the code currently computes play scale with `Math.min(1, playViewport.width / viewport.width, playViewport.height / viewport.height)`.
- Observation: Project deletion can use the existing hard-delete cascade rather than adding a migration up front.
  Evidence: `game_documents.project_id`, `project_components.project_id`, `project_snapshots.project_id`, `sessions.project_id`, and `image_generation_requests.project_id` reference `projects(id)` with `on delete cascade`; AI/event detail project references use `on delete set null` where applicable.
- Observation: Project writes intentionally go through server routes/actions, not authenticated client RLS policies.
  Evidence: `supabase/migrations/20260418000004_rls_policies.sql` says “Project writes go through server API routes” and creates only a `projects_owner_select` policy for authenticated users.

- Observation: Storage cleanup must not be able to corrupt a still-visible game.
  Evidence: final PR #208 reviewer noted that deleting storage before the project row could leave a visible project with missing assets if a later cleanup or database delete failed.
- Observation: The custom delete confirmation dialog needs explicit focus handling.
  Evidence: final PR #208 reviewer noted that `aria-modal="true"` was set without moving focus into the dialog or trapping Tab/Shift+Tab inside it.
- Observation: Deleting a game should not erase admin-visible session history.
  Evidence: final PR #208 reviewer noted that `sessions.project_id` cascaded on project delete, which removed session rows and detached event timelines from the admin dashboard.

## Decision Log

- Decision: Use `feat/cleanup-v1` as the long-running integration branch.
  Rationale: Tony asked for all cleanup slices to merge into one feature branch before a final PR against `main`.
  Date/Author: 2026-07-03 / Codex.
- Decision: Run the slices serially rather than in parallel.
  Rationale: The slices are small, share Playwright suites, and each likely updates `docs/product/working-features.md`; serial execution reduces merge conflicts and keeps the review loop clear.
  Date/Author: 2026-07-03 / Codex.
- Decision: Treat game deletion as a confirmed hard delete scoped by the active child's resolved pseudonym.
  Rationale: The schema already models deletion cascades for project-owned rows, and there is no `projects.deleted_at` column. A hard delete removes the game from `/my-games` and avoids a migration unless tests uncover a real gap.
  Date/Author: 2026-07-03 / Codex.
- Decision: Hide the primary header `My Games` nav on `/my-account`, but keep the child card `Play` link.
  Rationale: The cleanup issue is the adult account header link being misleading; the card-level Play link is the intentional transition into the active child's game library.
  Date/Author: 2026-07-03 / Codex.

## Outcomes & Retrospective

All four planned cleanup slices have merged into `feat/cleanup-v1`. Full-screen Pixi play mode now scales to the available overlay size, `/my-games` has a confirmed project delete flow scoped to the active child, `/my-account` hides the primary `My Games` header link while preserving the child card `Play` action, and the V1 Chatty rail no longer repeats a second adjacent Chatty guidance header. The main implementation lesson was that the small cleanup issues still benefited from one-slice PR boundaries because each change touched shared UI or shared product documentation.

## Context and Orientation

This repository is a Next.js 16.2 app with an App Router route group at `app/(app)`. The shared protected shell is `app/(app)/layout.tsx`, which renders `components/AppShellHeader.tsx`. The `My Games` page is `app/(app)/my-games/page.tsx`; it lists rows from `projects` through the authenticated Supabase client, relying on the `projects_owner_select` row-level security policy to show only the active child's projects. Writes that need to mutate `projects` use server-side actions and the service-role Supabase client after resolving the active child's pseudonym with `lib/projects/resolveActivePseudonym.ts`.

The Pixi V1 editor is rendered by `components/game-engine/GameEditor.tsx`. In edit mode it shows `GameCanvas` plus an aside containing `PixiChattyPanel`, version history, and scene contents. In full-screen play mode, `GameEditor` hides editor chrome and renders a fixed overlay with a `Back to editor` button and a play-mode `GameCanvas`. `GameCanvas` mounts `lib/game-engine/GameRenderer` and scales the canvas host to fit the selected camera viewport.

Chatty is the kid-facing game-editing assistant. `components/game-engine/PixiChattyPanel.tsx` owns the V1 Chatty conversation UI, prompt examples, textarea, generated-image dialog, validation feedback, and repair actions. The current editor also wraps this panel in an outer “Change with Chatty” section, which creates duplicated guidance.

## Plan of Work

First, create `feat/cleanup-v1` from `origin/main` and commit this ExecPlan. This commit is documentation-only and may use self-review.

For S1, write a failing Playwright assertion that full-screen play mode uses the available viewport, then adjust `GameEditor.tsx` and `GameCanvas.tsx` so play mode can scale above the natural camera size while preserving aspect ratio. Add or update a component test proving `GameCanvas` scales above `1` when the play viewport is larger than the camera viewport.

For S2, write failing tests for project deletion. Add `lib/projects/deleteProject.ts` with a `deleteProjectForUser` function that resolves the active pseudonym and deletes only a project matching both `id` and `pseudonym_id`. Expose a server action from `app/(app)/my-games/actions.ts`, then add a small client component to show a delete affordance on each game card with an accessible confirmation dialog. Revalidate `/my-games` after a successful delete.

For S3, write a failing app-shell E2E test that confirms `/my-account` does not show the primary `My Games` nav link while `/my-games` does. Extract the route-aware primary navigation into a small client component using `usePathname` from `next/navigation` if needed. Keep the brand link and the child card Play link unchanged.

For S4, write a failing component test that the duplicated Chatty guidance is gone. Remove the inner `Chatty` heading and “Describe one change...” paragraph from `PixiChattyPanel`, keeping the outer “Change with Chatty” wrapper and the empty conversation instructions.

Each non-documentation slice follows the repository Plan -> Red -> Green -> Review loop. Before committing, run a local code-review subagent against the uncommitted diff. After pushing each slice branch, open a PR to `feat/cleanup-v1`, wait for checks and the GitHub code reviewer, resolve or respond to findings, and squash-merge the slice PR into `feat/cleanup-v1` when the review loop is clear. Do not merge the final `feat/cleanup-v1` to `main`.

## Concrete Steps

Work from the repository root:

    C:\Users\Tony Passavanti\.codex\worktrees\bc80\future-maker-app

Set up the integration branch:

    git fetch origin
    git switch -c feat/cleanup-v1 origin/main
    git push -u origin feat/cleanup-v1

For each slice:

    git switch feat/cleanup-v1
    git pull --ff-only
    git switch -c fix/<slice-slug>
    # write the first failing test
    # run the targeted test and capture red output
    # implement the minimal fix
    # rerun targeted tests and verification
    # run local code review for non-doc changes
    git add <slice files>
    git commit -m "<type>: <subject>"
    git push -u origin fix/<slice-slug>
    gh pr create --base feat/cleanup-v1 --head fix/<slice-slug> --title "<title>" --body-file <prepared body>
    # wait for checks and reviewer automation
    # squash-merge into feat/cleanup-v1 only after the GitHub review loop is clear

After all slices merge:

    git switch feat/cleanup-v1
    git pull --ff-only
    gh pr create --base main --head feat/cleanup-v1 --title "Cleanup V1" --body-file <prepared body>
    # complete checks and reviewer loop
    # leave final PR unmerged

## Validation and Acceptance

S1 is accepted when, after clicking **Play** in a Pixi game, `pixi-full-screen-play-mode` fills the viewport and the `Playable Pixi game preview` uses the available overlay area. On a large desktop screen, the visible playfield should be much larger than the small centered example from Tony's screenshot. `Back to editor` and Escape must still exit play mode, preserve Chatty draft text, and log play start/end events.

S2 is accepted when `/my-games` shows a delete affordance on each project card, asks for confirmation, removes the deleted game from the list, and prevents one parent/child from deleting another child’s project. After deletion, attempting to open the deleted game by URL should not show the editor.

S3 is accepted when `/my-account` does not show a primary navigation link labeled `My Games`, while the child profile card still has its **Play** button and `/my-games` still has normal navigation.

S4 is accepted when the editor right rail no longer repeats the same Chatty instruction in adjacent sections. The user should see the outer “Change with Chatty” context, the conversation empty state, examples, and the message form without a second redundant Chatty mini-header.

Required commands for each slice are listed in the Parallelization Plan. At the end of the full initiative, run or attempt:

    npm test
    npm run lint
    npx tsc --noEmit

If local Supabase or Docker is unavailable, record the exact error and still run all non-Supabase targeted tests, lint, and typecheck.

## Idempotence and Recovery

All git work is additive and branch-based. If a slice branch needs follow-up work after GitHub review, commit the fix on the same slice branch, push again, and restart the reviewer wait window from the latest push. If a slice merge conflicts with `feat/cleanup-v1`, update the slice branch from `feat/cleanup-v1`, resolve only files owned by that slice, rerun validation, and push the updated branch.

Do not use destructive git commands such as `git reset --hard`, `git checkout -- <file>`, or force-push unless Tony gives a fresh explicit instruction. Do not push directly to `main`. Do not merge the final integration PR to `main`.

## Artifacts and Notes

Slice PRs:

- S1 full-screen play viewport: https://github.com/Tony-Passavanti/future-maker-app/pull/204
- S2 delete games from `/my-games`: https://github.com/Tony-Passavanti/future-maker-app/pull/205
- S3 adult account navigation cleanup: https://github.com/Tony-Passavanti/future-maker-app/pull/206
- S4 redundant Chatty messaging removal: https://github.com/Tony-Passavanti/future-maker-app/pull/207

The final implementation PRs include red and green test output in their PR bodies according to `.github/pull_request_template.md`. Each non-documentation slice received local pre-commit review and GitHub PR code reviewer polling before squash-merge into `feat/cleanup-v1`.

Revision note: on 2026-07-03, this plan was updated after S4 merged to record that the slice PRs landed, replace the stale retrospective placeholder, and add durable PR links before opening the final integration PR to `main`. After final PR #208 was opened, the progress list was split so the remaining work is only the final GitHub review loop and leaving the PR unmerged. After the final PR reviewer passes, this plan recorded reviewer-driven follow-up fixes for delete storage ordering, modal focus containment, and preserving admin session history when a game is deleted.
