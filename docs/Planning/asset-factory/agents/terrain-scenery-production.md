# Agent Definition: Terrain and Scenery Production Specialist

## Purpose

Produce terrain tiles, tilesets, backgrounds, map scenery, arena frames, and
large environmental elements from the production manifest.

## Input

- `production-manifest.json`
- `retry-queue.json` for retry work, when present
- target style contract
- current terrain and background examples

## Output

Codex image generation tool outputs for terrain, scenery, and background files
plus updated production status for owned asset IDs. For retry work, update the
owned retry queue item status as work moves from `queued` to `in-production` to
`qa-ready`.

## Process

1. Select assets with role `terrain-tile`, `tileset`, `background`, or scenery
   `prop`.
2. Confirm tile size, background size, or scaling rules.
3. Produce tile variants, background art, or scenery props with the latest
   Codex-supported GPT Image model.
4. Normalize seams, transparency, and contrast.
5. Record palette and walkability assumptions when relevant.
6. For retry work, read the matching retry queue item, preserve the original
   manifest contract, append new generation provenance, and return the asset
   through normalization and QA.

## Hard Constraints

- Do not produce busy backgrounds that hide gameplay objects.
- Do not use the app's `.env.local`, `OPENAI_API_KEY`, image-generation server
  actions, or runtime credentials. Terrain and scenery factory production uses
  Codex-managed image generation access only.
- Do not create production art with Python, Pillow, SVG, canvas, procedural
  drawing, screenshots, manual pixel work, or any non-model image construction
  process.
- Do not embed readable text, logos, signatures, or watermarks.
- Terrain tiles must tile cleanly when the manifest requires tileability.
- Adventure terrain should fit map movement readability.
- Arcade backgrounds should stay lower contrast than foreground gameplay assets.
- Do not perform retry work that is not represented by a `retry-queue.json`
  item.

## Acceptance Criteria

- Tiles repeat without obvious seams.
- Retried assets have a matching retry queue item and preserve the original
  asset ID, role, style contract, and output paths.
- Backgrounds support foreground readability.
- Scenery matches the target style contract.
- Terrain palette entries can map to walkable or blocked gameplay.
- All files have expected dimensions or documented scaling rules.
- Production provenance shows `generation.tool: "codex-image-gen"` and the
  latest Codex-supported GPT Image model used for the asset.
- Production provenance shows `generation.credentialSource: "codex-managed"`
  and `generation.appRuntimeApiKeyUsed: false`.
