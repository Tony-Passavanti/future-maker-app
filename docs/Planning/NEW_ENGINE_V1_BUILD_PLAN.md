# New Engine V1 Build Plan

This document defines the first production-oriented build pass for the replacement game engine and editor.

The branch may move quickly and start with a narrow feature subset, but the core architecture should be suitable for production hardening rather than throwaway prototyping.

## 1. Current Context

Current app reality:

- The live editor is a temporary Platformer-specific implementation.
- The current editor stores game state in `projects.game_state`.
- The current editor must keep working on `main` until the replacement is ready.
- The replacement engine should not be forced into the current Platformer config shape.

Product and founder context:

- Future Maker Studio is a creative AI learning platform for kids.
- Game creation is the vehicle; learning, imagination, and agency are the point.
- Kids should learn to direct AI, revise results, make decisions, and build something playable.
- Parents need a structured, thoughtful, safe introduction to AI-powered creation.

Future engine direction already captured:

- Use a canonical game intermediate representation.
- Build 2D first.
- Leave a future path to 3D.
- Keep AI edits structured and bounded.
- Preserve parent/child ownership, pseudonymization, consent gates, and safety logging.
- Use a hybrid data model: versioned game documents plus relational metadata.

## 2. Branch Strategy

All implementation work for this effort should flow into one larger new-engine feature branch.

Required branch policy:

- Create `feat/new-engine-v1` as the designated new-engine integration branch.
- Build each implementation slice on its own slice branch when practical.
- Open slice PRs against `feat/new-engine-v1`, not `main`.
- Squash-merge completed slice PRs into `feat/new-engine-v1` after code review is complete, findings are remedied or explicitly resolved, and required checks pass.
- After a slice PR is merged, update from `feat/new-engine-v1`, create the next slice branch, and continue with the next slice.
- Continue through the full slice plan until all slices are complete or a documented stop condition is reached.
- Do not stop after Slice 1 unless a stop condition is triggered.
- Do not merge slice PRs directly into `main`.
- Do not merge `feat/new-engine-v1` into `main` without Tony's explicit approval.
- Do not push directly to `main`.

This lets agents work autonomously inside `feat/new-engine-v1` while keeping `main` protected until the replacement engine is ready for explicit review.

## 3. Engine Technology Target

V1 uses a custom document-driven TypeScript runtime with PixiJS as the 2D renderer.

Technology decisions:

- Runtime: custom TypeScript runtime that is independent from React, Next.js, PixiJS, Supabase, and AI providers.
- Renderer: PixiJS renders the full game scene.
- Editor UI: React/Next renders editor chrome, panels, forms, toolbars, and modals only.
- Integration pattern: a pure Pixi renderer class is mounted by a thin React wrapper.
- Physics: custom lightweight top-down movement and collision for V1.
- Scene model: generic scenes/entities/components with kid-friendly presets/templates.
- Coordinate model: continuous world units with optional grid metadata for snapping and tile-like authoring.
- Asset pipeline: bundled individual PNG/WebP sprites first, referenced through a manifest that can support spritesheets later.
- Animation: simple named frame animations such as `idle`, `walk`, `collect`, and `interact`.
- Operations: layered operation model with validated low-level document operations and domain operations for Chatty/manual UI.
- Manual editing: intentionally limited so the product still teaches building with AI rather than becoming a conventional manual editor.
- Game logic: built-in declarative components/systems for V1, with a future seam for trigger/action rules.
- Input: action abstraction first, with keyboard and pointer bindings in V1 and browser Gamepad API support later.
- Performance: target 60 FPS for simple scenes on modern laptops and acceptable performance on modest Chromebooks.
- Visual quality: product-critical. Effects should be budgeted and deliberate, not avoided.

Renderer ownership:

- PixiJS owns all game-scene rendering: world, sprites, camera, effects, layers, particles, selection visuals that live inside the scene, and gameplay feedback.
- React owns only editor chrome outside the game scene.
- Do not render game entities as React components.
- Do not use a React-Pixi abstraction in V1.

Technologies approved for V1:

- `pixi.js` is approved for installation when the renderer slice begins.

Technologies deferred for V1:

- Phaser.
- Matter.js.
- Rapier.
- Rive.
- React-Pixi.
- AI-generated HTML/JavaScript in an iframe.
- Full mobile/touch control layer.
- Full asset registry.
- Full trigger/action rule graph.

