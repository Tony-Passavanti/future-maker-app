# Arcade Game Creation and Editing V1

This ExecPlan is a living document. Keep `Progress`, `Surprises & Discoveries`,
`Decision Log`, and `Outcomes & Retrospective` current as work proceeds.

This plan follows `docs/development/PLANS.md`. Every implementation slice that
uses this plan must also follow `AGENTS.md`, `Todo.md`,
`docs/development/tdd-rules.md`, and `docs/development/workflow.md`.

## Purpose / Big Picture

The goal is to make Future Maker Studio feel strong at arcade-style game
creation from chat prompts alone. A child should be able to type a short idea
such as "make a rocket dodge asteroids and collect space gems," get a playable
arcade game, play it immediately, then keep changing it by asking Chatty for
edits such as "make it easier," "add more lives," "change the gems to
cupcakes," or "add a second level."

At completion, arcade creation should feel like a coherent product experience,
not a technical demo. The app should support a small family of reliable arcade
starter kits on the existing Pixi JSON engine: catch/avoid first,
dodge/collect survival second, safe soft-shooter waves third, and a smaller
maze/dot-collector path later. The work must preserve the current safety,
privacy, consent, pseudonymization, generated-asset approval, append-only event
logging, and versioned-document boundaries.

The user-visible proof is a demo path: sign in as a parent, choose the active
child, click New Game, type an arcade prompt, land in the game editor with a
playable arcade game, press Play, see score/lives/retry behavior, return to
edit mode, ask Chatty for arcade-specific changes, see the changed game saved
as a new version, and restore an older version if the child dislikes the edit.

## Current Status

Implementation status: Tony accepted this plan in chat on 2026-06-09. S1
through S11 have merged into the integration branch
`feat/arcade-game-creation-v1`. S12 is the final documentation and
release-readiness slice on `feat/arcade-s12-release-docs`.

Current relevant facts:

- `docs/Planning/starter-prompt-research/arcade-first-priority-audit.md`
  records the decision that arcade should be the first fully fleshed starter
  game family. Arcade is 389 of 1500 prompts, or 25.9 percent.
- `lib/starter-prompts/templateCatalog.ts` exposes catch/avoid,
  dodge/collect, soft-shooter, and maze/dot arcade starter templates as
  available.
- `lib/starter-prompts/capabilityRegistry.ts` marks the corresponding arcade
  loop capabilities as `supported_now`.
- `lib/starter-prompts/starterGeneration.ts` can create playable arcade
  documents for supported catch/avoid, dodge/collect, soft-shooter, and
  maze/dot prompt shapes, including age 5-7 forgiving defaults.
- Catch/avoid and dodge/collect generated starter documents use distinct
  default scene colors, player visuals, collectible visuals, and hazard visuals
  so visually different prompt families do not open as the same-looking game.
- `lib/game-engine/types.ts` has `arcade-loop` modes and entity components for
  falling objects, spawners, harmless projectiles, and maze patrol hazards.
- `lib/game-engine/runtime.ts`, `lib/game-engine/GameRenderer.ts`, and
  `components/game-engine/GameCanvas.tsx` support score, lives, timers, retry,
  projectile hits, patrol motion, and HUD rendering.
- `app/(app)/my-games/NewGameStarterModal.tsx` and
  `components/game-engine/PixiChattyPanel.tsx` now present arcade-aware
  creation feedback and edit suggestions instead of technical-first output.

## Progress

- [x] 2026-06-09 08:25 America/New_York: Read the required workflow docs,
  including `docs/development/PLANS.md`.
- [x] 2026-06-09 08:25 America/New_York: Created branch
  `docs/arcade-game-plan` for the docs-only planning work.
- [x] 2026-06-09 08:25 America/New_York: Confirmed the current code already
  supports a narrow Pixi catch/avoid arcade starter and runtime loop.
- [x] 2026-06-09 08:25 America/New_York: Added this initial ExecPlan.
- [x] 2026-06-09 23:17 America/New_York: Tony accepted the implementation
  plan in chat and asked to start S1.
- [x] 2026-06-09 23:17 America/New_York: Fetched updated `origin/main`,
  which advanced from `d7b6231` to `2e07278`.
- [x] 2026-06-09 23:17 America/New_York: Created integration branch
  `feat/arcade-game-creation-v1` from updated `origin/main`.
- [x] 2026-06-09 23:17 America/New_York: Installed dependencies with
  `npm ci` after the first red test attempt failed because `node_modules` was
  absent and `vitest/config` could not resolve.
- [x] 2026-06-09 23:17 America/New_York: Wrote S1 red tests for planned arcade
  templates, capabilities, and representative corpus fixtures.
- [x] 2026-06-09 23:17 America/New_York: Red output matched the expected
  missing contract metadata after dependency install: planned
  dodge/collect, soft-shooter, and maze/dot capabilities and fixtures were
  missing, and `pixi-top-down-adventure` was still categorized as an available
  arcade template.
- [x] 2026-06-09 23:17 America/New_York: Implemented S1 starter prompt
  contract metadata: planned arcade capabilities, planned templates,
  representative fixtures, and catch/avoid as the only available arcade
  template.
- [x] 2026-06-09 23:17 America/New_York: Green output for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts`:
  4 files passed, 46 tests passed.
- [x] 2026-06-09 23:17 America/New_York: Regression output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 26 tests passed.
- [x] 2026-06-09 23:20 America/New_York: After a type-only test assertion fix,
  green output for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 72 tests passed.
- [x] 2026-06-09 23:20 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-09 23:30 America/New_York: Local Codex review found that S1
  needed to move from the integration branch onto a slice branch and that the
  roadmap fixture contract still needed flappy/runner and physics-toy coverage.
- [x] 2026-06-09 23:30 America/New_York: Created slice branch
  `feat/arcade-s1-contract-roadmap` targeting
  `feat/arcade-game-creation-v1`.
- [x] 2026-06-09 23:34 America/New_York: Added planned flappy/runner and
  physics-toy arcade capabilities, templates, and corpus fixtures to complete
  the S1 roadmap contract.
- [x] 2026-06-09 23:34 America/New_York: Green output for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 72 tests passed.
- [x] 2026-06-09 23:34 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the review follow-up.
- [x] 2026-06-09 23:34 America/New_York: Full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 39 files and 390 tests passed before the
  19 environment-blocked suites failed at import.
- [x] 2026-06-09 23:44 America/New_York: Second local Codex review passed with
  no findings. Residual risks were limited to the local Supabase test
  environment blocker, the S12 working-features deferral, and the fact that S1
  only locks metadata and fixtures for future arcade runtime/editor slices.
- [x] 2026-06-10 00:02 America/New_York: PR #191 merged S1 into
  `feat/arcade-game-creation-v1` after the GitHub reviewer window completed
  with no comments, reviews, or reported checks.
- [x] 2026-06-10 07:09 America/New_York: Wrote the S2 red test
  `lib/starter-prompts/starterGeneration.test.ts` ->
  `creates catch/avoid arcade documents for common corpus phrasing variants`;
  red output showed the first broader cloud/raindrops/lightning prompt returned
  `needs_new_prompt` instead of `create`.
- [x] 2026-06-10 07:11 America/New_York: Implemented the S2 deterministic
  catch/avoid extractor for clear catch/get plus avoid phrasing while keeping
  broader movement, social, and unsupported genre terms out of the live arcade
  starter path.
- [x] 2026-06-10 07:12 America/New_York: Green output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 27 tests passed.
- [x] 2026-06-10 07:12 America/New_York: Green output for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 73 tests passed.
- [x] 2026-06-10 07:13 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed for S2.
- [x] 2026-06-10 07:13 America/New_York: Full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 39 files and 391 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-10 07:20 America/New_York: Local Codex review found that the
  generic collect/get plus avoid regex could steal Pac-Man-style dot/ghost
  prompts from the deferred maze/dot starter path.
- [x] 2026-06-10 07:21 America/New_York: Added a red regression test for
  Pac-Man and dot/pellet plus ghost shorthand; red output showed the prompt
  incorrectly returned `create`.
- [x] 2026-06-10 07:21 America/New_York: Added a targeted maze/dot shorthand
  guard so Pac-Man, dot/pellet, and ghost prompts remain out of the live
  catch/avoid starter.
- [x] 2026-06-10 07:21 America/New_York: Green output after the review fix for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 28 tests passed.
- [x] 2026-06-10 07:21 America/New_York: Green output after the review fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 74 tests passed.
- [x] 2026-06-10 07:22 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the review fix.
- [x] 2026-06-10 07:22 America/New_York: Full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 39 files and 392 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-10 07:29 America/New_York: Second local Codex review found that
  the generic actor regex still misparsed first-person collection prompts such
  as "make a game where I collect apples and avoid bombs" with `where i` as the
  player label.
- [x] 2026-06-10 07:30 America/New_York: Added a red regression case for
  first-person collect/avoid wording and actor-after-where collect/avoid
  wording; red output showed `where i` was incorrectly used as the player.
- [x] 2026-06-10 07:31 America/New_York: Added explicit first-person and
  actor-after-where collect/get/grab plus avoid extraction before the generic
  actor regex, plus a framing-label guard.
- [x] 2026-06-10 07:31 America/New_York: Green output after the second review
  fix for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1
  file passed, 28 tests passed.
- [x] 2026-06-10 07:31 America/New_York: Green output after the second review
  fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 74 tests passed.
- [x] 2026-06-10 07:32 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the second review
  fix.
- [x] 2026-06-10 07:32 America/New_York: Full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 39 files and 392 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-10 07:36 America/New_York: Third local Codex review found that
  movement and social modifiers such as "flying game" and "with friends" could
  still slip into live catch/avoid generation.
- [x] 2026-06-10 07:37 America/New_York: Added a red regression test for
  movement and social catch/avoid variants; red output showed "make a flying
  game where I collect stars and avoid rocks" incorrectly returned `create`.
- [x] 2026-06-10 07:38 America/New_York: Expanded the catch/avoid unsupported
  guard to include movement and social terms such as fly/flying,
  swim/swimming, drive/driving, friends, siblings, and teams.
- [x] 2026-06-10 07:38 America/New_York: Green output after the third review
  fix for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1
  file passed, 29 tests passed.
- [x] 2026-06-10 07:38 America/New_York: Green output after the third review
  fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 75 tests passed.
- [x] 2026-06-10 07:38 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the third review
  fix.
- [x] 2026-06-10 07:38 America/New_York: Full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 39 files and 393 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-10 07:44 America/New_York: Fourth local Codex review found that
  mixed collect/avoid plus shooting language could still enter the live
  catch/avoid starter, and first-person collect/avoid without `where` could
  still produce a bad player label.
- [x] 2026-06-10 07:45 America/New_York: Added red regressions for mixed
  collect/avoid plus shooting/firing prompts and for first-person collect/avoid
  wording without `where`.
- [x] 2026-06-10 07:46 America/New_York: Added no-`where` first-person
  collect/get/grab plus avoid extraction, rejected raw framing labels in the
  fallback seed builder, and expanded the unsupported guard for soft-shooter
  verbs such as shoot, fire, throw, projectile, laser, and weapon.
- [x] 2026-06-10 07:51 America/New_York: Green output after the fourth review
  fix for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1
  file passed, 29 tests passed.
- [x] 2026-06-10 07:51 America/New_York: Green output after the fourth review
  fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 75 tests passed.
- [x] 2026-06-10 07:51 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the fourth review
  fix.
- [x] 2026-06-10 07:51 America/New_York: Full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 39 files and 393 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-10 07:59 America/New_York: Final local Codex review found that
  deferred arcade shorthand and unsupported scope suffixes such as Galaga,
  flappy, runner, open world, shop, ads, and timer still entered live
  catch/avoid generation.
- [x] 2026-06-10 08:00 America/New_York: Added a red regression test for
  deferred arcade shorthand and scope add-ons; red output showed the Galaga
  shorthand prompt incorrectly returned `create`.
- [x] 2026-06-10 08:01 America/New_York: Expanded the unsupported catch/avoid
  guard to include deferred arcade family names and scope add-ons, including
  Galaga, flappy, runner, brick-breaker, breakout, claw machine, open world,
  shop, ads, paid purchases, and timer/time-limit language.
- [x] 2026-06-10 08:01 America/New_York: Green output after the deferred
  shorthand guard for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`:
  1 file passed, 30 tests passed.
- [x] 2026-06-10 08:01 America/New_York: Green output after the deferred
  shorthand guard for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 08:01 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the deferred
  shorthand guard.
- [x] 2026-06-10 08:01 America/New_York: Full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 39 files and 394 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-10 08:08 America/New_York: Follow-up local Codex review found
  additional deferred branded, school, social, and hyphenated time-limit
  prompts such as Mario, Minecraft, school/bullies, brother, and `time-limit`
  could still enter live catch/avoid generation.
- [x] 2026-06-10 08:09 America/New_York: Added red regressions for the
  additional branded, school, social, and hyphenated time-limit variants; red
  output showed the Mario prompt incorrectly returned `create`.
- [x] 2026-06-10 08:10 America/New_York: Expanded the unsupported catch/avoid
  guard to reject those remaining deferred terms while preserving the S2
  positive catch/avoid examples.
- [x] 2026-06-10 08:14 America/New_York: Green output after the follow-up guard
  expansion for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`:
  1 file passed, 30 tests passed.
- [x] 2026-06-10 08:14 America/New_York: Green output after the follow-up guard
  expansion for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 08:14 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the follow-up guard
  expansion.
- [x] 2026-06-10 08:15 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 08:24 America/New_York: Final local Codex review found that
  additional social/branded terms such as cousin, mom, dad, Zelda, and Stardew,
  plus trailing `with` / `while` clauses in extracted labels, could still enter
  live catch/avoid generation.
- [x] 2026-06-10 08:25 America/New_York: Added red regressions for the
  additional social/branded terms and trailing-clause labels; red output showed
  `make a game where i collect stars and avoid rocks with my cousin`
  incorrectly returned `create`.
- [x] 2026-06-10 08:26 America/New_York: Expanded the unsupported catch/avoid
  guard for the remaining social/branded terms and rejected extracted labels
  containing `with` or `while` trailing clauses.
- [x] 2026-06-10 08:26 America/New_York: Green output after the final guard fix
  for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 08:26 America/New_York: Green output after the final guard fix
  for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 08:27 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the final guard fix.
- [x] 2026-06-10 08:31 America/New_York: Post-fix local Codex review found
  trailing `and has/add levels` scope clauses could still be absorbed into the
  avoid label, and `catch X in a basket and avoid Y` still fell through to a
  fallback that treated `X in basket` as the collectible.
- [x] 2026-06-10 08:33 America/New_York: Added red regressions for the trailing
  level scope clauses and the `in a basket and avoid` container phrasing; red
  output showed `tacos in basket` as the collectible and a trailing
  `and has three levels` prompt incorrectly returned `create`.
- [x] 2026-06-10 08:34 America/New_York: Allowed `and avoid` in the
  first-person container extractor and rejected extracted catch/avoid labels
  containing trailing scope markers such as `and`, `has`, `add`, or `level`.
- [x] 2026-06-10 08:34 America/New_York: Green output after the post-fix review
  changes for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1
  file passed, 30 tests passed.
- [x] 2026-06-10 08:35 America/New_York: Green output after the post-fix review
  changes for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 08:35 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the post-fix review
  changes.
- [x] 2026-06-10 08:36 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 08:42 America/New_York: Final pre-commit local Codex review
  found that prefix scope clauses such as `with three levels` could still be
  skipped by the mid-prompt extractor, and `but not` actor phrasing was not yet
  supported outside the legacy exact basket prompt.
- [x] 2026-06-10 08:44 America/New_York: Added red regressions for prefix level
  scope wording and `where a cloud catches raindrops but not lightning`; red
  output showed the `but not` prompt returned `needs_new_prompt`, while the
  prefix level prompt incorrectly returned `create`.
- [x] 2026-06-10 08:45 America/New_York: Added whole-prompt level/scope guard
  detection and allowed `but not` across the generic catch/get/collect/grab
  catch/avoid extractors.
- [x] 2026-06-10 08:45 America/New_York: Green output after the prefix scope and
  `but not` fixes for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`:
  1 file passed, 30 tests passed.
- [x] 2026-06-10 08:46 America/New_York: Green output after the prefix scope and
  `but not` fixes for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 08:46 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the prefix scope and
  `but not` fixes.
- [x] 2026-06-10 08:46 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 08:53 America/New_York: Post-fix local Codex review found
  `move a <player> to catch <good> and avoid <bad>` still fell through to the
  direct catch/avoid fallback and lost the requested player, and `two player`
  / `2 player` social-scope prompts could still enter live catch/avoid
  generation.
- [x] 2026-06-10 08:54 America/New_York: Added red regressions for
  `move a rocket to catch stars and avoid comets`, `two player`, and `2 player`
  wording; red output showed the move prompt used `basket` instead of `rocket`
  and the `two player` prompt incorrectly returned `create`.
- [x] 2026-06-10 08:54 America/New_York: Allowed `and avoid` in the
  move-container extractor and rejected spelled or numeric multi-player
  social-scope phrases.
- [x] 2026-06-10 08:56 America/New_York: Added one more red regression for
  `multiple players` social-scope wording; red output showed it incorrectly
  returned `create`.
- [x] 2026-06-10 08:56 America/New_York: Expanded the same social-scope guard to
  reject `many`, `multiple`, and `several` player phrasing.
