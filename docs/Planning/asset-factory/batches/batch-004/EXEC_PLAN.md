# Batch 004: Expanded Overhead Arcade Asset Factory

## Purpose and user outcome

This batch makes the shared, internal-prototype art library substantially more varied for child-safe Pixi overhead arcade games. After the batch is projected into the runtime catalog, compatible games can use eight cohesive visual themes while each approved image remains independently searchable by its role, tags, and aliases. The batch does not add a gameplay mechanic, change selection behavior, or claim public/commercial rights.

## Context and boundaries

The base revision is `origin/main` at `7e0469b0fc5662e3c80d77da45588abee4be23ee`. Existing accepted manifests contain 64 accepted factory entries, including 49 overhead-arcade entries. Batch 004 adds 96 new overhead-arcade entries in eight packs, with 12 assets per pack: one player object, two collectibles, two hazards, one harmless projectile, two effects, one background, two HUD icons, and one warning marker.

All production art must originate with the Codex-managed image generation tool. Normalization may resize, pad, convert, or remove only a deliberately requested simple chroma-key background; it must not paint, draw, composite, or invent art. The current license is `pending-codex-image-gen-internal-prototype`; every accepted entry must retain the public/commercial-launch block.

## Slice plan

- Behavior: a complete internally licensed arcade pack is usable from the accepted asset catalog.
- Zone: 1, because this slice is deterministic catalog data, catalog projection, and filesystem validation.
- Test level: unit for deterministic manifest/projection validation; existing catalog tests; focused asset-loading E2E when projection changes.
- First failing test: `scripts/asset-factory/batch-004.test.mjs` test `emits 96 complete arcade asset records`.
- Why it fails now: batch 004, its manifest builder, its QA report, its generated files, and its projection do not exist.
- Out of scope: starter generation, Chatty selection, new renderer/gameplay behavior, database registry work, and public/commercial release.

## Parallelization plan

This run stays serialized in one dedicated worktree because the active session has one owner and all batch metadata, the runtime projection, and working-features documentation are shared-risk files. The production groups are logically disjoint and are represented by owning-agent metadata: character production owns the eight player sets; prop production owns collectibles, hazards, and projectiles; UI/HUD production owns icons, markers, and effects; scenery production owns backgrounds. No agent may modify another group’s output directory. The batch metadata, acceptance manifest, runtime projection, QA report, retry queue, and documentation are serialized after all owned outputs exist.

## Milestone 1: audit and plan

Audit every prior accepted manifest, gap report, runtime coverage report, and existing catalog entry. Build eight original arcade briefs and direct raw needs. Then make a catalog plan that records why new assets are needed instead of reusing the existing star catcher, bubble reef, sky harvest, garden picnic, rooftop recycling, and crystal cave assets.

Acceptance is a complete batch definition, 96 raw needs, eight packs, and a production manifest whose every entry has a stable kebab-case ID, source need, role, output path, prompt, size, anchor, tags, aliases, license boundary, and any required identity and animation contract.

## Milestone 2: deterministic manifest and validation support

Write a small repository-local deterministic builder and validator. The builder must only generate JSON metadata; it must never create image pixels. The validator must prove the role totals, globally unique IDs, complete manifest records, output path agreement, and that no accepted result is missing provenance. Its first test is written and observed failing before the builder is implemented.

Acceptance is the first focused test turning green and the builder generating the ten required batch files without image acceptance claims before production.

## Milestone 3: Codex-managed art production and normalization

Generate each manifest-owned source image through the built-in Codex image tool with GPT Image 2. Foreground images use a flat chroma-key background so the approved normalizer can produce transparent PNGs. Backgrounds remain opaque. Player frames are generated from their canonical frame only; if reference-image generation cannot preserve the identity lock, the player is blocked rather than accepted.

Acceptance is that every required PNG is nonzero, has the expected file name and dimensions, has alpha where required, and records actual tool output/provenance. The production ledger records unavailable fields as unavailable rather than inventing them.

## Milestone 4: QA, acceptance, and runtime projection

