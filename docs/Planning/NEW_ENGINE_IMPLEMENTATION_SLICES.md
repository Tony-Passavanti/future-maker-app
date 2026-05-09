# New Engine Implementation Slices

This document breaks the first replacement-engine build into repo-compliant implementation slices.

Note: for Pixi-backed top-down customization work, use
`docs/Planning/PIXI_JSON_GAME_CUSTOMIZATION_EXECUTION_GUIDE.md` and
`docs/Planning/PIXI_JSON_GAME_DOCUMENT_CONTRACT.md` as the current execution
documents. Those docs supersede this file where they are more specific about
Pixi JSON document operations, the existing `lib/game-engine` implementation,
autonomous PR handling, and GitHub PR reviewer polling.

Each slice should add one behavior, use the lowest meaningful test level, and preserve the ability to review or roll back the branch.

Before editing App Router files, read the relevant Next.js docs under `node_modules/next/dist/docs/` because this repo's `AGENTS.md` explicitly warns that this Next.js version has breaking changes.

## 1. Assumptions

- The build branch is production-oriented, not throwaway.
- The first runtime is 2D.
- The canonical state is a game document, not React state, Canvas calls, or provider-specific AI output.
- The first playable preset is top-down adventure on top of a generic 2D scene/entity/component model.
- Runtime logic is custom TypeScript and independent from React, Next.js, PixiJS, Supabase, and AI providers.
- PixiJS owns full game-scene rendering.
- React owns editor chrome only.
- PixiJS is mounted through a pure renderer class and a thin React wrapper.
- React-Pixi is not used in V1.
- V1 uses custom lightweight top-down movement/collision, not Matter.js or Rapier.
- V1 uses continuous world units plus optional grid metadata.
- V1 uses an asset manifest with bundled sprites first and spritesheet support later.
- V1 supports simple named frame animations.
- V1 uses an input action abstraction with keyboard/pointer first and gamepad later.
- AI edits eventually produce structured operations against the game document.
- AI-generated HTML/JavaScript in an iframe is deferred indefinitely and is not part of V1.
- The current Platformer editor can remain as legacy mode while the new path is incomplete, but does not require long-term public compatibility before first release.
- Persistence starts in memory; when save/load begins, use real versioned game document persistence rather than `projects.game_state`.
- Asset references belong in the document from the start, with primitive fallback and a few bundled sample assets early.
- V1 logging includes manual operations, saves, play starts/ends, prompts, proposed AI operations, applied AI operations, and safety filter triggers.
- Existing local Platformer projects do not require migration.
- `pixi.js` is approved for installation when the renderer slice begins.
- Every installed package must be documented in `docs/Planning/NEW_ENGINE_DEPENDENCY_DECISIONS.md`.

## 2. Branch And PR Policy

The source of truth for branch flow is `docs/Planning/NEW_ENGINE_V1_BUILD_PLAN.md` Section 2, `Branch Strategy`.

- Use `feat/new-engine-v1` as the integration target.
- Each slice should land through a branch and PR targeting `feat/new-engine-v1` when practical.
- Slice PRs may be squash-merged into `feat/new-engine-v1` after required code review is complete, findings are remedied or explicitly resolved, and required checks pass.
- Agents may perform those slice squash merges autonomously into `feat/new-engine-v1`.
- Agents must not merge `feat/new-engine-v1` into `main` without Tony's explicit approval.
- Agents must not push or merge anything that targets `main` without Tony's explicit approval.

## 3. Autonomous Run Instructions

Start conditions:

- Work from `feat/new-engine-v1`, not `main`.
- Start each slice from an up-to-date feature branch.
- Do not work in a dirty tree unless all dirty files are part of the current slice.
- If unrelated changes are present, stop and ask for cleanup instead of mixing work.
- Read `AGENTS.md`, `CLAUDE.md`, `Todo.md`, `docs/development/tdd-rules.md`, and `docs/development/workflow.md` before implementation.
- Before editing App Router files, read the relevant Next.js docs under `node_modules/next/dist/docs/`.

Per-slice workflow:

