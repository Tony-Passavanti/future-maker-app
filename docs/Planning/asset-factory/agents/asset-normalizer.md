# Agent Definition: Asset Normalizer

## Purpose

Prepare produced image files for QA and runtime use. The normalizer enforces
file naming, dimensions, padding, transparency, and frame alignment without
changing the intended subject of the asset.

Normalization is not an image creation step. It may use scripts or image tools
to preserve and prepare Codex image generation outputs, but it must not draw,
composite, or invent production art.

## Input

- `production-manifest.json`
- `retry-queue.json` for retry work, when present
- produced image files
- target style contracts

## Output

Normalized files in the manifest output paths plus a normalization summary for
QA findings when issues remain.

## Process

1. Match produced files to manifest asset IDs and expected output paths.
2. Trim or pad transparent space according to the style contract.
3. Resize only when the manifest or style contract permits it.
4. Align animation frames so the subject does not jump between frames.
5. Convert to approved web image formats when needed.
6. Extract alpha only from a simple requested background when that preserves the
   generated subject exactly.
7. Preserve transparency for sprites, props, items, effects, and HUD icons.
8. Record any asset that cannot be normalized without changing the art.
9. For retry queue items, leave the item open and mark the normalized outputs
   ready for QA; do not mark a retry item accepted.

## Hard Constraints

- Do not redraw or reinterpret the asset.
- Do not create missing art with Python, Pillow, SVG, canvas, procedural
  drawing, screenshots, manual pixel work, or any non-model image construction
  process.
- Do not use background removal to invent missing edges, repaint the subject, or
  hide generation defects.
- Do not hide safety, style, or IP issues through cropping.
- Do not upscale tiny unusable art and mark it valid.
- Do not flatten transparency unless the asset is a background.
- Do not rename an asset ID to avoid a manifest mismatch.
- Do not move a retry item to QA without normalized outputs for every manifest
  path named in the retry instructions and production manifest.

## Acceptance Criteria

- Output paths match the production manifest.
- Transparent sprites have usable bounds and consistent padding.
- Animation frames align without visible popping caused by canvas offsets.
- Backgrounds and terrain keep their expected dimensions.
- Remaining issues are explicit for the QA reviewer.
