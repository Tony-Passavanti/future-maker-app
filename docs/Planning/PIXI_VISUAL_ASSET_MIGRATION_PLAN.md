# Pixi Visual Asset Migration Plan

This plan moves the visual runtime assets from the original Pixi sample project
into `future-maker-app` and wires them into the V1 Pixi JSON engine.

Source project:

```text
C:\Users\Tony Passavanti\code\pixijs\first-pixi
```

Target app:

```text
C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app
```

## Goal

Bring the `first-pixi` runtime visual assets into this app, expose them through
the V1 bundled asset catalog, seed them into Pixi JSON game documents, and
render the starter forest from document asset references instead of primitive
placeholder shapes. The migrated assets should also become part of an
exchangeable asset warehouse, so later AI operations can pick a compatible
replacement and update the JSON IR without renderer changes.

## Architecture Constraint: JSON IR Is The Source Of Truth

This migration must preserve the Pixi JSON engine boundary from
`PIXI_JSON_GAME_DOCUMENT_CONTRACT.md`:

```text
AI/manual edit -> structured operation -> validated JSON document -> Pixi render
```

The copied files and bundled catalog are infrastructure. They are not the
authored game state. Saved games must carry their own document asset manifest,
and scenes/entities/terrain must reference stable asset IDs inside that
document. Pixi must render the current document it receives, so an AI model can
modify the JSON IR through validated operations and those changes appear in the
preview without changing renderer code.

Rules:

- Do not hardcode starter-specific visual choices in Pixi components.
- Do not make `lib/game-engine/assets.ts` the runtime source of truth for a
  saved game.
- Do use the bundled catalog to seed new default documents, validate known
  bundled paths, and offer safe operation defaults.
- Do require every rendered image reference to resolve through the active
  `GameDocument.assets` manifest.
- Do keep generated/approved storage assets on the same path: add a manifest
  entry to the document, then reference that asset ID from entities or terrain.

## Exchangeable Asset Warehouse Requirements

The asset warehouse is the curated library that AI and manual controls can
search when the user asks to change what something is. It must describe assets
semantically enough for requests like "make my character a girl" to resolve to
a compatible player-character asset if one exists in the warehouse.

The warehouse is broader than a single saved game document:

- `public/game-engine-assets/**` stores bundled image files.
- A bundled catalog in `lib/game-engine` describes every curated bundled asset
  or asset set.
- Each saved `GameDocument.assets` manifest contains only the assets currently
  used by that game, plus any approved generated/storage assets it references.
- Operations may copy a catalog entry into `GameDocument.assets` before changing
  scene/entity/terrain references to it.

Warehouse entries need metadata, not only paths:

- `id`: stable kebab-case asset or asset-set ID.
- `source`: bundled path or approved storage URL.
- `roles`: compatible uses such as `player-character`, `npc`, `prop`,
  `container`, `item`, `terrain-tile`, `tileset`, or `ui-panel`.
- `tags`: searchable descriptors such as `girl`, `hero`, `forest`, `tree`,
  `rock`, `water`, `bridge`, `chest`, `gem`, `cute`, or `top-down`.
- `aliases`: user-facing synonyms the model may use, such as `character`,
  `avatar`, `hero`, `kid`, or `treasure box`.
- `style`: art-family metadata so swaps can preserve visual coherence when
  needed.
- `defaultSize` and `defaultAnchor`: visual placement defaults.
- `animationContract`: required animation names and directions for
  player-compatible assets.
- `setMembers`: for multi-asset swaps such as closed/open containers or
  terrain palettes.

Complete swaps should operate on whole compatible asset sets when one visual
concept spans multiple files:

| Swap target | Warehouse shape | First migrated example |
| --- | --- | --- |
| Player character | One player-character asset with idle/walk/jump/crouch directional animations | `assets/game/player/**` |
| Container | One container set with closed and open member assets | `treasure-chest-closed-01` + `treasure-chest-open-01` |
| Terrain palette | One tileset/palette with terrain symbols mapped to tile variants | grass, forest floor, dirt path, water, bridge |
| Large tree | One prop set if base/canopy remain separate render layers | `tree-large-base-01` + `tree-large-canopy-01` |
| Simple prop | One prop asset | bush, mushroom cluster, rock, signpost |

Compatibility rules:

- A visual swap must not change gameplay collision or interaction semantics
  unless the operation explicitly asks for that behavior change.