- [x] 2026-06-10 08:56 America/New_York: Green output after the social-scope and
  move-container fixes for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`:
  1 file passed, 30 tests passed.
- [x] 2026-06-10 08:57 America/New_York: Green output after the social-scope and
  move-container fixes for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 08:57 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the social-scope and
  move-container fixes.
- [x] 2026-06-10 08:58 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 09:03 America/New_York: Post-fix local Codex review found
  `multi player` / `multi-player` social-scope prompts could still enter live
  catch/avoid generation, and no-`where` actor-catches phrasing such as
  `a cloud catches raindrops and avoids lightning` was still a false negative.
- [x] 2026-06-10 09:05 America/New_York: Added red regressions for
  no-`where` actor-catches prompts and `multi player` / `multi-player`
  social-scope wording; red output showed the cloud prompt returned
  `needs_new_prompt` and the `multi player` prompt incorrectly returned
  `create`.
- [x] 2026-06-10 09:05 America/New_York: Added an anchored no-`where`
  actor-catches extractor for the accepted clear shape and expanded the
  social-scope guard to reject `multi[-\s]+player` phrasing.
- [x] 2026-06-10 09:05 America/New_York: Green output after the no-`where`
  actor-catches and `multi player` fixes for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 09:06 America/New_York: Green output after the no-`where`
  actor-catches and `multi player` fixes for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 09:06 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the no-`where`
  actor-catches and `multi player` fixes.
- [x] 2026-06-10 09:07 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 09:14 America/New_York: Post-fix local Codex review found
  timer/speedrun variants such as `before time runs out`, `before the clock
  runs out`, `against the clock`, `countdown`, and `speedrun` could still enter
  live catch/avoid generation.
- [x] 2026-06-10 09:15 America/New_York: Added red regressions for the timer,
  clock, countdown, and speedrun variants; red output showed `make a game where
  i collect stars and avoid rocks before time runs out` incorrectly returned
  `create`.
- [x] 2026-06-10 09:16 America/New_York: Expanded whole-prompt timer/speedrun
  guard detection and rejected extracted labels containing timer-style trailing
  clauses.
- [x] 2026-06-10 09:16 America/New_York: Green output after the timer/speedrun
  guard fix for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`:
  1 file passed, 30 tests passed.
- [x] 2026-06-10 09:16 America/New_York: Green output after the timer/speedrun
  guard fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 09:17 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the timer/speedrun
  guard fix.
- [x] 2026-06-10 09:18 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 09:22 America/New_York: Post-fix local Codex review found
  spaced/hyphenated speed-run and duration phrases such as `in one minute` or
  `in thirty seconds` could still enter live catch/avoid generation.
- [x] 2026-06-10 09:23 America/New_York: Added red regressions for
  `speed run`, `speed-run`, `in one minute`, `for two minutes`, and
  `in thirty seconds`; red output showed the `speed run` prompt incorrectly
  returned `create`.
- [x] 2026-06-10 09:24 America/New_York: Expanded timer/speedrun guard detection
  for spaced/hyphenated speed-run and minute/second duration phrases.
- [x] 2026-06-10 09:24 America/New_York: Green output after the duration
  timing-scope guard fix for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 09:24 America/New_York: Green output after the duration
  timing-scope guard fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 09:24 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the duration
  timing-scope guard fix.
- [x] 2026-06-10 09:25 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 09:32 America/New_York: Post-fix local Codex review found
  trailing difficulty and location clauses such as `that gets faster`,
  `that speed up`, and `in space` could still be absorbed into avoid labels.
- [x] 2026-06-10 09:33 America/New_York: Added red regressions for trailing
  difficulty and location clauses; red output showed `make a game where i
  collect stars and avoid rocks that gets faster` incorrectly returned
  `create`.
- [x] 2026-06-10 09:33 America/New_York: Expanded the extracted-label clause
  guard to reject trailing difficulty and location terms instead of preserving
  them as collectible or hazard names.
- [x] 2026-06-10 09:33 America/New_York: Green output after the trailing-clause
  guard fix for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`:
  1 file passed, 30 tests passed.
- [x] 2026-06-10 09:34 America/New_York: Green output after the trailing-clause
  guard fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 09:34 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the trailing-clause
  guard fix.
- [x] 2026-06-10 09:35 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 09:40 America/New_York: Post-fix local Codex review found
  platform/side-scroller variants and additive `plus bosses` scope could still
  enter live catch/avoid generation, while `must avoid` catch phrasing was still
  a false negative.
- [x] 2026-06-10 09:42 America/New_York: Added red regressions for side-scroller,
  platform game, `plus bosses`, and `must avoid` catch/container phrasing; red
  output showed the `must avoid` prompt returned `needs_new_prompt`, while
  side-scroller and `plus bosses` prompts incorrectly returned `create`.
- [x] 2026-06-10 09:43 America/New_York: Added optional `must` support to
  catch-based extractors and expanded unsupported guards for platform,
  side-scroller, plural bosses, and additive `plus` clauses.
- [x] 2026-06-10 09:43 America/New_York: Green output after the platform/additive
  scope and `must avoid` fixes for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 09:44 America/New_York: Green output after the platform/additive
  scope and `must avoid` fixes for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 09:44 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the
  platform/additive scope and `must avoid` fixes.
- [x] 2026-06-10 09:45 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 09:51 America/New_York: Post-fix local Codex review found
  `co op` / `coop` social-scope spellings could still enter live catch/avoid
  generation, and the corpus-clear UFO prompt `abducts cows for points but must
  avoid farmer spotlights` was still a false negative.
- [x] 2026-06-10 09:53 America/New_York: Added red regressions for `co op`,
  `coop`, and the UFO/cows/spotlights corpus prompt; red output showed the UFO
  prompt returned `needs_new_prompt` and the `co op` prompt incorrectly returned
  `create`.
- [x] 2026-06-10 09:53 America/New_York: Added a narrow UFO abduct-for-points
  catch/avoid extractor and expanded the co-op social-scope guard to
  `co[-\s]?op`.
- [x] 2026-06-10 09:53 America/New_York: Green output after the co-op and UFO
  fixes for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1
  file passed, 30 tests passed.
- [x] 2026-06-10 09:54 America/New_York: Green output after the co-op and UFO
  fixes for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 09:54 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the co-op and UFO
  fixes.
- [x] 2026-06-10 09:55 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 10:01 America/New_York: Post-fix local Codex review found
  `cooperative` social-scope wording and trailing `together` clauses could still
  enter live catch/avoid generation.
- [x] 2026-06-10 10:02 America/New_York: Added red regressions for
  `cooperative` and trailing `together` social-scope wording; red output showed
  the `cooperative` prompt incorrectly returned `create`.
- [x] 2026-06-10 10:02 America/New_York: Expanded unsupported guards for
  `cooperative` and extracted labels containing `together`.
- [x] 2026-06-10 10:02 America/New_York: Green output after the cooperative /
  together social-scope guard fix for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 10:03 America/New_York: Green output after the cooperative /
  together social-scope guard fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 10:03 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the cooperative /
  together social-scope guard fix.
- [x] 2026-06-10 10:04 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 10:09 America/New_York: Post-fix local Codex review found
  cooperative adverb wording and counted participant phrases such as
  `for two people` could still enter live catch/avoid generation, while
  possessive container phrasing such as `in my basket` was still a false
  negative.
- [x] 2026-06-10 10:10 America/New_York: Added red regressions for
  `cooperatively`, `for two people`, `for two kids`, and `in my basket`; red
  output showed the `in my basket` prompt returned `needs_new_prompt` and the
  cooperative prompt incorrectly returned `create`.
- [x] 2026-06-10 10:11 America/New_York: Allowed possessive `my` / `your`
  container determiners and expanded social-scope guards for cooperative
  adverbs and counted people/kids/children phrases.
- [x] 2026-06-10 10:11 America/New_York: Green output after the cooperative
  adverb / counted participant / possessive container fixes for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 10:12 America/New_York: Green output after the cooperative
  adverb / counted participant / possessive container fixes for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 10:12 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the cooperative
  adverb / counted participant / possessive container fixes.
- [x] 2026-06-10 10:13 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 10:18 America/New_York: Post-fix local Codex review found
  counted participant social-scope wording such as `two person`, `two-kid`, and
  `3 children` could still enter live catch/avoid generation when used as a
  game prefix.
- [x] 2026-06-10 10:20 America/New_York: Added red regressions for prefix /
  hyphenated counted participant wording; red output showed `make a two person
  game where i collect stars and avoid rocks` incorrectly returned `create`.
- [x] 2026-06-10 10:20 America/New_York: Expanded the counted participant guard
  for `person`, `people`, `kid`, and `children` prefix forms.
- [x] 2026-06-10 10:20 America/New_York: Green output after the counted
  participant prefix guard fix for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 10:21 America/New_York: Green output after the counted
  participant prefix guard fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 10:21 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the counted
  participant prefix guard fix.
- [x] 2026-06-10 10:21 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 10:27 America/New_York: Post-fix local Codex review found the
  extracted-label `space` guard caused false negatives for valid labels such as
  `space gems`, and duration scope detection still missed broader spelled
  number phrases such as `in twenty seconds`.
- [x] 2026-06-10 10:28 America/New_York: Added red regressions for
  `space gems` and `in twenty seconds`; red output showed the space-gems prompt
  returned `needs_new_prompt`, while the twenty-seconds prompt incorrectly
  returned `create`.
- [x] 2026-06-10 10:29 America/New_York: Narrowed the `space` label guard to
  avoid blocking valid object labels and expanded minute/second duration guards
  to more spelled-number phrases.
- [x] 2026-06-10 10:29 America/New_York: Green output after the space-label and
  duration-number fixes for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 10:29 America/New_York: Green output after the space-label and
  duration-number fixes for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 10:30 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the space-label and
  duration-number fixes.
- [x] 2026-06-10 10:30 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 10:35 America/New_York: Post-fix local Codex review found
  natural duration wording such as `for a minute` and compound spelled numbers
  such as `in twenty five seconds` could still enter live catch/avoid
  generation when phrased before the catch/avoid clause.
- [x] 2026-06-10 10:37 America/New_York: Added regressions for suffix and prefix
  natural duration wording; suffix forms were already covered by the label
  guard, and the prefix red output showed `make a game for a minute where i
  collect stars and avoid rocks` incorrectly returned `create`.
- [x] 2026-06-10 10:38 America/New_York: Expanded the whole-prompt duration guard
  to cover `a` / `an` duration phrases and up to two spelled or numeric number
  tokens before minute/second units.
- [x] 2026-06-10 10:38 America/New_York: Green output after the natural-duration
  guard fix for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`:
  1 file passed, 30 tests passed.
- [x] 2026-06-10 10:38 America/New_York: Green output after the natural-duration
  guard fix for
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 76 tests passed.
- [x] 2026-06-10 10:39 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the natural-duration
  guard fix.
- [x] 2026-06-10 10:39 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 10:46 America/New_York: Post-fix local Codex review found
  base-verb actor catch phrasing such as `make a rocket catch stars and avoid
  comets` still lost the requested player, survival wording could still enter
  live catch/avoid generation, and hyphenated compound duration wording such as
  `twenty-five seconds` was still not rejected.
- [x] 2026-06-10 10:47 America/New_York: Added red regressions for the
  base-verb actor catch, survival, and hyphenated duration cases; red output
  showed the rocket prompt used `basket` instead of `rocket`, while the
  survival and `twenty-five seconds` prompts incorrectly returned `create`.
- [x] 2026-06-10 10:47 America/New_York: Added a narrow base-verb actor catch
  extractor, rejected survival/survive wording, and allowed hyphenated tokens
  in the whole-prompt duration guard.
- [x] 2026-06-10 10:48 America/New_York: Green output after the base-verb actor
  catch, survival, and hyphenated-duration fixes for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 30 tests passed.
- [x] 2026-06-10 10:48 America/New_York: Green output after the base-verb actor
  catch, survival, and hyphenated-duration fixes for
  `npx vitest run lib/starter-prompts`: 5 files passed, 76 tests passed.
- [x] 2026-06-10 10:48 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the base-verb actor
  catch, survival, and hyphenated-duration fixes.
- [x] 2026-06-10 10:49 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 10:56 America/New_York: Follow-up local Codex review found
  common `for points` score phrasing could still be absorbed into collectible
  or hazard labels, producing names such as `stars for points`.
- [x] 2026-06-10 10:57 America/New_York: Added red regressions for
  `collect stars for points and avoid rocks` and
  `collect stars and avoid rocks for points`; red output showed requested
  assets included `stars for points` instead of `stars`.
- [x] 2026-06-10 10:57 America/New_York: Stripped explicit `for point(s)`
  score phrases from extracted arcade prompt labels before document creation.
- [x] 2026-06-10 10:57 America/New_York: Green output after the score-phrase
  label cleanup for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`:
  1 file passed, 30 tests passed.
- [x] 2026-06-10 10:57 America/New_York: Green output after the score-phrase
  label cleanup for `npx vitest run lib/starter-prompts`: 5 files passed,
  76 tests passed.
- [x] 2026-06-10 10:58 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the score-phrase
  label cleanup.
- [x] 2026-06-10 10:59 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 11:09 America/New_York: GitHub PR review for #192 found that
  malformed actor-catch matches could suppress supported direct catch prompts
  such as `make a game where I catch stars and avoid rocks`.
- [x] 2026-06-10 11:09 America/New_York: Added a red regression for the direct
  catch prompt; red output showed it returned `needs_new_prompt` instead of
  `create`.
- [x] 2026-06-10 11:10 America/New_York: Let invalid base-verb actor catch
  matches fall through to the direct catch/avoid fallback while preserving
  valid actor prompts.
- [x] 2026-06-10 11:10 America/New_York: Green output after the GitHub review
  fix for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1
  file passed, 30 tests passed.
- [x] 2026-06-10 11:10 America/New_York: Green output after the GitHub review
  fix for `npx vitest run lib/starter-prompts`: 5 files passed, 76 tests
  passed.
- [x] 2026-06-10 11:10 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the GitHub review
  fix.
- [x] 2026-06-10 11:11 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 394 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 11:30 America/New_York: PR #192 squash-merged S2 into
  `feat/arcade-game-creation-v1` after the GitHub reviewer loop completed, the
  reviewer P2 direct-catch finding was fixed, no new findings arrived after the
  follow-up push, and no GitHub check runs were configured.
- [x] 2026-06-10 18:59 America/New_York: Tony clarified that future slices
  should continue merging into the single feature integration branch instead of
  `main`, which matches the existing branch policy in this plan and
  `docs/development/workflow.md`.
- [x] 2026-06-10 19:01 America/New_York: Created S3 slice branch
  `feat/arcade-s3-runtime-canvas-ux` from `feat/arcade-game-creation-v1`.
- [x] 2026-06-10 19:04 America/New_York: Wrote the S3 red component test
  `components/game-engine/GameCanvas.test.tsx` ->
  `retries arcade game-over runs from the visible control`; red output showed
  no accessible button named `Try again` because the game-over overlay only
  rendered static text.
- [x] 2026-06-10 19:05 America/New_York: Added `GameRenderer.retryArcadeRun`
  and wired the game-over overlay to a visible Retry button with keyboard help
  for Space, Enter, and R.
- [x] 2026-06-10 19:05 America/New_York: Green output for
  `npx vitest run components/game-engine/GameCanvas.test.tsx`: 1 file passed,
  8 tests passed.
- [x] 2026-06-10 19:06 America/New_York: Green output for
  `npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/GameRenderer.test.ts components/game-engine/GameCanvas.test.tsx`:
  3 files passed, 49 tests passed.
- [x] 2026-06-10 19:07 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed for S3.
- [x] 2026-06-10 19:08 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 395 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 19:12 America/New_York: Local Codex review found that the new
  visible retry button only proved a mocked `retryArcadeRun` call and needed
  renderer-level coverage for the actual runtime reset path.
- [x] 2026-06-10 19:16 America/New_York: Added renderer coverage for
  `GameRenderer.retryArcadeRun` that drives a real arcade runtime into
  game-over, calls the public retry method, and verifies the emitted runtime
  view returns to ready with score 0 and restored lives.
- [x] 2026-06-10 19:16 America/New_York: Green output after the renderer
  coverage addition for `npx vitest run lib/game-engine/GameRenderer.test.ts`:
  1 file passed, 17 tests passed.
- [x] 2026-06-10 19:16 America/New_York: Green output after the renderer
  coverage addition for
  `npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/GameRenderer.test.ts components/game-engine/GameCanvas.test.tsx`:
  3 files passed, 50 tests passed.
- [x] 2026-06-10 19:18 America/New_York: Playwright/browser smoke for the
  visible retry overlay is blocked in this worktree because
  `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are not present.
  The narrow S3 UI behavior is covered by a jsdom component test for the
  visible button and a non-mocked renderer test for the runtime retry reset;
  the full arcade creation E2E path remains assigned to S5 and S12.
- [x] 2026-06-10 19:19 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the renderer retry
  coverage addition.
- [x] 2026-06-10 19:20 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 396 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 19:27 America/New_York: PR #193 squash-merged S3 into
  `feat/arcade-game-creation-v1` after the GitHub reviewer completed with a
  +1 reaction, no comments or reviews were reported, and no GitHub check runs
  were configured.
- [x] 2026-06-10 19:28 America/New_York: Created S4 slice branch
  `feat/arcade-s4-chatty-operations` from updated
  `feat/arcade-game-creation-v1`.
- [x] 2026-06-10 19:49 America/New_York: Wrote S4 red tests for
  `set-arcade-object-label`; red output showed the domain converter rejected
  the operation, fake Chatty declined the label-change prompt, and the closed
  operation tool schema rejected the payload.
- [x] 2026-06-10 19:52 America/New_York: Implemented bounded arcade object
  label domain operations for catch and avoid roles, exposed the operation in
  the Pixi Chatty tool schema and instructions, and added deterministic fake
  Chatty mapping for natural prompts such as "Make the stars be cupcakes."
- [x] 2026-06-10 19:53 America/New_York: Green output for
  `npx vitest run lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts`:
  2 files passed, 59 tests passed.
- [x] 2026-06-10 19:54 America/New_York: Green output for
  `npx vitest run lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts lib/game-engine/operations.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  4 files passed, 114 tests passed.
- [x] 2026-06-10 19:55 America/New_York: Logging test verification for
  `lib/game-engine/chattyLogging.test.ts` and `lib/game-engine/logging.test.ts`
  is blocked in this worktree because `NEXT_PUBLIC_SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY` are missing; both suites fail at import before
  running tests.
- [x] 2026-06-10 19:56 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed for S4.
- [x] 2026-06-10 19:56 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 399 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 20:21 America/New_York: PR #194 squash-merged S4 into
  `feat/arcade-game-creation-v1` after the 15-minute GitHub reviewer window
  passed with no reviewer comments, no reviews, no status checks, and an
  unchanged head SHA.
- [x] 2026-06-10 20:22 America/New_York: Created S5 slice branch
  `feat/arcade-s5-new-game-editor-ux` from updated
  `feat/arcade-game-creation-v1`.
- [x] 2026-06-10 20:24 America/New_York: Wrote the S5 red component test
  `components/game-engine/PixiChattyPanel.test.tsx` ->
  `presents arcade example prompts for arcade documents`; red output showed
  the arcade document still rendered the generic movement, jump, treasure, and
  night forest example prompts.
- [x] 2026-06-10 20:25 America/New_York: Implemented document-aware Chatty
  example prompts so documents with an enabled arcade loop show arcade-specific
  suggestions for difficulty, lives, object labels, and spawn rate.
- [x] 2026-06-10 20:25 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`: 1 file
  passed, 8 tests passed.
