# Produce and integrate the batch-005 arcade visual warehouse

This ExecPlan is a living document. It follows `docs/development/PLANS.md` and records the complete, repeatable run that adds exactly 96 new shared arcade visual assets to Future Maker Studio.

## Purpose / Big Picture

After this work, game authors and the runtime catalog can select a much wider set of child-safe arcade scenes, machines, mascots, rewards, HUD decorations, environments, and play objects without reusing any catalog entry from earlier asset-factory batches. The result is visible by querying the shared catalog for the new `neon-nature-arcade-pack` family and by resolving every accepted entry to a checked-in PNG.

## Progress

- [x] (2026-07-23) Read repository, asset-factory, image-generation, and review rules; enumerate earlier batch and runtime IDs.
- [x] (2026-07-23) Verify the currently supported Codex image-generation route and choose the built-in Codex-managed generator.
- [x] (2026-07-23) Create the batch-005 implementation branch and plan.
- [x] (2026-07-24) Write and run the first failing batch-005 catalog test, then make it green.
- [x] (2026-07-24) Generate 96 distinct source visuals, normalize every foreground PNG, and retain 12 opaque background PNGs.
- [x] (2026-07-24) Produce factory manifests, perform QA, generate the runtime catalog, and register it.
- [x] (2026-07-24) Complete local review: all findings were fixed and the final reviewer returned no findings.
- [x] (2026-07-24) Commit `fc540c4`, push `feat/arcade-asset-factory-batch-005`, and open draft PR #252 to `main`.
- [x] (2026-07-24) Poll PR #252: GitHub reports no configured checks, reviews, comments, reactions, or review decision at creation time; leave the draft open and unmerged for Tony.

## Parallelization Plan

This run is intentionally serial. Although individual image prompts are independent, one worker owns every generated file and the shared batch manifest so each result can be normalized, QA-checked, and registered atomically. The target base and PR base are `main`; the working branch is `feat/arcade-asset-factory-batch-005`. This slice owns `docs/Planning/asset-factory/batches/batch-005/**`, `public/game-engine-assets/arcade/**` only for new batch-005 filenames, `lib/game-engine/batch005ArcadeCatalog.json`, `lib/game-engine/assets.ts`, catalog tests, and the user-visible feature record. It avoids existing asset files and all authentication, database, global layout, and dependency files. The shared-risk locks are `lib/game-engine/assets.ts`, asset-factory scripts, `docs/product/working-features.md`, and the batch manifest. No dev server is required. Validation is `npm test`, `npm run lint`, and `npx tsc --noEmit`; this slice owns the working-features update.

## Surprises & Discoveries

- Observation: batch-004 already delivered 96 arcade catalog entries, so this run must use a new theme family and a checked ID-exclusion set rather than extending its packs.
  Evidence: `docs/Planning/asset-factory/batches/batch-004/accepted-catalog-manifest.json` reports 96 accepted assets.
- Observation: four isolated effects retained a nonzero alpha floor after the initial atlas split because the source key color had soft gradient pixels.
  Evidence: the first QA report queued the four assets with `foreground-alpha`; adding deterministic transparent padding during normalization yielded `acceptedAssets: 96` and `retryAssets: 0`.

## Decision Log

- Decision: create batch-005 as 96 static, separately generated catalog entries instead of animation-heavy player sets.
  Rationale: the requested breadth is better served by distinct scenes, machines, props, mascots, UI decorations, rewards, environments, and gameplay objects while retaining transparent, runtime-ready individual PNGs.
  Date/Author: 2026-07-23 / Codex.
- Decision: use the built-in Codex image generator with `gpt-image-2` metadata and chroma-key normalization for foregrounds.
  Rationale: this is the required factory boundary and the built-in tool is the prescribed default for project-bound raster art.
  Date/Author: 2026-07-23 / Codex.
- Decision: split strictly separated six-sprite model-generated atlases as a non-creative normalization operation.
  Rationale: each generated subject stays distinct while the fixed grid efficiently preserves subject pixels, adds no creative content, and allows deterministic key-color removal.
  Date/Author: 2026-07-24 / Codex.