- Create a slice branch from `feat/new-engine-v1` when practical.
- State the behavior, zone, test level, first failing test, why it fails, out of scope, and files likely to change.
- Write the failing test first for non-exempt slices.
- Run the targeted test and capture the failing output.
- Implement the minimum code needed to pass.
- Run the targeted test and capture the passing output.
- Run broader verification at the milestone boundaries in this document.
- Update `docs/product/working-features.md` for user-visible behavior when required by repo workflow.
- If a dependency is installed, update `docs/Planning/NEW_ENGINE_DEPENDENCY_DECISIONS.md` in the same slice.
- Run local code review before staging/committing non-documentation changes.
- Remedy or explicitly resolve review findings before merging the slice PR.
- Squash-merge the slice PR into `feat/new-engine-v1` only after review/remediation/checks are complete.
- After merging a slice PR, update from `feat/new-engine-v1`, create the next slice branch, and continue with the next slice.
- Continue through the full slice plan until all slices are complete or a stop condition is hit.
- Do not stop after Slice 1 unless a stop condition is triggered.

Package install rules:

- `pixi.js` is pre-approved for the renderer slice.
- Other packages may be installed only if the slice requires them and the dependency decision log explains the need.
- Do not install packages speculatively.
- Do not install a package without documenting alternatives considered and why the install was the right approach.

Stop conditions:

- The next step would target `main`.
- The worktree contains unrelated changes that make authorship unclear.
- A dependency cannot be justified in the dependency decision log.
- A safety or consent boundary would be weakened.
- Runtime code starts depending on React or arbitrary AI-generated app code.
- A test fails for a reason outside the current slice.

## 4. Slice Order

### Slice 1: Define the V1 game document model

Behavior:

- Normalize a V1 game document into a safe canonical shape with a top-down starter preset.

Zone:

- Zone 1, pure logic.

Test level:

- Unit test with Vitest.

First failing test:

- `lib/game-engine/document.test.ts`
- `normalizes the default top-down game document`

Why it fails now:

- `lib/game-engine/document.ts` and the V1 document types do not exist.

Files likely to change:

- `lib/game-engine/types.ts`
- `lib/game-engine/defaultDocument.ts`
- `lib/game-engine/document.ts`
- `lib/game-engine/document.test.ts`

Default document requirements:

- One top-down starter scene.
- One player-controlled character.
- Four boundary walls or equivalent room bounds.
- Three collectibles.
- One goal/exit.
- Several decorations.
- One interactable item.
- One NPC with short dialogue.

Document schema requirements:

- Entity IDs are globally unique within the full document.
- Scene IDs are globally unique within the full document.
- Asset IDs are globally unique within the asset manifest.
- IDs use kebab-case.
- `kind` provides editor semantics; runtime behavior comes from components.
- Extra compatible components are allowed when their component schema is valid.
- Every entity has `transform`.
- `transform.position` uses continuous world units.
- `transform.size` uses positive width and height.
- `transform.layer` defaults to `0`.
- Lower `transform.layer` renders behind higher `transform.layer`.
- Same-layer entities render in scene entity order.
- Layer must be an integer from `-100` to `100`.
- Visuals support `primitive` mode and `asset` mode.
- Primitive visuals support `rectangle` and `circle`.
- Primitive colors, asset tints, and background colors must be hex.
- Asset visuals reference an asset manifest item by stable `assetId`.
- Asset animation names, if present, must exist on the referenced asset.
- Opacity defaults to `1` and must be between `0` and `1`.
- Colliders support `rectangle` and `circle`.
- Rectangle colliders use override size if present, otherwise `transform.size`.
- Circle colliders use override radius if present, otherwise half the smaller transform dimension.
- Collider offset defaults to `{ x: 0, y: 0 }`.
- Trigger colliders detect overlap without blocking movement.

Required components by kind:

- `player`: `transform`, `visual`, `collider`, `playerControl`
- `solid`: `transform`, `visual`, `collider`, `solid`
- `collectible`: `transform`, `visual`, `collider`, `collectible`
- `goal`: `transform`, `visual`, `collider`, `goal`
- `hazard`: `transform`, `visual`, `collider`, `hazard`
- `item`: `transform`, `visual`, `collider`, `interaction`
- `npc`: `transform`, `visual`, `collider`, `interaction`, `dialogue`
- `decoration`: `transform`, `visual`

