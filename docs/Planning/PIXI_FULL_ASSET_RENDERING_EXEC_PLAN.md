# Pixi Full Asset Rendering ExecPlan

This ExecPlan is the active plan for completing the Pixi visual asset migration
after the copied runtime assets and bundled asset warehouse catalog landed on
`feat/new-engine-v1`. It extends `docs/Planning/PIXI_VISUAL_ASSET_MIGRATION_PLAN.md`
with a stricter final target: normal game rendering in the UI must be
image-backed and document-driven, with no primitive shape rendering for
game-world scene content.

## Purpose

When this plan is complete, the Pixi JSON starter game renders terrain, props,
interactables, collectibles, player state, and in-game prompt presentation from
asset references in the active `GameDocument`. Renderer components must not
hardcode starter-specific visual choices, and the rendered game-world frame
must not depend on primitive rectangle or circle visuals.

The JSON IR rule remains locked:

```
manual/AI edit -> structured operation -> validated GameDocument -> Pixi render
```

`GameDocument.assets` is the source of asset truth. Scene content references
asset IDs from that manifest. Pixi renders the current document it receives.

## Scope

In scope:

- Add document-level scene terrain/tile visual data.
- Seed the starter forest terrain from asset-backed tile references.
- Convert default starter props, interactables, collectibles, and visible
  triggers to asset-backed visuals or non-rendered gameplay geometry.
- Select player animation frames from the active document asset manifest.
- Replace the current HTML prompt bubble with asset-backed in-game prompt
  presentation, if that remains the only prompt presentation in play/preview.
- Harden tests so the default starter render frame contains no primitive items.
- Keep branches and PRs targeting `feat/new-engine-v1`.

Out of scope:

- Merging `feat/new-engine-v1` into `main`.
- Creating duplicate `lib/pixi-game` or `components/pixi-game` trees.
- Introducing a new rendering framework or dependency.
- Changing privacy, consent, pseudonymization, safety logging, or encryption
  boundaries.
- Building a general map editor UI for terrain painting.
- Solving final art direction for missing unique NPC or gem art unless Tony
  explicitly provides that direction.

## Definitions

- "Primitive visual" means the current game document/render path that draws
  rectangles or circles from `VisualComponent.mode === "primitive"` and
  `RenderItem.type === "primitive"`.
- "Normal game-world rendering" means the Pixi canvas content for the playable
  or previewed game scene: terrain, props, actors, interactables, collectibles,
  exits, and prompt panel presentation.
- Debug overlays and transient effects are separate from normal game-world
  rendering. The original Pixi starter uses Pixi `Graphics` for debug overlays
  and a player jump shadow; this plan does not forbid debug-only geometry, but
  it must not be the default starter's visible world art.
- React editor chrome remains React-owned. React controls, inspector panels,
  and test-only dataset attributes are outside this plan.

## Current State

- Slice 1 copied curated runtime assets from
  `C:\Users\Tony Passavanti\code\pixijs\first-pixi\assets\game` to
  `public/game-engine-assets/`.
- Slice 2 expanded `lib/game-engine/assets.ts` with the bundled Pixi asset
  catalog and starter manifest helpers.
- The starter player references `hero-sprite` from `GameDocument.assets`.
- The default starter still uses primitive visuals for most terrain, props,
  collectibles, signpost, guide NPC, and the goal marker.
- `lib/game-engine/render.ts` still emits primitive render items.
- `lib/game-engine/GameRenderer.ts` still creates Pixi `Graphics` for primitive
  render items.
- The original Pixi sample already has the desired map source shape:
  `forestSliceMap.layers.terrain` stores a 30 by 20 terrain grid, props carry
  asset keys, and terrain connection tiles are selected from data.

## Decision Log

- Keep the existing engine tree. All implementation stays under
  `lib/game-engine/`, `components/game-engine/`, and existing E2E locations.
- Add scene terrain/tile visual data to the `GameDocument` schema instead of
  hardcoding terrain choices in `GameRenderer`.
- Allow gameplay geometry to exist without a visible `visual` component where
  it represents collision, exits, or triggers. Gameplay geometry is not a
  primitive render shape.
- Keep asset references manifest-based. Every rendered image source must be
  resolved through `GameDocument.assets`.