- [x] 2026-06-10 20:26 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/pixiAnthropic.test.ts`:
  2 files passed, 35 tests passed.
- [x] 2026-06-10 20:27 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed for S5.
- [x] 2026-06-10 20:27 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 39 files and 400 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 20:28 America/New_York: Browser smoke for the editor Chatty
  suggestions is blocked in this worktree because
  `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are not present;
  the focused component test covers the visible suggestion behavior.
- [x] 2026-06-10 20:38 America/New_York: Local Codex review found that the
  arcade label example prompt hard-coded `stars`, which would be wrong for
  other S2-supported catch objects such as tacos.
- [x] 2026-06-10 20:38 America/New_York: Added a non-star arcade regression and
  derived the label example prompt from the current document's catch object.
- [x] 2026-06-10 20:39 America/New_York: Green output after the review fix for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/pixiAnthropic.test.ts`:
  2 files passed, 36 tests passed.
- [x] 2026-06-10 20:39 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the review fix.
- [x] 2026-06-10 20:48 America/New_York: GitHub PR review for #195 found that
  the spawn-rate example still hard-coded `rocks`, which would be wrong for
  other S2-supported avoid objects such as peppers.
- [x] 2026-06-10 20:49 America/New_York: Derived the spawn-rate example from
  the current document's avoid object and expanded the non-rock regression.
- [x] 2026-06-10 20:49 America/New_York: Green output after the GitHub review
  fix for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/pixiAnthropic.test.ts`:
  2 files passed, 36 tests passed.
- [x] 2026-06-10 20:50 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the GitHub review
  fix.
- [x] 2026-06-10 22:19 America/New_York: Created S6 slice branch
  `feat/arcade-s6-play-telemetry` from updated
  `feat/arcade-game-creation-v1`.
- [x] 2026-06-10 22:19 America/New_York: Wrote the S6 red component test
  `components/game-engine/GameEditor.test.tsx` ->
  `logs sanitized arcade outcome metadata when full-screen play ends`; red
  output showed `v1_play_ended` was called with only project id, event type,
  and session id.
- [x] 2026-06-10 22:20 America/New_York: Wrote the S6 red unit test
  `lib/game-engine/loggingPayload.test.ts` ->
  `includes sanitized arcade outcome metadata for play-ended events`; red
  output showed `buildV1PlayEventPayload` did not exist.
- [x] 2026-06-10 22:24 America/New_York: Implemented S6 without a schema
  migration by using the existing JSON `events.payload`; `GameCanvas` now
  reports runtime snapshots upward, `GameRenderer` includes arcade retry count
  in runtime views, and `v1_play_ended` accepts a bounded outcome object.
- [x] 2026-06-10 22:25 America/New_York: Green focused output for
  `npm test -- components/game-engine/GameEditor.test.tsx`: 1 file passed, 13
  tests passed.
- [x] 2026-06-10 22:25 America/New_York: Green focused output for
  `npm test -- lib/game-engine/loggingPayload.test.ts components/game-engine/GameCanvas.test.tsx`:
  2 files passed, 9 tests passed.
- [x] 2026-06-10 22:25 America/New_York: Green renderer regression output for
  `npm test -- lib/game-engine/GameRenderer.test.ts`: 1 file passed, 17 tests
  passed.
- [x] 2026-06-10 22:26 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed for S6.
- [x] 2026-06-10 22:26 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 40 files and 403 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 22:37 America/New_York: Local Codex review found that S6
  telemetry should not trust arbitrary client-provided `templateId` text and
  should add a DB-backed persisted-payload regression.
- [x] 2026-06-10 22:37 America/New_York: Added the red privacy regression
  `lib/game-engine/loggingPayload.test.ts` ->
  `does not log unknown template ids as child text`; red output showed the
  raw sentence was still copied into `play_outcome.template_id`.
- [x] 2026-06-10 22:38 America/New_York: Fixed S6 telemetry to allowlist known
  safe template ids and map unknown values to `unknown`.
- [x] 2026-06-10 22:38 America/New_York: Added the Supabase-backed regression
  `lib/game-engine/logging.test.ts` ->
  `logs play-ended arcade outcomes without storing raw prompt-like text`;
  local execution is blocked at import by the missing Supabase test env vars.
- [x] 2026-06-10 22:38 America/New_York: Green review-fix output for
  `npm test -- lib/game-engine/loggingPayload.test.ts`: 1 file passed, 2 tests
  passed.
- [x] 2026-06-10 22:38 America/New_York: Green review-fix output for
  `npm test -- components/game-engine/GameEditor.test.tsx components/game-engine/GameCanvas.test.tsx lib/game-engine/GameRenderer.test.ts`:
  3 files passed, 38 tests passed.
- [x] 2026-06-10 22:39 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the S6 review
  fixes.
- [x] 2026-06-10 22:39 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 40 files and 404 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 23:02 America/New_York: Created S7 slice branch
  `feat/arcade-s7-dodge-collect` from updated
  `feat/arcade-game-creation-v1`.
- [x] 2026-06-10 23:02 America/New_York: Wrote the S7 red starter generation
  test `lib/starter-prompts/starterGeneration.test.ts` ->
  `creates dodge/collect arcade documents for survival prompts`; red output
  showed the prompt still returned `needs_new_prompt` instead of `create`.
- [x] 2026-06-10 23:08 America/New_York: Implemented S7 by making
  `arcade-dodge-collect-loop` supported now, marking
  `pixi-dodge-collect-arcade` available, allowing `arcade-loop.mode` to be
  `dodge-collect`, and adding deterministic dodge/collect starter generation
  with falling hazards, optional collectibles, lives, retry, and a completion
  timer.
- [x] 2026-06-10 23:10 America/New_York: Green focused output for
  `npm test -- lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts`:
  3 files passed, 48 tests passed.
- [x] 2026-06-10 23:10 America/New_York: Green focused output for
  `npm test -- lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts`:
  2 files passed, 63 tests passed.
- [x] 2026-06-10 23:10 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed for S7.
- [x] 2026-06-10 23:10 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 40 files and 406 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 23:19 America/New_York: Local Codex review found three S7
  gaps: unsupported whole-prompt scope could slip through dodge/collect
  parsing, where-actor dodge phrasing was missed, and the representative
  dodge/collect fixture still advertised deferred support.
- [x] 2026-06-10 23:19 America/New_York: Added red S7 review regressions in
  `lib/starter-prompts/starterGeneration.test.ts`; red output showed the
  fixture lacked prompt id `age-5-7-061`, where-actor phrasing still returned
  `needs_new_prompt`, and a branded Mario prompt incorrectly returned `create`.
- [x] 2026-06-10 23:20 America/New_York: Fixed S7 review findings by adding a
  dodge/collect unsupported-scope guard, adding the where-actor parser branch,
  and updating `lib/starter-prompts/fixtures.ts` / `fixtures.test.ts` for the
  now-supported corpus fixture.
- [x] 2026-06-10 23:21 America/New_York: Green review-fix output for
  `npm test -- lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts`:
  4 files passed, 59 tests passed.
- [x] 2026-06-10 23:21 America/New_York: Green review-fix output for
  `npm test -- lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts`:
  2 files passed, 63 tests passed.
- [x] 2026-06-10 23:21 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the S7 review
  fixes.
- [x] 2026-06-10 23:21 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 40 files and 409 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 23:31 America/New_York: GitHub review for S7 PR #197 found
  that the dodge/collect starter's `winScore: 40` allowed four crystal pickups
  to complete the run before the survival timer, contradicting the intended
  timer-completion goal.
- [x] 2026-06-10 23:32 America/New_York: Added a red S7 review regression by
  changing `lib/starter-prompts/starterGeneration.test.ts` ->
  `creates dodge/collect arcade documents for survival prompts` to expect no
  dodge/collect `winScore`; red output showed `winScore: 40` was still present.
- [x] 2026-06-10 23:33 America/New_York: Removed `winScore` from the
  dodge/collect starter and added `lib/game-engine/runtime.test.ts` ->
  `keeps dodge/collect runs active after collecting score before the survival
  timer`.
- [x] 2026-06-10 23:33 America/New_York: Green GitHub-review-fix output for
  `npm test -- lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts`:
  4 files passed, 59 tests passed.
- [x] 2026-06-10 23:33 America/New_York: Green GitHub-review-fix output for
  `npm test -- lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts`:
  2 files passed, 64 tests passed.
- [x] 2026-06-10 23:33 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed after the GitHub review
  fix.
- [x] 2026-06-10 23:33 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 40 files and 410 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-10 23:54 America/New_York: PR #197 merged S7 into
  `feat/arcade-game-creation-v1` after the follow-up GitHub reviewer window
  elapsed with the head unchanged, no checks configured, and no new comments on
  the fix commit.
- [x] 2026-06-10 23:55 America/New_York: Created S8 slice branch
  `feat/arcade-s8-arcade-assets` from updated
  `feat/arcade-game-creation-v1`.
- [x] 2026-06-10 23:55 America/New_York: Wrote the S8 red test
  `lib/chatty/arcadeImageAssets.test.ts` ->
  `applies generated arcade assets to matching player, collectible, and hazard
  roles`; red output failed because `./arcadeImageAssets` did not exist.
- [x] 2026-06-11 00:04 America/New_York: Implemented S8 role-aware arcade image
  preview handling: generated preview kinds now include arcade player,
  collectible, hazard, projectile, effect, and background roles; Pixi Chatty
  infers arcade roles from the prompt; retry preserves the selected role; and
  accepted arcade player, collectible, hazard, or background previews are saved
  as project-generated `pixi-overhead-arcade-v1` assets through the existing
  approve/retry/cancel gate.
- [x] 2026-06-11 00:04 America/New_York: Green S8 focused output for
  `npx vitest run lib/chatty/arcadeImageAssets.test.ts components/game-engine/PixiChattyPanel.test.tsx`:
  2 files passed, 13 tests passed.
- [x] 2026-06-11 00:04 America/New_York: Green S8 image-generation output for
  `npx vitest run lib/imageGeneration/generateImagePreview.test.ts`: 1 file
  passed, 6 tests passed.
- [x] 2026-06-11 00:04 America/New_York: Existing
  `npx vitest run lib/chatty/imagePreview.test.ts` remains blocked in this
  worktree because it imports `createAdminClient` without local
  `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- [x] 2026-06-11 00:06 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed for S8.
- [x] 2026-06-11 00:06 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 414 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-11 00:53 America/New_York: S9 red output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts -t "creates safe soft-shooter arcade documents for Galaga-like prompts"`:
  1 failed, expected `create` but received `needs_new_prompt`.
- [x] 2026-06-11 00:55 America/New_York: S9 runtime red output for
  `npx vitest run lib/game-engine/runtime.test.ts -t "fires harmless projectiles on cooldown and clears soft-shooter targets"`:
  1 failed, `normalizeGameDocument` rejected the missing soft-shooter and
  projectile contract.
- [x] 2026-06-11 01:05 America/New_York: Added the S9 safe soft-shooter starter
  kit: `arcade-loop.mode = "soft-shooter"`, bounded `projectileMotion`,
  projectile cooldown runtime state, harmless projectile hit scoring, keyboard
  fire input, the `pixi-soft-shooter-arcade` template, and the
  `arcade-soft-shooter-loop` supported capability.
- [x] 2026-06-11 01:05 America/New_York: Green output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts -t "creates safe soft-shooter arcade documents for Galaga-like prompts"`:
  1 file passed, 1 test passed, 34 skipped.
- [x] 2026-06-11 01:05 America/New_York: Green output for
  `npx vitest run lib/game-engine/runtime.test.ts -t "fires harmless projectiles on cooldown and clears soft-shooter targets"`:
  1 file passed, 1 test passed, 27 skipped.
- [x] 2026-06-11 01:05 America/New_York: Green output for
  `npx vitest run lib/game-engine/GameRenderer.test.ts -t "fires a soft-shooter projectile on Space without jumping the player"`:
  1 file passed, 1 test passed, 17 skipped.
- [x] 2026-06-11 01:05 America/New_York: Focused S9 suite green output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts`:
  4 files passed, 60 tests passed.
- [x] 2026-06-11 01:05 America/New_York: Focused S9 engine suite green output
  for
  `npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/GameRenderer.test.ts`:
  3 files passed, 83 tests passed.
- [x] 2026-06-11 01:08 America/New_York: Added a focused Playwright creation
  path for the soft-shooter starter in `tests/e2e/new-game.spec.ts`.
- [x] 2026-06-11 01:08 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed for S9.
- [x] 2026-06-11 01:08 America/New_York: Full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 41 files and 417 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 01:12 America/New_York: Focused Playwright command
  `npx playwright test tests/e2e/new-game.spec.ts -g "soft-shooter"` could not
  start the dev server because this worktree has no `.env.local`; Next proxy
  threw "Your project's URL and Key are required to create a Supabase client"
  while waiting for `http://localhost:3000`.
- [x] 2026-06-11 01:16 America/New_York: Local self-review found that
  soft-shooter prompts with destruction or injury wording such as "destroy
  them" could still enter live generation.
- [x] 2026-06-11 01:17 America/New_York: Added the red regression
  `lib/starter-prompts/starterGeneration.test.ts` ->
  `keeps unsafe soft-shooter outcome wording out of live generation`; red
  output showed the `destroy them` prompt incorrectly returned `create`.
- [x] 2026-06-11 01:17 America/New_York: Expanded the soft-shooter unsupported
  guard to reject destroy, defeat, hurt, and injury wording.
- [x] 2026-06-11 01:18 America/New_York: Green output after the safety guard
  for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts`:
  4 files passed, 61 tests passed.
- [x] 2026-06-11 01:18 America/New_York: Post-fix
  `npx vitest run lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/GameRenderer.test.ts`,
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-11 01:18 America/New_York: Post-fix full `npm test` still
  cannot complete in this worktree because Supabase-backed suites require
  missing local test environment variables; 41 files and 418 tests passed
  before the same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 01:23 America/New_York: Required local code-review subagent
  found two issues: unsafe soft-shooter wording such as "paint bullets at
  enemies" could still enter live generation, and `KeyF` accidentally became a
  hidden jump key for non-shooter documents.
- [x] 2026-06-11 01:24 America/New_York: Added red review-fix regressions for
  enemy / weapon-adjacent soft-shooter prompts and non-shooter `KeyF` input;
  red output showed both reported issues reproduced.
- [x] 2026-06-11 01:25 America/New_York: Fixed review findings by rejecting
  enemy, bullet, missile, and bomb wording in soft-shooter prompts, and by
  scoping `fire` input to soft-shooter documents while keeping non-shooter
  jumps Space-only.
- [x] 2026-06-11 01:25 America/New_York: Final S9 focused verification passed:
  starter suite 4 files / 61 tests, engine suite 3 files / 84 tests,
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] 2026-06-11 01:25 America/New_York: Final S9 full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 41 files and 419 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 01:44 America/New_York: GitHub reviewer on PR #199 found that
  first-person soft-shooter variants such as "where I shoot bubbles at comets"
  still returned `needs_new_prompt`; added a red regression and a narrow
  first-person soft-shooter parser.
- [x] 2026-06-11 01:45 America/New_York: PR #199 review-fix verification
  passed: starter suite 4 files / 62 tests, engine suite 3 files / 84 tests,
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] 2026-06-11 02:04 America/New_York: GitHub reviewer on PR #199 found
  that document operations cloned soft-shooter entities without
  `projectileMotion`; added the red regression
  `lib/game-engine/operations.test.ts` ->
  `preserves projectile motion components when applying document operations`,
  which failed with `updatedProjectile` undefined.
- [x] 2026-06-11 02:05 America/New_York: Preserved `projectileMotion` and
  copied its `spawnOffset` in `cloneComponents`. Green output for
  `npx vitest run lib/game-engine/operations.test.ts -t "preserves projectile motion components when applying document operations"`:
  1 file passed, 1 test passed, 25 skipped.
- [x] 2026-06-11 02:05 America/New_York: Focused S9 review-fix suite green
  output for
  `npx vitest run lib/game-engine/operations.test.ts lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/game-engine/runtime.test.ts lib/game-engine/document.test.ts lib/game-engine/GameRenderer.test.ts`:
  8 files passed, 172 tests passed.
- [x] 2026-06-11 02:09 America/New_York: S9 review-fix `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed; `git diff --check`
  reported only the existing ExecPlan CRLF normalization warning. Full
  `npm test` still cannot complete in this worktree because Supabase-backed
  suites require missing local test environment variables; 41 files and 421
  tests passed before the same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 02:09 America/New_York: Required local code-review subagent
  reported no findings for the S9 review-fix diff.
- [x] 2026-06-11 02:18 America/New_York: PR #199 merged S9 into
  `feat/arcade-game-creation-v1`, and the integration branch was
  fast-forwarded before creating S10 branch `feat/arcade-s10-maze-dot`.
- [x] 2026-06-11 02:27 America/New_York: S10 red output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts -t "creates safe maze/dot collector arcade documents for dot prompts"`:
  1 failed, expected `create` but received `needs_new_prompt`.
- [x] 2026-06-11 02:28 America/New_York: S10 engine red output showed the
  missing maze-dot runtime/document contract: runtime, document, operations,
  and render focused tests each failed because `maze-dot` and `patrolMotion`
  were not accepted or generated yet.
- [x] 2026-06-11 02:35 America/New_York: Added the S10 smaller maze/dot
  starter kit: `arcade-loop.mode = "maze-dot"`, grid-backed terrain,
  collectible dot pickups, trigger-based patrol hazards with `patrolMotion`,
  safe Pac-Man shorthand substitution, the `pixi-maze-dot-collector` template,
  and the `arcade-maze-dot-loop` supported capability.
- [x] 2026-06-11 02:36 America/New_York: Green S10 starter metadata output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts`:
  4 files passed, 63 tests passed.