Test requirements:

- Default document normalizes successfully.
- `startSceneId` references an existing scene.
- Exactly one player exists in the start scene.
- At least one goal exists in the start scene.
- At least one interactable entity exists in the start scene.
- At least one NPC has dialogue.
- Every entity has a `transform` component.
- Every `interaction.action = "showDialogue"` entity has a `dialogue` component.
- Every dialogue component has at least one non-empty line.
- Asset references, if present, point to manifest items.
- Duplicate IDs are invalid.
- Invalid documents return `{ ok: false, issues }` with `path`, `code`, and `message`.
- Invalid saved documents do not silently fall back to the default document.

Out of scope:

- Runtime stepping.
- React components.
- Persistence.
- AI edits.

Verification:

- `npm test -- lib/game-engine/document.test.ts`

### Slice 2: Apply structured document operations

Behavior:

- Apply editor operations to a game document without mutating the original document.

Zone:

- Zone 1, pure logic.

Test level:

- Unit test with Vitest.

First failing test:

- `lib/game-engine/operations.test.ts`
- `updates an entity property without mutating the source document`

Why it fails now:

- No operation format or operation application function exists for the new game document.

Files likely to change:

- `lib/game-engine/operations.ts`
- `lib/game-engine/operations.test.ts`
- `lib/game-engine/types.ts`

Out of scope:

- UI controls.
- AI model calls.
- Persistence.

Initial low-level operation requirements:

- Support validated document operations needed by manual controls and Chatty domain operations.
- Manual controls are intentionally limited to rename game, rename scene, rename selected entity, select object, drag/move selected object, change selected entity color, choose selected entity asset from bundled samples, and adjust player speed.
- Chatty/domain operations can compile into low-level operations, but direct AI model calls are out of scope for this slice.
- Low-level operations should reject invalid paths, invalid entity IDs, invalid asset IDs, and invalid component payloads.

Verification:

- `npm test -- lib/game-engine/operations.test.ts`

### Slice 3: Initialize runtime state

Behavior:

- Create runtime state from a normalized game document.

Zone:

- Zone 1, pure logic.

Test level:

- Unit test with Vitest.

First failing test:

- `lib/game-engine/runtime.test.ts`
- `creates playable runtime state from the default document`

Why it fails now:

- No new-engine runtime state initializer exists.

Files likely to change:

- `lib/game-engine/runtime.ts`
- `lib/game-engine/runtime.test.ts`
- `lib/game-engine/types.ts`

Out of scope:

- Frame stepping.
- Rendering.
- Editor UI.

Verification:

- `npm test -- lib/game-engine/runtime.test.ts`

### Slice 4: Step the 2D runtime

Behavior:

- Advance a playable 2D runtime state from input and elapsed time.

Zone:

- Zone 1, pure logic.

Test level:

- Unit test with Vitest.

First failing test:

- `lib/game-engine/runtime.test.ts`
- `moves the player when right input is active`

Why it fails now:

- Runtime stepping does not exist for the new game document.

Files likely to change:

- `lib/game-engine/runtime.ts`
- `lib/game-engine/runtime.test.ts`
- `lib/game-engine/collision.ts`
- `lib/game-engine/types.ts`

Out of scope:

- Canvas rendering.
- Save/load.
- AI edits.

Verification:

- `npm test -- lib/game-engine/runtime.test.ts`

### Slice 5: Render the V1 game canvas

Behavior:

- Render a V1 runtime frame through PixiJS with primitive fallback and bundled sample asset support.

Zone:

- Dependency install plus Zone 3, UI.

Test level:

- Focused component test or narrow rendering test.

First failing test:

- `components/game-engine/GameCanvas.test.tsx`
- `renders the default game document`

Why it fails now:

- No new-engine Pixi renderer or canvas mount component exists.

Files likely to change:

- `package.json`
- `package-lock.json`
- `components/game-engine/GameCanvas.tsx`
- `components/game-engine/GameCanvas.test.tsx`
- `lib/game-engine/GameRenderer.ts`
- `lib/game-engine/render.ts`
- `docs/Planning/NEW_ENGINE_DEPENDENCY_DECISIONS.md`
- `public/game-engine-samples/*`

