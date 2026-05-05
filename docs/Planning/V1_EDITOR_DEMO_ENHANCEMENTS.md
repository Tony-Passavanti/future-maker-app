# V1 Editor Demo Enhancements Plan

Purpose: make the temporary V1 Platformer editor and sample game more compelling for a platform demo while preserving the current bounded-config, Chatty-driven editing model.

This plan intentionally enhances the existing Platformer path only. It does not introduce a general game editor, freeform code generation, drag/drop level editing, or a long-term engine architecture.

## Product Decisions

- Chatty layout edits should be safe and template-based, not arbitrary geometry writes.
- Layout edits default to the first/current demo level unless the prompt names a specific level.
- Adding a level should create the next numbered level from a safe generated template.
- A new level should feel progressively harder by default:
  - `new.collectibles.length = previousHighestLevel.collectibles.length + 1`
  - `new.platforms.length = previousHighestLevel.platforms.length + 1`
- Added levels must stay within current validation bounds: max 50 levels, max 40 platforms per level, max 80 collectibles per level.
- Starting lives default to `3`.
- Losing a life restarts the current level while lives remain.
- Losing the final life shows a game-over state.
- Starting after game over resets to level 1 with full lives.
- The help affordance should be concise and visible from the editor chrome, using a help icon with hover/focus tooltip content.

## Slice 1: Chatty Layout Edits

**Behavior** - Chatty can change coin count, platform count, add a level, and move the level door.

**Zone** - 1 pure logic.

**Test level** - Vitest unit first, then one E2E happy path after logic lands.

**First failing test** - `lib/chatty/applyEdits.test.ts` - `applies layout edit commands`.

**Why it fails now** - `applyChattyEdits()` only accepts character, world, and level-name commands.

**Files likely to change**

- `lib/chatty/applyEdits.ts`
- `lib/chatty/applyEdits.test.ts`
- `lib/chatty/anthropic.ts`
- `lib/chatty/anthropic.test.ts`
- `tests/e2e/chatty-structured-edit.spec.ts`
- `docs/product/working-features.md`

**Implementation notes**

- Add bounded edit commands such as:
  - `set_coin_count`
  - `set_platform_count`
  - `add_level`
  - `move_goal`
- Generate safe platform, coin, and goal positions from deterministic templates.
- For default config, adding a level after Level 3 should create Level 4 with 3 coins and 6 platforms because Level 3 has 2 coins and 5 platforms.
- Keep payload validation strict and reject malformed or out-of-bounds edit payloads.

**Out of scope**

- Freeform coordinates from Chatty.
- Visual level editor.
- Manual controls for every layout field.

## Slice 2: Configurable Lives Runtime

**Behavior** - The game starts with configurable lives and reaches game over when all lives are lost.

**Zone** - 1 pure logic.

**Test level** - Vitest unit.

**First failing test** - `lib/platformer/engine.test.ts` - `losing all lives ends the game`.

**Why it fails now** - `PlatformerConfig` has no lives field, and death only sets `status = "dead"`.

**Files likely to change**

- `lib/platformer/types.ts`
- `lib/platformer/config.ts`
- `lib/platformer/config.test.ts`
- `lib/platformer/defaultConfig.ts`
- `lib/platformer/engine.ts`
- `lib/platformer/engine.test.ts`
- `components/platformer/PlatformerPreview.tsx`
- `components/platformer/PlatformerPreview.test.tsx`
- `docs/product/working-features.md`

**Implementation notes**

- Add a config field such as `rules.startingLives`.
- Add runtime state for remaining lives.
- HUD should show lives beside coins.
- Death from hazards or falling should decrement lives.
- If lives remain, Space/ArrowUp restarts the current level.
- If lives are exhausted, overlay should show game over.
- Starting after game over should create a fresh game state with full lives at level 1.

**Out of scope**

- Health pickups.
- Checkpoints.
- Per-level life counts.

## Slice 3: Chatty Lives Edit

**Behavior** - Chatty can change the number of starting lives.

**Zone** - 1 pure logic.

**Test level** - Vitest unit, with E2E coverage if the fake Chatty client is extended for deterministic prompts.

**First failing test** - `lib/chatty/applyEdits.test.ts` - `applies a starting lives edit`.

**Why it fails now** - Chatty's schema has no `set_starting_lives` command.

**Files likely to change**

- `lib/chatty/applyEdits.ts`
- `lib/chatty/applyEdits.test.ts`
- `lib/chatty/anthropic.ts`
- `lib/chatty/anthropic.test.ts`
- `docs/product/working-features.md`

**Implementation notes**

- Reuse the same bounds as config validation.
- Suggested range: 1 to 9 starting lives unless config validation chooses a different bound.
- Update the Anthropic system prompt and tool schema so the model knows lives are supported.

**Out of scope**

- Manual lives control unless later needed for demo rehearsal.
- Runtime health separate from lives.

## Slice 4: Customization Help Icon

**Behavior** - The editor shows a help icon whose hover/focus tooltip lists the game properties Chatty can customize.

**Zone** - 3 UI.

**Test level** - Targeted component test, plus an E2E smoke check only if needed.

**First failing test** - `components/platformer/PlatformerEditor.test.tsx` - `shows Chatty customization help on hover`.

**Why it fails now** - `PlatformerEditor` has no help affordance or tooltip content.

**Files likely to change**

- `components/platformer/PlatformerEditor.tsx`
- `components/platformer/PlatformerEditor.test.tsx`
- `components/ui/tooltip.tsx` if a local tooltip component is not already present
- `docs/product/working-features.md`

**Implementation notes**

- Use a `HelpCircle` icon from `lucide-react`.
- Tooltip should be keyboard-accessible via focus, not hover-only.
- Suggested tooltip content:
  - Character name, color, speed, and jump height
  - Background color
  - Level names and adding levels
  - Coin count
  - Platform count
  - Door position
  - Starting lives

**Out of scope**

- In-app tutorial.
- Long-form documentation panel.
- Onboarding modal.

## Suggested Implementation Order

1. Chatty layout edits.
2. Configurable lives runtime.
3. Chatty lives edit.
4. Customization help icon.

This order keeps the help content accurate and lets the lives Chatty command build on the already-validated runtime config field.

## Verification Baseline

Each non-doc slice should follow the repo TDD loop:

1. Write the first failing test.
2. Run it and capture the failing output.
3. Implement the minimum code for green.
4. Run the focused test.
5. Run relevant broader checks.
6. Update `docs/product/working-features.md`.
7. Run local Codex review before staging or committing non-doc changes.