- [x] 2026-06-11 02:37 America/New_York: Green S10 focused suite output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts lib/game-engine/render.test.ts lib/game-engine/operations.test.ts`:
  8 files passed, 173 tests passed.
- [x] 2026-06-11 02:38 America/New_York: Focused Playwright command
  `npx playwright test tests/e2e/new-game.spec.ts -g "maze-dot"` could not
  start the dev server because this worktree has no `.env.local`; Next proxy
  threw "Your project's URL and Key are required to create a Supabase client"
  while waiting for `http://localhost:3000`.
- [x] 2026-06-11 02:39 America/New_York: S10 `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-11 02:39 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 427 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-11 02:49 America/New_York: Required local code-review subagent
  found that S10 patrol hazards were consumed after the first contact and that
  the generated patrol lane crossed a blocked maze tile.
- [x] 2026-06-11 02:49 America/New_York: Added red review-fix coverage:
  `lib/game-engine/runtime.test.ts` ->
  `keeps maze-dot patrol hazards active after respawning the player` failed
  because `patrol-hazard.active` was `false`, and
  `lib/starter-prompts/starterGeneration.test.ts` ->
  `creates safe maze/dot collector arcade documents for dot prompts` failed
  because the generated patrol path included a non-walkable tile.
- [x] 2026-06-11 02:51 America/New_York: Fixed the S10 review findings by
  keeping maze-dot patrol hazards active after contact, respawning the player
  at the scene spawn after a non-terminal patrol hit, and narrowing the
  generated patrol range to walkable maze cells.
- [x] 2026-06-11 02:51 America/New_York: S10 review-fix focused suite green
  output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts lib/game-engine/render.test.ts lib/game-engine/operations.test.ts`:
  8 files passed, 174 tests passed.
- [x] 2026-06-11 02:51 America/New_York: S10 review-fix `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-11 02:52 America/New_York: Final S10 full `npm test` still
  cannot complete in this worktree because Supabase-backed suites require
  missing local test environment variables; 41 files and 428 tests passed
  before the same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 02:56 America/New_York: Second required local code-review
  subagent reported no findings for the S10 post-fix diff. Residual risks were
  limited to the local Supabase test environment blocker and the missing
  `.env.local` Playwright blocker.
- [x] 2026-06-11 03:14 America/New_York: PR #200 merged S10 into
  `feat/arcade-game-creation-v1` after the 15-minute GitHub reviewer wait
  elapsed with no comments, reviews, or reported checks.
- [x] 2026-06-11 03:14 America/New_York: Created S11 slice branch
  `feat/arcade-s11-polish` from updated `feat/arcade-game-creation-v1`.
- [x] 2026-06-11 03:18 America/New_York: S11 red output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts -t "applies age-fit arcade defaults to generated starter documents"`:
  1 failed because the age 5-7 catch/avoid starter still used normal
  difficulty with `speedMultiplier: 1` and `spawnRateMultiplier: 1`.
- [x] 2026-06-11 03:20 America/New_York: Implemented S11 age-fit arcade starter
  profiles so age 5-7 arcade starters use easy speed multipliers, slower player
  movement, larger catch hitboxes, and smaller avoid hitboxes while older age
  bands keep the current normal defaults.
- [x] 2026-06-11 03:20 America/New_York: Green S11 focused output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts -t "applies age-fit arcade defaults to generated starter documents"`:
  1 file passed, 1 test passed, 38 skipped.
- [x] 2026-06-11 03:20 America/New_York: Green S11 regression suite output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts lib/game-engine/render.test.ts lib/game-engine/operations.test.ts`:
  8 files passed, 175 tests passed.
- [x] 2026-06-11 03:21 America/New_York: S11 `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-11 03:21 America/New_York: S11 full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 41 files and 429 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 03:27 America/New_York: Required local code-review subagent
  found that the normal age-fit profile incorrectly overwrote the existing
  maze-dot player speed for older age bands.
- [x] 2026-06-11 03:27 America/New_York: Added red S11 review-fix coverage:
  `lib/starter-prompts/starterGeneration.test.ts` ->
  `keeps existing normal defaults for older maze-dot starters` failed because
  an age 11-13 maze-dot starter produced player speed 260 instead of the
  existing 220.
- [x] 2026-06-11 03:27 America/New_York: Fixed the S11 review finding by making
  normal age-fit profiles preserve each template's existing player speed while
  the age 5-7 profile still applies the easier player speed.
- [x] 2026-06-11 03:27 America/New_York: S11 review-fix focused tests passed:
  both `applies age-fit arcade defaults to generated starter documents` and
  `keeps existing normal defaults for older maze-dot starters` passed.
- [x] 2026-06-11 03:27 America/New_York: S11 review-fix regression suite green
  output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts lib/game-engine/render.test.ts lib/game-engine/operations.test.ts`:
  8 files passed, 176 tests passed.
- [x] 2026-06-11 03:27 America/New_York: S11 review-fix `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-11 03:28 America/New_York: Final S11 full `npm test` still
  cannot complete in this worktree because Supabase-backed suites require
  missing local test environment variables; 41 files and 430 tests passed
  before the same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 03:31 America/New_York: Second required local code-review
  subagent reported no findings for the S11 post-fix diff. Residual risk was
  limited to the local Supabase test environment blocker.
- [x] 2026-06-11 03:48 America/New_York: PR #201 merged S11 into
  `feat/arcade-game-creation-v1` after the 15-minute GitHub reviewer wait
  elapsed with no comments, reviews, or reported checks.
- [x] 2026-06-11 03:49 America/New_York: Created S12 slice branch
  `feat/arcade-s12-release-docs` from updated
  `feat/arcade-game-creation-v1`.
- [x] 2026-06-11 03:55 America/New_York: Updated
  `docs/product/working-features.md` for the combined arcade V1 state,
  including catch/avoid, dodge/collect, soft-shooter, maze/dot, age-fit arcade
  defaults, arcade image roles, and focused proof commands.
- [x] 2026-06-11 03:56 America/New_York: S12 release-readiness focused suite
  passed:
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts lib/game-engine/render.test.ts lib/game-engine/operations.test.ts`:
  8 files passed, 176 tests passed.
- [x] 2026-06-11 03:56 America/New_York: S12 `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-11 03:56 America/New_York: S12 full `npm test` still cannot
  complete in this worktree because Supabase-backed suites require missing
  local test environment variables; 41 files and 430 tests passed before the
  same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 03:57 America/New_York: S12 Playwright/manual smoke is locally
  blocked because this worktree has no `.env.local`; the relevant New Game
  Playwright paths require the Supabase URL/key at dev-server startup.
- [x] 2026-06-11 03:58 America/New_York: S12 documentation self-review passed:
  the stale Slice S7 working-features marker and catch/avoid-only arcade wording
  are gone, the new arcade starter/mode/test coverage lines are present, and no
  non-documentation files changed.
- [x] 2026-06-11 04:04 America/New_York: Opened final integration PR #203 from
  `feat/arcade-game-creation-v1` to `main` for Tony's final review. This PR is
  intentionally left unmerged.
- [x] 2026-06-11 04:19 America/New_York: GitHub reviewer on PR #203 found two
  P2 issues: idle maze-dot patrol hazards stopped moving when the player was
  not pressing input, and role-label edits renamed only the first arcade object
  for a requested role.
- [x] 2026-06-11 04:24 America/New_York: Added final PR review-fix red tests:
  `lib/game-engine/GameRenderer.test.ts` ->
  `keeps ticking idle maze-dot patrol hazards` failed because no animation frame
  was requested after mount, and `lib/game-engine/domainOperations.test.ts` ->
  `renames all arcade objects for a requested role` failed because only
  `dot-pellet-a` was renamed instead of all three catch objects.
- [x] 2026-06-11 04:26 America/New_York: Implemented the PR #203 review fixes:
  `GameRenderer` now treats active `patrolMotion` as autonomous work that keeps
  the render loop ticking, and `set-arcade-object-label` now emits rename
  operations for every arcade object matching the requested role.
- [x] 2026-06-11 04:27 America/New_York: Final PR review-fix focused suite
  passed:
  `npx vitest run lib/game-engine/GameRenderer.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts lib/starter-prompts/starterGeneration.test.ts components/game-engine/PixiChattyPanel.test.tsx lib/chatty/pixiAnthropic.test.ts`:
  7 files passed, 188 tests passed.
- [x] 2026-06-11 04:27 America/New_York: Final PR review-fix
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-11 04:28 America/New_York: Final PR review-fix full
  `npm test` still cannot complete in this worktree because Supabase-backed
  suites require missing local test environment variables; 41 files and 432
  tests passed before the same 19 environment-blocked suites failed at import.
- [x] 2026-06-11 04:33 America/New_York: Required local code-review subagent
  reported no findings for the final PR review-fix diff. Residual risk remains
  limited to the local Supabase test environment blocker and the post-push
  GitHub reviewer cycle on PR #203.
- [x] 2026-06-11 04:42 America/New_York: Fresh GitHub reviewer pass on PR
  #203 found two additional P2 issues in the arcade image asset path: generated
  backgrounds rendered above maze terrain, and accepted `projectile` or
  `effect` preview roles could save without updating any visible entity.
- [x] 2026-06-11 04:44 America/New_York: Added red tests in
  `lib/chatty/arcadeImageAssets.test.ts`. `places generated arcade backgrounds
  behind maze terrain` failed with layer `0` not less than terrain layer `-100`,
  and `rejects unsupported arcade projectile and effect image roles` failed
  because a projectile asset was appended successfully instead of rejected.
- [x] 2026-06-11 04:46 America/New_York: Implemented the arcade image review
  fixes: generated background entities now use a layer below scene terrain, and
  unsupported or untargeted arcade asset roles now return a failure before the
  asset is appended or passed through the image-preview save path.
- [x] 2026-06-11 04:46 America/New_York: Green output for
  `npx vitest run lib/chatty/arcadeImageAssets.test.ts`: 1 file passed, 4
  tests passed.
- [x] 2026-06-11 04:47 America/New_York: Final PR arcade-image review-fix
  focused suite passed:
  `npx vitest run lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts components/game-engine/PixiChattyPanel.test.tsx lib/starter-prompts/starterGeneration.test.ts lib/game-engine/render.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 166 tests passed.
- [x] 2026-06-11 04:47 America/New_York: Final PR arcade-image review-fix
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-11 04:47 America/New_York: `lib/chatty/imagePreview.test.ts`
  remains locally blocked without a running local Supabase instance. Without
  environment variables it fails at import; with dummy variables it reaches the
  tests but all 20 cases fail on `ECONNREFUSED 127.0.0.1:54321` while creating
  Supabase users.
- [x] 2026-06-11 04:47 America/New_York: Final PR arcade-image review-fix full
  `npm test` still cannot complete in this worktree because Supabase-backed
  suites require missing local test environment variables; 41 files and 434
  tests passed before the same 19 environment-blocked suites failed at import.
- [x] 2026-06-15 07:44 America/New_York: Resumed after the prior usage-limit
  interruption. The uncommitted arcade-image PR #203 follow-up diff was still
  present on `feat/arcade-game-creation-v1`, and the PR head was still
  `4996665`.
- [x] 2026-06-15 07:44 America/New_York: Reran final PR arcade-image
  review-fix verification:
  `npx vitest run lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts components/game-engine/PixiChattyPanel.test.tsx lib/starter-prompts/starterGeneration.test.ts lib/game-engine/render.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 166 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 07:45 America/New_York: Required local code-review subagent
  found one P2 documentation drift issue: `docs/product/working-features.md`
  still described accepted projectile/effect arcade image previews even though
  this follow-up intentionally rejects those unsupported roles before promotion
  or save.
- [x] 2026-06-15 07:46 America/New_York: Updated
  `docs/product/working-features.md` so the product source of truth lists only
  accepted arcade player, collectible, hazard, and background generated image
  roles and says projectile/effect preview roles are rejected until they have
  visible document targets.
- [x] 2026-06-15 07:48 America/New_York: Required local code-review subagent
  reported no findings after the working-features documentation fix. Residual
  risk remains limited to the local Supabase-backed image preview test blocker,
  the full-suite Supabase environment blocker, and the post-push GitHub reviewer
  loop on PR #203.
- [x] 2026-06-15 08:01 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue: maze-dot terrain starts at layer `-100`, so
  placing a generated background at `-101` was visually correct but invalid
  under the narrower entity transform layer range.
- [x] 2026-06-15 08:05 America/New_York: Added the red regression assertion to
  `lib/chatty/arcadeImageAssets.test.ts` ->
  `places generated arcade backgrounds behind maze terrain`; the generated
  maze-background document failed `normalizeGameDocument` even though the
  background layer was behind terrain.
- [x] 2026-06-15 08:05 America/New_York: Expanded entity transform layer
  validation to match terrain layers (`-1000` to `1000`) so accepted generated
  maze backgrounds can stay behind terrain and still normalize before save.
- [x] 2026-06-15 08:05 America/New_York: Green output for
  `npx vitest run lib/chatty/arcadeImageAssets.test.ts -t "places generated arcade backgrounds behind maze terrain"`:
  1 file passed, 1 test passed.
- [x] 2026-06-15 08:06 America/New_York: Reran final PR arcade-image
  review-fix focused suite:
  `npx vitest run lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts components/game-engine/PixiChattyPanel.test.tsx lib/starter-prompts/starterGeneration.test.ts lib/game-engine/render.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 166 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 08:06 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 434 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 08:10 America/New_York: Required local code-review subagent
  found one P2 boundary issue in the first layer-range fix: valid terrain can
  already use layer `-1000`, so generated backgrounds need transform layer
  `-1001` to stay behind that lower-bound terrain.
- [x] 2026-06-15 08:12 America/New_York: Extended
  `lib/chatty/arcadeImageAssets.test.ts` ->
  `places generated arcade backgrounds behind maze terrain` with a terrain
  lower-bound case; red output failed because the generated background used
  layer `-1001` but `normalizeGameDocument` still rejected it.
- [x] 2026-06-15 08:13 America/New_York: Expanded entity transform lower-bound
  validation to `-1001` so generated backgrounds can render behind any valid
  terrain layer and still normalize before save.
- [x] 2026-06-15 08:13 America/New_York: Green output for
  `npx vitest run lib/chatty/arcadeImageAssets.test.ts -t "places generated arcade backgrounds behind maze terrain"`:
  1 file passed, 1 test passed.
- [x] 2026-06-15 08:13 America/New_York: Reran final PR arcade-image
  boundary-fix focused suite:
  `npx vitest run lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts components/game-engine/PixiChattyPanel.test.tsx lib/starter-prompts/starterGeneration.test.ts lib/game-engine/render.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 166 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 08:15 America/New_York: Required local code-review subagent
  reported no findings for the layer-boundary follow-up. Residual risk remains
  the local Supabase-backed full-suite and image-preview accept-path blocker.
- [x] 2026-06-15 08:25 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue: arcade background/backdrop/sky prompts could
  classify to the background image role, but prompts such as "Add a sky
  background" skipped image preview because the submit gate only checked image
  words such as draw, image, picture, sprite, prop, or asset.
- [x] 2026-06-15 08:28 America/New_York: Added the red UI routing regression
  `components/game-engine/PixiChattyPanel.test.tsx` ->
  `routes arcade background-only prompts to preview generation with the background role`;
  red output showed no generated image preview dialog because the prompt went
  through normal Chatty instead.
- [x] 2026-06-15 08:29 America/New_York: Updated Pixi Chatty submit routing so
  arcade prompts classified as the `background` image role enter the generated
  image preview path even without explicit draw/image wording. Other non-image
  arcade edit prompts remain on the normal Chatty operation path.
- [x] 2026-06-15 08:29 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "routes arcade background-only prompts to preview generation with the background role"`:
  1 file passed, 1 test passed.
- [x] 2026-06-15 08:29 America/New_York: Reran final PR UI-routing focused
  suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/render.test.ts lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 167 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 08:30 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 435 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 08:32 America/New_York: Required local code-review subagent
  reported no findings for the UI-routing follow-up. Residual risk remains the
  local Supabase-backed full-suite blocker and the absence of a local Playwright
  browser flow in this environment.
- [x] 2026-06-15 08:45 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue: `set-arcade-spawn-rate` could still succeed on
  arcade documents with no spawner components, such as maze-dot patrol-only
  games, creating a saved no-op edit.
- [x] 2026-06-15 08:48 America/New_York: Added the red domain-operation
  regression `lib/game-engine/domainOperations.test.ts` ->
  `rejects arcade spawn rate changes when no spawners exist`; red output showed
  the maze-dot spawn-rate edit still returned `ok: true`.
- [x] 2026-06-15 08:51 America/New_York: Updated `convertArcadeSpawnRate` to
  require at least one scene entity with `components.spawner` before emitting a
  `set-arcade-spawn-rate` document operation. Maze-dot patrol-only games now
  decline that no-op edit instead of saving a misleading version.
- [x] 2026-06-15 08:51 America/New_York: Green output for
  `npx vitest run lib/game-engine/domainOperations.test.ts -t "rejects arcade spawn rate changes when no spawners exist"`:
  1 file passed, 1 test passed.
- [x] 2026-06-15 08:52 America/New_York: Reran final PR spawn-rate no-op
  focused suite:
  `npx vitest run lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts lib/starter-prompts/starterGeneration.test.ts components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts`:
  7 files passed, 174 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 08:52 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 436 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 08:55 America/New_York: Required local code-review subagent
  reported no findings for the spawn-rate no-op follow-up. Residual risk
  remains the local Supabase-backed full-suite blocker.
- [x] 2026-06-15 08:58 America/New_York: Fresh GitHub reviewer pass on PR #203
  found two additional P2 issues in Pixi Chatty prompt UX: soft-shooter
  documents with no catch target still showed a broken "Make catch objects be
  cupcakes" suggestion, and bare `sky` matching routed player image prompts
  such as "Draw a sky blue rocket player sprite" to background previews.
- [x] 2026-06-15 09:00 America/New_York: Added red component regressions in
  `components/game-engine/PixiChattyPanel.test.tsx`:
  `hides catch-object examples when an arcade document has no catch target`
  failed because the fallback catch suggestion still rendered, and
  `keeps sky-colored player image prompts on the arcade player role` failed
  because the generated preview used role `background` instead of
  `arcade-player-object`.
- [x] 2026-06-15 09:01 America/New_York: Updated arcade prompt suggestions to
  omit role-specific examples when the document has no matching role target,
  and changed image role classification so player, hazard, and collectible
  terms win before background terms while `sky` only implies background when
  used with background/backdrop context.