- Player-character replacements must satisfy the player animation contract or
  provide an explicit fallback animation map.
- Container replacements must provide both closed and open visuals.
- Terrain palette replacements must provide enough tile assets for the terrain
  symbols or tile rules used by the scene.
- The model must not invent file paths or public URLs. It may only choose
  catalog asset IDs or approved generated asset IDs returned by the server.
- Tags describe the asset, not the child or parent using the app. Do not infer
  personal attributes about the user from asset-selection prompts.

Example flow for "make my character a girl":

```text
Prompt
  -> model requests or receives compatible asset candidates
  -> server searches warehouse for role=player-character and tags including girl
  -> model chooses a catalog asset ID
  -> operation adds that asset entry to GameDocument.assets if missing
  -> operation changes every authored player entity visual to that asset ID
  -> document validates
  -> Pixi re-renders from the updated document
```

If no compatible asset exists, Chatty should say that the current asset library
does not include one yet and offer generation through the existing
approve/retry flow instead of fabricating an asset reference.

## Long-Term Asset Storage Architecture

The first migration can copy curated sample assets into `public/` so the Pixi
starter works locally and in previews without introducing a storage dependency
inside the same slice. That should be treated as bootstrap infrastructure, not
the long-term warehouse design.

As the asset volume grows, the app should use shared object storage for binary
files and a database-backed catalog for searchable metadata:

- **Object storage owns binaries.** PNGs, spritesheets, audio, and generated
  approved assets should live in a shared bucket such as Supabase Storage, S3,
  Cloudflare R2, or GCS. A CDN can sit in front of the bucket for low-latency
  delivery.
- **Postgres owns metadata.** Asset IDs, roles, tags, aliases, style, source
  location, dimensions, animation contracts, compatibility groups, moderation
  state, version, checksum, and visibility scope belong in database rows.
- **The app remains stateless for warehouse files.** Containerized or
  geo-distributed app instances should not need the full asset library copied
  into each image or region. They should resolve asset metadata from the shared
  catalog and load binary URLs from shared storage/CDN.
- **Game documents reference stable IDs.** Saved JSON documents should reference
  asset IDs or asset-version IDs. They should not rely on app-local filesystem
  paths except for bootstrap bundled assets.
- **The renderer loads resolved sources.** Pixi receives a validated document
  manifest with source URLs or bundled paths and renders that manifest. It does
  not query broad warehouse search state directly.
- **The model selects from server-provided candidates.** Chatty should ask the
  server for compatible catalog candidates, then choose from returned IDs. It
  must not invent storage URLs, object keys, or asset IDs.

This split keeps the future warehouse shareable across Docker containers,
serverless instances, and geo-distributed deployments. New assets can be added
to storage and catalog metadata without rebuilding every application instance.
App instances may cache metadata and images, but the source of truth remains the
shared catalog plus object storage.

Recommended rollout:

1. **Bootstrap:** keep the migrated sample assets in `public/` and catalog them
   in code so early Pixi JSON slices stay small and deterministic.
2. **Shared catalog:** add database tables for curated asset metadata and a
   storage bucket for warehouse binaries. Seed copied assets into the shared
   catalog while preserving stable IDs.
3. **Resolver layer:** add a server-side asset resolver that can return allowed
   candidates for an operation and copy selected catalog entries into
   `GameDocument.assets`.
4. **CDN/versioning:** serve immutable asset versions through CDN-backed URLs,
   track checksums, and make old versions available for existing saved games.
5. **Generated promotion:** route approved generated assets into the same
   storage/catalog path with moderation and safety metadata attached.

## Current State

The app currently includes only a small bundled sample set:

```text
public/game-engine-samples/hero.png
public/game-engine-samples/gem.png
public/game-engine-samples/treasure-chest-closed.png
public/game-engine-samples/treasure-chest-open.png
public/game-engine-samples/message-panel.png
public/game-engine-samples/forest-ground-tile.png
```

The original `first-pixi` project contains the full runtime visual set under:

```text
assets/game/
```

The current V1 starter document represents many map objects as primitive
colored shapes:

- trees
- rocks
- bushes
- mushrooms
- bridge
- signpost
- water/path/boundary areas

The renderer currently renders document entities and asset-backed sprites, but
the starter map is not yet using the full original tile and prop image set.