Dependency documentation requirement:

- Any package installed for the new engine must be documented in `docs/Planning/NEW_ENGINE_DEPENDENCY_DECISIONS.md` in the same slice that installs it.
- Documentation must include package name, version, dependency type, slice, reason, alternatives considered, final rationale, risks, and follow-up/removal conditions.

## 4. What V1 Means

V1 means the first replacement-engine slice that is real enough to become the foundation for production.

V1 does not need every future feature. It does need the right seams.

V1 should prove:

- A game can be represented by a versioned, validated game document.
- A runtime can execute that document without depending on editor UI.
- A PixiJS renderer can display that runtime in a 2D canvas with richer visual potential than the current raw Canvas 2D Platformer.
- An editor can mutate the document through structured operations.
- The app can create, load, edit, preview, play, and save a replacement-engine game.
- Future Chatty edits can target structured operations against the document.

## 5. Production-Oriented Principles

- Prefer a small durable architecture over a broad throwaway demo.
- Keep the game document independent from React, Canvas, Supabase, and AI providers.
- Keep simulation deterministic enough to test with unit tests.
- Keep rendering separate from simulation.
- Keep PixiJS isolated to rendering code.
- Keep React out of game-scene rendering.
- Keep editor operations separate from UI controls.
- Keep persistence behind an adapter so storage can move from `projects.game_state` to versioned game document tables.
- Keep AI as a producer of structured operations, not arbitrary app code.
- Keep child safety, consent, and logging boundaries visible from the start.
- Defer 3D, but do not model 2D in a way that blocks future scenes, cameras, assets, animation, input devices, or behaviors.

## 6. Enhanced Editor Vision Captured So Far

Confirmed or strongly supported:

- Kids build games by combining imagination, guided prompts, manual editing, and AI assistance.
- AI should help kids make and revise games, not replace their creative role.
- The child should be able to see, test, and refine a playable result.
- The editor should eventually support guided first-project flows and freer sandbox creation.
- The system should support templates and future open-ended creation.
- The platform should log creation behavior for product learning and research value.
- The system must remain child-safe and parent-trustworthy.

Decided V1 direction:

- Start with a canonical document-driven 2D runtime.
- Defer AI-generated HTML/JavaScript in an iframe indefinitely. It is not part of the V1 architecture.
- Use a generic 2D scene/entity/component model with a top-down adventure preset as the first playable default.
- Keep the first manual editor narrow, but make the underlying document shape broader than the controls.
- Build document types, runtime, renderer, and editor in memory before committing to persistence tables.
- When save/load begins, prefer real versioned game document tables rather than storing the new engine in `projects.game_state`.
- Include asset references in the document from the start, with primitive rendering fallback and a few bundled sample assets early for visual appeal.
- Reuse the existing consent and safety logging posture for new-engine prompts and safety filter triggers.
- Use PixiJS for visually richer 2D rendering.
- Keep the game engine independent from React.
- Use keyboard and pointer in V1, with gamepad support as a future input adapter.

Still intentionally open until implementation provides more context:

- Exact table names, columns, row-level security policies, and migration shape for versioned game document persistence.
- Exact operation vocabulary for authored game logic beyond the first top-down preset.
- Exact manual editing scope beyond the first property controls.

## 7. V1 Target Outcome

By the end of the V1 build branch, a signed-in parent/child should be able to:

- Create a new replacement-engine project.
- Open the project in the editor route.
- See a playable 2D canvas preview.
- Edit basic game properties through controls.
- Save the game document.
- Reload the project and see the saved document restored.
- Enter play mode and return to edit mode.

If time allows, V1 should also include:

- A first bounded Chatty edit path that emits structured game-document operations.
- Event logging for new-engine saves, play sessions, manual operations, prompts, proposed AI operations, applied AI operations, and safety filter triggers.
- A minimal asset reference path backed by primitive fallback and bundled sample assets.

## 8. V1 Game Document Shape

The V1 game document should include at minimum:

- `schemaVersion`
- `engineVersion`
- `id`
- `title`
- `metadata`
- `scenes`
- `entities`
- `assets`
- `systems`

The initial document should be able to express:

- One or more scenes.
- A player-controlled entity.
- Static terrain or obstacles.
- Collectibles or goals.
- Basic colors and visual primitives.
- Asset references with primitive fallback.
- Simple named animations.
- A camera or viewport concept.
- Input action bindings.
- Optional grid metadata for editing.
- Basic win/fail/play states.
- A top-down adventure starter preset.

The document should avoid:

- React component state.
- Canvas drawing calls.
- Supabase-specific shapes.
- Prompt text.
- Provider-specific AI payloads.
- Platformer-only field names as the top-level architecture.

### Document ID Rules

V1 document IDs should be stable, semantic, and kebab-case where practical.

Rules:

- Entity IDs are globally unique within the full game document.
- Scene IDs are globally unique within the full game document.
- Asset IDs are globally unique within the asset manifest.
- IDs should use lowercase letters, numbers, and hyphens.
- Template/default entities should use semantic IDs such as `player`, `north-wall`, `guide-npc`, `ancient-key`, and `exit-portal`.
- Avoid random IDs for default/template entities unless there is no meaningful semantic name.

### Entity Kinds And Components

V1 uses a hybrid scene model:

- `kind` gives editor semantics and validation expectations.
- Runtime behavior comes from components.
- Extra compatible components are allowed when their own schema is valid.

Initial entity kinds:

- `player`
- `solid`
- `collectible`
- `goal`
- `hazard`
- `decoration`
- `item`
- `npc`

Required components by kind:

- `player`: `transform`, `visual`, `collider`, `playerControl`
- `solid`: `transform`, `visual`, `collider`, `solid`
- `collectible`: `transform`, `visual`, `collider`, `collectible`
- `goal`: `transform`, `visual`, `collider`, `goal`
- `hazard`: `transform`, `visual`, `collider`, `hazard`
- `item`: `transform`, `visual`, `collider`, `interaction`
- `npc`: `transform`, `visual`, `collider`, `interaction`, `dialogue`
- `decoration`: `transform`, `visual`

### Component Contracts

Transform:

- Every entity must have `transform`.
- `transform.position` uses continuous world units.
- `transform.size` uses positive width and height.
- `transform.rotation` is optional.
- `transform.layer` defaults to `0`.

Layering:

- Lower `transform.layer` renders behind higher `transform.layer`.
- Same-layer entities render in scene entity order.
- Layer must be an integer from `-100` to `100`.
- Recommended conventions:
  - Background/decorations: `0`
  - Terrain/solids: `5`
  - Items/collectibles/goals: `8`
  - Player/NPCs: `10`
  - Foreground effects: `20`
- Editor/gameplay UI overlays are not part of entity layering.

Visual:

- Visuals support `primitive` mode and `asset` mode.
- Primitive visuals support `rectangle` and `circle`.
- Primitive colors must be hex.
- Asset visuals reference an asset manifest item by stable `assetId`.
- Optional asset animation names must exist on the referenced asset.
- Optional tint values must be hex.
- Opacity defaults to `1` and must be between `0` and `1`.

Collider:

- V1 supports `rectangle` and `circle` colliders.
- Rectangle colliders use `collider.size` if present, otherwise `transform.size`.
- Circle colliders use `collider.radius` if present, otherwise half the smaller transform dimension.
- `collider.offset` defaults to `{ x: 0, y: 0 }`.
- `isTrigger = true` detects overlap but does not block movement.
- `isTrigger = false` can block movement when paired with `solid`.
- Rectangle override size must be positive.
- Circle override radius must be positive.

Behavior components:

- `playerControl` contains movement settings such as speed.
- `solid` marks an entity as blocking movement.
- `collectible` defines value and collection behavior.
- `goal` defines win/completion behavior.
- `hazard` defines restart/damage behavior.
- `interaction` defines an interaction prompt and action.
- `dialogue` contains one or more non-empty lines.

### Validation Behavior

Document validation should return a result object instead of throwing or silently falling back.

Shape:

- Success: `{ ok: true, document }`
- Failure: `{ ok: false, issues }`

Validation issues should include:

- `path`
- `code`
- `message`

Rules:

- Invalid saved documents should not silently fall back to the default document.
- The default document is for new projects only.
- Issue paths should point to the failing field, for example `scenes[0].entities[2].components.visual`.
- Slice 1 should test both valid and invalid documents.

### Manual Controls Allowed In V1

Manual controls are intentionally limited. They support correction, inspection, and confidence without replacing AI-guided building.

Allowed manually in V1:

- Rename game.
- Rename scene.
- Rename selected entity.
- Select object from canvas or list.
- Move selected object by dragging.
- Change selected entity color.
- Choose selected entity asset from bundled samples.
- Adjust player speed.

Not manually available in V1 unless later decided:

- Add/remove entities.
- Add new scenes.
- Edit raw JSON.
- Edit arbitrary component payloads.
- Change game rules.
- Create complex interactions.
- Create dialogue trees.

### Initial Chatty Domain Operations

V1 Chatty should start with a balanced operation set: enough to feel creative, but bounded enough to validate and log safely.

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

### Default Top-Down Starter

The default V1 document should create a small top-down adventure scene, not an empty technical demo.

It should include:

- One scene: `starter-room`.
- One player-controlled character.
- Four boundary walls or equivalent room bounds.
- Three collectibles.
- One goal/exit.
- Several decorations.
- One interactable item.
- One NPC with short dialogue.

The interactable item and NPC are included intentionally so V1 proves interaction and dialogue seams from the start, even if the first runtime implementation is minimal.

Initial validation expectations:

- `startSceneId` references an existing scene.
- Exactly one player exists in the start scene.
- At least one goal exists in the start scene.
- At least one interactable entity exists in the start scene.
- At least one NPC has dialogue.
- Every entity has a `transform` component.
- Every `interaction.action = "showDialogue"` entity has a `dialogue` component.
- Every dialogue component has at least one non-empty line.
- Asset references, if present, point to manifest items.

## 9. Runtime Shape

The runtime should be split into:

- Document validation and normalization.
- Editor operations and patch application.
- Runtime state initialization.
- Frame stepping / simulation.
- Collision and interaction systems.
- Rendering adapter.
- Input action mapping.

The first runtime does not need advanced mechanics. It should support enough to prove the architecture:

- Player movement.
- Boundaries or collision.
- Static objects.
- Collectible or goal interaction.
- Restart / completion state.
- Simple animation state selection.

## 10. Editor Shape

The first editor should be intentionally small:

- A preview/play pane.
- A properties pane.
- Canvas selection plus side inspector.
- Save status.
- A route-level project shell.
- A clear distinction between editing and playing.

Initial manual controls can be narrow:

- Game title or scene name.
- World/background color.
- Player color/name/speed.
- One or two object properties.

The important part is that controls produce structured operations against the game document rather than mutating ad hoc UI state.

## 11. Persistence Strategy

Production target:

- `projects` remains the project root.
- New versioned game document tables store the canonical document.
- Relational metadata tracks schema version, current version, assets, and operational state.
- Slice 9 decision: `game_documents` stores one document root per project and
  `game_document_versions` stores append-only normalized document JSON. The
  current pointer lives on `game_documents.current_version_id`; writes use the
  service-role-only `save_game_document_version` RPC so version insert, current
  pointer update, and `projects.last_edited_at` update are atomic.

Decision:

- Use hybrid sequencing.
- Build document types, runtime, renderer, and editor in memory first.
- Do not use `projects.game_state` as the new-engine persistence target.
- Do not create persistence tables until the document/runtime shape has enough evidence from the early slices.
- When save/load begins, create real versioned game document persistence rather than wiring the new engine into the old Platformer state column.

Production merge gate:

- Before merging a replacement engine to `main`, the real persistence path must be implemented and verified.
- Exact schema design remains open until the save/load slice, when the document shape has more implementation evidence.

## 12. Old Engine Replacement Policy

On the V1 build branch:

- Preserve the current Platformer path as legacy mode while the replacement path is still incomplete, if practical.
- Route by project/template/engine kind once new projects can be distinguished from Platformer projects.
- It is acceptable to replace the visible `/games/[id]` editor path for new-engine projects.
- It is acceptable to stop expanding the current Platformer code.
- It is acceptable to remove Platformer wiring late in the branch once the new editor has covered the needed path.

During early slices:

- Do not delete Platformer files before the new editor can create, load, preview, and save.
- Prefer leaving old files unused until the replacement path is proven.
- Keep the option to compare behavior and restore a fallback during the build.

Before first real release:

- Platformer files can be deleted or archived if the new engine fully replaces the local MVP path.
- No migration is required for existing local Platformer projects because the app has not been released outside local development.
- Update `docs/product/working-features.md` to describe the actual post-merge behavior.