- [x] 2026-06-15 09:01 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "hides catch-object examples|keeps sky-colored player"`:
  1 file passed, 2 tests passed.
- [x] 2026-06-15 09:01 America/New_York: Reran final PR prompt-UX focused
  suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 176 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 09:01 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 438 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 09:05 America/New_York: Required local code-review subagent
  reported no findings for the prompt-UX follow-up. Residual risk remains the
  local Supabase-backed full-suite blocker and the absence of a local Playwright
  browser flow in this environment.
- [x] 2026-06-15 09:08 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue in Pixi Chatty prompt UX: maze-dot
  starter games have no spawner, but still displayed the
  "Make Patrol Bubbles spawn slower" example prompt, which now routes to the
  no-spawner guard and errors instead of helping the user.
- [x] 2026-06-15 09:11 America/New_York: Added the red component regression
  `components/game-engine/PixiChattyPanel.test.tsx` ->
  `hides spawn-rate examples when an arcade document has no spawner`; red
  output showed the "Make Patrol Bubbles spawn slower" button was still
  rendered in the example prompt region.
- [x] 2026-06-15 09:18 America/New_York: Updated arcade suggested prompt
  generation to use explicit template requirements for catch objects, avoid
  objects, and spawners; documents with no `components.spawner` entities now
  omit spawn-rate examples. The follow-up green run exposed only a stale
  positive test label, which was corrected to the generated
  "Make Tiny Dots be cupcakes" text for the same starter document.
- [x] 2026-06-15 09:18 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "hides spawn-rate examples"`:
  1 file passed, 1 test passed.
- [x] 2026-06-15 09:25 America/New_York: Reran final PR spawnerless prompt
  focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 177 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 09:26 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 439 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 09:20 America/New_York: Required local code-review subagent
  found one P3 documentation issue: `docs/product/working-features.md`
  described spawn-rate tuning for all enabled arcade-loop documents even though
  maze-dot arcade documents have no spawner. Updated the feature inventory to
  scope spawn-rate tuning to spawner-backed arcade games.
- [x] 2026-06-15 09:27 America/New_York: Required local code-review subagent
  reran on the final spawnerless prompt diff and reported no findings.
  Residual risk remains the local Supabase-backed full-suite blocker.
- [x] 2026-06-15 09:37 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue in Pixi Chatty image prompt routing: explicit
  arcade background prompts that also mention object-role words such as
  player, asteroids, or coins could still be classified as player, hazard, or
  collectible previews before the background branch ran.
- [x] 2026-06-15 09:40 America/New_York: Added the red component regression
  `components/game-engine/PixiChattyPanel.test.tsx` ->
  `keeps explicit arcade background image prompts on the background role`; red
  output showed "Draw a background behind the rocket player with asteroids and
  coins" generated an `arcade-player-object` preview instead of `background`.
- [x] 2026-06-15 09:41 America/New_York: Updated `imageAssetKindForPrompt` so
  explicit `background` or `backdrop` context wins before arcade object-role
  terms, while the existing "sky blue rocket player" boundary remains on the
  player role.
- [x] 2026-06-15 09:41 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 2 tests passed.
- [x] 2026-06-15 09:41 America/New_York: Reran final PR explicit-background
  focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 178 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 09:42 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 440 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 11:00 America/New_York: Required local code-review subagent
  found one P2 issue in the explicit-background follow-up: the early
  `background`/`backdrop` branch also captured sprite prompts such as
  "transparent background", "no background", or "plain background", which
  should remain object-role image previews.
- [x] 2026-06-15 11:00 America/New_York: Added the red component regression
  `components/game-engine/PixiChattyPanel.test.tsx` ->
  `keeps arcade sprite prompts with background qualifiers on object roles`;
  red output showed "Draw a rocket player sprite on a transparent background"
  generated a `background` preview instead of `arcade-player-object`.
- [x] 2026-06-15 11:01 America/New_York: Tightened the explicit background
  branch so sprite prompts with transparent, no-background, or plain-background
  qualifiers fall through to the player, hazard, and collectible role checks,
  while explicit scene background prompts still route to `background`.
- [x] 2026-06-15 11:01 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps arcade sprite prompts with background qualifiers|keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 3 tests passed.
- [x] 2026-06-15 11:02 America/New_York: Reran final PR sprite-background
  qualifier focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 179 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 11:02 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 441 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 11:04 America/New_York: Required local code-review subagent
  found one additional P2 issue in the sprite-background qualifier fix: natural
  object prompts can omit the word "sprite", so "Draw a rocket player on a
  transparent background" still routed to a scene background preview.
- [x] 2026-06-15 11:05 America/New_York: Extended the red background-qualifier
  regression to include non-sprite object prompts; red output showed the
  transparent-background rocket player prompt generated a `background` preview
  instead of `arcade-player-object`.
- [x] 2026-06-15 11:06 America/New_York: Refactored `imageAssetKindForPrompt`
  to compute object-role intent before evaluating background qualifiers, so
  transparent, no-background, and plain-background object prompts fall through
  to role classification without requiring the literal word "sprite".
- [x] 2026-06-15 11:06 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps arcade sprite prompts with background qualifiers|keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 3 tests passed.
- [x] 2026-06-15 11:07 America/New_York: Reran final PR object-background
  qualifier focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 179 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 11:08 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 441 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 11:09 America/New_York: Required local code-review subagent
  found one additional P2 issue in the object-background qualifier fix: the
  qualifier covered `background` but not `backdrop`, so transparent or
  no-backdrop object prompts still routed to scene background previews.
- [x] 2026-06-15 11:10 America/New_York: Extended the red background-qualifier
  regression with "Draw a rocket player on a transparent backdrop"; red output
  showed it generated a `background` preview instead of
  `arcade-player-object`.
- [x] 2026-06-15 11:11 America/New_York: Extended the qualifier guard to cover
  both `background` and `backdrop` terms while preserving explicit scene
  background routing.
- [x] 2026-06-15 11:11 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps arcade sprite prompts with background qualifiers|keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 3 tests passed.
- [x] 2026-06-15 11:11 America/New_York: Reran final PR backdrop-qualifier
  focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  7 files passed, 179 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 11:12 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 441 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 11:14 America/New_York: Required local code-review subagent
  reran on the final explicit-background/object-qualifier diff and reported no
  findings. Residual risk remains the local Supabase-backed full-suite blocker
  and future keyword-routing phrasing gaps.
- [x] 2026-06-15 11:24 America/New_York: Fresh GitHub reviewer pass on PR #203
  found two additional P2 issues: generic prop/asset prompts with transparent,
  no-background, or plain-background qualifiers still routed to scene
  backgrounds, and full-scene background image generation still requested a
  transparent OpenAI image background.
- [x] 2026-06-15 11:27 America/New_York: Extended the red Chatty component
  regression with generic prop and asset prompts:
  "Draw a mushroom prop with no background" and
  "Draw a bridge asset on a transparent backdrop"; red output showed the prop
  prompt generated a `background` preview instead of `pixi-prop`.
- [x] 2026-06-15 11:27 America/New_York: Updated `imageAssetKindForPrompt` so
  generic `prop`, `asset`, and `sprite` terms count as object-image intent for
  transparent, no-background, plain-background, and backdrop qualifiers. Those
  prompts now fall through to `pixi-prop` instead of scene background previews.
- [x] 2026-06-15 11:28 America/New_York: Added the red image-generation unit
  regression `lib/imageGeneration/generateImagePreview.test.ts` ->
  `requests an opaque background for full-scene background previews`; red
  output showed background previews still sent `background: "transparent"` to
  the OpenAI image request.
- [x] 2026-06-15 11:29 America/New_York: Updated `generateImagePreview` so
  `assetKind: "background"` sends `background: "opaque"` while sprite, prop,
  player, hazard, collectible, projectile, and effect previews continue to send
  `background: "transparent"`. The OpenAI image API reference confirms
  `transparent`, `opaque`, and `auto` are valid background values for supported
  GPT image models.
- [x] 2026-06-15 11:29 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps arcade sprite prompts with background qualifiers|keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 3 tests passed. Green output for
  `npx vitest run lib/imageGeneration/generateImagePreview.test.ts -t "requests a transparent background|requests an opaque background"`:
  1 file passed, 2 tests passed.
- [x] 2026-06-15 11:29 America/New_York: Reran final PR prop/asset qualifier
  and opaque-background focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/imageGeneration/generateImagePreview.test.ts lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  8 files passed, 186 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 11:30 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 442 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 11:34 America/New_York: Required local code-review subagent
  reran on the final prop/asset qualifier and opaque-background diff and
  reported no findings. Residual risk remains the local Supabase-backed
  full-suite blocker and future keyword-routing phrasing gaps.
- [x] 2026-06-15 11:52 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue in Pixi Chatty image prompt routing: generic
  object nouns such as "mushroom" or "bridge" can omit `prop`, `asset`, and
  `sprite`, so transparent/no/plain background qualifiers still routed those
  prompts to scene background previews.
- [x] 2026-06-15 11:54 America/New_York: Extended the red background-qualifier
  regression with natural generic object prompts:
  "Draw a mushroom with no background",
  "Draw a bridge on a transparent backdrop", and
  "Draw a mushroom on a plain background"; red output showed the mushroom
  prompt generated a `background` preview instead of `pixi-prop`.
- [x] 2026-06-15 11:55 America/New_York: Updated `imageAssetKindForPrompt` so
  background/backdrop qualifier phrases using `with`, `on`, `against`, or
  `without` suppress scene-background routing for image prompts even when the
  object noun is not in the arcade role keyword list. Direct scene background
  prompts such as "Draw a background behind the rocket player..." still route
  to `background`.
- [x] 2026-06-15 11:55 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps arcade sprite prompts with background qualifiers|keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 3 tests passed.
- [x] 2026-06-15 11:56 America/New_York: Reran final PR generic-object
  qualifier focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/imageGeneration/generateImagePreview.test.ts lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  8 files passed, 186 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 11:56 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 442 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 12:00 America/New_York: Required local code-review subagent
  found one P2 issue in the generic-object qualifier fix: narrowing qualifier
  detection to `with`/`on`/`against`/`without` phrasing regressed explicit
  role/asset prompts with comma or trailing qualifiers such as
  "Draw a mushroom prop, no background".
- [x] 2026-06-15 12:00 America/New_York: Extended the red qualifier regression
  with comma/trailing prompts: "Draw a mushroom prop, no background" and
  "Draw a rocket player sprite, transparent background"; red output showed the
  prop prompt generated a `background` preview instead of `pixi-prop`.
- [x] 2026-06-15 12:01 America/New_York: Split background qualifier detection:
  explicit arcade role/asset prompts keep the broad direct
  `transparent`/`plain`/`no background|backdrop` qualifier, while generic
  image prompts use the narrower prepositional qualifier rule to avoid
  misclassifying direct scene-background requests.
- [x] 2026-06-15 12:01 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps arcade sprite prompts with background qualifiers|keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 3 tests passed.
- [x] 2026-06-15 12:01 America/New_York: Reran final PR comma-qualifier
  focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/imageGeneration/generateImagePreview.test.ts lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  8 files passed, 186 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 12:02 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 442 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 12:04 America/New_York: Required local code-review subagent
  reran on the final generic-object/comma-qualifier diff and reported no
  findings. Residual risk remains the local Supabase-backed full-suite blocker
  and future keyword-routing phrasing gaps.
- [x] 2026-06-15 12:20 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue in Pixi Chatty image prompt routing: direct
  generic object prompts such as "Draw a mushroom, no background" or
  "Draw a bridge, transparent backdrop" still had no role/asset keyword and no
  preposition, so they routed to scene background previews.
- [x] 2026-06-15 12:21 America/New_York: Extended the red qualifier regression
  with direct generic object prompts: "Draw a mushroom, no background" and
  "Draw a bridge, transparent backdrop"; red output showed the mushroom prompt
  generated a `background` preview instead of `pixi-prop`.
- [x] 2026-06-15 12:21 America/New_York: Updated generic image prompt
  qualifier handling so direct `transparent`/`plain`/`no background|backdrop`
  phrases also suppress scene-background routing for image prompts. Explicit
  scene-background prompts without those object-image qualifiers still route to
  `background`.
- [x] 2026-06-15 12:21 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps arcade sprite prompts with background qualifiers|keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 3 tests passed.
- [x] 2026-06-15 12:22 America/New_York: Reran final PR direct-generic-object
  qualifier focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/imageGeneration/generateImagePreview.test.ts lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  8 files passed, 186 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 12:23 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 442 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 12:26 America/New_York: Required local code-review subagent
  reran on the final direct-generic-object qualifier diff and reported no
  findings. Residual risk remains the local Supabase-backed full-suite blocker
  and future keyword-routing phrasing gaps.
- [x] 2026-06-15 12:32 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue in Pixi Chatty image prompt routing: generic
  object prompts using common verbs outside the current image prompt regex,
  such as "generate a mushroom, transparent background" or
  "make a bridge with no background", still routed to scene background previews.
- [x] 2026-06-15 12:33 America/New_York: Extended the red qualifier regression
  with the reviewed `generate` and qualified `make` prompts; red output showed
  the generated mushroom prompt produced a `background` preview instead of
  `pixi-prop`.
- [x] 2026-06-15 12:34 America/New_York: Extracted shared
  background/backdrop qualifier helpers for `isImagePrompt` and
  `imageAssetKindForPrompt`. `generate` is now treated as image intent, while
  `make` and `create` only become image intent when paired with
  transparent/plain/no-background qualifier wording, so normal gameplay edits
  such as "Make the arcade easier" stay on the Chatty operation path.
- [x] 2026-06-15 12:34 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "keeps arcade sprite prompts with background qualifiers|keeps explicit arcade background image prompts|keeps sky-colored player"`:
  1 file passed, 3 tests passed.
- [x] 2026-06-15 12:35 America/New_York: Reran final PR image-verb qualifier
  focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/imageGeneration/generateImagePreview.test.ts lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  8 files passed, 186 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 12:36 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 442 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 12:40 America/New_York: Required local code-review subagent
  reran on the final image-verb qualifier diff and reported no findings.
  Residual risk remains the local Supabase-backed full-suite blocker and future
  keyword-routing phrasing gaps.
- [x] 2026-06-15 12:48 America/New_York: Fresh GitHub reviewer pass on PR #203
  found one additional P2 issue in Pixi Chatty submit routing: treating all
  `generate` prompts as image intent sent key-door support-text requests such as
  "Generate a guide hint for the key door" to image preview instead of the
  bounded Chatty operation path.
- [x] 2026-06-15 12:50 America/New_York: Added the red component regression
  `components/game-engine/PixiChattyPanel.test.tsx` ->
  `routes key-door guide generation prompts to Chatty operations`; red output
  showed `sendPixiChattyMessage` was never called and image preview routing
  attempted to read an undefined result.
- [x] 2026-06-15 12:50 America/New_York: Narrowed `generate` image intent so it
  only triggers image preview when paired with transparent/plain/no-background
  qualifier wording. Key-door guide/hint generation prompts now fall through to
  the Chatty operation path.
- [x] 2026-06-15 12:50 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx -t "routes key-door guide generation prompts|keeps arcade sprite prompts with background qualifiers"`:
  1 file passed, 2 tests passed.
- [x] 2026-06-15 12:51 America/New_York: Reran final PR guide-generation
  routing focused suite:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/imageGeneration/generateImagePreview.test.ts lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts lib/starter-prompts/starterGeneration.test.ts lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/runtime.test.ts`:
  8 files passed, 187 tests passed. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-15 12:51 America/New_York: Full `npm test` still cannot complete
  in this worktree because Supabase-backed suites require missing local test
  environment variables; 41 files and 443 tests passed before the same 19
  environment-blocked suites failed at import.
- [x] 2026-06-15 12:55 America/New_York: Required local code-review subagent
  reran on the final guide-generation routing diff and reported no findings.
  Residual risk remains the local Supabase-backed full-suite blocker and future
  keyword-routing phrasing gaps.
- [x] 2026-06-17 08:49 America/New_York: Added the red starter visual
  regression `lib/starter-prompts/starterGeneration.test.ts` ->
  `gives catch/avoid and dodge/collect starters distinct default visuals`;
  red output showed both starters still used `#8fcf7a` for the scene
  background.
- [x] 2026-06-17 09:05 America/New_York: Updated generated catch/avoid
  starters to use the accepted star-catcher basket, falling-star, and
  falling-rock assets, and updated generated dodge/collect starters to use a
  distinct arcade player object, star-seed collectible, rock hazard, and
  background for the space-gem prompt.
- [x] 2026-06-17 09:05 America/New_York: Green output for
  `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 41 tests passed.
- [x] 2026-06-17 09:05 America/New_York: Broader starter prompt focused suite
  passed:
  `npx vitest run lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/fixtures.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts`:
  5 files passed, 87 tests passed.
- [x] 2026-06-17 09:05 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff --check` passed.
- [x] 2026-06-17 09:07 America/New_York: One full `npm test` rerun hit a
  transient local Supabase upstream response while inserting a pseudonym in
  `lib/projects/loadEditorProject.test.ts`; the isolated rerun passed with 1
  file and 2 tests, and the final full `npm test` rerun passed with 60 files
  and 535 tests.
- [x] 2026-06-17 09:17 America/New_York: Required local code-review subagent
  found one P2 issue: the new 72px-wide catch/avoid basket visual still used
  the inherited circular player collider, so falling objects could miss the
  visible basket edges.
- [x] 2026-06-17 09:17 America/New_York: Added the red review-fix assertion to
  `lib/starter-prompts/starterGeneration.test.ts` ->
  `gives catch/avoid and dodge/collect starters distinct default visuals`; red
  output showed the catch player collider was still `{ shape: "circle" }`
  instead of the expected rectangle.
- [x] 2026-06-17 09:18 America/New_York: Updated the generated catch/avoid
  basket player to use a 72 by 44 rectangular collider matching the visible
  starter basket.
- [x] 2026-06-17 09:18 America/New_York: Green output after the collider fix
  for `npx vitest run lib/starter-prompts/starterGeneration.test.ts`: 1 file
  passed, 41 tests passed. Broader starter prompt focused suite passed with 5
  files and 87 tests. `npm run lint`, `npx tsc --noEmit`, and
  `git diff --check` also passed.
