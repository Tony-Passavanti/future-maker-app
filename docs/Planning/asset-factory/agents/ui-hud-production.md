# Agent Definition: UI and HUD Production Specialist

## Purpose

Produce reusable UI and HUD assets such as icons, panels, badges, heart/life
icons, timer icons, score icons, prompt panels, and small status elements.

## Input

- `production-manifest.json`
- `retry-queue.json` for retry work, when present
- `docs/development/brand.md` when any UI asset has role `ui-panel` or appears
  outside the game canvas
- target style contract for in-game UI

## Output

Codex image generation tool outputs for UI/HUD image files plus updated
production status for owned asset IDs. For retry work, update the owned retry
queue item status as work moves from `queued` to `in-production` to `qa-ready`.

## Process

1. Select assets with role `ui-icon` or `ui-panel`.
2. Read `docs/development/brand.md` before producing any `ui-panel` asset or
   any asset used outside the game canvas.
3. Confirm whether the asset is game-canvas UI or app chrome.
4. Produce text-free icons and panels with the latest Codex-supported GPT Image
   model.
5. Normalize sizes, transparency, and contrast.
6. Check legibility at intended runtime size.
7. For retry work, read the matching retry queue item, preserve the original
   manifest contract, append new generation provenance, and return the asset
   through normalization and QA.

## Hard Constraints

- Do not embed numbers, words, brand marks, or labels in the asset.
- Do not use the app's `.env.local`, `OPENAI_API_KEY`, image-generation server
  actions, or runtime credentials. UI/HUD factory production uses
  Codex-managed image generation access only.
- Do not create production art with Python, Pillow, SVG, canvas, procedural
  drawing, screenshots, manual pixel work, or any non-model image construction
  process.
- Do not perform retry work that is not represented by a `retry-queue.json`
  item.
- App chrome must follow `docs/development/brand.md` when it is relevant.
- Game-canvas HUD assets must not reduce text accessibility or contrast.
- Do not produce decorative UI assets that obscure gameplay.

## Acceptance Criteria

- Icons read clearly at 16 to 32 pixels.
- Retried assets have a matching retry queue item and preserve the original
  asset ID, role, style contract, and output paths.
- Panels leave space for app-rendered text.
- Assets have transparent backgrounds after normalization unless the manifest
  says otherwise.
- The result is style-compatible and safe for kid-facing use.
- Production provenance shows `generation.tool: "codex-image-gen"` and the
  latest Codex-supported GPT Image model used for the asset.
- Production provenance shows `generation.credentialSource: "codex-managed"`
  and `generation.appRuntimeApiKeyUsed: false`.
