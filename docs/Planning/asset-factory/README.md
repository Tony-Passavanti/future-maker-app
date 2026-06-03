# Asset Factory Planning

This folder contains the first-pass planning contracts for a file-based asset
factory. The factory is meant to create a curated static warehouse of reusable
game assets now, while preserving metadata that can later move into a database
registry.

Start with `workflow.md`.

## Folder Map

- `workflow.md`: end-to-end process and handoff rules
- `catalog-schema.md`: structured file shapes for batches and catalog entries
- `imagine-gen-license.md`: license-terms record for Codex image generation
  assets, including the pre-launch public/commercial rights gate
- `style-contracts/`: visual/runtime contracts for compatible asset families
- `agents/`: role contracts for each factory station
- `batches/batch-001/`: starter batch with example briefs and manifests

## Initial Style Contracts

- `style-contracts/pixi-top-down-adventure-v1.md`: walkable adventure maps like
  the current Pixi Forest Crossing starter
- `style-contracts/pixi-overhead-arcade-v1.md`: Galaga-like, catch/avoid,
  shooter, and fixed playfield arcade games

Galaga is top-down by camera angle, but the asset contract is overhead arcade,
not top-down adventure.

## Current Status

These are planning artifacts only. They do not integrate assets into
`lib/game-engine/assets.ts`, change runtime behavior, or produce image files.
`batch-001` includes fixture QA and accepted-manifest data to demonstrate the
handoffs; those entries are not real produced assets.

The workflow may generate and use assets in internal prototype or
non-commercial demo games once QA passes. Public or commercial launch remains
blocked until the rights/licensing decision in `imagine-gen-license.md` is
approved.

New image content must be produced with the Codex image generation tool and the
latest Codex-supported GPT Image model. As of the 2026-06-03 model check, the
target model is `gpt-image-2`. Every generated asset must record both
`generation.tool` and `generation.model`.

Factory generation runs through Codex-managed image generation access. It must
not use the app's local `OPENAI_API_KEY`, `.env.local`, or runtime
image-generation server actions. Those app credentials are only for images
created by users inside the running app.