- [x] 2026-06-17 09:19 America/New_York: Full `npm test` passed after the
  collider fix: 60 files passed, 535 tests passed.
- [x] 2026-06-17 09:21 America/New_York: Second required local code-review
  subagent reported no findings after the collider fix. Residual risks were
  limited to the reviewer not rerunning full lint/typecheck/test locally and no
  rendered screenshot review in this code-focused pass.
- [x] 2026-06-23 22:34 America/New_York: Added the red Chatty routing
  regression `components/game-engine/PixiChattyPanel.test.tsx` ->
  `routes arcade object transformation prompts to collectible image previews`;
  red output showed "Make Space Gems be cupcakes" went through the text Chatty
  path and no generated image preview dialog appeared.
- [x] 2026-06-23 22:38 America/New_York: Updated the Pixi Chatty submit gate so
  arcade player, collectible, and hazard transformation prompts route to the
  existing image preview approval path, and broadened arcade role keyword
  matching for common plurals such as gems, stars, cupcakes, rocks, and
  asteroids.
- [x] 2026-06-23 22:38 America/New_York: Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`: 1 file
  passed, 19 tests passed.
- [x] 2026-06-23 22:46 America/New_York: Required local code-review subagent
  found two P2 routing issues: gameplay-like prompts such as "Make rocks be
  slower" could incorrectly open image preview, and transformation prompts such
  as "Make the rocket be a cupcake" could choose the replacement word's
  collectible role instead of the source object's player role.
- [x] 2026-06-23 22:48 America/New_York: Added red review-fix regressions for
  gameplay tuning and source-object role selection; red output showed
  `sendPixiChattyMessage` was not called for "Make rocks be slower" and "Make
  the rocket be a cupcake" generated a `collectible` preview instead of an
  `arcade-player-object` preview.
- [x] 2026-06-23 22:50 America/New_York: Implemented source/destination parsing
  for arcade visual transformations, rejected gameplay modifier destinations,
  and used source-only role classification for transformation prompts. Green
  output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts`:
  3 files passed, 52 tests passed. `npm run lint`, `npx tsc --noEmit`,
  `npm test`, and `git diff --check` passed after replacing named regex groups
  with TypeScript-target-compatible positional captures.
- [x] 2026-06-23 22:55 America/New_York: Second local code-review pass found
  one more P2 issue: if the source phrase was a current entity name outside the
  hardcoded vocabulary, such as "Peppers," the replacement word "cupcakes"
  could still choose the collectible role.
- [x] 2026-06-23 22:56 America/New_York: Added the red regression
  `components/game-engine/PixiChattyPanel.test.tsx` ->
  `matches transformed arcade source names before replacement keywords`; red
  output showed "Make Peppers be cupcakes" generated a `collectible` preview
  instead of `hazard`.
- [x] 2026-06-23 22:56 America/New_York: Updated transformation routing to
  match the source phrase against current document entity names and arcade
  roles before falling back to source-only keywords. Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`: 1 file
  passed, 22 tests passed.
- [x] 2026-06-23 23:09 America/New_York: GitHub Codex review for commit
  `d2aea54` found two P2 issues: background transformation prompts such as
  "Change the background to space" were forced onto the text Chatty path, and
  fast/slow adjective destinations such as "Make rocks be slow" could still
  open image preview.
- [x] 2026-06-23 23:11 America/New_York: Added red regressions for both GitHub
  findings in `components/game-engine/PixiChattyPanel.test.tsx`; red output
  showed "Make rocks be slow" did not call `sendPixiChattyMessage` and
  "Change the background to space" did not open a generated image preview
  dialog.
- [x] 2026-06-23 23:12 America/New_York: Preserved background/backdrop
  transformation sources as background image previews and expanded gameplay
  modifier rejection to include fast, slow, and speed wording. Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`: 1 file
  passed, 24 tests passed.
- [x] 2026-06-23 23:20 America/New_York: GitHub Codex review for commit
  `dcb9c70` found one P2 issue: broad fast/slow rejection also blocked visual
  replacements such as "Make the rocket be a fast race car."
- [x] 2026-06-23 23:22 America/New_York: Added the red regression
  `components/game-engine/PixiChattyPanel.test.tsx` -> `keeps arcade visual
  replacements with fast or slow object descriptions on image previews`; red
  output showed no generated image preview dialog appeared.
- [x] 2026-06-23 23:23 America/New_York: Narrowed gameplay destination
  rejection so only all-modifier destinations are treated as gameplay tuning;
  object descriptions such as "fast race car" remain visual transformations.
  Green output for `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`:
  1 file passed, 26 tests passed.
- [x] 2026-06-23 23:33 America/New_York: Added the red regression
  `components/game-engine/PixiChattyPanel.test.tsx` -> `keeps arcade score
  prompts with numbers on the text Chatty path`; red output showed the numeric
  score prompt was not sent to text Chatty.
- [x] 2026-06-23 23:34 America/New_York: Treated numeric and small number-word
  destinations as gameplay wording when every destination token is gameplay
  language, while preserving mixed visual descriptions such as "fast race car."
  Green output for `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`:
  1 file passed, 27 tests passed.
- [x] 2026-06-23 23:52 America/New_York: GitHub Codex review for commit
  `0b2d10e` found one P2 issue: tuning phrases such as "Make rocks be easier
  to dodge" still routed to image preview because connector/action words were
  outside the gameplay destination token set.
- [x] 2026-06-23 23:55 America/New_York: Added the red regression
  `components/game-engine/PixiChattyPanel.test.tsx` -> `keeps arcade
  difficulty phrases on the text Chatty path`; red output showed
  `sendPixiChattyMessage` was not called.
- [x] 2026-06-23 23:56 America/New_York: Added arcade action, safety, and
  frequency wording to the gameplay destination token set so difficulty/tuning
  phrases such as "easier to dodge" stay on text Chatty while mixed object
  descriptions still route to image preview. Green output for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`: 1 file
  passed, 28 tests passed.
- [x] 2026-06-24 00:02 America/New_York: Local Codex review found one P2
  issue: trailing qualifier/politeness words in gameplay destinations, such as
  "worth 10 points each" and "easier to dodge please," still caused image
  preview routing.
- [x] 2026-06-24 00:04 America/New_York: Updated the score and difficulty
  routing regressions to include the trailing qualifier/politeness variants;
  red output showed `sendPixiChattyMessage` was not called for both prompts.
- [x] 2026-06-24 00:06 America/New_York: Added harmless qualifier tokens to
  the gameplay destination token set so those variants stay on text Chatty
  while object destinations such as "cupcakes please" remain visual. Green
  output for `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`:
  1 file passed, 28 tests passed.
- [x] 2026-06-24 00:12 America/New_York: Local Codex review found one P2
  issue: once routed to text Chatty, fake Pixi Chatty could still treat a score
  request such as "Make stars be worth ten points each" as a catch-object label
  rename.
- [x] 2026-06-24 00:16 America/New_York: Added the red regression
  `lib/chatty/pixiAnthropic.test.ts` -> `declines arcade object score requests
  instead of renaming labels`; red output showed a `set-arcade-object-label`
  operation with label "Worth Ten Points Each."
- [x] 2026-06-24 00:17 America/New_York: Blocked arcade object label operations
  when the replacement label describes score or life-effect wording. Green
  output for `npx vitest run lib/chatty/pixiAnthropic.test.ts`: 1 file passed,
  28 tests passed.
- [x] 2026-06-24 00:21 America/New_York: Local Codex review found one P2
  issue: other gameplay-only phrases routed to text Chatty, such as "safer to
  avoid," "one hit," and "more common," could still become arcade object label
  renames in fake Pixi Chatty.
- [x] 2026-06-24 00:24 America/New_York: Added the red regression
  `lib/chatty/pixiAnthropic.test.ts` -> `declines arcade object gameplay-only
  labels`; red output showed a `set-arcade-object-label` operation with label
  "Safer To Avoid."
- [x] 2026-06-24 00:25 America/New_York: Replaced the narrow server-side
  score/life label guard with a gameplay-only label classifier matching the UI
  routing idea: all-gameplay replacement labels decline, while object labels
  such as "Cupcakes" remain allowed. Green output for
  `npx vitest run lib/chatty/pixiAnthropic.test.ts`: 1 file passed, 29 tests
  passed.
- [x] 2026-06-24 00:31 America/New_York: Local Codex review found one P2
  issue: the fake parser guard did not protect real Anthropic tool payloads,
  so a model-emitted gameplay-only `set-arcade-object-label` could still pass
  domain conversion.
- [x] 2026-06-24 00:34 America/New_York: Added the red domain regression
  `lib/game-engine/domainOperations.test.ts` -> `rejects gameplay-only arcade
  object labels`; red output showed `Worth Ten Points Each` converted into a
  `renameEntity` operation.
- [x] 2026-06-24 00:36 America/New_York: Moved the gameplay-only label
  classifier into domain operation validation and reused it from fake Pixi
  Chatty so real and fake operation paths share the same guard. Green output:
  `npx vitest run lib/game-engine/domainOperations.test.ts` passed 35 tests,
  and `npx vitest run lib/chatty/pixiAnthropic.test.ts` passed 29 tests.
- [x] 2026-06-24 00:46 America/New_York: GitHub Codex review for commit
  `f0d80f0` found one P2 issue: the UI and domain gameplay-word classifiers
  were duplicated and out of sync, so plural score wording such as "worth more
  scores" still routed to image preview.
- [x] 2026-06-24 00:50 America/New_York: Added the red regression
  `components/game-engine/PixiChattyPanel.test.tsx` -> `keeps arcade plural
  score prompts on the text Chatty path`; red output showed
  `sendPixiChattyMessage` was not called.
- [x] 2026-06-24 00:54 America/New_York: Moved the gameplay-only text
  classifier into shared `lib/game-engine/arcadeGameplayText.ts` and switched
  both UI routing and domain label validation to use it. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx` passed 29
  tests, `npx vitest run lib/game-engine/domainOperations.test.ts` passed 35
  tests, and `npx vitest run lib/chatty/pixiAnthropic.test.ts` passed 29 tests.
- [x] 2026-06-24 01:02 America/New_York: Local Codex review found one P2
  issue: the shared gameplay-only classifier still missed quantity/filler
  phrases such as "a lot of points" and "lots of points."
- [x] 2026-06-24 01:07 America/New_York: Added red regressions for those
  quantity variants in UI routing, fake Pixi Chatty, and domain validation;
  red output showed image-preview routing, a `Worth Lots Of Points` label
  operation, and a `Worth A Lot Of Points` `renameEntity` conversion.
- [x] 2026-06-24 01:08 America/New_York: Added common quantity/filler words to
  the shared gameplay-only text classifier. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx` passed 30
  tests, `npx vitest run lib/chatty/pixiAnthropic.test.ts` passed 29 tests,
  and `npx vitest run lib/game-engine/domainOperations.test.ts` passed 35
  tests.
- [x] 2026-06-24 01:12 America/New_York: Local Codex review found one P2
  issue: score-only superlative and per-catch wording such as "worth the most
  points" and "worth 5 points per catch" still missed the shared classifier.
- [x] 2026-06-24 01:15 America/New_York: Added red regressions for those score
  phrases in UI routing, fake Pixi Chatty, and domain validation; red output
  showed image-preview routing, a `Worth The Most Points` label operation, and
  a `Worth The Most Points` `renameEntity` conversion.
- [x] 2026-06-24 01:16 America/New_York: Added score comparison and per-catch
  filler words to the shared classifier while preserving mixed visual object
  descriptions through all-token semantics. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx` passed 31
  tests, `npx vitest run lib/chatty/pixiAnthropic.test.ts` passed 29 tests,
  and `npx vitest run lib/game-engine/domainOperations.test.ts` passed 35
  tests.
- [x] 2026-06-24 01:21 America/New_York: Local Codex review found one P2
  issue: score-only synonyms such as "double points," "bonus points," and
  "twice as many points" still exposed the limit of pure all-token matching.
- [x] 2026-06-24 01:24 America/New_York: Added red regressions for those score
  phrases in UI routing, fake Pixi Chatty, and domain validation; red output
  showed image-preview routing, a `Worth Bonus Points` label operation, and a
  `Worth Bonus Points` `renameEntity` conversion.
- [x] 2026-06-24 01:25 America/New_York: Refined the shared classifier with a
  score-specific parser: plural `points`/`scores`, or `worth` paired with
  singular `point`/`score`, is treated as gameplay tuning independent of
  unlisted score modifiers. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx` passed 31
  tests, `npx vitest run lib/chatty/pixiAnthropic.test.ts` passed 29 tests,
  and `npx vitest run lib/game-engine/domainOperations.test.ts` passed 35
  tests.
- [x] 2026-06-24 01:30 America/New_York: Local Codex review found one P2
  issue: the score-specific parser was too broad and treated visual phrases
  such as "points of light" as gameplay tuning.
- [x] 2026-06-24 01:33 America/New_York: Added red regressions so "Make stars
  be points of light" stays on image preview, fake Pixi Chatty accepts
  "Points Of Light" as a label, and domain conversion allows that label; red
  output showed text routing/decline/domain rejection.
- [x] 2026-06-24 01:34 America/New_York: Narrowed the score parser so plural
  `points`/`scores` requires score-tuning context such as `worth`, `bonus`,
  `double`, `per`, a number, or other score-comparison wording. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx` passed 32
  tests, `npx vitest run lib/chatty/pixiAnthropic.test.ts` passed 30 tests,
  and `npx vitest run lib/game-engine/domainOperations.test.ts` passed 36
  tests.
- [x] 2026-06-24 01:39 America/New_York: Local Codex review found one P2
  issue: `scores` was still listed as score-tuning context, so visual phrases
  such as "musical scores" could be treated as gameplay tuning.
- [x] 2026-06-24 01:42 America/New_York: Added red regressions so "Make stars
  be musical scores" stays on image preview, fake Pixi Chatty accepts
  "Musical Scores" as a label, and domain conversion allows that label; red
  output showed text routing/decline/domain rejection.
- [x] 2026-06-24 01:43 America/New_York: Removed `score` and `scores` as
  self-satisfying score-tuning context words. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx` passed 33
  tests, `npx vitest run lib/chatty/pixiAnthropic.test.ts` passed 30 tests,
  and `npx vitest run lib/game-engine/domainOperations.test.ts` passed 36
  tests.
- [x] 2026-06-24 01:48 America/New_York: Local Codex review found one P2
  issue: score-tuning context still matched anywhere in the phrase, so visual
  phrases such as "many points of light" and "musical scores for piano" could
  be classified as gameplay tuning.
- [x] 2026-06-24 01:51 America/New_York: Strengthened the visual regressions
  to cover those phrases in UI routing, fake Pixi Chatty, and domain
  validation; red output showed image-preview routing failures and
  fake/domain label rejections.
- [x] 2026-06-24 01:52 America/New_York: Replaced the broad score context scan
  with positional score patterns such as `worth ... points`, `bonus points`,
  `double points`, `twice as many points`, numeric points, and points-per/each
  forms. Green output: `npx vitest run components/game-engine/PixiChattyPanel.test.tsx`
  passed 33 tests, `npx vitest run lib/chatty/pixiAnthropic.test.ts` passed 30
  tests, and `npx vitest run lib/game-engine/domainOperations.test.ts` passed
  36 tests.
- [x] 2026-06-24 02:09 America/New_York: GitHub Codex review for commit
  `f05b742` found one P2 issue: the positional score parser still treated
  numeric point-shape phrases such as "5 points star" as score tuning instead
  of visual object descriptions.
- [x] 2026-06-24 02:09 America/New_York: Added red regressions so "Make stars
  be 5 points star" opens the generated image preview and `5 Points Star`
  remains an allowed arcade object label; red output showed no image preview
  dialog and domain rejection as gameplay tuning.
- [x] 2026-06-24 02:10 America/New_York: Removed the bare numeric-points score
  pattern and relied on all-token matching for pure score phrases such as
  "5 points each" while preserving mixed visual descriptions. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts`
  passed 3 files and 100 tests.
- [x] 2026-06-24 08:10 America/New_York: Local Codex review found one P2
  issue: removing the bare numeric score matcher let numeric score phrases with
  natural context, such as "10 points in the game," route to image preview and
  pass as arcade object labels.
- [x] 2026-06-24 08:13 America/New_York: Added red regressions so "Make stars
  be 10 points in the game" stays on text Chatty and `10 Points In The Game`
  is rejected as a gameplay-only label; red output showed no text Chatty call
  and a `renameEntity` conversion.
- [x] 2026-06-24 08:14 America/New_York: Added `in`, `game`, and `games` to the
  shared gameplay-only vocabulary so natural score context stays gameplay-only
  while labels with visual nouns such as `5 Points Star` remain allowed. Green
  output: `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/chatty/pixiAnthropic.test.ts lib/game-engine/domainOperations.test.ts`
  passed 3 files and 101 tests.
- [x] 2026-06-24 08:16 America/New_York: Expanded verification after the review
  fix passed for `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts
  lib/game-engine/domainOperations.test.ts` with 4 files and 105 tests,
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] 2026-06-24 08:17 America/New_York: Full `npm test` could not complete
  because the local Supabase test service was unreachable at
  `127.0.0.1:55431`; 41 files and 467 tests passed before the 19
  Supabase-backed files failed with `ECONNREFUSED`. `npx supabase status`
  also failed because Docker Desktop's Linux engine pipe was unavailable.
- [x] 2026-06-24 08:20 America/New_York: Local Codex re-review found one P2
  issue: the `in`/`game` vocabulary fix handled only one natural context and
  left phrases such as "10 points when caught" on the visual/rename path.
- [x] 2026-06-24 08:21 America/New_York: Added red regressions for "Make stars
  be 10 points when caught" and `10 Points When Caught`; red output showed no
  text Chatty call and a `renameEntity` conversion.
- [x] 2026-06-24 08:22 America/New_York: Replaced the narrow vocabulary patch
  with a numeric score context parser for phrases such as `10 points in the
  game` and `10 points when caught`, while preserving visual labels such as
  `5 Points Star` and `Many Points Of Light`. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/chatty/pixiAnthropic.test.ts lib/game-engine/domainOperations.test.ts`
  passed 3 files and 101 tests.
- [x] 2026-06-24 08:24 America/New_York: Expanded verification after the
  numeric score context parser passed for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts
  lib/game-engine/domainOperations.test.ts` with 4 files and 105 tests,
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] 2026-06-24 08:24 America/New_York: Final full `npm test` attempt for this
  follow-up remained blocked by the unavailable local Supabase service; 41
  files and 467 tests passed before 19 Supabase-backed files failed with
  `ECONNREFUSED 127.0.0.1:55431`.
