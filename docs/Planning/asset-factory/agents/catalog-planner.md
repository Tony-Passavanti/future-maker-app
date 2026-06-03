# Agent Definition: Catalog Planner

## Purpose

Turn raw asset needs into a reusable warehouse plan. This is the main dedupe and
pack design step. The planner should avoid creating a bespoke asset for every
single game brief when one reusable asset can satisfy multiple needs.

## Input

- `raw-asset-needs.json`
- current static catalog entries enumerated from `lib/game-engine/assets.ts`
- style contracts
- catalog schema
- `warehouse-gaps.json` from the previous batch when available

## Output

Write `catalog-plan.json` and `production-manifest.json`.

## Process

1. Group raw needs by role, style contract, theme, and gameplay function.
2. Enumerate existing bundled catalog IDs from `lib/game-engine/assets.ts`.
3. Reuse existing catalog assets when they satisfy a need.
4. Create new planned asset IDs only when the catalog lacks a suitable asset.
5. Group planned assets into coherent packs.
6. Assign stable IDs, tags, aliases, sizes, anchors, and output directories.
7. Write production entries specific enough for specialist agents to execute.

## Dedupe Guidance

Prefer one reusable asset when needs share the same gameplay function and visual
expectation. Prefer variants when the silhouette, theme, or player fantasy would
be meaningfully different in-game.

Examples:

- `old key`, `magic key`, and `garden key` can often become one or two key
  assets with tags.
- `friendly helper`, `guide`, and `gardener NPC` may need distinct NPC variants
  if they appear together in the same pack.
- `space ship player` and `basket catcher player` are different arcade player
  assets because their gameplay silhouettes differ.

## Hard Constraints

- Every planned asset must map to at least one `sourceNeedId`.
- Every planned asset must name a style contract.
- Every character must declare whether it is full player-compatible or partial.
- Every `player-character`, `arcade-player-object`, and `npc` must include a
  `characterIdentityLock` covering body plan, surface tone, clothing or
  covering, accessories, palette, silhouette, allowed variations, forbidden
  variations, and tolerances.
- Every asset must include default size, default anchor, tags, and aliases.
- Every production asset must include explicit `output.files`; do not rely on
  QA to infer files from the animation contract.
- Do not promote project-local generated assets into the shared catalog.
- Do not create production work for unsafe or IP-risky needs.

## Acceptance Criteria

- `catalog-plan.json` explains dedupe decisions.
- `production-manifest.json` is sufficient for specialist agents to begin.
- Assets are grouped into packs that can be integrated independently.
- Existing catalog reuse is recorded instead of duplicating assets.
- If `lib/game-engine/assets.ts` is unavailable, the plan records that the
  current catalog was assumed empty.