Out of scope:

- Editor controls.
- Project persistence.
- Chatty integration.
- React-Pixi.
- Phaser.

Verification:

- `npm test -- components/game-engine/GameCanvas.test.tsx`

### Slice 6: Build the replacement editor shell

Behavior:

- Render the replacement editor shell with the default V1 game document.

Zone:

- Zone 3, UI.

Test level:

- Component test or Playwright E2E, depending on route wiring.

First failing test:

- `components/game-engine/GameEditor.test.tsx`
- `shows the V1 editor preview and properties panel`

Why it fails now:

- No replacement editor component exists.

Files likely to change:

- `components/game-engine/GameEditor.tsx`
- `components/game-engine/GameEditor.test.tsx`
- `components/game-engine/GameCanvas.tsx`

Out of scope:

- Replacing `/games/[id]`.
- Saving.
- Chatty.

Verification:

- `npm test -- components/game-engine/GameEditor.test.tsx`

### Slice 7: Wire the editor route on the feature branch

Behavior:

- Load the replacement editor for an owned project route.

Zone:

- Zone 3 with auth/project integration risk.

Test level:

- Playwright E2E smoke.

First failing test:

- `tests/e2e/new-engine-editor.spec.ts`
- `loads the replacement editor for a new project`

Why it fails now:

- `/games/[id]` currently renders the Platformer editor.

Files likely to change:

- `app/(app)/games/[id]/page.tsx`
- `components/game-engine/GameEditor.tsx`
- `tests/e2e/new-engine-editor.spec.ts`

Out of scope:

- Deleting Platformer files.
- Chatty replacement.
- New database tables.

Verification:

- `npm run test:e2e -- tests/e2e/new-engine-editor.spec.ts`

### Slice 8: Add manual document editing

Behavior:

- Update V1 game document properties through editor controls.

Zone:

- Zone 3, UI.

Test level:

- Component test plus E2E if route behavior changes.

First failing test:

- `components/game-engine/GameEditor.test.tsx`
- `updates the preview when the player color changes`

Why it fails now:

- No V1 editor controls exist.

Files likely to change:

- `components/game-engine/GameEditor.tsx`
- `components/game-engine/GameEditor.test.tsx`
- `lib/game-engine/operations.ts`

Out of scope:

- Persistence.
- AI edits.
- Asset picking.

Verification:

- `npm test -- components/game-engine/GameEditor.test.tsx`

### Slice 9: Save and load V1 game documents

Behavior:

- Persist a V1 game document through versioned game document storage and restore it on reload.

Zone:

- Zone 2, database-backed persistence.

Test level:

- Integration test for persistence logic and Playwright E2E for the route.

First failing test:

- `lib/game-engine/saveDocument.test.ts`
- `saves a V1 game document version for an owned project`

Why it fails now:

- No V1 document persistence adapter or versioned game document tables exist.

Files likely to change:

- `supabase/migrations/*_game_documents.sql`
- `types/database.types.ts`
- `lib/game-engine/saveDocument.ts`
- `lib/game-engine/saveDocument.test.ts`
- `app/(app)/games/[id]/actions.ts`
- `components/game-engine/GameEditor.tsx`
- `tests/e2e/new-engine-save-load.spec.ts`

Out of scope:

- Storing new-engine documents in `projects.game_state`.
- Chatty.
- Full asset registry beyond document-level references.

Verification:

- `npm test -- lib/game-engine/saveDocument.test.ts`
- `npm run test:e2e -- tests/e2e/new-engine-save-load.spec.ts`

### Slice 10: Create V1 projects

Behavior:

- Create new projects with the V1 engine template.

Zone:

- Zone 2 for server action/persistence.

Test level:

- Integration test plus existing project E2E update.

First failing test:

- `app/(app)/my-games/actions.test.ts`
- `creates a V1 engine project for the active child`

Why it fails now:

- Project creation currently hardcodes `genre = "platformer"` and `template_id = "platformer-v1"`.

Files likely to change:

- `app/(app)/my-games/actions.ts`
- `app/(app)/my-games/actions.test.ts`
- `tests/e2e/new-game.spec.ts`

Out of scope:

- Multi-template selection UI.
- Migrating existing Platformer projects.

Verification:

- `npm test -- app/(app)/my-games/actions.test.ts`
- `npm run test:e2e -- tests/e2e/new-game.spec.ts`

### Slice 11: Add play mode for the V1 runtime

Behavior:

- Switch between edit mode and play mode in the V1 editor.

Zone:

- Zone 3, UI.

Test level:

- Playwright E2E.

First failing test:

- `tests/e2e/new-engine-play-mode.spec.ts`
- `enters and exits V1 play mode`

Why it fails now:

- V1 editor does not have a play-mode toggle.

Files likely to change:

- `components/game-engine/GameEditor.tsx`
- `components/game-engine/GameCanvas.tsx`
- `tests/e2e/new-engine-play-mode.spec.ts`

Out of scope:

- Session/event logging unless explicitly added in this slice.
- Full-screen polish.

Verification:

- `npm run test:e2e -- tests/e2e/new-engine-play-mode.spec.ts`

### Slice 12: Add first Chatty structured edit for V1

Behavior:

- Apply one bounded Chatty edit to the V1 game document.

Zone:

- Zone 1 for edit application.
- Zone 2/3 if wired through server actions and UI.

Test level:

- Unit test for edit application first, then integration or E2E if wired.

First failing test:

- `lib/game-engine/chattyOperations.test.ts`
- `converts a player color edit into a document operation`

Why it fails now:

- Chatty currently targets Platformer config edits.

Files likely to change:

- `lib/game-engine/chattyOperations.ts`
- `lib/game-engine/chattyOperations.test.ts`
- `lib/chatty/applyEdits.ts`
- `lib/chatty/anthropic.ts`
- `components/Chatty.tsx`

Out of scope:

- Broad AI redesign.
- Freeform code generation.
- Image generation.

Allowed first Chatty/domain operations:

- `renameGame`
- `renameScene`
- `renameEntity`
- `changeEntityColor`
- `changeEntityAsset`
- `moveEntity`
- `changePlayerSpeed`
- `changeNpcDialogue`
- `addCollectible`
- `addDecoration`
- `moveGoal`
- `changeWorldBackground`

Not in the first Chatty set:

- Add/remove scenes.
- Delete arbitrary entities.
- Add arbitrary components.
- Write scripts.
- Create rule graphs.
- Create dialogue trees beyond replacing short dialogue.
- Modify consent, safety, or logging behavior.

Verification:

- `npm test -- lib/game-engine/chattyOperations.test.ts`
- Targeted existing Chatty tests updated for the new path.

### Slice 13: Connect V1 manual, save, and play events

Behavior:

- Log V1 manual operations, document saves, play starts, and play ends with project and session context.

Zone:

- Zone 2, database/event integration.

Test level:

- Integration test.

First failing test:

- `lib/game-engine/logging.test.ts`
- `logs a V1 game save with project and session context`

Why it fails now:

- V1 engine actions do not emit engine-specific events.

Files likely to change:

- `lib/game-engine/logging.ts`
- `lib/game-engine/logging.test.ts`
- `app/(app)/games/[id]/actions.ts`
- `components/game-engine/GameEditor.tsx`

Out of scope:

- Analytics dashboard changes.
- Data export changes.

Verification:

- `npm test -- lib/game-engine/logging.test.ts`

### Slice 14: Log V1 prompts and safety triggers

Behavior:

- Log V1 Chatty prompts, proposed operations, applied operations, and safety filter triggers through the existing consent and safety posture.

Zone:

- Zone 2, database/event integration.

Test level:

- Integration test.

First failing test:

- `lib/game-engine/chattyLogging.test.ts`
- `logs a V1 blocked prompt as an encrypted safety event`

Why it fails now:

- V1 Chatty prompts and safety outcomes are not wired to the new-engine event taxonomy.

Files likely to change:

- `lib/game-engine/chattyLogging.ts`
- `lib/game-engine/chattyLogging.test.ts`
- `lib/game-engine/chattyOperations.ts`
- `lib/chatty/sendMessage.ts`
- `lib/chatty/safetyEvent.ts`