## Non-Goals

- Do not copy `assets/source/**` into `public`.
- Do not copy `dist/**` hashed build output from the sample project.
- Do not change generated-image storage; approved generated assets still belong
  in Supabase Storage bucket `game-assets`.
- Do not introduce shared warehouse database tables or cloud storage migration
  in the first local asset-copy slice.
- Do not weaken document validation, ownership, privacy, consent, safety
  logging, or pseudonymization boundaries.
- Do not merge `feat/new-engine-v1` into `main`.

## Target Asset Location

Use a new public runtime asset root:

```text
public/game-engine-assets/
```

Recommended structure:

```text
public/game-engine-assets/player/
public/game-engine-assets/characters/
public/game-engine-assets/map/tiles/
public/game-engine-assets/map/props/
public/game-engine-assets/ui/messages/
```

Preserve meaningful subfolders from `first-pixi/assets/game/**` so source paths
remain easy to compare. Use `characters/` for future alternate player or NPC
sets that do not come from the original sample's `player/` folder.

This target location is for the bootstrap bundled copy. Long term, the same
logical asset IDs should resolve through the shared warehouse catalog to
object-storage URLs, with bundled paths retained as fallback or seed data.

## Autonomous Execution Scope For The First Two Slices

The first autonomous implementation run should land only these two PRs before
continuing to rendering work:

1. **Slice 1:** copy curated runtime assets and prove the copied files exist.
2. **Slice 2:** register those copied assets in a searchable bundled catalog and
   seed starter documents from catalog entries.

Both PRs target `feat/new-engine-v1`. Do not target `main`.

Recommended branches:

- Slice 1: `feat/pixi-copy-visual-assets`
- Slice 2: `feat/pixi-asset-warehouse-catalog`

Both slices are non-documentation changes, so follow the full repository TDD
and review process:

- State the AGENTS.md slice plan before editing code.
- Write the first failing test and capture red output.
- Implement the minimum green change.
- Run the targeted test and capture green output.
- Run `npm test`, `npm run lint`, and `npx tsc --noEmit` before opening the PR.
- Run local pre-commit Codex review before committing.
- Fill `.github/pull_request_template.md` with real red/green and verification
  output.
- Push the branch, open a PR against `feat/new-engine-v1`, wait for checks and
  reviewer feedback, and only merge when the configured gates pass.

`docs/product/working-features.md` does not need to change in Slice 1 because
copying files alone is not user-visible. Slice 2 should update it only if the
default document or user-visible available asset library changes what a user
can observe today; otherwise the PR notes should say no user-visible behavior
changed.

Current source inventory under `first-pixi/assets/game/**`:

| Source folder | Runtime files |
| --- | ---: |
| `map/props/interactables` | 3 |
| `map/props/plants` | 2 |
| `map/props/rocks` | 2 |
| `map/props/structures` | 1 |
| `map/props/trees` | 3 |
| `map/tiles/edges` | 1 |
| `map/tiles/ground` | 8 |
| `map/tiles/paths` | 28 |
| `map/tiles/water` | 27 |
| `player/crouch` | 8 |
| `player/idle` | 8 |
| `player/jump/**` | 24 |
| `player/walk/**` | 24 |
| `ui/messages` | 1 |
| **Total** | **140** |

If the source count changes, inspect the difference and update the test or plan
instead of blindly copying unexpected folders.

## Slice 1: Copy Curated Runtime Assets

Behavior:

- Copy the runtime-safe `first-pixi/assets/game/**` subset into
  `public/game-engine-assets/`.

Zone:

- Zone 1 local filesystem/catalog logic. Use a filesystem unit test because the
  behavior is local file presence and exclusion, not UI or DB behavior.

Test level:

- Unit test with Vitest.

First failing test:

- File: `lib/game-engine/assets.test.ts`
- Name: `copies the curated first-pixi runtime asset files`

Why it fails now:

- `public/game-engine-assets/**` does not exist yet.

Include:

- `assets/game/player/**`
- `assets/game/map/tiles/**`
- `assets/game/map/props/**`
- `assets/game/ui/messages/**`

Exclude:

- `assets/source/**`
- `dist/**`
- generated reports
- source previews
- temporary smoke-test artifacts

Likely files:

- `public/game-engine-assets/**`
- `lib/game-engine/assets.test.ts`

Out of scope:

- Catalog metadata.
- Document manifest changes.
- Renderer changes.
- Default document visual changes.
- Shared storage or database-backed asset tables.

Implementation notes:

- Copy from:

  ```text
  C:\Users\Tony Passavanti\code\pixijs\first-pixi\assets\game
  ```

- Copy into:

  ```text
  public/game-engine-assets/
  ```

- Preserve paths below `assets/game`, for example:

  ```text
  assets/game/map/props/trees/tree-small-01.png
  -> public/game-engine-assets/map/props/trees/tree-small-01.png
  ```

- Do not create an extra `assets/game` nesting under
  `public/game-engine-assets`.
- Keep existing `public/game-engine-samples/**` files in place for backward
  compatibility.
- The first test should check representative must-have files from every
  included group, the expected total file count when stable, and excluded roots
  such as `public/game-engine-assets/source` and
  `public/game-engine-assets/dist`.
- Do not register the new files in `GameDocument.assets` in this slice.

Validation:

```powershell
npm test -- lib/game-engine/assets.test.ts
npm test
npm run lint
npx tsc --noEmit
```

Acceptance criteria:

- Required runtime files exist in `public/game-engine-assets/`.
- The copied runtime file count matches the curated source inventory, or the PR
  explains an intentional source inventory difference.
- No source-only or hashed build-output assets are copied.
- Existing bundled asset tests still pass.
- No JSON document, renderer, or editor behavior changes in this slice.

## Slice 2: Expand The Asset Warehouse Catalog

Behavior:

- Make copied `first-pixi` assets available through the V1 bundled asset
  catalog.

Zone:

- Zone 1 pure logic.

Test level:

- Unit tests with Vitest.

First failing test:

- File: `lib/game-engine/assets.test.ts`
- Name: `finds compatible bundled assets by role and tags`

Why it fails now:

- The app only has `resolveBundledStarterAsset`; it does not have a searchable
  asset warehouse catalog with roles, tags, aliases, compatibility metadata, or
  helpers that copy selected catalog entries into `GameDocument.assets`.

Second expected failing test:

- File: `lib/game-engine/document.test.ts`
- Name: `seeds starter documents from copied first-pixi asset entries`

Why it fails now:

- The default document still seeds the small `/game-engine-samples/**` asset
  set instead of catalog entries sourced from `public/game-engine-assets/**`.

Likely files:

- `lib/game-engine/assets.ts`
- `lib/game-engine/assetCatalog.ts` if the catalog grows beyond starter
  manifest helpers.
- `lib/game-engine/assets.test.ts`
- `lib/game-engine/types.ts` only if the existing asset type cannot express the
  needed animation or catalog metadata.

Out of scope:

- Copying additional source assets beyond Slice 1's curated files.
- Pixi renderer changes.
- Terrain tile rendering.
- Prop conversion in `defaultDocument.ts` beyond manifest source seeding.
- Chatty model schema changes.
- Shared storage or database-backed asset tables.

Asset groups to register:

- terrain tiles
- water tiles
- dirt/path tiles
- bridge tiles
- tree props
- rock props
- bush props
- mushroom props
- signpost prop
- treasure chest closed/open props
- gem/item
- message panel
- player idle/walk/jump/crouch directional frames

Minimum catalog ID guidance:

- Keep these existing public document IDs valid:
  - `hero-sprite`
  - `gem-01`
  - `treasure-chest-closed`
  - `treasure-chest-open`
  - `message-panel`
  - `forest-ground-tile`
- Use source filename stems for simple prop/tile asset IDs when possible:
  - `tree-small-01`
  - `tree-large-base-01`
  - `tree-large-canopy-01`
  - `rock-large-01`
  - `rock-small-01`
  - `bush-01`
  - `mushroom-cluster-01`
  - `signpost-01`
  - `bridge-crossing-01`
  - `forest-floor-01`
  - `grass-01`
  - `water-01`
  - `dirt-center-01`
  - `bridge-horizontal`
- Treat the player as one player-character asset set, not 64 unrelated image
  assets. Preserve `hero-sprite` as the starter document asset ID unless a
  dedicated rename/migration slice is planned.

Warehouse metadata to capture:

- role compatibility for each asset or asset set
- searchable tags and aliases
- default visual size and anchor
- animation contract coverage for player-character assets
- set membership for containers and terrain palettes

