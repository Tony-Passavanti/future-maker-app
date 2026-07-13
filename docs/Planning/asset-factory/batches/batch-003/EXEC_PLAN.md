# Produce batch 003 catch/avoid arcade assets

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds. Maintain this file in accordance with `docs/development/PLANS.md`.

## Purpose / Big Picture

Future Maker Studio needs enough reusable overhead-arcade art for distinct catch/avoid starter games without generating project-local art at runtime. After this work, the shared static warehouse will expose 37 new QA-accepted assets under the `pixi-overhead-arcade-v1` style contract: four player objects, eight collectibles, eight hazards, four effects, four backgrounds, six HUD icons, and three warning or spawn markers. A developer can prove the result by running the focused catalog test and by checking that every accepted manifest path resolves to a non-empty PNG under `public/game-engine-assets/arcade/`.

## Progress

- [x] (2026-07-13) Created `feat/asset-factory-arcade-catch-avoid-run` in a new worktree from fetched `origin/main` at `ea7e29d5f1bd93128af200df4ecb2dade23815e5`.
- [x] (2026-07-13) Read the repository workflow, asset-factory contracts, licensing record, arcade style contract, relevant specialist briefs, and image generation skill.
- [x] (2026-07-13) Rechecked official OpenAI model documentation; `gpt-image-2` remains the current state-of-the-art image model, with snapshot `gpt-image-2-2026-04-21` documented.
- [x] (2026-07-13) Created batch metadata, four game briefs, 37 raw needs, four catalog packs, and a 37-asset production manifest.
- [x] (2026-07-13) Added the focused runtime catalog test; valid Red output was 16 passed / 1 failed because zero batch-003 entries existed instead of 37.
- [x] (2026-07-13) Generated all production art with Codex-managed GPT Image 2 and recorded the exposed execution provenance per asset.
- [x] (2026-07-13) Normalized 61 PNGs only by chroma extraction, frame slicing, resizing, padding, and background cropping.
- [x] (2026-07-13) Completed QA with 37 accepted and zero rejected after six explicit specialist-owned retries; wrote the completed retry queue, accepted manifest, and warehouse-gap report.
- [x] (2026-07-13) Integrated 37 accepted entries into the runtime warehouse and updated working features; the focused test is Green at 17/17.
- [x] (2026-07-13) Ran focused tests, full feasible verification, consistency checks, and three local Codex review rounds; the final review returned no findings.
- [ ] Commit, push, create the PR, and complete the GitHub reviewer loop without merging.

## Parallelization Plan

This run is intentionally serial. All production assets and shared catalog files are owned by one implementation slice in one clean worktree because player-frame generation depends on canonical references, QA controls retry ownership, and `lib/game-engine/assets.ts` plus `docs/product/working-features.md` are shared-risk integration files. No parallel implementation agent may edit this batch.

Slice S1 is “Expose batch-003 catch/avoid assets in the shared warehouse.” It is serial, depends on no earlier slice, and targets and opens its PR against `main`. It owns `docs/Planning/asset-factory/batches/batch-003/**`, batch-003 PNG paths under `public/game-engine-assets/arcade/**`, `lib/game-engine/assets.ts`, `lib/game-engine/assets.test.ts`, and `docs/product/working-features.md`. It avoids application routes, database files, auth, consent, safety, dependencies, global UI, other batch directories, and existing asset files. It locks the runtime catalog and working-features document. No dev server is required. Validation is the focused Vitest catalog test, `npm run lint`, `npx tsc --noEmit`, `npm test` when feasible, PNG/manifest consistency checks, and local code-reviewer review before commit. This slice owns the working-features update. After push, it opens one PR from `feat/asset-factory-arcade-catch-avoid-run` to `main`, completes required checks and reviewer polling, responds to actionable feedback, and leaves the PR open for Tony.

## Surprises & Discoveries

- Observation: the first unauthenticated `git fetch` attempted an interactive prompt and failed, while `gh auth status` showed a valid keyring session.
  Evidence: after `gh auth setup-git`, `git fetch origin main` completed and both `HEAD` and `origin/main` resolved to `ea7e29d5f1bd93128af200df4ecb2dade23815e5`.
