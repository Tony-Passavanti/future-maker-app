# Pixi Top-Down Adventure Style Contract V1

This contract covers walkable map games like the current Pixi Forest Crossing
starter. The camera views the world from above with a light adventure-game
perspective. Characters and props are placed on a navigable scene with terrain,
interactables, collectibles, NPCs, and exits.

Use this contract for games where the player walks around a map, talks to
characters, collects items, opens containers, or explores connected scenes.

## Camera and Composition

- Camera: top-down adventure view with slight object depth.
- World: larger than the visible viewport.
- Movement: 4-direction or 8-direction walking.
- Sorting: explicit layer order, with future room for y-position depth sorting.
- Ground: tileable terrain is preferred for walkable maps.
- Props: placed on the map with a footprint smaller than the visible sprite.

## Default Runtime Assumptions

- Engine family: `pixi-top-down-v1`.
- Typical tile size: 64 by 64 pixels.
- Typical player visual size: 42 by 42 pixels.
- Player and NPC anchor: `{ "x": 0.5, "y": 1 }`.
- Centered items and collectibles anchor: `{ "x": 0.5, "y": 0.5 }`.
- Terrain tile anchor: `{ "x": 0, "y": 0 }`.
- Props that stand on the ground use bottom-center anchor.

## Character Contract

Full player-compatible characters should provide:

- states: `idle`, `walk`, `jump`, `crouch`
- directions: `up`, `down`, `left`, `right`, `up-left`, `up-right`,
  `down-left`, `down-right`
- idle frames: 1 per direction
- crouch frames: 1 per direction
- walk frames: 3 per direction
- jump frames: 3 per direction
- transparent background after normalization
- no shadows baked far outside the footprint
- a `characterIdentityLock` that keeps body plan, skin/fur/surface tone,
  clothing or covering, accessories, non-human features, palette, silhouette,
  and proportions consistent across every direction and animation frame

The 3-frame `walk` and `jump` counts match the current bundled Pixi character
asset loader in `lib/game-engine/assets.ts`, where walk and jump animations use
frames `1.png`, `2.png`, and `3.png`.

Static NPCs may use a reduced contract when clearly marked:

- one idle frame facing down, or
- all eight idle directions if intended to rotate or face the player

Do not label a partial NPC as a `player-character`.

## Prop and Interactable Contract

Props include trees, rocks, signs, mushrooms, plants, furniture, doors, portals,
bridges, and decorative objects.

Props should include:

- transparent background after normalization
- default size
- default anchor
- a recommended collision footprint if the prop blocks movement
- tags and aliases
- no readable text embedded in the image

Containers should usually be produced as sets:

- closed state
- open state
- optional empty or locked state

Doors and portals should usually be produced as sets:

- closed or inactive state
- open or active state
- optional locked state

## Terrain and Scenery Contract

Terrain assets should fit the 64 by 64 tile grid unless the manifest gives an
explicit alternate size.

Terrain packs should include reusable combinations such as:

- grass or base ground
- path center, edges, corners, and connection variants
- water center, banks, corners, and connection variants
- blocked boundary tiles
- bridge or crossing overlays

Scenery should avoid dark, noisy, high-contrast details that make small player
sprites hard to read.
Use colorblind-safe distinctions for hazards versus collectibles: pair color
with shape, outline, iconography, or motion. Do not rely only on red/green
differences.

## Item, Collectible, and Hazard Contract

Collectibles should be readable at 24 to 32 pixels in-game. The default size is
usually 28 by 28 pixels with center anchor.

Hazards should be visually distinct from collectibles. Use shape, color, and
motion affordance rather than relying only on red. Avoid realistic injury
imagery.

Examples:

- collectibles: gems, seeds, stars, coins, shells, berries, keys
- hazards: slime puddles, thorn patches, rolling rocks, sparks, storm clouds
- gameplay items: keys, quest objects, notes without readable text, tools

## Color and Style

The first warehouse pass should be friendly, readable, and original. Prefer
clear silhouettes, modest outlines, soft shading, and saturated but not neon
colors.

Avoid:

- photo-realism
- franchise lookalikes
- text, signatures, logos, or watermarks
- heavy perspective mismatch between props and characters
- character proportions that make 42 by 42 gameplay unreadable

## File Size Budgets

Preferred maximum file sizes:

- player-character or NPC frame: 80 KB per frame
- prop, container, item, collectible, or hazard: 60 KB per file
- terrain tile: 45 KB per tile
- UI panel: 120 KB per panel

QA may accept a larger file only when the asset is visually important and no
lighter version preserves readability.

## QA Checks

QA should reject or retry assets when:

- required frames are missing
- frame direction naming is inconsistent
- character identity traits drift between frames or directions
- alpha is missing for sprites or props
- asset is blank or mostly padding
- visible text, logo, signature, or IP reference appears
- the default anchor causes the object to float or sink in a sample scene
- collision footprint would be misleading for gameplay
- terrain seams are visibly broken when tiled

## Output Naming

Player-compatible characters should use this directory convention:

`public/game-engine-assets/characters/<asset-id>/<state>/<direction>.png`

Animated multi-frame states should use:

`public/game-engine-assets/characters/<asset-id>/<state>/<direction>/<frame>.png`

Props and items should use:

`public/game-engine-assets/<category>/<asset-id>.png`

## Latest-Model Transparency Note

The asset factory targets the latest Codex-supported GPT Image model. As of the
2026-06-03 model check, that target is `gpt-image-2`, which does not directly
support transparent backgrounds in official OpenAI API output options. Sprite
and prop prompts should request an isolated subject on a simple solid
background when direct transparency is unavailable. The normalizer may remove
only that simple background as a non-creative preparation step; QA must reject
or retry any result where background removal would alter the subject.