The original sample currently provides one player-character animation set. The
catalog should still use the same player-character metadata shape that future
alternate characters, such as a girl character, will use.

Player animation contract:

- Direction names should cover `up`, `down`, `left`, `right`, `up-left`,
  `up-right`, `down-left`, and `down-right` where source frames exist.
- State names should cover `idle`, `walk`, `jump`, and `crouch`.
- Stable animation names should combine state and direction, for example
  `idle-down`, `walk-left`, and `jump-up-right`.
- Walk and jump animations should include all numbered frames from the source
  folder in numeric order.
- Crouch/idle single-frame source files should still be represented as
  animations with one frame.

Catalog helper expectations:

- Search by role and tags, for example `role=player-character` plus
  `tags=["hero"]`.
- Return only compatible assets for the requested role.
- Resolve a catalog asset or asset set into one or more `GameAsset` entries.
- Copy only selected entries into a document manifest.
- Keep the renderer unaware of catalog search metadata.

Compatibility rule:

- Preserve existing asset IDs where possible:
  - `hero-sprite`
  - `gem-01`
  - `treasure-chest-closed`
  - `treasure-chest-open`
  - `message-panel`
  - `forest-ground-tile`

Validation:

```powershell
npm test -- lib/game-engine/assets.test.ts lib/game-engine/document.test.ts
npm test
npm run lint
npx tsc --noEmit
```

Acceptance criteria:

- Every bundled catalog `src` points to an existing file.
- New starter documents include the needed asset entries in
  `GameDocument.assets`.
- Starter document asset entries use `/game-engine-assets/**` sources for the
  migrated assets introduced in this slice.
- Player animation manifest entries cover the expected directions/states.
- A catalog query can find assets by role and tags without reading renderer
  code.
- A selected bundled catalog asset can be copied into a document manifest
  without copying unrelated warehouse assets into that document.
- Catalog metadata is shaped so the same API can later read from database-backed
  warehouse rows instead of code-only bundled entries.
- Document validation still rejects missing asset references.
- Existing default document normalization and runtime tests remain green.
- No Pixi renderer or Chatty model schema changes in this slice.

## Future Slice: Add Shared Warehouse Backend

Behavior:

- Store curated warehouse metadata in the database and binary assets in shared
  object storage.

Likely files:

- Supabase migration files for asset catalog tables.
- `types/database.types.ts`
- `lib/game-engine/assetCatalog.ts`
- `lib/game-engine/assetResolver.ts`
- Storage seed/import scripts if needed.
- Catalog integration tests.

Implementation direction:

- Keep binary files out of Postgres; store object keys, public/CDN URLs, content
  type, byte size, checksum, dimensions, and moderation state in metadata rows.
- Preserve stable logical asset IDs and add immutable version IDs or checksums
  so existing saved games keep rendering after an asset is updated.
- Scope catalog visibility explicitly, for example `system`, `template`,
  `user-approved`, or `private-preview`.
- Make the resolver enforce visibility, moderation state, and generated-preview
  approval before returning candidates or document manifest entries.
- Keep bundled assets as seed/fallback entries so local development and tests do
  not depend on production storage.

Validation:

```powershell
supabase db reset
npm test -- lib/game-engine/assetCatalog.test.ts lib/game-engine/assetResolver.test.ts
npm run lint
npx tsc --noEmit
```

Acceptance criteria:

- A catalog search can return compatible assets from database metadata.
- A selected shared-storage asset can be added to `GameDocument.assets` by ID.
- Existing bundled asset documents still validate.
- Generated preview assets cannot enter saved documents until approved and
  promoted.
- App instances do not need local copies of the warehouse binaries to resolve
  shared catalog assets.

## Slice 3: Add Asset Selection Operations

Behavior:

- Apply compatible visual swaps by selecting assets from the warehouse and
  updating the JSON document.

Likely files:

- `lib/game-engine/assets.ts`
- `lib/game-engine/operations.ts`
- `lib/game-engine/operations.test.ts`
- `lib/game-engine/domainOperations.ts` or the existing Chatty operation helper
  if it owns semantic edit compilation.
- `lib/game-engine/types.ts` if new operation types are needed.

Implementation direction:

- Add a helper that searches catalog entries by role, tags, aliases, and
  compatibility requirements.
- Add a low-level operation, or operation sequence, that imports a bundled
  catalog asset into `GameDocument.assets` if it is not already present.