Run the deterministic checker and human visual QA against all production outputs. Each asset receives one status. Every `needs-retry` item has a matching retry handoff, and only accepted items enter `accepted-catalog-manifest.json`. Update the canonical runtime catalog projection only through the repository’s existing tested integration path. If the branch does not contain a canonical projection command, record that fact and leave runtime code unchanged rather than creating a competing format.

Acceptance is an accepted manifest containing only approved, internally licensed asset records; an empty or terminal retry queue; and catalog tests matching the projection result.

## Milestone 5: verification, review, and handoff

Update `docs/product/working-features.md` to describe the actual runtime coverage and pending-rights boundary. Run focused catalog tests, the asset-loading E2E if runtime catalog code changed, lint, typecheck, full tests, and file consistency checks. Request the required local code review for every non-documentation change, fix blocking findings, then commit, push, create a PR, wait for checks and the reviewer, and leave the PR unmerged.

## Validation commands

Run from the dedicated worktree:

    node scripts/asset-factory/verify-batch-004.mjs
    npx vitest run lib/game-engine/assets.test.ts lib/game-engine/assetCatalog.test.ts
    npx vitest run lib/game-engine/sharedAssetSelection.test.ts
    npx playwright test tests/e2e/pixi-starter-assets.spec.ts
    npm run lint
    npx tsc --noEmit
    npm test

## Progress

- [x] Created clean feature worktree from the current `origin/main`.
- [x] Audited governing workflow, schemas, style contract, license boundary, prior manifests/gaps, and current catalog integration.
- [x] Verified current official model guidance: GPT Image 2 is the current state-of-the-art image model; the available snapshot is `gpt-image-2-2026-04-21`.
- [x] Create batch metadata and write the red test.
- [x] Implement deterministic builder and generate complete metadata.
- [x] Produce and normalize all 184 manifest-owned outputs, including canonical-reference player frames.
- [x] Perform QA, retry normalization, acceptance, and runtime integration.
- [ ] Run checks, local review, commit, push, PR, and reviewer cycle.

## Decision log

- 2026-07-23: Use `batch-004`, the first unused batch identifier.
- 2026-07-23: Use `pixi-overhead-arcade-v1` exclusively, as requested.
- 2026-07-23: Keep all generated assets under the pending internal-prototype license type because the repository license record has no public/commercial approval.
- 2026-07-23: Use the built-in Codex image generation path, not the application API or a local API key. The tool’s actual provenance is authoritative for metadata.
- 2026-07-23: Keep runtime integration separate from starter/Chatty behavior; add only the existing catalog projection if the current base has a canonical path.
- 2026-07-23: Added the smallest tested static projection consistent with Batch 003 (`lib/game-engine/batch004ArcadeCatalog.json`); no game behavior or selection logic changed.
- 2026-07-23: Treat unavailable Codex desktop request IDs as an explicit provenance limitation rather than inventing identifiers; final acceptance rejects assets with neither an ID nor that limitation.

## Surprises and discoveries

- The base branch has accepted factory manifest data embedded into `lib/game-engine/assets.ts`, but no `scripts/asset-factory/build-runtime-catalog.mjs` command. Any runtime projection change must follow the existing tested source path rather than introduce an unreviewed competing projection.
- Batch 003 raised factory coverage to 64 entries total, so the target implies 160 accepted factory entries after this batch if all 96 can pass production QA.
- Early source-sheet experiments did not provide reliable per-cell role/state coverage. They are retained only as isolated discarded intermediates; all accepted outputs were produced through individual Codex image generation calls.
- Initial chroma-key validation only checked for an alpha channel. Reviewer-driven QA found anti-aliased pink mattes, so the normalizer and finalizer now require foreground alpha range 0..255 and background alpha range 255..255.

## Outcomes and retrospective

All 96 catalog records and 184 files passed deterministic existence, dimension, foreground-transparency, opaque-background, provenance-disposition, and SHA-256 checks. Focused unit/catalog tests, lint, and typecheck passed; the full suite is blocked only by absent local Supabase credentials in the fresh worktree. Local code review found and verified fixes for the initial alpha/provenance coverage gaps. Pending commit, PR creation, and GitHub reviewer cycle.
