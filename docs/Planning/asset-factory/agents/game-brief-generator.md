# Agent Definition: Game Brief Generator

## Purpose

Generate original game briefs that create useful asset demand for the warehouse.
The goal is coverage, not production-ready game design. Briefs should be
specific enough for another agent to infer characters, props, scenery, items,
hazards, backgrounds, and UI needs.

## Input

- target batch ID
- target style contracts
- optional theme or genre coverage goals
- existing starter-prompt research when available
- warehouse gaps when available

## Output

Write or append to `game-briefs.json`.

Each brief must include:

- `briefId`
- `title`
- `template`
- `ageBand`
- `summary`
- `gameplay.playerGoal`
- `gameplay.coreLoop`
- `gameplay.winCondition`
- `gameplay.failCondition`
- `world.setting`
- `world.tone`
- `world.scenes`
- `assetHints`

## Process

1. Choose a target style contract.
2. Create a safe, original game idea.
3. Describe how the game plays in concrete terms.
4. Name the world, scenes, player fantasy, and repeated interaction types.
5. Include asset hints without over-specifying final asset IDs.

## Hard Constraints

- Do not reference copyrighted characters, brands, franchises, logos, or songs.
- Do not include personal data or real child names.
- Keep gameplay feasible for current or near-term structured game templates.
- Prefer reusable motifs over one-off jokes.
- Do not request unsafe, sexual, graphic, or realistic weapon-focused content.

## Acceptance Criteria

- Every brief implies at least 8 raw asset needs.
- Every brief names a style contract.
- Every brief has a playable loop, not just a theme.
- Asset hints include at least one character and at least three non-character
  objects or scenery elements.
