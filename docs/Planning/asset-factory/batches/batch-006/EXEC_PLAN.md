# Batch-006 Arcade Asset Factory ExecPlan

## Purpose

Produce one independently auditable batch of exactly 96 original, child-safe
arcade/game-themed bitmap assets, make every accepted asset selectable through
the game-engine catalog, and retain generation, normalization, and QA evidence.

## Scope and decisions

- Base and PR target: `main`; implementation branch:
  `feat/arcade-asset-factory-batch-006`.
- Pack: `wonder-workshop-arcade-pack`, deliberately excluding all IDs and
  themes registered by batches 001 through 005.
- Quantity and roles: 12 backgrounds, 18 props (including 12 machines), 12
  mascots, 12 UI decorations, 12 rewards, 12 gameplay hazards, 3 projectiles,
  3 effects, and 12 gameplay objects: exactly 96.
- Images are generated with Codex-managed built-in image generation using the
  current `gpt-image-2` provenance convention. Foreground sources use a flat
  chroma-key field and are normalized to alpha PNGs; backgrounds remain opaque.
- This is one serialized slice. It owns `public/game-engine-assets/arcade/**`,
  `docs/Planning/asset-factory/batches/batch-006/**`,
  `scripts/asset-factory/*batch-006*`, `lib/game-engine/batch006ArcadeCatalog.json`,
  `lib/game-engine/factoryAssetCatalog.json`, `lib/game-engine/assets.ts`, and
  the applicable working-features documentation. It avoids unrelated app,
  privacy, auth, and package files.

## Milestones

1. **Plan and red test** — assert the planned manifest has 96 unique IDs and
   excludes the established catalog.
2. **Generation and normalization** — generate source scenes/atlases, place
   only normalized final PNGs in public directories, and record real request
   IDs and prompts.
3. **Validation and integration** — compute dimensions, alpha statistics,
   hashes, perceptual uniqueness, crop checks, provenance completeness, then
   build the runtime catalog.
4. **Review and publication** — run the full local verification set, complete
   the mandatory local review, commit, push, open a draft PR, and poll its
   checks and reviewer state. The PR is intentionally left unmerged.

## Validation and recovery

The finalizer hard-fails on malformed metadata, incorrect dimensions, corrupt
or zero-byte PNGs, unexpected alpha behavior, transparent foreground corners
being opaque, opaque background corners being transparent, content-crop
coverage failures, duplicate SHA-256 values, and perceptual near-duplicates.
It writes per-asset QA evidence and a retry queue. A failed item is regenerated
with a distinct prompt, re-normalized, and re-finalized before integration.

## Progress

- [x] Started from current `main` after batch-005 merged.
- [x] Red test: builder and runtime catalog tests failed before their modules/catalog projection existed.
- [x] Generated and normalized 96 assets from 26 Codex built-in source outputs.
- [x] QA accepted catalog and runtime registration: 96 accepted, 0 retry, 0 missing runtime files, and 0 duplicate IDs.
- [x] Local review: two QA/lifecycle findings and two recovery-portability findings resolved; final follow-up review reported no findings.
- [ ] Final repository verification, draft PR, and remote review cycle