- Observation: ImageMagick is not installed in this environment.
  Evidence: `magick -version` returned `CommandNotFoundException`; normalization must use the skill-provided non-creative helper or another already-bundled approved path without using code to invent art.
- Observation: the first visual review caught scale or identity drift in three player frame sets, an extra lightning form in the storm puff, and a leaf-effect frame that read as a solid object.
  Evidence: six durable queue items routed the same IDs back to `character-production` or `prop-production`; fresh model-generated retry sources then passed re-review after fixed-cell normalization preserved player scale, including a second-review crystal-cup retry.
- Observation: the full Vitest suite is locally blocked only at Supabase-backed suite imports.
  Evidence: 42 suites and 476 tests passed; 20 suites failed with `Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY` before collecting tests.

## Decision Log

- Decision: use `gpt-image-2` and record snapshot `gpt-image-2-2026-04-21` when the built-in tool does not expose a more specific serving snapshot.
  Rationale: official OpenAI model documentation on 2026-07-13 calls GPT Image 2 the state-of-the-art image model and lists that snapshot; the repository requires the latest Codex-supported model.
  Date/Author: 2026-07-13 / Codex.
- Decision: create 61 final PNG files by giving each player four runtime frames and each effect four runtime frames while keeping all other assets single-frame.
  Rationale: this meets the requested 37 catalog assets and the expected 55–70 PNG range without adding unnecessary animation states.
  Date/Author: 2026-07-13 / Codex.
- Decision: use center anchors for every foreground gameplay object and HUD icon, and top-left anchors for backgrounds.
  Rationale: this is the explicit `pixi-overhead-arcade-v1` runtime contract and the user’s requested anchor rule.
  Date/Author: 2026-07-13 / Codex.

## Outcomes & Retrospective

Production and integration are complete: 37 assets were accepted, six completed specialist retries, zero were rejected, and 61 non-empty PNGs are present. The runtime catalog exposes the complete batch through a generated slim static catalog, and `docs/product/working-features.md` documents the new coverage. Consistency checks, the focused 17-test suite, lint, and typecheck pass. The full suite passes 42 suites / 476 tests and reaches the documented missing-Supabase-environment boundary for 20 integration suites. Three local review rounds addressed all visual and schema findings; the final required reviewer result was `No findings.` GitHub handoff remains in progress.

## Context and Orientation

The file-based pipeline lives in `docs/Planning/asset-factory/`. A batch directory contains the planning, production, QA, retry, acceptance, and warehouse-gap JSON handoffs. The static runtime catalog is implemented in `lib/game-engine/assets.ts`, tested by `lib/game-engine/assets.test.ts`, and serves public files beneath `public/game-engine-assets/`. The licensing record at `docs/Planning/asset-factory/imagine-gen-license.md` permits only internal prototype and non-commercial demo use while public/commercial rights remain pending.

An asset is a stable catalog record. A PNG frame is one file used by that record. An identity lock is the fixed body plan, materials, palette, markings, accessories, silhouette, and proportions that every frame of an arcade player object must preserve. Normalization means non-creative transformations that preserve generated subjects, such as deterministic alpha extraction from a deliberately flat chroma-key background, resizing, padding, file conversion, and frame slicing. It does not permit drawing, repainting, procedural art, screenshots, SVG, canvas, or new compositing.

## Plan of Work

First write `batch.json` and original catch/avoid briefs, then derive raw needs, dedupe them into four coherent arcade packs, and produce a manifest with exactly 37 stable asset IDs. The manifest must name every output file, safe prompt, role, anchor, size, source need, specialist owner, and complete planned generation metadata. Player objects must include complete identity locks and `arcade-catcher` profiles.

Next add the focused unit test that imports the accepted batch-003 manifest, expects 37 accepted entries with the requested role counts and anchor rules, resolves each catalog entry through the runtime catalog, and verifies every public path exists. Run it before integration and preserve the failure showing the missing batch-003 catalog behavior.

Generate production art only with the built-in Codex image-generation tool. Use one request per single-frame asset or effect sheet. For each player, generate the canonical idle frame first, then use it as the identity reference for the remaining frames. Request flat chroma-key backgrounds for foreground art and full-frame low-contrast scenes for backgrounds. Record the actual generation timestamp, request/provenance identifier when returned, prompts, operator role, Codex-managed credential source, and `appRuntimeApiKeyUsed: false` for every asset.