- [x] 2026-06-24 08:26 America/New_York: Local Codex re-review found one P2
  issue: numeric score context still missed common "on hit" phrasing.
- [x] 2026-06-24 08:27 America/New_York: Added red regressions for "Make stars
  be 10 points on hit" and `10 Points On Hit`; red output showed no text Chatty
  call and a `renameEntity` conversion.
- [x] 2026-06-24 08:29 America/New_York: Replaced the narrow context-word list
  with a guarded numeric score matcher for `number + points/scores + context`
  words such as `in`, `when`, and `on`, while still preserving visual labels
  like `5 Points Star`. Green output:
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/chatty/pixiAnthropic.test.ts lib/game-engine/domainOperations.test.ts`
  passed 3 files and 101 tests.
- [x] 2026-06-24 08:31 America/New_York: Expanded verification after the
  guarded numeric score matcher passed for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts
  lib/game-engine/domainOperations.test.ts` with 4 files and 105 tests,
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] 2026-06-24 08:31 America/New_York: Final full `npm test` attempt remained
  blocked by the unavailable local Supabase service; 41 files and 467 tests
  passed before 19 Supabase-backed files failed with `ECONNREFUSED
  127.0.0.1:55431`.
- [x] 2026-06-24 08:33 America/New_York: Local Codex re-review found one P2
  issue: the broad `on` score context regressed visual shape wording such as
  "5 points on the star."
- [x] 2026-06-24 08:34 America/New_York: Added red regressions so "Make stars
  be 5 points on the star" opens image preview and `5 Points On The Star`
  remains an allowed arcade object label; red output showed image preview did
  not open and domain validation rejected the label.
- [x] 2026-06-24 08:35 America/New_York: Narrowed numeric score context so `on`
  requires gameplay nouns such as hit/contact/catch/collect and `in` requires
  game/round/level/play context, preserving visual point-shape phrases. Green
  output: `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/chatty/pixiAnthropic.test.ts lib/game-engine/domainOperations.test.ts`
  passed 3 files and 101 tests.