- Keep `changeEntityAsset` as the final document change that affects rendering.
- Add a higher-level domain operation for complete character swaps, such as
  `change-player-character`, that resolves to asset import plus
  `changeEntityAsset` for every authored player entity.
- Do not expose raw file paths, unchecked URLs, or arbitrary JSON Patch paths to
  the model-facing schema.

Validation:

```powershell
npm test -- lib/game-engine/assets.test.ts lib/game-engine/operations.test.ts
npm run lint
npx tsc --noEmit
```

Acceptance criteria:

- Searching for a compatible player-character asset returns only assets that
  satisfy the player animation contract.
- If a compatible replacement exists in the catalog but not in
  `GameDocument.assets`, the operation adds the manifest entry before swapping
  the player visual.
- Swapping the player to another compatible asset updates all authored player
  entities across scenes.
- Swapping a prop uses a prop-compatible asset and preserves transform,
  collider, interaction, and runtime behavior.
- Unsupported requests return validation issues or a friendly unsupported
  response instead of inventing asset references.

## Slice 4: Render Terrain Tiles From The Document

Behavior:

- Render terrain/tile rows as image tiles chosen by the active JSON document.

Likely files:

- `lib/game-engine/render.ts`
- `lib/game-engine/render.test.ts`
- `lib/game-engine/types.ts` only if the current terrain model needs explicit
  tile asset mapping.
- `lib/game-engine/defaultDocument.ts`

Implementation direction:

- Add or confirm document IR for tile/terrain visual references before changing
  the renderer. Acceptable forms include per-scene terrain visual rules,
  tile-layer cells that reference asset IDs, or a tileset/palette object carried
  in `GameDocument.assets`.
- Extend render-frame generation to emit tile render items from scene terrain
  using only asset IDs and visual rules in the active document.
- Use bundled defaults only when creating or migrating a document, not while
  rendering an already-loaded document.
- Keep runtime collision semantics unchanged.

Example terrain-to-asset mapping:

| Terrain | Visual Asset |
| ------- | ------------ |
| forest floor | `forest-floor-01` / variants |
| grass | `grass-01` / variants |
| water | `water-01` / variants |
| path | `dirt-center-*` / edge/corner/connect variants |
| bridge | `bridge-horizontal` / `bridge-crossing-01` |
| boundary | `forest-boundary-01` |

Validation:

```powershell
npm test -- lib/game-engine/render.test.ts lib/game-engine/runtime.test.ts
npm run lint
npx tsc --noEmit
```

Acceptance criteria:

- Starter render frame includes tile image render items.
- Changing the document's terrain visual asset references changes the render
  frame without a renderer code change.
- Tile image asset IDs resolve through `GameDocument.assets`.
- Tile images sort below props and player.
- Runtime collision and movement behavior is unchanged.

## Slice 5: Convert Starter Props To Asset Visuals

Behavior:

- Starter forest props render with original prop images.

Likely files:

- `lib/game-engine/defaultDocument.ts`
- `lib/game-engine/defaultDocument.test.ts`
- `lib/game-engine/render.test.ts`
- `lib/game-engine/runtime.test.ts`

Objects to convert from primitive visuals to asset visuals:

- bridge
- large tree base/canopy
- small trees
- large rock
- small rocks
- bushes
- mushroom cluster
- treasure chest
- signpost

Requirements:

- Preserve colliders.
- Preserve interaction prompts.
- Preserve chest runtime behavior.
- Preserve signpost dialogue behavior.
- Use `treasure-chest-closed` and `treasure-chest-open` for container state.
- Convert props by changing default document visuals to `mode: "asset"` with
  document manifest IDs, not by adding prop-specific renderer branches.
- Existing `changeEntityAsset` or equivalent operations must remain capable of
  swapping these visuals by editing the JSON document.
- Props must be tagged in the catalog so future requests like "replace this
  rock with a bush" can select a compatible replacement by role and tags.

Validation:

```powershell
npm test -- lib/game-engine/defaultDocument.test.ts lib/game-engine/render.test.ts lib/game-engine/runtime.test.ts
npm run lint
npx tsc --noEmit
```

Acceptance criteria:

- Default document validates.
- Key starter props reference manifest assets.
- Prop asset IDs resolve through `GameDocument.assets`.
- Closed chest renders closed image.
- Opened chest renders open image.
- Existing runtime interaction behavior remains green.