## Outcomes & Retrospective

The completed production pass contains exactly 96 accepted assets and 96 runtime entries. The final local reviewer returned no findings after provenance, schema, collision, duplicate-imagery, and public-file ownership checks. Draft PR #252 is open to `main`; GitHub reported no configured checks or reviewer activity at creation, and it remains unmerged for Tony. The factory license remains internal-prototype only.

## Context and Orientation

`lib/game-engine/assets.ts` is the current static shared catalog. `scripts/asset-factory/build-runtime-catalog.mjs` converts accepted factory records into runtime definitions. Batch input, production, quality, retry, acceptance, and gap records live under `docs/Planning/asset-factory/batches/<batch-id>/`. Foreground PNGs are transparent after normalization; scene backgrounds are intentionally opaque. Asset IDs must be lowercase kebab case and must not duplicate any existing static catalog or previous accepted batch ID.

## Plan of Work

First, a Zone 1 unit test will require a new batch builder to emit 96 unique asset IDs with the required balanced roles and no overlaps with the live catalog. The red run proves that batch-005 does not yet exist. The implementation will add a declarative batch builder and a batch-specific finalizer that write all factory records and project the accepted records to `lib/game-engine/batch005ArcadeCatalog.json`.

The production pass will generate one original image per manifest entry through Codex-managed image generation. Every foreground prompt requires a flat magenta chroma key, no shadows, text, logos, watermarks, brands, unsafe content, or franchise references. The output will be copied into the workspace and normalized only by background removal, resizing, and padding. Background prompts request 640 by 480 low-contrast opaque arcade scenes. QA will validate dimensions, alpha extrema, nonempty bytes, hashes, metadata, duplicates, accepted counts, and runtime file resolution. The accepted catalog will then be imported and appended to `lib/game-engine/assets.ts`, followed by a runtime integration test and the working-features update.

## Concrete Steps

From `C:\Users\Tony Passavanti\.codex\worktrees\a636\future-maker-app`:

    npm test -- scripts/asset-factory/batch-005.test.ts

Initially this must fail because `build-batch-005.mjs` is absent. After the builder and generated source files are present, rerun the command and expect the named batch-005 test to pass. Then run:

    node scripts/asset-factory/build-batch-005.mjs
    node scripts/asset-factory/finalize-batch-005.mjs
    node scripts/asset-factory/build-runtime-catalog.mjs batch-005
    npm test
    npm run lint
    npx tsc --noEmit

## Validation and Acceptance

Acceptance requires exactly 96 accepted batch-005 entries, no retry entries, no duplicate IDs or identical SHA-256 output files, all non-backgrounds with alpha min 0 and max 255, all backgrounds with alpha min and max 255, valid dimensions, and every runtime entry resolving to a public PNG. The app-level catalog test must show all 96 entries are discoverable through `findSharedAssetCatalogEntries` and can be copied into a game document with a shared-warehouse source record.

## Idempotence and Recovery

The builder and finalizer overwrite only batch-005 generated metadata and new batch-005 file paths. If an output fails QA, regenerate only that asset ID with its original prompt, replace its source image, rerun normalization and finalization, and preserve the original identifier and source-need IDs. No existing asset is overwritten.

## Artifacts and Notes

The production manifest retains the complete prompt, generation model, credential boundary, and final output facts per asset. The accepted manifest retains hashes and QA summary. The factory's internal-prototype license remains pending and does not authorize public/commercial launch.

## Interfaces and Dependencies

`buildBatch005()` returns the generated factory records. `buildRuntimeCatalog()` maps accepted records to the shared catalog shape: `assetId`, `packId`, `role`, `styleContract`, `src`, `animations`, `defaultSize`, `defaultAnchor`, `tags`, `aliases`, and `status`. No runtime image API, local secret, or external app credential is used.

Plan change note (2026-07-24): recorded the completed generation/normalization, review fixes, and draft PR delivery. The PR intentionally remains unmerged.
