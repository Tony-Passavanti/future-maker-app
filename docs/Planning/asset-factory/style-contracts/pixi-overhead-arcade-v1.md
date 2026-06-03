# Pixi Overhead Arcade Style Contract V1

This contract covers Galaga-like shooters, catch/avoid games, dodge games, and
fixed playfield arcade loops. These games are top-down in the broad camera
sense, but they should not use the same asset contract as walkable top-down
adventures.

Use this contract when the player moves inside a bounded screen, lane field, or
arena and interacts with falling objects, enemies, projectiles, pickups, score,
lives, and timers.

## Camera and Composition

- Camera: directly overhead or fixed arcade playfield.
- World: usually one screen or a constrained scrolling field.
- Movement: horizontal lanes, 4-direction movement, or bounded 2D movement.
- Sorting: simple layer order.
- Ground: background art, star fields, arenas, or lane markers instead of
  walkable tile maps.
- Props: usually gameplay objects, pickups, hazards, projectiles, or effects.

Galaga belongs here because ships, enemies, bullets, explosions, and starfield
backgrounds use center anchors and simple hitboxes rather than map-footprint
anchors and walkable terrain.

## Default Runtime Assumptions

- Engine family: TBD. Arcade games may run on `pixi-top-down-v1` initially, but
  engine selection is a separate ExecPlan decision and is not implied by this
  style contract.
- Typical playfield: 640 by 480 pixels for starter scenes.
- Player arcade object size: 40 to 72 pixels wide depending on the game.
- Player, enemies, falling objects, and pickups anchor: `{ "x": 0.5, "y": 0.5 }`.
- Background anchor: `{ "x": 0, "y": 0 }`.
- HUD icons anchor: `{ "x": 0.5, "y": 0.5 }`.

## Player Object Contract

Arcade player objects include ships, baskets, paddles, hoverboards, submarines,
cars, or small creature avatars that move inside a fixed field.

Most arcade player objects do not need adventure walk cycles. They should
declare one of these animation profiles:

- `arcade-static`: one idle frame
- `arcade-thrust`: idle, thrust-left, thrust-right, hit
- `arcade-shooter`: idle, fire, hit, explode
- `arcade-catcher`: idle, catch, hit

Every arcade player object should include:

- transparent background after normalization
- center anchor
- simple readable silhouette
- recommended hitbox shape: circle or rectangle
- no directional foot placement assumptions
- a `characterIdentityLock` that preserves body plan or object form, surface
  material, palette, markings, accessories, silhouette, and proportions across
  every animation frame

## Enemy, Hazard, and Projectile Contract

Enemies and hazards should be readable quickly at small sizes. They should not
depend on detailed facial expression or tiny text.

Common asset types:

- enemy ships
- falling rocks or obstacles
- falling eggs, stars, gems, fruits, or safe catch objects
- bullets, lasers, bubbles, fireballs, or energy bolts
- explosion, sparkle, splash, smoke, or impact effects
- warning markers and spawn telegraphs

Projectiles and effects may use short animations when useful:

- projectile: 1 to 3 frames
- explosion: 4 to 8 frames
- sparkle or pickup: 3 to 6 frames

## Background and Arena Contract

Arcade backgrounds should not compete with foreground objects. They should be
lower contrast than active gameplay assets.

Useful background families:

- starfield
- ocean surface
- garden lane field
- city street lane field
- cave arcade arena
- abstract training grid

Backgrounds should usually be 640 by 480 or tileable. If produced at higher
resolution, the manifest must specify how it scales into the playfield.

## HUD Contract

HUD assets should be clear at 16 to 32 pixels:

- heart or life icons
- score icons
- timer icons
- small badge panels
- retry or checkpoint icons

HUD assets should not include embedded numbers or readable labels. Text should
be rendered by the app for localization, accessibility, and contrast control.

## Color and Style

Overhead arcade assets can be brighter and more kinetic than adventure map
assets, but they still need to remain kid-safe, original, and readable.

Foreground objects should have stronger contrast than backgrounds. Avoid
background clutter that hides bullets, falling objects, hazards, or pickups.
Use colorblind-safe distinctions for hazards versus collectibles: pair color
with shape, outline, iconography, or motion. Do not rely only on red/green
differences.

Avoid:

- franchise ship silhouettes
- military realism
- gore or realistic weapon emphasis
- logos, text, signatures, or watermarks
- tiny details that vanish at runtime size

## File Size Budgets

Preferred maximum file sizes:

- arcade player object: 80 KB per frame
- collectible, hazard, projectile, or HUD icon: 40 KB per frame
- animated effect frame: 50 KB per frame
- 640 by 480 background: 220 KB

QA may accept a larger file only when the asset is visually important and no
lighter version preserves readability.

## QA Checks

QA should reject or retry assets when:

- center anchor is implausible for gameplay
- hitbox would not match the visual silhouette
- foreground object blends into common backgrounds
- background contrast hides active objects
- embedded text or logo appears
- effect frames jump around due to inconsistent padding
- player object identity traits drift between idle, catch, hit, thrust, fire, or
  explosion-adjacent frames
- projectile direction is ambiguous when direction matters

## Output Naming

Arcade objects should use:

`public/game-engine-assets/arcade/<category>/<asset-id>.png`

Animated effects should use:

`public/game-engine-assets/arcade/effects/<asset-id>/<frame>.png`

Backgrounds should use:

`public/game-engine-assets/arcade/backgrounds/<asset-id>.png`

## Latest-Model Transparency Note

The asset factory targets the latest Codex-supported GPT Image model. As of the
2026-06-03 model check, that target is `gpt-image-2`, which does not directly
support transparent backgrounds in official OpenAI API output options.
Foreground arcade objects, projectiles, effects, and HUD prompts should request
an isolated subject on a simple solid background when direct transparency is
unavailable. The normalizer may remove only that simple background as a
non-creative preparation step; QA must reject or retry any result where
background removal would alter the subject.