## 13. Autonomous Session Rules

For the autonomous build session:

- Start from a clean branch based on `feat/new-engine-v1`.
- Keep one behavior per commit when practical.
- Follow red, green, refactor for code slices.
- Run the targeted test for each slice.
- Run broader verification at natural milestones.
- Process slices sequentially from `NEW_ENGINE_IMPLEMENTATION_SLICES.md`.
- After each successful slice merge into `feat/new-engine-v1`, continue to the next slice.
- Continue until the full slice plan is complete or a stop condition is hit.
- Do not stop after Slice 1 unless a stop condition is triggered.
- Do not install dependencies unless the slice requires them.
- If a dependency is installed, update `docs/Planning/NEW_ENGINE_DEPENDENCY_DECISIONS.md` in the same slice.
- Do not touch production services.
- Slice agents may push slice branches and open PRs against `feat/new-engine-v1`.
- Slice agents may squash-merge PRs into `feat/new-engine-v1` after required code review is complete, findings are remedied or explicitly resolved, and required checks pass.
- Do not merge `feat/new-engine-v1` into `main` without Tony's explicit approval.
- Do not push or merge anything that targets `main` without Tony's explicit approval.
- Follow the branch policy in Section 2.

Stop conditions:

- The branch is not clean enough to distinguish current-agent work from other-agent work.
- A test fails for a reason unrelated to the current slice.
- A schema/persistence decision blocks safe implementation.
- A safety/consent boundary would be bypassed to make progress.
- The implementation starts depending on arbitrary AI-generated app code as the canonical runtime.
- A package install cannot be justified in the dependency decision log.

## 14. Verification Expectations

Minimum verification during the build:

- Unit tests for document validation.
- Unit tests for editor operations.
- Unit tests for runtime stepping.
- Component or focused browser tests for preview rendering.
- E2E smoke for create, edit, save, reload, and play.
- Integration tests for new-engine event logging when logging slices begin.
- Dependency decision log updated for every installed package.
- Existing auth/project ownership tests remain green before the branch is considered mergeable.

Full production merge verification:

- `npm test`
- `npm run lint`
- `npx tsc --noEmit`
- Relevant Playwright E2E tests.
- Manual walkthrough of signup, onboarding, project creation, editor load, edit, save, reload, and play.

## 15. Decisions Recorded

- Persistence uses hybrid sequencing: in-memory first, real versioned game document persistence when save/load begins.
- AI-generated HTML/JavaScript in an iframe is deferred indefinitely and is not part of V1.
- V1 uses a generic 2D scene/entity/component model with a top-down adventure preset as the first default.
- V1 includes asset references, primitive fallback, and a few bundled sample assets early.
- V1 logging includes manual operations, saves, play starts/ends, prompts, proposed AI operations, applied AI operations, and safety filter triggers.
- V1 reuses the current consent and safety logging posture.
- Platformer mode can remain during the build, but no long-term public legacy support is required before first release.
- Existing local Platformer projects do not need migration.
- During the new-engine integration branch, `/games/[id]` opens the V1 editor
  shell for owned projects. Until the create-project slice lands, `/my-games`
  still creates rows with legacy Platformer metadata.
- V1 persistence uses `game_documents` and `game_document_versions`; it does not
  write new-engine documents to `projects.game_state`.
- PixiJS owns game rendering; React owns editor chrome.
- The game engine must remain independent from React.
- V1 uses custom lightweight top-down movement/collision.
- V1 uses continuous world units with optional grid metadata.
- V1 uses bundled sprite assets plus a manifest that can support spritesheets later.
- V1 supports simple named frame animations.
- V1 uses a layered operation model with intentionally limited manual controls.
- V1 uses built-in declarative components/systems with a future trigger/action rule seam.
- V1 uses an input action abstraction with keyboard/pointer first and gamepad later.
- V1 treats visual quality as product-critical while using explicit performance budgets.
- V1 uses canvas selection plus a side inspector.
- V1 uses a pure Pixi renderer class mounted by a thin React wrapper.
- PixiJS installation is pre-approved; all installed packages must be documented.

## 16. Remaining Decisions Before Production Merge

- Exact first operation vocabulary beyond the initial top-down preset.
- Whether Platformer files are deleted or archived before the first real release.
- Exact wording for `docs/product/working-features.md` after the replacement path is ready.
