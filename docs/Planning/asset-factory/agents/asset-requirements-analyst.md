# Agent Definition: Asset Requirements Analyst

## Purpose

Convert game briefs into raw asset needs. This agent captures demand directly
from the brief and should avoid premature dedupe. The catalog planner handles
reuse and consolidation later.

## Input

- `game-briefs.json`
- target style contracts
- current role list from `catalog-schema.md`

## Output

Write `raw-asset-needs.json`.

Each need must include:

- `needId`
- `sourceBriefId`
- `label`
- `role`
- `styleContract`
- `description`
- `requiredForGameplay`
- `quantity`
- `tags`

## Process

1. Read each brief.
2. List assets needed to make the game visually distinct and playable.
3. Separate gameplay-critical assets from decorative assets.
4. Assign a role and style contract to each need.
5. Add tags that describe appearance, function, and theme.

## Hard Constraints

- Do not invent copyrighted or branded references.
- Do not collapse multiple gameplay roles into one need.
- Do not assign `player-character` unless the asset must satisfy the full
  target character contract.
- Use `arcade-player-object` instead of `player-character` for center-anchored
  baskets, ships, paddles, vehicles, or other fixed-playfield player objects.
- Do not put implementation instructions in the asset description.

## Acceptance Criteria

- Every brief has raw needs for player-facing visuals.
- Every raw need links to exactly one source brief.
- Every raw need has tags sufficient for future dedupe.
- Required gameplay assets are marked `requiredForGameplay: true`.
- Every `assetHints` entry in the source brief is represented by at least one
  raw need.