- [x] 2026-06-24 08:37 America/New_York: Expanded verification after narrowing
  the numeric score matcher passed for
  `npx vitest run components/game-engine/PixiChattyPanel.test.tsx
  lib/chatty/arcadeImageAssets.test.ts lib/chatty/pixiAnthropic.test.ts
  lib/game-engine/domainOperations.test.ts` with 4 files and 105 tests,
  `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [x] 2026-06-24 08:37 America/New_York: Final full `npm test` attempt remained
  blocked by the unavailable local Supabase service; 41 files and 467 tests
  passed before 19 Supabase-backed files failed with `ECONNREFUSED
  127.0.0.1:55431`.

## Parallelization Plan

This initiative can use an integration branch and some parallel work, but only
after the first prompt-corpus and contract slice lands. The target integration
branch is `feat/arcade-game-creation-v1`. Slice branches start from that branch
and target PRs back to that branch. After all slice PRs merge into the
integration branch, open a final PR from `feat/arcade-game-creation-v1` to
`main`, run required checks and the GitHub PR reviewer cycle, resolve or
respond to findings, and leave that final PR unmerged for Tony's final review.

Shared-risk files are serialized unless this plan explicitly assigns them:
`package.json`, `package-lock.json`, Supabase migrations, generated database
types, `docs/product/working-features.md`, broad routing/layout files, auth,
consent, pseudonymization, safety logging, and encryption code.

- Slice S1: Expand arcade prompt fixtures and support contract.
  Status: serial.
  Depends on: plan acceptance.
  Parallel with: none.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: `lib/starter-prompts/fixtures.ts`,
  `lib/starter-prompts/fixtures.test.ts`,
  `lib/starter-prompts/capabilityRegistry.ts`,
  `lib/starter-prompts/capabilityRegistry.test.ts`,
  `lib/starter-prompts/templateCatalog.ts`,
  `lib/starter-prompts/templateCatalog.test.ts`,
  `docs/Planning/starter-prompt-research/**`.
  Avoids: runtime, editor UI, database, package files.
  Shared-risk locks: starter prompt contract files.
  Dev server: none.
  Validation: focused starter prompt tests, `npm test`, `npm run lint`,
  `npx tsc --noEmit`, `git diff --check`.
  Working features update: deferred to S12.

- Slice S2: Broaden catch/avoid prompt-to-game generation.
  Status: parallel-eligible after S1.
  Depends on: S1.
  Parallel with: S3 when file ownership does not overlap.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: `lib/starter-prompts/starterGeneration.ts`,
  `lib/starter-prompts/starterGeneration.test.ts`.
  Avoids: `components/**`, `app/**`, `lib/game-engine/runtime.ts`,
  `lib/game-engine/GameRenderer.ts`.
  Shared-risk locks: none beyond owned starter generation files.
  Dev server: none.
  Validation: starter generation tests, starter prompt contract tests,
  `npm test`, `npm run lint`, `npx tsc --noEmit`, `git diff --check`.
  Working features update: deferred to S12.

- Slice S3: Harden catch/avoid runtime and canvas UX.
  Status: parallel-eligible after S1.
  Depends on: S1.
  Parallel with: S2 and S5 if ownership remains disjoint.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: `lib/game-engine/runtime.ts`, `lib/game-engine/runtime.test.ts`,
  `lib/game-engine/GameRenderer.ts`, `lib/game-engine/GameRenderer.test.ts`,
  `components/game-engine/GameCanvas.tsx`,
  `components/game-engine/GameCanvas.test.tsx`.
  Avoids: starter prompt files, app route files, database files.
  Shared-risk locks: none.
  Dev server: optional, use port 3001 if browser verification is needed.
  Validation: runtime and renderer tests, component tests, Playwright smoke if
  UI behavior changes, full verification commands.
  Working features update: deferred to S12.

- Slice S4: Add arcade-specific Chatty patch operations.
  Status: serial after S2 and S3 because it depends on stable document shapes
  and runtime semantics.
  Depends on: S2, S3.
  Parallel with: none.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: `lib/game-engine/domainOperations.ts`,
  `lib/game-engine/domainOperations.test.ts`,
  `lib/game-engine/operations.ts`, `lib/game-engine/operations.test.ts`,
  `lib/game-engine/logging.ts`, `lib/game-engine/logging.test.ts`,
  relevant server actions in `app/(app)/games/[id]/actions.ts` only as needed.
  Avoids: New Game modal UX and asset generation files.
  Shared-risk locks: game document operation contract.
  Dev server: none unless a UI bug requires browser verification.
  Validation: operation tests, logging tests, starter generation regression,
  full verification commands.
  Working features update: deferred to S12.

- Slice S5: Improve the New Game and editor arcade UX.
  Status: parallel-eligible after S2; must not overlap S3 files.
  Depends on: S2.
  Parallel with: S3 if coordinated.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: `app/(app)/my-games/NewGameStarterModal.tsx`,
  `app/(app)/my-games/actions.ts`,
  `app/(app)/my-games/starterActionState.ts`,
  `app/(app)/my-games/*.test.ts`,
  `components/game-engine/PixiChattyPanel.tsx`,
  `components/game-engine/PixiChattyPanel.test.tsx`,
  `tests/e2e/arcade-starter.spec.ts`.
  Avoids: runtime internals except through existing props and actions.
  Shared-risk locks: none.
  Dev server: port 3001 for Playwright.
  Validation: focused action/component tests, Playwright arcade starter E2E,
  full verification commands.
  Working features update: deferred to S12.

- Slice S6: Add arcade play telemetry and balancing observations.
  Status: parallel-eligible after S3 if it uses existing `events` payloads and
  does not add migrations; serial if schema changes become necessary.
  Depends on: S3.
  Parallel with: S5 if no shared files overlap.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: event payload assembly near play-mode logging, targeted tests, and
  admin display only if needed.
  Avoids: migrations unless Tony explicitly accepts a schema slice.
  Shared-risk locks: event logging and admin surfaces if touched.
  Dev server: optional port 3001.
  Validation: event logging tests, consent gating regression, full verification.
  Working features update: deferred to S12.

- Slice S7: Add dodge/collect survival starter kit.
  Status: serial after S2, S3, and S4.
  Depends on: S2, S3, S4.
  Parallel with: none for the first pass because it touches shared engine,
  starter, and operation contracts.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: starter prompt templates/capabilities, `lib/game-engine/types.ts`,
  document validation, runtime, renderer, starter generation, and tests needed
  for the new kit.
  Avoids: soft-shooter and maze work.
  Shared-risk locks: game document schema and arcade-loop mode contract.
  Dev server: port 3001 for browser verification.
  Validation: new red/green tests at starter, document, runtime, renderer, and
  E2E levels; full verification.
  Working features update: deferred to S12.

- Slice S8: Add arcade asset personalization.
  Status: parallel-eligible after S4, but serialize with S7 if both need the
  same asset roles or visual contracts.
  Depends on: S4.
  Parallel with: S6 if disjoint.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: asset role metadata, arcade-safe asset prompts, image preview accept
  flow tests, and Chatty image affordances for arcade object roles.
  Avoids: database migrations and unrelated asset catalog refactors.
  Shared-risk locks: generated asset approval path if touched.
  Dev server: port 3001 for image approval E2E if UI changes.
  Validation: asset catalog tests, image preview tests with
  `FMS_FAKE_IMAGE_GENERATION=1`, Playwright image approval path if changed,
  full verification.
  Working features update: deferred to S12.

- Slice S9: Add safe soft-shooter wave starter kit.
  Status: serial after S7 and S8.
  Depends on: S7, S8.
  Parallel with: none for first pass.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: projectile components, cooldown rules, wave spawners, safe encounter
  transformations, starter templates, runtime, renderer, operations, and tests.
  Avoids: maze/dot collector and online/social features.
  Shared-risk locks: game document schema and safe-combat boundary.
  Dev server: port 3001 for browser verification.
  Validation: unit tests, renderer tests, Playwright soft-shooter starter path,
  safety prompt fixtures, full verification.
  Working features update: deferred to S12.

- Slice S10: Add smaller maze/dot collector starter kit.
  Status: serial after S7; may run before or after S9 based on product
  priority, but should not run in parallel with S9 on the same engine files.
  Depends on: S7.
  Parallel with: none for first pass.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: grid or maze validation, pellet pickups, simple patrol hazards,
  starter templates, runtime and renderer tests.
  Avoids: full Pac-Man clone behavior, complex enemy AI, public leaderboards.
  Shared-risk locks: game document schema and terrain/grid validation.
  Dev server: port 3001 for browser verification.
  Validation: document validation, runtime tests, Playwright maze starter path,
  full verification.
  Working features update: deferred to S12.

- Slice S11: Polish, accessibility, and age-fit pass.
  Status: serial after S7 and at least one of S9 or S10.
  Depends on: S7 and either S9 or S10.
  Parallel with: none.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: UI copy, suggested prompts, difficulty presets, reduced-motion and
  readability settings, Playwright coverage for mobile and desktop viewports.
  Avoids: adding new game types.
  Shared-risk locks: visible UX strings and editor surfaces.
  Dev server: port 3001.
  Validation: Playwright desktop/mobile, component tests, full verification.
  Working features update: deferred to S12.

- Slice S12: Integration, working features, and release-readiness docs.
  Status: serial final slice.
  Depends on: S1 through S11 as selected for the release.
  Parallel with: none.
  Target base and PR base: `feat/arcade-game-creation-v1`.
  Owns: `docs/product/working-features.md`, final plan updates, final
  regression fixes discovered while validating the combined behavior.
  Avoids: new feature scope.
  Shared-risk locks: `docs/product/working-features.md`.
  Dev server: port 3001 for final E2E.
  Validation: `npm test`, `npm run lint`, `npx tsc --noEmit`, relevant
  Playwright suites, manual smoke path.
  Working features update: owns the combined update.

## Surprises & Discoveries

- Observation: the app already has more arcade functionality than the older
  final architecture recommendation implied.
  Evidence: `lib/starter-prompts/templateCatalog.ts` exposes
  `pixi-catch-avoid-arcade`, `lib/starter-prompts/capabilityRegistry.ts` marks
  `arcade-catch-avoid-loop` as `supported_now`, and `lib/game-engine/types.ts`
  has `arcade-loop`, `arcadeObject`, `fallingMotion`, and `spawner`.

- Observation: the current catch/avoid prompt interpretation is intentionally
  narrow.
  Evidence: `buildArcadeCatchAvoidSeed` in
  `lib/starter-prompts/starterGeneration.ts` currently recognizes exact
  examples rather than the broader arcade prompt family in the corpus.

- Observation: full `npm test` in this worktree depends on local Supabase test
  environment variables being present.
  Evidence: earlier runs failed before DB-backed suites ran because
  `createAdminClient` threw "Missing NEXT_PUBLIC_SUPABASE_URL or
  SUPABASE_SERVICE_ROLE_KEY"; after the local env file was present, the
  2026-06-17 visual-default follow-up run passed with 60 files and 535 tests.

- Observation: S6 play outcome telemetry does not need a database migration.
  Evidence: `logV1PlayEvent` already writes structured JSON to
  `events.payload`; `buildV1PlayEventPayload` now adds bounded
  `play_outcome` keys there and `lib/game-engine/loggingPayload.test.ts`
  verifies raw prompt-like fields are not copied.

- Observation: the S7 dodge/collect kit can reuse the existing Pixi V1 arcade
  runtime rather than adding a separate motion system.
  Evidence: `arcade-loop` already has score, lives, retry, timers,
  deterministic falling motion, and spawners. S7 adds `dodge-collect` as a
  validated mode and starter documents use falling hazards plus optional
  collectibles with a completion timer.

- Observation: the generated image approval gate already carries a signed
  `assetKind` through preview, retry, accept, reject, promotion, cleanup, save,
  and logging.
  Evidence: S8 expands that `assetKind` vocabulary to arcade roles and reuses
  `acceptPixiChattyImagePreviewForUser` instead of adding a second image
  workflow.

- Observation: catch/avoid and dodge/collect starters were mechanically
  different but visually under-differentiated.
  Evidence: the red regression for
  `gives catch/avoid and dodge/collect starters distinct default visuals`
  showed both starter documents used the same `#8fcf7a` scene background; code
  inspection also showed both paths shared the generic player, gem, and rock
  asset defaults before this follow-up.

## Decision Log

- Decision: build arcade functionality on the existing Pixi V1 game document
  and runtime rather than a separate arcade engine.
  Rationale: one engine keeps validation, versioning, Chatty operations,
  generated asset approval, consent-aware logging, and safety checks in one
  path.
  Date/Author: 2026-06-09, Codex.

- Decision: make catch/avoid the first polished arcade kit, then
  dodge/collect survival, then safe soft-shooter waves.
  Rationale: catch/avoid already exists and has the lowest complexity;
  dodge/collect reuses most of the same systems; soft-shooter is the best
  Galaga-like fit but adds projectiles, waves, and safe combat framing.
  Date/Author: 2026-06-09, Codex.

- Decision: defer Pac-Man-like maze chase until after grid validation and
  simple patrol hazards exist.
  Rationale: full Pac-Man-like behavior needs grid maps, pellet validation,
  chase behavior, power states, and level layout validation, which should not
  block the first arcade UX.
  Date/Author: 2026-06-09, Codex.

- Decision: keep the user experience chat-first and do not introduce a manual
  arcade game-content editor.
  Rationale: the product promise is that children direct Chatty and see bounded
  validated changes. Manual controls should stay limited to play, retry,
  restore, approve, and repair flows unless a later accepted plan changes that.
  Date/Author: 2026-06-09, Codex.

- Decision: record S6 arcade play outcomes in the existing event JSON payload
  instead of adding tables or columns.
  Rationale: the needed data is small, structured, and observational; using the
  existing append-only event payload avoids a schema slice while preserving the
  privacy boundary by whitelisting template id, completion, retries, score,
  lives, and elapsed milliseconds only.
  Date/Author: 2026-06-10, Codex.

- Decision: treat play-outcome template ids as a closed safe vocabulary.
  Rationale: document metadata is ultimately client-provided, so telemetry must
  not copy arbitrary strings into event payloads where raw child text could
  bypass consent filtering.
  Date/Author: 2026-06-10, Codex.

- Decision: implement S7 dodge/collect as a new `arcade-loop.mode` value on the
  existing arcade runtime.
  Rationale: the first playable version only needs one field, falling moving
  hazards, optional collectibles, lives, retry, and a survival timer, all of
  which fit the existing Pixi V1 document/runtime contracts.
  Date/Author: 2026-06-10, Codex.

- Decision: implement S8 arcade visual personalization by signing the requested
  arcade asset role into the existing image preview token and applying accepted
  images to the matching document entity.
  Rationale: reusing the existing approve/retry/cancel gate preserves the
  privacy, consent, temporary-storage, promotion, cleanup, and version-save
  boundaries while allowing arcade player, collectible, hazard, and background
  visuals to be personalized without a new asset pipeline.
  Date/Author: 2026-06-11, Codex.

- Decision: use accepted shared-catalog arcade assets for deterministic
  catch/avoid starter defaults, and keep true prompt-specific generated art
  behind the existing approval gate.
  Rationale: the branch already has approved star-catcher arcade assets that
  solve the same-looking catch/avoid game immediately. Automatically generating
  prompt-specific rocket, asteroid, or gem art during New Game would bypass the
  established generated-asset approval flow, so the deterministic starter uses
  distinct defaults first and leaves exact custom art to Chatty image previews.
  Date/Author: 2026-06-17, Codex.

## Outcomes & Retrospective

S1 established the arcade contract roadmap. The starter prompt contract now
keeps `pixi-catch-avoid-arcade` as the only available arcade template while
tracking planned deferred kits for dodge/collect, flappy/runner, soft-shooter,
maze/dot collector, and physics toy prompts. Future runtime and editor slices
can now implement those kits against explicit template, capability, and corpus
fixture IDs.

S2 through S5 made the first arcade path credible from New Game through Chatty.
Catch/avoid prompt parsing now handles common clear phrasing while rejecting
unsupported social, timer, platform, leaderboard, and protected-scope add-ons.
The runtime, canvas HUD, retry flow, New Game modal, editor suggestions, and
arcade domain operations now support a child-facing catch/avoid creation and
editing loop without exposing raw document details.

S6 added lightweight arcade play outcome telemetry without changing privacy or
event schema boundaries. Play start/end logging records bounded structured
metadata such as template ID, score, lives, retry count, completion state, and
elapsed play time while avoiding raw prompt or gameplay text.

S7 through S10 expanded the playable arcade family. Dodge/collect survival,
safe soft-shooter, and maze/dot collector starters now have explicit templates,
capabilities, document validation, runtime behavior, rendering, operations
preservation, and focused New Game E2E coverage. Soft-shooter generation stays
safe by rejecting weapon, enemy, destruction, and injury wording. Maze/dot
generation uses original terrain and patrol hazards rather than exact
Pac-Man-like clone behavior.

S8 added role-aware arcade image personalization through the existing generated
image preview approval path. Accepted previews can update arcade player,
collectible, hazard, or background roles while preserving the private-preview,
public-promotion, cancel/retry, and append-only versioning boundaries.
Projectile and effect preview roles are rejected before promotion or save until
those roles have visible document targets.

S11 added age-fit generated arcade defaults. Age 5-7 arcade starters use easy
difficulty, slower player movement, larger catch hitboxes, and smaller avoid
hitboxes. Older age bands preserve the existing normal template defaults.

S12 updated the product working-features source of truth and release-readiness
notes for the combined arcade V1 state. During S12, local full verification was
blocked in this worktree by missing Supabase environment variables, so focused
starter/engine tests, lint, typecheck, and `git diff --check` were used on each
slice, and each code slice completed the local review plus GitHub PR wait loop
before merging into the integration branch.

The PR #203 visual-default follow-up corrected under-differentiated arcade
starter output discovered during manual testing. Catch/avoid and dodge/collect
starter documents now open with different default scene colors, player visuals,
collectible visuals, and hazard visuals before any generated-asset edits. In
the environment used for that follow-up, full `npm test` also passed once local
Supabase test variables were available.

## Context and Orientation

Future Maker Studio uses Next.js for the app shell, React for editor UI, and a
Pixi-based game engine for rendering and runtime behavior. A game document is a
structured JSON-like object saved in Supabase through `game_documents` and
`game_document_versions`. The game document is the source of truth for authored
game content. Runtime play state, such as the current score or current lives in
one play session, is separate from the authored document.

Chatty is the child-facing assistant inside the editor. Chatty must not write
arbitrary source code. It should produce bounded domain operations. A domain
operation is a typed request such as "set arcade lives to 5" that the server
converts into lower-level document operations, validates, saves as a new
version, and logs. If validation fails, the saved document must remain
unchanged.

The New Game flow lives in `app/(app)/my-games/NewGameStarterModal.tsx` and
server actions in `app/(app)/my-games/actions.ts`. Starter prompt
classification and document generation live under `lib/starter-prompts/**`.
The core game document types, validation, operations, runtime, and rendering
live under `lib/game-engine/**`. The editor UI lives under
`components/game-engine/**`. E2E tests live in `tests/e2e/**`.

The current catch/avoid arcade model means: the player moves a catcher object,
good objects fall into the field, bad objects also fall, touching a good object
adds score, touching a bad object removes a life, reaching the win score
completes the game, reaching zero lives ends the game, and retry resets runtime
state without rewriting the authored document.

The desired arcade V1 family means:

- Catch/avoid: falling good and bad objects.
- Dodge/collect survival: the player moves in a bounded field while hazards
  move around and optional rewards are collected.
- Safe soft-shooter waves: the player fires harmless projectiles such as
  bubbles, paint, stars, or snowballs at simple incoming objects.
- Maze/dot collector: the player collects dots or themed pickups in a simple
  maze with patrol hazards, not full Pac-Man clone behavior.

Every slice must keep parent-only auth, pseudonymization, COPPA-gated raw AI
text, append-only events and consent records, encrypted safety trigger content,
and generated-asset approval intact.

## Desired User Experience

The finished arcade experience should feel like this:

1. On `/my-games`, the child opens New Game and types a natural prompt. The
   prompt can be short, misspelled, theme-heavy, or reference a familiar genre.
2. The app chooses the closest supported arcade starter kit without asking a
   questionnaire. It asks one clarifying question only when two materially
   different first games are equally likely or when the prompt cannot be safely
   reduced.
3. If the prompt is supported, the child lands in the editor with a playable
   game and a child-facing summary such as "I made a space arcade game where
   you move the rocket, catch moon cheese, avoid asteroids, and retry if you
   lose all your hearts."
4. If the prompt is too broad, unsupported, branded, social, or safety
   sensitive, the app gives a constrained alternative or a safety block without
   mutating a document.
5. The editor shows Play and Chatty as the main controls. The child can play,
   lose, retry, win, and return to editing.
6. Chatty suggested prompts are arcade-aware: "make it easier," "add a heart,"
   "make the falling things slower," "change the gems," "add a second round,"
   or "make the hazards friendlier."
7. Every accepted Chatty edit saves a new document version and shows what
   changed. The child can restore an earlier version.
8. Image generation remains approval-gated: generated sprites or backgrounds do
   not become saved game assets until the child chooses Use this.
9. The app logs structured outcomes tied to the active session without storing
   raw child text when `ai_logging` consent is off.

## Plan of Work

Milestone 1 establishes evidence and routing. At the end, the codebase should
have representative arcade fixtures for catch/avoid, dodge/collect,
soft-shooter, maze/dot collector, and unsupported arcade-adjacent prompts. The
capability registry and template catalog should clearly say which templates are
available now and which are planned. This enables future agents to add behavior
against a stable contract instead of arguing about priority again.

Milestone 2 deepens catch/avoid creation. At the end, common prompt variants
from the corpus should create playable catch/avoid games, not just exact
strings. Examples include "a cloud catches raindrops and avoids lightning,"
"catch tacos but avoid peppers," and "rocket gets moon cheese but avoids
asteroids." The visible result is still one simple arcade scene, but it should
preserve the child's theme in title, summary, player, collectible, hazard, and
objective labels.

Milestone 3 polishes the catch/avoid play loop. At the end, the runtime and
canvas should make score, lives, win, game over, and retry obvious on desktop
and mobile-sized viewports. Keyboard and touch or pointer control should feel
fair. Younger children should get generous hitboxes and slower defaults.
Older children should be able to ask for harder difficulty.

Milestone 4 makes Chatty a credible arcade editor. At the end, Chatty should
support arcade-specific patch prompts without replacing the whole game. The
minimum edit set is lives, difficulty, spawn rate, player speed, timer, and
themed object changes. Each edit should produce a clear summary and a new
document version.

Milestone 5 improves the New Game and editor UX around arcade. At the end, the
New Game modal should show child-facing support feedback instead of raw
technical classification details, and the editor should present arcade-aware
suggested prompts and summaries. This is where the experience starts to feel
like a product rather than an internal contract tester.

Milestone 6 adds dodge/collect survival. At the end, prompts about dodging
asteroids, laser walls, clouds, cubes, classroom fans, or similar moving
hazards can become a playable field-survival game. This kit should reuse the
arcade-loop score/lives/retry model but add moving hazards and optional
collectibles that are not simply falling straight down.

Milestone 7 adds arcade asset personalization. At the end, a child can ask for
safe visual changes to the player, collectible, hazard, or background, approve
or reject generated previews, and see accepted assets fit the arcade scene.
This must reuse the existing private preview, Use this, Try again, Cancel,
promotion, and cleanup flow.

Milestone 8 adds safe soft-shooter waves. At the end, Galaga-like prompts can
be transformed into a safe original game where the player shoots harmless
projectiles at incoming objects or targets. The game should avoid realistic
weapons, injury, or punitive framing. It should support waves, cooldowns, hit
effects, score, lives, retry, and clear child-facing language.

Milestone 9 adds the smaller maze/dot collector. At the end, Pac-Man-like
requests can become an original dot-collector maze with simple patrol hazards.
This is not a clone and should not include complex enemy AI at first. The first
version should prove grid validation, pickups, simple hazards, and retry.

Milestone 10 integrates, documents, and verifies the whole arcade V1
experience. At the end, `docs/product/working-features.md` should explain the
post-merge arcade behavior and how to test it. The final integration PR should
be reviewed and left open for Tony before any merge to `main`.

## Concrete Steps

Before implementation, create the integration branch:

    cd C:\Users\Tony Passavanti\.codex\worktrees\bc80\future-maker-app
    git fetch origin
    git switch main
    git pull --ff-only
    git switch -c feat/arcade-game-creation-v1

For each implementation slice, create a slice branch from the integration
branch. Example:

    git switch feat/arcade-game-creation-v1
    git pull --ff-only
    git switch -c feat/arcade-catch-avoid-prompts

Each code slice must begin with the `AGENTS.md` slice plan:

- Behavior: one sentence with one behavior.
- Zone: 1 pure logic, 2 DB, 3 UI, or 4 auth.
- Test level: unit, integration, or E2E.
- First failing test: file path and test name.
- Why it fails now: missing code path.
- Out of scope.
- Files likely to change.

The usual red/green/refactor loop applies. For docs-only edits, tests are
exempt but `git diff --check` still runs. For non-documentation changes, run a
local Codex code review before committing, then use the GitHub PR reviewer loop
after pushing.

## Slice Details

S1 enables reliable planning. Add arcade fixture prompts that represent
catch/avoid, dodge/collect, soft-shooter, maze/dot collector, flappy/runner,
physics toy, leaderboard/social, and voice-chat cases. Keep exact prompt text
copied from `docs/Planning/starter-prompt-research/prompts/all-prompts.md`.
Update template and capability tests so only the current catch/avoid kit is
available now, while planned kits are explicit and cannot be selected for
`supported_now` plans.

S2 enables broader creation of the first arcade kit. Extend
`buildArcadeCatchAvoidSeed` or replace it with a small deterministic extractor
that recognizes common catch/avoid phrasing without becoming a general AI
planner. It should extract a player label, good object label, bad object label,
theme label, and objective label. When it is unsure, it should return a
retryable classification rather than inventing a misleading game.

S3 enables a better first play. Improve the runtime and canvas UX for the
existing catch/avoid loop. Verify that score and lives update, spawned objects
are readable, retry works by keyboard and visible control where appropriate,
and the canvas does not overlap UI on small screens. This slice should also
define fairness caps for age bands, such as lower starting speed and larger
hitboxes for ages 5-7.

S4 enables chat-only arcade editing. Add or harden domain operations for the
edits kids naturally ask for: set lives, set difficulty, set spawn rate, set
timer, make player faster or slower, change collectible label or asset, change
hazard label or asset, and add an arcade checkpoint only when the selected
template supports it. Reject operations that would corrupt the game, such as
avoid objects awarding score or catch objects removing lives.

S5 enables product-quality creation feedback. Replace technical classification
output in the New Game modal with child-facing support feedback. Keep technical
data in tests and logs, not as the primary child UI. Add arcade-aware suggested
prompts in `PixiChattyPanel` when `document.metadata.template` is an arcade
template. Add an E2E test for creating an arcade game, playing it, editing it
with Chatty, and seeing the version history update.

S6 enables learning from play without over-collecting. Add minimal structured
play outcome metadata such as template ID, completed true/false, retry count,
final score, lives remaining, and elapsed play time. Do not store raw prompts
unless `ai_logging` allows it. If existing `events` payloads can carry this
metadata safely, do not add a migration. If a migration becomes necessary,
pause and update this plan with the schema design before implementation.

S7 enables the second arcade kit. Add a `pixi-dodge-collect-arcade` planned
then available template and `arcade-dodge-collect-loop` capability. Extend the
game document and runtime with bounded moving hazards or patrol motion. Keep
the first version to one field, one player, one collectible type, one hazard
type, lives, retry, and optional win score or survival timer.

S8 enables arcade visual personalization. Add asset role handling for
`arcade-player-object`, `collectible`, `hazard`, `projectile`, `effect`, and
`background` where needed. Use generated image previews only behind the
existing approve/retry/cancel gate. Normalize accepted assets so their
dimensions, anchor assumptions, and style contract fit `pixi-overhead-arcade-v1`.

S9 enables Galaga-like requests safely. Add a `pixi-soft-shooter-arcade`
template and `arcade-soft-shooter-loop` capability. Introduce harmless
projectiles, cooldowns, target hit outcomes, simple waves, and safe copy. The
first implementation should support one projectile type and one incoming
object type. It should not include real weapons, enemy injury, online
leaderboards, or complex boss phases.

S10 enables a smaller Pac-Man-like substitute. Add a
`pixi-maze-dot-collector` template and `arcade-maze-dot-loop` capability.
Represent the maze as validated grid or terrain data with clear walkable and
blocked cells. Add pellets or themed pickups, simple patrol hazards, and retry.
Do not implement full chase/scatter AI, exact Pac-Man layouts, or power-state
copying in V1.

S11 enables age-fit polish. Tune difficulty, copy, hitboxes, animation intensity,
sound toggles, reduced motion, readable colors, and suggested prompts by age
band. Ensure older children can ask for more precision without seeing raw JSON
or code. Ensure younger children get short summaries and forgiving defaults.

S12 enables release readiness. Update `docs/product/working-features.md`,
refresh this ExecPlan with actual outcomes, run full verification, manually
exercise the demo flow, open the final integration PR to `main`, complete the
review loop, and leave the PR unmerged for Tony.

## Validation and Acceptance

Every code slice must run the targeted test that was red first, then the
verification commands required by the repo unless the slice plan explicitly
justifies a narrower docs-only validation.

Common commands:

    npm test
    npm run lint
    npx tsc --noEmit
    git diff --check

Focused starter prompt command:

    npx vitest run lib/starter-prompts/fixtures.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/starterGeneration.test.ts

Focused game engine commands will vary by slice, but typical examples are:

    npx vitest run lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts lib/game-engine/GameRenderer.test.ts
    npx vitest run lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/game-engine/logging.test.ts

For UI slices, start the dev server on a slice-specific port and run Playwright:

    npm run dev -- -p 3001
    npx playwright test tests/e2e/arcade-starter.spec.ts

Overall acceptance for arcade V1:

- A supported catch/avoid prompt creates a playable arcade game from the New
  Game modal.
- The game opens in the editor and can be played immediately.
- Score, lives, win, game-over, and retry are visible and correct.
- Chatty can make bounded arcade edits without replacing the whole game.
- Every accepted edit saves a new document version and can be restored.
- Unsupported or unsafe arcade-adjacent prompts return constrained or blocked
  responses without mutating a saved document.
- Generated arcade assets require approval before they affect the saved game.
- Play events and AI interactions remain pseudonymized and consent-aware.
- The app passes `npm test`, `npm run lint`, `npx tsc --noEmit`, and the
  arcade E2E test suite selected for the release.

## Idempotence and Recovery

All implementation slices should be additive and retryable. If a generated
starter plan is invalid, the server must return validation guidance without
creating or mutating a saved document. If saving a new project fails after
inserting the project row, `app/(app)/my-games/actions.ts` already follows the
pattern of deleting the incomplete project; preserve that behavior.

Do not run destructive git commands. Do not reset or discard user work. If
parallel slices collide on a shared-risk file, stop and update this ExecPlan
before continuing. If a slice discovers that a database migration is required,
pause, add a migration-specific slice with Zone 2 integration tests, and
serialize that work.

If a planned arcade template proves too complex, keep the previous template
stable and mark the new template as planned or deferred in
`lib/starter-prompts/templateCatalog.ts` and
`lib/starter-prompts/capabilityRegistry.ts`. Do not expose a template as
available until generation, validation, runtime, rendering, Chatty copy, and
tests all work.

## Interfaces and Dependencies

No new npm dependency is planned. Use existing Next.js, React, Pixi, Vitest,
Playwright, Supabase, and shadcn/lucide tooling.

Expected template IDs by the end of the initiative:

- `pixi-catch-avoid-arcade`: available first and hardened.
- `pixi-dodge-collect-arcade`: available after S7.
- `pixi-soft-shooter-arcade`: available after S9.
- `pixi-maze-dot-collector`: available after S10 if included in V1.

Expected capability IDs:

- `arcade-catch-avoid-loop`: already supported now.
- `arcade-dodge-collect-loop`: planned, then supported now after S7.
- `arcade-soft-shooter-loop`: planned, then supported now after S9.
- `arcade-maze-dot-loop`: planned, then supported now after S10.

Expected game document direction:

- Extend the existing `arcade-loop` system instead of adding a parallel
  arcade-only document root.
- Add new arcade modes only when each mode has validation and runtime behavior.
- Keep authored document state separate from runtime play state.
- Keep generated asset references limited to bundled, shared warehouse, or
  approved project-generated assets.

Expected Chatty operation direction:

- Domain operations remain bounded and typed.
- The server converts domain operations into validated document operations.
- Invalid operation batches do not mutate saved documents.
- Operation summaries stay child-facing and avoid raw schema terms.

## Artifacts and Notes

The prompt corpus evidence lives in
`docs/Planning/starter-prompt-research/arcade-first-priority-audit.md`.

Key current code paths:

    lib/starter-prompts/templateCatalog.ts
    lib/starter-prompts/capabilityRegistry.ts
    lib/starter-prompts/starterGeneration.ts
    lib/game-engine/types.ts
    lib/game-engine/document.ts
    lib/game-engine/runtime.ts
    lib/game-engine/GameRenderer.ts
    components/game-engine/GameCanvas.tsx
    components/game-engine/PixiChattyPanel.tsx
    app/(app)/my-games/NewGameStarterModal.tsx
    app/(app)/my-games/actions.ts
    app/(app)/games/[id]/actions.ts

Revision note, 2026-06-09: Initial ExecPlan created to turn the arcade-first
research decision into an implementation roadmap with slice order,
parallelization, validation gates, and user-visible acceptance criteria.

Revision note, 2026-06-10: S6 progress, validation output, and the event-payload
telemetry decision were recorded after implementing arcade play-ended outcome
metadata without a schema migration.

Revision note, 2026-06-10: S6 local review findings were recorded, including
the safe template-id allowlist and the added Supabase-backed persisted payload
regression.

Revision note, 2026-06-10: S7 progress, validation output, and the decision to
ship dodge/collect as an `arcade-loop.mode` extension were recorded.

Revision note, 2026-06-11: S8 progress, validation output, and the decision to
reuse the signed image preview approval gate for arcade asset roles were
recorded.