- Keep the existing sample `gem-01` image as the collectible image unless Tony
  provides or requests unique migrated gem art. The copied Pixi source inventory
  does not include a gem asset.
- Reuse or tint existing image assets for the guide NPC if no unique NPC art is
  available. A unique NPC asset is an art/product decision, not a renderer
  requirement.
- Support eight-direction player facing in the document/runtime because the
  migrated player asset set includes diagonal idle, walk, crouch, and jump
  frames.
- Do not remove legacy primitive document parsing until the final hardening
  slice. Earlier slices may leave the type in place while eliminating primitive
  use from the default starter path.

## Progress

- [x] Runtime assets copied to `public/game-engine-assets/`.
- [x] Bundled asset warehouse catalog expanded and merged into
  `feat/new-engine-v1`.
- [x] This ExecPlan added, reviewed, and merged into `feat/new-engine-v1`.
- [x] Slice A: terrain/tile IR and render-frame support.
- [x] Slice B: terrain collision and non-rendered gameplay geometry.
- [x] Slice C: asset-backed starter props and interactables.
- [x] Slice D: asset-backed collectibles, NPC, and exits.
- [x] Slice E: document-driven player animation frame selection.
- [x] Slice F: asset-backed prompt panel presentation.
- [x] Slice G: remove normal primitive render path and add visual smoke.

## Surprises And Discoveries

- The copied Pixi source has terrain, prop, player, and message-panel assets,
  but it does not include a unique gem or guide NPC image.
- The original Pixi starter treats debug shapes separately from normal scene
  art. That distinction is useful for keeping future debug overlays possible
  without weakening the no-primitive game-world target.
- Current `solid` and `goal` validation requires visible visuals, so allowing
  non-rendered gameplay geometry will require a narrow document schema change.

## Starter Terrain Rows

Slice A must embed this terrain source in the document. These rows come from the
original Pixi starter `forestSliceMap.layers.terrain`; keeping them here makes
the autonomous implementation reproducible from this repository and plan.

Symbols:

- `G`: grass, walkable.
- `P`: path, walkable.
- `S`: path spawn marker, walkable.
- `E`: path exit marker, walkable.
- `F`: forest floor, walkable.
- `W`: water, blocked.
- `B`: bridge, walkable.
- `X`: forest boundary, blocked.

Rows:

```text
XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
XGGGGGGGGGGGGGGWWGGGGGGGGGGGGX
XGGGGGGGGGGGGGGWWGGGGGGGGPPPEX
XGGGFFFFGGGGGGGWWGGGGGGGPPGGGX
XGGGFFFFGGGGGGGWWGGGGGGPPGGGGX
XGGGGGGGGGGGGGGWWGGGGGPPGGGGGX
XGGGGGGGGGGGGGGWWGGGGPPGGGGGGX
XGGGGGPPPPGGGGGWWGGGPPGGGGGGGX
XGGGGPPGGPPGGGGWWGGPPGGGGGGGGX
XGGGPPGGGGPPGGGWWGPPGGGGGGGGGX
XGGPPGGGGGGPPGGBBGPGGGGGGGGGGX
XGPPGGGGGGGGPPGWWGPGGGGGGGGGGX
XGPPGGGGGGGGGGPGWWGGGGGGGGGGGX
XGPPGGGGGGGGGGGWWGGGGGGGGGGGGX
XGPPGGGGGFFFFGGGWWGGGGGGGGGGGX
XGPPGGGGGFFFFGGGWWGGGGGGGGGGGX
XSPPGGGGGGGGGGGGWWGGGGGGGGGGGX
XGGPGGGGGGGGGGGGWWGGGGGGGGGGGX
XGGGGGGGGGGGGGGWWGGGGGGGGGGGGX
XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

## Implementation Slices

Each implementation slice gets its own branch, PR, red/green/refactor loop,
local pre-commit Codex review for non-doc changes, full verification, GitHub
review polling, and squash-merge into `feat/new-engine-v1`.

### Planning Slice

Behavior: Document the full asset-backed rendering migration.

Zone: Documentation-only, TDD exemption.

Test level: Self-review.

First failing test: Not applicable.

Why it fails now: No PLANS.md-style ExecPlan captures the stricter no-primitive
normal rendering target.

Likely files:

- `docs/Planning/PIXI_FULL_ASSET_RENDERING_EXEC_PLAN.md`

Verification:

```
git diff --check
```

### Slice A: Scene Terrain IR

Behavior: Starter terrain renders from scene terrain data that references
manifest assets.

Zone: 1 pure logic.

Test level: Unit.

First failing test:

- `lib/game-engine/render.test.ts`
- `renders starter terrain tiles from document asset references`

Why it fails now: `GameScene` has no terrain/tile layer field, so
`createRenderFrame` can only render entity visuals.

Out of scope:

- Removing all primitive entity visuals.
- Runtime collision changes.
- Browser smoke tests.

Likely files:

- `lib/game-engine/types.ts`
- `lib/game-engine/document.ts`
- `lib/game-engine/render.ts`
- `lib/game-engine/defaultDocument.ts`
- `lib/game-engine/render.test.ts`
- `lib/game-engine/document.test.ts`

Notes:

- Represent terrain in the document, not in renderer constants.
- Preserve terrain rows from the original `forestSliceMap`.
- Use manifest asset IDs for base tiles and connection overlays.
- The first green version can render a straightforward asset item per tile or
  per tile overlay; optimization is not part of this slice.

### Slice B: Terrain Collision And Non-Rendered Geometry

Behavior: Blocked terrain and water remain non-walkable without rendering
primitive solid rectangles.

Zone: 1 pure logic.

Test level: Unit.

First failing test:

- `lib/game-engine/runtime.test.ts`
- `blocks movement using scene terrain rules`

Why it fails now: Movement only checks solid entity colliders, and solid
entities currently require visible primitive visuals in the starter document.

Out of scope:

- Prop asset conversion.
- Player animation changes.
- Editor terrain tools.

Likely files:

- `lib/game-engine/types.ts`
- `lib/game-engine/document.ts`
- `lib/game-engine/runtime.ts`
- `lib/game-engine/defaultDocument.ts`
- `lib/game-engine/runtime.test.ts`
- `lib/game-engine/defaultDocument.test.ts`

Notes:

- Add terrain rules or equivalent document-owned walkability metadata.
- Allow collision-only solids or retire starter boundary/water solids once
  terrain collision covers them.
- Keep exits as gameplay triggers, not visible primitive shapes.

### Slice C: Asset-Backed Starter Props And Interactables

Behavior: Starter trees, rocks, bushes, bridge, mushroom, signpost, and chest
render as image assets from `GameDocument.assets`.

Zone: 1 pure logic.

Test level: Unit.

First failing test:

- `lib/game-engine/defaultDocument.test.ts`
- `uses asset visuals for starter props and interactables`

Why it fails now: The default document still constructs those entities with
primitive rectangle visuals.

Out of scope:

- Collectibles and NPC conversion.
- Player animation frame selection.
- Removing the primitive renderer branch.

Likely files:

- `lib/game-engine/assets.ts`
- `lib/game-engine/defaultDocument.ts`
- `lib/game-engine/defaultDocument.test.ts`
- `lib/game-engine/render.test.ts`
- `lib/game-engine/runtime.test.ts`

Notes:

- Use existing bundled catalog entries and complete asset sets for large trees
  and treasure chests.
- Preserve chest open/closed behavior through container asset IDs.
- Keep collisions and interactions behaviorally equivalent.

### Slice D: Asset-Backed Collectibles, NPC, And Exits

Behavior: Remaining visible starter entities render as assets or become
non-rendered gameplay triggers.

Zone: 1 pure logic.

Test level: Unit.

First failing test:

- `lib/game-engine/defaultDocument.test.ts`
- `has no primitive visuals in the default starter scene`

Why it fails now: Collectibles, guide NPC, and goal marker still use primitive
circle or rectangle visuals.

Out of scope:

- New original art generation.
- Prompt panel UI replacement.
- Removing legacy primitive parser support.

Likely files:

- `lib/game-engine/defaultDocument.ts`
- `lib/game-engine/defaultDocument.test.ts`
- `lib/game-engine/render.test.ts`
- `components/game-engine/GameEditor.tsx`
- `components/game-engine/GameEditor.test.tsx`

Notes:

- Collectibles can use the existing `gem-01` image asset.
- The guide NPC can use an existing image asset with tint until unique art is
  supplied.
- The northeast exit can be visible through terrain/path art while the exit
  trigger remains non-rendered.
- Manual color controls should tint asset visuals.

### Slice E: Player Animation From Document Assets

Behavior: Player render frames select idle, walk, and jump image frames from
the active document asset animations.

Zone: 1 pure logic.

Test level: Unit.

First failing test:

- `lib/game-engine/render.test.ts`
- `selects the player animation frame from runtime state and document assets`

Why it fails now: Asset render items always use the asset base `src`, even when
runtime state changes facing or animation state.

Out of scope:

- Rewriting the input system.
- Sprite-sheet support.
- New animation authoring UI.

Likely files:

- `lib/game-engine/types.ts`
- `lib/game-engine/document.ts`
- `lib/game-engine/runtime.ts`
- `lib/game-engine/render.ts`
- `lib/game-engine/render.test.ts`
- `lib/game-engine/runtime.test.ts`

Notes:

- Expand `Direction` to include diagonals.
- Resolve animation names from runtime state, e.g. `walk-up-right`.
- Use frame duration and elapsed runtime state to choose the current frame.
- Continue to preserve jump visual offset.

### Slice F: Asset-Backed Prompt Panel Presentation

Behavior: Active interaction prompts use the migrated message-panel asset for
in-game presentation.

Zone: 3 UI.

Test level: Component or E2E, with unit support if the render frame gains UI
items.

First failing test:

- `lib/game-engine/GameRenderer.test.ts`
- `renders the active prompt with the message panel asset`

Why it fails now: `GameCanvas` currently renders `runtimeView.activePrompt` as
an HTML bubble, and Pixi does not use the `message-panel` asset.

Out of scope:

- Full dialogue history UI.
- Chatty panel changes.
- New message art.

Likely files:

- `lib/game-engine/render.ts`
- `lib/game-engine/GameRenderer.ts`
- `lib/game-engine/GameRenderer.test.ts`
- `components/game-engine/GameCanvas.tsx`
- `tests/e2e/pixi-chatty-chest.spec.ts`

Notes:

- Text rendering is acceptable; the prohibited primitive is shape-backed panel
  art.
- React may keep dataset attributes for tests, but the visible in-game prompt
  should be asset-backed.

### Slice G: Primitive Render Path Hardening And Visual Smoke

Behavior: The default starter's normal render frame contains only asset-backed
render items, and the Pixi game renderer no longer draws game-world primitive
items.

Zone: 3 UI.

Test level: Unit plus E2E smoke.

First failing tests:

- `lib/game-engine/render.test.ts`
- `renders the default starter without primitive items`
- `tests/e2e/pixi-starter-assets.spec.ts`
- `renders the starter forest with bundled visual assets`

Why it fails now: `createRenderFrame` and `GameRenderer` still include the
primitive item path, and no E2E test proves the starter renders from bundled
visual assets without asset-load warnings.

Out of scope:

- Deleting all legacy primitive document type definitions unless that is the
  smallest safe implementation.
- Pixel-perfect snapshot testing.
- Performance optimization beyond avoiding obvious duplicate loads.

Likely files:

- `lib/game-engine/render.ts`
- `lib/game-engine/GameRenderer.ts`
- `lib/game-engine/render.test.ts`
- `lib/game-engine/GameRenderer.test.ts`
- `tests/e2e/pixi-starter-assets.spec.ts`
- `docs/product/working-features.md`

Notes:

- A passing final render-frame assertion is the key gate:
  `createRenderFrame(createDefaultGameDocument(), createRuntimeState(...)).items`
  must contain no `type: "primitive"` items.
- `GameRenderer` should not create Pixi `Graphics` for normal game-world
  entities.
- Keep or remove legacy primitive parsing based on the smallest safe diff after
  all default and operation-created content uses image assets.

## Validation Gates

Every non-doc implementation slice must run:

```
npm test -- <slice-targeted-test>
npm test
npm run lint
npx tsc --noEmit
```

Every Zone 3 implementation slice must also run its targeted Playwright command,
for example:

```
npx playwright test tests/e2e/pixi-starter-assets.spec.ts
```

Every non-doc implementation slice must also run local pre-commit Codex review
before commit.

Before each PR:

- Fill `.github/pull_request_template.md` with real red/green output.
- Update `docs/product/working-features.md` for every user-visible slice. Only
  pure refactor/tooling/docs slices with zero user-visible behavior may skip
  that file, and the PR description must say no user-visible behavior changed.
- Push the branch and open the PR against `feat/new-engine-v1`.
- Poll checks, review comments, inline comments, requested changes, and PR
  reactions.
- Treat a `+1` reaction from `chatgpt-codex-connector[bot]` after the latest
  push as reviewer completion with no findings for that push.
- If no reviewer signal appears, wait at least 15 minutes after the latest
  push before merging.
- Squash-merge into `feat/new-engine-v1`, update the local checkout, and start
  the next slice unless a documented hard stop is hit.

## Hard Stops

Stop and ask Tony only if:

- GitHub authentication is unavailable and cannot be restored.
- A required source asset is missing in a way that cannot be safely explained.
- Local Supabase/Docker cannot be started for a required E2E test.
- A reviewer asks for a product decision.
- A change would weaken privacy, consent, pseudonymization, safety logging, or
  encryption boundaries.
- Any step would push directly to `main` or merge anything into `main`.
- A new dependency beyond the accepted plan appears necessary.
- Unique NPC or collectible art becomes required to continue and cannot be
  satisfied by existing image assets.

## Recovery Notes

If a later slice stalls, keep the branch isolated and return to
`feat/new-engine-v1` before starting a different slice. Do not discard
uncommitted user work. Do not use destructive git operations. If a slice must
be split, update this ExecPlan in the split's first PR with the new slice
boundary and reason.

## Outcomes And Retrospective

Final PRs:

- #125: planning ExecPlan.
- #126: Slice A terrain IR.
- #127: Slice B terrain collision and non-rendered terrain blockers.
- #128: Slice C starter props and interactables.
- #129: Slice D collectibles, NPC, exits, and remaining starter primitives.
- #130: Slice E player animation frames.
- #131: Slice F message-panel prompt presentation.
- #132: Slice G primitive render hardening and starter visual smoke.

Deviations:

- Slice D also removed redundant primitive path decorations because terrain
  rows already render those paths.
- Slice G leaves legacy primitive document parsing in place, but normal render
  frames omit primitive visual components.

Final verification:

- `npm test -- lib/game-engine/GameRenderer.test.ts lib/game-engine/render.test.ts`
  passed with 2 files and 23 tests.
- `npx playwright test tests/e2e/pixi-starter-assets.spec.ts` passed with 1
  Chromium test.
- `npm test` passed with 43 files and 228 tests.
- `npm run lint` passed.
- `npx tsc --noEmit` passed.

Remaining gaps:

- No known primitive shape rendering remains in the default Pixi starter game
  path.
- The final Playwright smoke checks mount and texture-load warnings, not
  pixel-perfect visual fidelity.

## Update Note

2026-05-16: Created this ExecPlan to turn the stricter full asset-backed
rendering goal into the repository's large-work workflow before production code
changes begin.

2026-05-16: Added the starter terrain rows, explicit Zone 3 Playwright gate,
and mandatory working-features update rule after PR review found those planning
gaps.

2026-05-16: Completed Slice A by adding document terrain IR, starter terrain
palette seeding, and terrain asset render-frame items.

2026-05-16: Completed Slice B by making terrain walkability block runtime
movement and removing the starter's visible primitive creek/boundary blockers.

2026-05-16: Completed Slice C by converting starter props and interactables
to manifest-backed asset visuals, including the default chest's closed/open
container assets.

2026-05-16: Completed Slice D by converting starter collectibles and the guide
NPC to asset visuals, removing redundant primitive path decorations, and making
the northeast exit a non-rendered gameplay trigger.

2026-05-16: Completed Slice E by resolving player idle, walk, and jump render
frames from the active document asset manifest using runtime animation state,
elapsed time, and eight-direction facing.

2026-05-16: Completed Slice F by adding Pixi prompt panel/text render items
that use the `message-panel` manifest asset and making the prior React prompt
node screen-reader/test-only.

2026-05-16: Completed Slice G by omitting primitive visual components from
normal render frames, proving the renderer does not create Pixi `Graphics` for
primitive game-world visuals, and adding a starter-asset Playwright smoke.