Normalize the model outputs into the manifest paths. Alpha extraction may remove only the requested flat background. Frame slicing may only separate explicitly generated grid cells. Resize and padding must preserve the generated subject. Inspect output dimensions, alpha, subject coverage, frame alignment, safety, IP risk, text/logos, identity consistency, and runtime readability. Any failed asset must become `needs-retry` with a matching durable retry item; its owning specialist must regenerate it with the same asset ID and identity lock, then return it through normalization and QA. Queued or in-progress retry items stay out of the accepted manifest.

After QA, write the accepted catalog and warehouse-gap reports, integrate only accepted entries and files into `lib/game-engine/assets.ts`, update `docs/product/working-features.md`, and turn the focused test green. Finish with all requested verification and asset-consistency checks. Run the required local code-reviewer subagent over the complete uncommitted diff, triage findings, commit with a Conventional Commit message, push, open a PR to `main`, and complete the GitHub review loop without merging.

## Concrete Steps

Work from `C:\Users\Tony Passavanti\.codex\worktrees\e467\future-maker-app-asset-factory-arcade`.

Create the batch handoffs in workflow order. Run the focused red test with:

    npx vitest run lib/game-engine/assets.test.ts

After production and integration, rerun the focused test and then:

    npm run lint
    npx tsc --noEmit
    npm test

Run a local consistency audit that parses every batch-003 JSON file, counts exactly 37 production and accepted assets with role totals 4/8/8/4/4/6/3, asserts every accepted path exists, rejects zero-byte PNGs, validates required generation fields and `appRuntimeApiKeyUsed: false`, checks the accepted set equals the QA-accepted set, and verifies no queued or in-progress retry item appears in the accepted manifest.

## Validation and Acceptance

The focused test must first fail because no batch-003 runtime entries exist and then pass after integration. Final acceptance requires 37 production assets, 61 non-empty normalized PNG files, complete per-asset provenance, background anchors `{ "x": 0, "y": 0 }`, center anchors for every other requested role, no excluded adventure/map roles, no accepted non-QA-passed item, and no accepted open-retry item. Lint and typecheck must pass. Run the full Vitest suite; if local Supabase variables block it, preserve the exact failure and passed suite/test count rather than obscuring the environment issue.

Visual QA must confirm foreground/background contrast, hazard versus collectible distinctions that do not rely on red/green alone, no text/logo/signature/watermark, kid-safe original imagery, and player identity consistency. Public/commercial release remains blocked; every accepted asset must use the internal-prototype pending-rights license note.

## Idempotence and Recovery

All IDs and final output paths are stable. Re-running planning generation must preserve those IDs. Keep raw model outputs outside committed runtime paths until selected and normalized. If one generation fails, retry only that manifest asset and append provenance; do not regenerate accepted neighbors or change pack membership. If alpha extraction changes subject edges, route the asset to retry rather than hand-editing it. Never discard unrelated work or rewrite existing batch assets.

## Artifacts and Notes

The initial branch proof is:

    HEAD        ea7e29d5f1bd93128af200df4ecb2dade23815e5
    origin/main ea7e29d5f1bd93128af200df4ecb2dade23815e5

The official model check found GPT Image 2 documented as the state-of-the-art image generation model with alias `gpt-image-2` and snapshot `gpt-image-2-2026-04-21`.

## Interfaces and Dependencies

Do not add dependencies. Use the repository’s existing TypeScript catalog types in `lib/game-engine/assetCatalog.ts` and `lib/game-engine/types.ts`. Use Vitest for the pure catalog test. Use the built-in Codex image-generation tool for all creative pixels. Use only the asset normalizer’s approved non-creative transformations on model outputs. The accepted JSON records must follow `docs/Planning/asset-factory/catalog-schema.md` and preserve `assetId`, `packId`, `role`, `styleContract`, `src`, animations, size, anchor, tags, aliases, license, generation, status, source, and player identity locks.

Revision note (2026-07-13): created this plan for the accepted batch-003 arcade catch/avoid run and recorded the clean worktree, current model decision, serial ownership, target counts, validation gates, and no-merge handoff.