Out of scope:

- Changing the existing consent model.
- Storing raw prompt or response text without `ai_logging`.
- Storing unencrypted safety trigger content.

Verification:

- `npm test -- lib/game-engine/chattyLogging.test.ts`

### Slice 15: Add minimal asset references

Behavior:

- Reference bundled sample visual assets from the V1 game document.

Zone:

- Zone 1 for document validation.
- Zone 3 if rendered in canvas.

Test level:

- Unit test plus component test if rendered.

First failing test:

- `lib/game-engine/document.test.ts`
- `preserves a valid asset reference`

Why it fails now:

- V1 document asset references are not implemented.

Files likely to change:

- `lib/game-engine/types.ts`
- `lib/game-engine/document.ts`
- `lib/game-engine/render.ts`
- `components/game-engine/GameCanvas.tsx`

Out of scope:

- Full asset registry.
- Image generation workflow migration.

Verification:

- `npm test -- lib/game-engine/document.test.ts`
- `npm test -- components/game-engine/GameCanvas.test.tsx`

### Slice 16: Remove or isolate old Platformer wiring

Behavior:

- Route new project editing through the V1 engine path without depending on Platformer components.

Zone:

- Depends on changed files; likely Zone 3.

Test level:

- E2E regression.

First failing test:

- `tests/e2e/new-engine-editor.spec.ts`
- `does not render Platformer-specific controls for a V1 project`

Why it fails now:

- The app route and actions currently contain Platformer-specific assumptions.

Files likely to change:

- `app/(app)/games/[id]/page.tsx`
- `app/(app)/games/[id]/actions.ts`
- `components/platformer/*` only if deletion is explicitly chosen.
- `components/game-engine/*`
- `docs/product/working-features.md`

Out of scope:

- Deleting old files before replacement behavior is proven.
- Migrating existing local Platformer projects.

Verification:

- `npm run test:e2e -- tests/e2e/new-engine-editor.spec.ts`
- Relevant existing project/editor E2E tests updated or replaced intentionally.

## 5. Milestone Verification

After Slices 1-4:

- `npm test -- lib/game-engine`

After Slices 5-8:

- `npm test -- components/game-engine`
- Targeted Playwright editor smoke if route is wired.

After Slices 9-11:

- Save/load E2E.
- Play-mode E2E.
- Existing auth and project ownership tests.

After Slices 12-14:

- V1 Chatty operation tests.
- V1 prompt and safety logging tests.
- Existing consent and safety logging tests.

Before considering the branch mergeable:

- `npm test`
- `npm run lint`
- `npx tsc --noEmit`
- Relevant Playwright E2E tests.
- Manual walkthrough.
- `docs/product/working-features.md` updated to describe the actual replacement-engine behavior.

## 6. Required Decisions Before Running Slice 9

- Decided for Slice 9: use `game_documents` and append-only
  `game_document_versions`; current version is tracked by
  `game_documents.current_version_id`; writes use the service-role-only
  `save_game_document_version` RPC.
- Decided for Slice 9: existing Platformer projects do not need migration during
  this build; on `feat/new-engine-v1`, `/games/[id]` opens the V1 editor shell.
- Decided in Slice 10: new project creation now uses V1 top-down metadata and
  seeds the first saved V1 document version.

## 7. Required Decisions Before Running Slice 12

- Slice 12 starts with a pure V1 Chatty operation adapter instead of wiring the existing Platformer
  `components/Chatty.tsx` UI.
- The canonical first edit command is `changeEntityColor` targeting the semantic `"player"` entity.
- `ai_interactions.edit_delta` representation remains deferred until V1 Chatty is wired through server actions and
  logging slices.

## 8. Required Decisions Before Running Slice 16

- Delete Platformer files, leave them unused, or preserve them for legacy project compatibility.
- Working-features doc wording for the post-merge app.
- Decided for Slice 16: preserve legacy Platformer files for compatibility and reference, but isolate their server
  actions in `app/(app)/games/[id]/legacyPlatformerActions.ts` so the active V1 editor action module no longer exports
  Platformer or legacy Chatty actions.