## Slice 6: Player Animation Integration

Behavior:

- Player uses directional idle/walk/jump sprites from the original sample.

Likely files:

- `lib/game-engine/assets.ts`
- `lib/game-engine/render.ts`
- `lib/game-engine/runtime.ts`
- `lib/game-engine/types.ts` if animation metadata needs to be expanded.
- `lib/game-engine/render.test.ts`
- `lib/game-engine/runtime.test.ts`

Implementation direction:

- Track enough runtime state to choose player-facing direction and movement
  animation.
- Select the appropriate animation name/frame from the player's document
  asset entry during render-frame creation.
- Keep the player animation asset ID in the JSON document so document
  operations can swap the player art without changing runtime code.
- Use animation names that are stable across compatible character assets, such
  as `idle-down`, `walk-left`, and `jump-up`, or keep an explicit animation
  alias map in the asset metadata.
- Keep a safe fallback to the existing idle frame.

Validation:

```powershell
npm test -- lib/game-engine/render.test.ts lib/game-engine/runtime.test.ts
npm run lint
npx tsc --noEmit
```

Acceptance criteria:

- Idle player renders an idle directional frame.
- Moving player selects walk frames.
- Jumping player selects jump frames.
- Changing the player's document asset ID changes the rendered player asset
  when the replacement asset exists in `GameDocument.assets`.
- A complete character swap preserves movement, jump, collision, spawn, and
  interaction behavior.
- Existing movement and collision tests remain green.

## Slice 7: Visual Smoke Coverage

Behavior:

- Playwright catches missing or blank starter asset rendering.

Likely files:

- `tests/e2e/pixi-starter-assets.spec.ts`
- `docs/product/working-features.md`

Test direction:

- Sign up and onboard.
- Create a new game.
- Open the Pixi editor.
- Wait for the Pixi canvas host.
- Assert no asset-load warnings for bundled starter assets.
- Assert the preview canvas/host has non-empty rendered content.
- Apply a document-only visual edit, such as changing a prop or tile asset ID,
  and assert the preview updates from that JSON change.
- Apply a warehouse-backed character swap, when a second compatible test asset
  exists, and assert the preview updates from the JSON document change.
- Optionally add a pixel/screenshot smoke check if stable enough.

Validation:

```powershell
npx playwright test tests/e2e/pixi-starter-assets.spec.ts
npm test
npm run lint
npx tsc --noEmit
```

Acceptance criteria:

- Missing bundled image paths fail the E2E.
- The starter preview renders image-backed terrain/props/player.
- Asset-selection operations can change rendered visuals without changing Pixi
  renderer code.
- `docs/product/working-features.md` documents the full visual asset-backed
  starter state.

## Final Verification

After all slices land:

```powershell
npm test
npm run lint
npx tsc --noEmit
npx playwright test tests/e2e/pixi-starter-assets.spec.ts tests/e2e/new-game.spec.ts tests/e2e/editor-shell.spec.ts tests/e2e/project-engine-routing.spec.ts
```

Manual checks:

1. Open `/my-games`.
2. Create a new game.
3. Confirm the starter forest uses image tiles and props.
4. Move the player.
5. Open a chest.
6. Confirm the chest switches from closed to open.
7. Ask Chatty to add a treasure chest with a gem.
8. Confirm the new chest uses the image-backed chest visuals.
9. Ask Chatty or use a manual operation to swap an existing prop/player asset.
10. If the warehouse includes a compatible girl player-character asset, ask
    Chatty to "make my character a girl."
11. Confirm the rendered Pixi preview changes because the saved JSON document
    changed.

## Risks

- Copying all sample images blindly can bloat the app and introduce source-only
  artifacts. Keep to `assets/game/**`.
- Hardcoding terrain or prop asset choices in the renderer would break the
  document-driven AI customization model. Keep visual choices in the JSON IR.
- The initial migrated sample may not contain enough alternate character
  identities to satisfy every semantic request. The warehouse/search path must
  still be built now so new bundled or approved generated assets can satisfy
  those requests later.
- Player animation may require a small runtime/rendering model extension.
- Tile rendering can increase render item count. Keep the first version simple
  and measure only if performance becomes visible.
- Screenshot tests can be flaky. Prefer asset existence tests plus targeted
  Playwright smoke before full visual snapshots.
