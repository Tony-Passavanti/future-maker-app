# Use the shared asset warehouse in AI-created and Chatty-edited games

> **Archived completed plan. Do not execute.** S1-S7 and the final integration
> review completed through PR #254 in July 2026. The shipped shared-asset
> foundation remains an input to the active AI-first semantic starter creation
> plans in `docs/Planning/`.

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds.

Maintain this document in accordance with `docs/development/PLANS.md`. Each
implementation slice must also begin with the smaller TDD plan required by
`AGENTS.md`: one behavior, its test zone and level, the first failing test, why
it fails, out-of-scope work, and the files likely to change.

## Purpose / Big Picture

Future Maker Studio already contains a much larger art warehouse than its
generated games reveal. Three accepted asset-factory batches contribute 64
QA-accepted entries, and the original bundled Pixi catalog contributes
additional assets. However, catch/avoid and dodge/collect starters still choose
fixed player, collectible, and hazard images; story starters still begin from a
mostly fixed forest set; and Chatty can use shared art only for a narrow
adventure decoration or compatible player-avatar swap.

After this initiative, a child who asks for a supported game sees a coherent
set of existing warehouse art selected from the prompt's bounded visual intent.
For example, a sky catch/avoid request can use one sky pack for its catcher,
collectible, hazard, effect, background, and HUD rather than the same fixed
basket, star, and rock used by every game. In the editor, the child can ask
Chatty to replace an arcade player, collectible, hazard, background, or whole
compatible theme with existing shared art before generating a new image.
Adventure starters can also draw compatible players, NPCs, collectibles, props,
and terrain palettes from the accepted adventure packs without changing their
bounded gameplay.

The warehouse, catalog, pack, reuse, and provenance concepts are internal
implementation details. The child-facing creation flow must not announce or
hint that a visual came from pre-generated art. It should present the result as
the child's game, shaped from the child's prompt through its theme, objective,
names, palette, difficulty, layout, and coherent visual combination. This does
not permit a false claim that an individual reused image was freshly drawn or
generated. Child-facing copy should describe what was made or changed without
describing where the underlying visual file came from.

The feature is observable by creating multiple supported games with distinct
themes, inspecting their `GameDocument.assets` manifests for
`source.type = "shared-warehouse"`, playing them without asset-load warnings,
and using Chatty to apply a warehouse-backed visual change that persists after
reload. The model never chooses a raw asset ID, static path, storage URL, or
license state. It provides only bounded descriptive intent; trusted server code
does all catalog filtering and selection.

This plan authorizes implementation and testing for the repository's current
internal-prototype and non-commercial-demo scope. It does not authorize a
public or commercial launch of generated factory art. That rollout remains
blocked until `docs/Planning/asset-factory/imagine-gen-license.md` records an
approved rights decision.

## Child-facing Custom Creation Contract

The following rules are product requirements, not optional copy polish:

- New Game plan cards, progress messages, success replies, editor summaries,
  Chatty replies, image dialogs, History summaries, and help text must not use
  internal provenance terms such as `asset catalog`, `shared asset`,
  `warehouse`, `asset pack`, `pre-generated`, `stock art`, `reused asset`,
  `existing asset`, or `art library`.
- A child may see concrete game language such as "I made a sky-catching game
  with a Sun Sail catcher" or "I changed the bad objects to storm puffs."
  This is truthful because the system created or changed the game composition.
- The app must not say "I drew," "I generated," "brand-new art," "unique
  image," or "made just for you" for a visual selected from the warehouse.
  Those claims are reserved for the existing approved image-generation flow
  when they accurately describe what happened.
- A warehouse miss should be phrased as a current customization limit, for
  example "I can't make that visual change yet. Want to try a different look?"
  If the product offers image generation, that is a separate explicit action;
  the reply must not explain that the internal library lacked a match.
- Internal logs, tests, source metadata, admin diagnostics, and developer docs
  should continue to record `shared-warehouse`, catalog IDs, pack IDs, and
  license provenance. Concealing implementation detail from the child must not
  weaken auditability or rights review.
- Custom feeling comes from prompt-grounded composition rather than claiming
  exclusive art. Selection should use the prompt's theme, player role,
  requested objects, and environment; starter construction should also apply
  the prompt's bounded labels, objective, palette, age-fit difficulty, and
  layout choices. When a pack contains multiple compatible candidates for a
  role, the stable prompt-derived selector should choose among them rather than
  always using the first registered item.
- Packs are not user-visible or hard selection boundaries. Every accepted
  compatible asset across every pack is available to satisfy an explicit
  request. Pack cohesion organizes unspecified supporting visuals and breaks
  ties; it must not prevent a closer requested character or object from another
  pack from being used.
- "All assets available" means all accepted assets are considered, not that
  every file can fill every role. A top-down player still needs the required
  directional animation contract, an arcade catcher must be compatible with
  the arcade player role, and stationary NPC art cannot become a moving player
  unless its reviewed animation metadata satisfies that player contract.
- No child-facing asset picker, catalog badge, provenance tooltip, or "found in
  our collection" offer is added by this initiative. Chatty remains the game
  customization surface.
- Limited coverage must degrade privately. The child sees the best coherent
  supported game or a normal customization limit; internal tooling records the
  missing role/theme combination so a future asset-factory run can improve
  coverage.

If future approved license terms require child-visible attribution, stop before
rollout and reconcile that legal requirement with this product contract. Do
not hide legally required attribution.

## Progress

- [x] (2026-07-23 18:00Z) Started a clean planning worktree and branch from
      `origin/main` at `ae18541`, which includes asset-factory batch 003.
- [x] (2026-07-23 18:10Z) Read the repository workflow, TDD, ExecPlan, asset
      factory, licensing, runtime catalog, starter planner, starter document, and
      Chatty operation paths relevant to this initiative.
- [x] (2026-07-23 18:15Z) Audited the accepted factory inventory and current
      integration gaps.
- [x] (2026-07-23 18:22Z) Authored this initial implementation plan.
- [x] (2026-07-23 18:24Z) Self-reviewed the documentation-only change against
      repository workflow, TDD, licensing, and ExecPlan requirements.
- [x] (2026-07-23 18:30Z) Revised the plan so warehouse reuse remains invisible
      in child-facing creation and editing copy without making false fresh-image
      claims.
- [x] (2026-07-23 18:40Z) Clarified that packs are soft cohesion signals and
      explicit visual requests search all compatible accepted assets globally.
- [x] (2026-07-23 19:40Z) Completed S1 through reviewed PR #245: the canonical
      projection contains all 64 accepted assets once, validates runtime files and
      eligibility metadata, and passes 30 focused catalog tests. Three independent
      local review passes resolved five P2 findings and ended with no findings.
- [x] (2026-07-23 19:54Z) Implemented S2 red/green locally: nine selector tests
      cover coherent packs, global explicit intent, hard compatibility, structured
      misses, retry determinism, seeded within-pack distribution, optional-slot
      omission, and lexicographic intent precedence. Two local review passes
      resolved three P2 findings and ended with no findings; the slice PR remains
      pending.
- [x] (2026-07-23 20:09Z) Completed S2 through reviewed PR #246 and
      squash-merged it into `feat/shared-asset-ai-integration`.
- [x] (2026-07-23 20:39Z) Completed S3 through reviewed PR #247. Supported
      catch/avoid and dodge/collect starters now copy only selected coherent core
      visuals, preserve gameplay, and retain known-good fallbacks.
- [x] (2026-07-23 22:37Z) Completed S4 through reviewed PR #248 after eight
      GitHub review threads. Chatty now applies bounded single-role and whole-theme
      visual changes without exposing warehouse provenance or claiming fresh art.
- [x] (2026-07-23 23:56Z) Completed S5 through reviewed PR #249 after two
      GitHub review findings. The optional arcade presentation contract, bounded
      catch/warning runtime state, accessible HUD icons, starter/Chatty pack
      wiring, reference-safe pruning, and port-3003 Playwright path are merged.
- [x] (2026-07-24 00:07Z) Completed S6 through reviewed PR #251. Supported top-down adventure
      and key-door documents now bind coherent compatible player, stationary NPC,
      quest item, and goal-prop art while preserving their existing gameplay
      entities, collision bounds, and rules. Local-review P2 findings about mixed
      supporting packs, inherited collision dimensions, and plural matching plus a
      GitHub P2 about unmatched requested objects were fixed with red regressions.
      The focused 150-test gate, port-3004 Playwright path, lint, typecheck, and
      diff checks passed; final independent re-review and GitHub review completed
      with no remaining findings.
- [x] (2026-07-24 01:55Z) Completed S7 through reviewed PR #253. The combined create/edit E2E
      now proves coherent sky and rooftop selections, append-only persistence,
      reload survival, zero image-generation request/preview side effects, loaded
      visible images, and child-facing language without provenance or fresh-art
      claims. The fixture coverage report evaluates five curated `supported_now`
      fixtures: two collection-avoidance fixtures have full role coverage and
      three retain bounded documented fallbacks. Focused 383-test, coverage-check,
      lint, typecheck, and all 13 required Playwright cases pass across the full
      run plus focused cold-start reruns. After review corrections, the complete
      local-Supabase suite passes all 69 files and 799 tests without fake-image
      mode, and the two S7 acceptance scenarios pass together against the same
      local persistence stack. Independent local re-review and GitHub review
      completed with no remaining findings.
- [x] (2026-07-24 02:02Z) Reconciled concurrent asset-factory batch 004 from
      `main`. Its 96 accepted entries now join batches 001-003 in the canonical
      validated projection, bringing the runtime catalog to 160 entries without
      weakening internal-prototype licensing or missing-provenance checks. The
      generator, coverage report, batch-004, catalog, and selector integration
      gate passes 49 tests.
- [x] (2026-07-24 02:07Z) Completed post-merge local validation. The expanded
      shared-asset gate passes 15 files / 395 tests, the complete local-Supabase
      suite passes 72 files / 806 tests, both S7 persistence-backed Playwright
      scenarios pass, and lint, typecheck, projection freshness, coverage
      freshness, and diff checks pass.
- [x] (2026-07-24 02:34Z) Addressed final integration PR #254's first review
      finding with a red unit regression: text-only Anthropic replies now reject
      false newly-drawn or generated-art claims through the same child-facing
      sanitizer used by operation replies. The focused file passes all 75 tests.
- [x] (2026-07-24 02:51Z) Addressed PR #254's second review finding with a red
      starter regression: object-only cloud-pearl/lightning-seed prompts now use
      one sky-harvest pack, while explicit cross-pack player requests and
      known-good unmatched fallbacks remain intact. The selector/starter gate
      passes 2 files / 74 tests and the fixture coverage report remains current.
- [x] (2026-07-24 03:06Z) Addressed PR #254's third review finding after the
      batch-003 verifier reproduced an `ENOENT` for its retired duplicate
      catalog. Verification and finalization now honor the canonical projection;
      the verifier passes 37 runtime entries and 61 nonzero PNGs, with a focused
      Vitest regression preserving that compatibility.
- [x] (2026-07-24 03:25Z) Addressed PR #254's fourth review finding with a red
      parser regression: prompt-derived arcade actors now carry explicit source
      metadata into selection, so a named mini submarine overrides only the
      sky-harvest player while object-only fallback labels remain non-explicit.
      The selector/starter gate passes 2 files / 75 tests.
- [x] (2026-07-24 03:39Z) Completed final integration PR #254's implementation
      review cycle. Four P2 findings were fixed with red regressions, every
      thread was answered and resolved, and the reviewer returned `+1` on the
      latest implementation commit. The complete local-Supabase suite passes
      72 files / 814 tests; lint, typecheck, canonical-catalog validation,
      coverage freshness, and combined persistence-backed E2E validation pass.
      The reviewed PR remains open and unmerged for Tony's final approval.
- [x] (2026-07-24 03:55Z) Addressed PR #254's fifth review finding with a red
      operation regression: when a shared visual changes an entity's rendered
      size, an explicit rectangle collider now receives the same dimensions so
      the sprite and hitbox remain aligned. The focused operation file passes
      30 tests, and the complete local-Supabase suite passes 72 files / 815
      tests with lint and typecheck clean.
- [x] (2026-07-24 04:14Z) Addressed PR #254's sixth review finding with a red
      domain-operation regression: an explicit existing `arcade-background`
      target is accepted while replacement still normalizes it to the reserved
      generated background. A broader target-discovery change was discarded
      after the full suite exposed six regressions in established background
      creation and theme behavior.
- [x] (2026-07-24 04:14Z) Addressed PR #254's seventh review finding with a red
      operation regression: shared-visual resizing now recomputes explicit
      circle collider radii as well as rectangle sizes. The focused
      domain/operation/background gate passes 3 files / 107 tests, and the
      complete local-Supabase suite passes 72 files / 817 tests with lint and
      typecheck clean.
- [x] (2026-07-24 04:30Z) Addressed PR #254's eighth review finding with a red
      selector regression across 24 stable seeds: plural explicit phrases now
      receive a bounded singular last-word alternate for candidate ranking,
      while the original terms continue to define the known/unknown intent
      boundary. `berry tarts` always selects the exact bakery asset and the
      existing unsupported `space gems` fallback remains intact. After one
      transient consent-test failure passed alone, the clean full rerun passes
      72 files / 818 tests with lint and typecheck clean.
- [x] (2026-07-24 04:46Z) Addressed PR #254's ninth review finding with a red
      domain-operation regression: a trusted shared `prop` visual remains a
      valid prop target when attached to a goal entity, while the separate
      named bundled-prop exception stays limited to decorations.
- [x] (2026-07-24 04:46Z) Addressed PR #254's tenth review finding with a red
      domain-operation regression: descriptive visual terms now singularize
      `ies` to `y`, so `berries` can select and pass the post-selection match
      for a berry asset. The domain gate passes 77 tests, and the complete
      local-Supabase suite passes 72 files / 820 tests with lint and typecheck
      clean.
- [x] (2026-07-24 13:21Z) Rebased the final integration branch onto
      `origin/main` at `730e3d0`, including accepted asset-factory batch 005.
      Reconciliation restored the reviewed compact-manifest adapter for batch
      004, regenerated the canonical projection to 256 accepted assets across
      batches 001-005, and refreshed the five-fixture coverage report. The
      complete local-Supabase suite passes 74 files / 824 tests; lint,
      typecheck, projection freshness, coverage freshness, batch-003
      verification, and batch-005 focused tests pass. PR #254 remains open and
      unmerged while post-push GitHub review is repeated for the rebased head.
- [x] (2026-07-24 13:47Z) Addressed PR #254's eleventh review finding with a
      red starter regression: when any required arcade role remains unmatched,
      optional background and presentation selections are no longer mixed into
      the known-good fallback core. The reviewer prompt now retains only the
      coherent star-catcher player, collectible, and hazard fallback assets;
      the five-fixture report records bounded fallbacks for every fixture.
- [x] (2026-07-24 14:11Z) Addressed PR #254's twelfth review finding with a red
      selector regression: required presentation tags now match normalized
      words inside descriptive catalog tag phrases, so the Bakery Parade
      `cupcake score icon` and `oven timer icon` remain eligible for bounded
      `score` and `timer` HUD slots.
- [x] S1: Make accepted factory manifests the canonical runtime projection.
- [x] S2: Add deterministic, pack-aware shared asset selection.
- [x] S3: Use selected shared core visuals in arcade starter generation.
- [x] S4: Let Chatty apply compatible warehouse-backed arcade and adventure
      visual changes.
- [x] S5: Add the arcade presentation contract for backgrounds, effects,
      warning markers, and HUD icons.
- [x] S6: Use compatible shared packs in adventure starter generation.
- [x] S7: Complete combined E2E validation, product documentation, and the
      final integration PR review cycle.

## Parallelization Plan

Use a named integration branch,
`feat/shared-asset-ai-integration`, created from the latest `origin/main` when
implementation begins. Every slice branch must use its own clean worktree,
target that integration branch, and follow one-slice-per-PR. After all slice PRs
are squash-merged into the integration branch, open a final PR from
`feat/shared-asset-ai-integration` to `main`, complete required checks and the
GitHub reviewer loop, and leave that PR open for Tony's final review. Do not
merge the final PR into `main` without Tony's explicit approval.

S1 and S2 are serial foundations. After S2 lands, S3, S4, and the engine-only
part of S5 may run in parallel because they have disjoint write ownership.
S5's final starter/Chatty wiring, S6, and S7 are serialized because they touch
shared-risk integration files.

- Slice S1: Canonical accepted factory catalog projection.
  Status: serial.
  Depends on: none.
  Parallel with: none.
  Target base and PR base: `feat/shared-asset-ai-integration`.
  Suggested branch: `feat/shared-asset-catalog-projection`.
  Owns: `scripts/asset-factory/**`, a generated runtime factory catalog under
  `lib/game-engine/`, `lib/game-engine/assetCatalog.ts`,
  `lib/game-engine/assets.ts`, and their focused tests.
  Avoids: starter planner code, Chatty code, runtime behavior, UI, Supabase,
  dependency files, and `docs/product/working-features.md`.
  Shared-risk locks: the runtime catalog projection and `assets.ts`.
  Dev-server port: none.
  Validation: focused catalog tests, `npm run lint`, and `npx tsc --noEmit`.
  Working-features update: deferred to S7.

- Slice S2: Deterministic pack-aware selector.
  Status: serial.
  Depends on: S1.
  Parallel with: none.
  Target base and PR base: `feat/shared-asset-ai-integration`.
  Suggested branch: `feat/shared-asset-selector`.
  Owns: `lib/game-engine/sharedAssetSelection.ts`,
  `lib/game-engine/sharedAssetSelection.test.ts`, and only the minimal catalog
  exports needed by that module.
  Avoids: starter generation, Chatty schemas, renderer/runtime, UI, Supabase,
  dependency files, and `docs/product/working-features.md`.
  Shared-risk locks: the shared selection interface.
  Dev-server port: none.
  Validation: the selector test, catalog tests, `npm run lint`, and
  `npx tsc --noEmit`.
  Working-features update: deferred to S7.

- Slice S3: Shared core visuals in arcade starters.
  Status: parallel-eligible after S2.
  Depends on: S2.
  Parallel with: S4 and the engine-only part of S5.
  Target base and PR base: `feat/shared-asset-ai-integration`.
  Suggested branch: `feat/arcade-starter-shared-assets`.
  Owns: `lib/starter-prompts/starterGeneration.ts`,
  `lib/starter-prompts/starterGeneration.test.ts`, and a narrowly scoped
  starter helper if extraction is needed.
  Avoids: Chatty files, engine runtime/render files, Supabase, dependency files,
  and `docs/product/working-features.md`.
  Shared-risk locks: starter document construction.
  Dev-server port: none.
  Validation: focused starter generation tests, catalog/selector tests,
  `npm run lint`, and `npx tsc --noEmit`.
  Working-features update: deferred to S7.

- Slice S4: Chatty warehouse-backed visual changes.
  Status: parallel-eligible after S2.
  Depends on: S2.
  Parallel with: S3 and the engine-only part of S5.
  Target base and PR base: `feat/shared-asset-ai-integration`.
  Suggested branch: `feat/chatty-shared-asset-swaps`.
  Owns: `lib/game-engine/domainOperations.ts`,
  `lib/game-engine/operations.ts`, `lib/chatty/pixiAnthropic.ts`, and their
  focused tests.
  Avoids: starter generation, runtime/render/UI files, Supabase, dependency
  files, and `docs/product/working-features.md`.
  Shared-risk locks: the Chatty domain-operation schema and conversion path.
  Dev-server port: none for unit work; use 3002 if a narrow manual editor check
  becomes necessary.
  Validation: focused domain-operation, document-operation, and Pixi Chatty
  tests, `npm run lint`, and `npx tsc --noEmit`.
  Working-features update: deferred to S7.

- Slice S5: Arcade presentation assets.
  Status: the engine contract is parallel-eligible after S2; final
  starter/Chatty wiring is serial after S3 and S4.
  Depends on: S2 for the engine contract; S3 and S4 for final wiring.
  Parallel with: S3 and S4 only while it owns engine/runtime/UI files.
  Target base and PR base: `feat/shared-asset-ai-integration`.
  Suggested branch: `feat/arcade-shared-presentation-assets`.
  Owns during the parallel phase: `lib/game-engine/types.ts`,
  `lib/game-engine/document.ts`, `lib/game-engine/runtime.ts`,
  `lib/game-engine/render.ts`, `components/game-engine/GameCanvas.tsx`, and
  focused tests. After S3 and S4 land, this slice may make the small integration
  edits in starter/Chatty files needed to populate the new presentation
  contract.
  Avoids: database/auth/safety files and dependency files.
  Shared-risk locks: `lib/game-engine/types.ts` and the arcade runtime state.
  Dev-server port: 3003 for the Playwright/manual presentation check.
  Validation: focused document, runtime, render, GameCanvas, starter, and Chatty
  tests; the Pixi starter asset Playwright test; `npm run lint`; and
  `npx tsc --noEmit`.
  Working-features update: deferred to S7.

- Slice S6: Compatible shared art in adventure starters.
  Status: serial.
  Depends on: S3 and S5.
  Parallel with: none.
  Target base and PR base: `feat/shared-asset-ai-integration`.
  Suggested branch: `feat/adventure-starter-shared-assets`.
  Owns: adventure paths in `lib/starter-prompts/starterGeneration.ts`, focused
  starter tests, and only the minimal terrain/asset helper changes necessary to
  apply a complete compatible adventure selection.
  Avoids: Chatty schemas, database/auth/safety files, dependency files, and
  `docs/product/working-features.md`.
  Shared-risk locks: starter document construction and terrain palette
  selection.
  Dev-server port: none for unit work; use 3004 for a narrow visual check.
  Validation: focused starter, document, render, and asset tests; the Pixi
  starter asset Playwright test; `npm run lint`; and `npx tsc --noEmit`.
  Working-features update: deferred to S7.

- Slice S7: Combined acceptance and product documentation.
  Status: serial.
  Depends on: S3, S4, S5, and S6.
  Parallel with: none.
  Target base and PR base: `feat/shared-asset-ai-integration`.
  Suggested branch: `test/shared-asset-ai-integration`.
  Owns: focused E2E specs, integration fixes found by those specs,
  `scripts/asset-factory/report-runtime-coverage.mjs`,
  `docs/Planning/asset-factory/runtime-coverage-gaps.json`, the related schema
  and workflow documentation, `docs/product/working-features.md`, and updates
  to this ExecPlan.
  Avoids: unrelated product work, dependency changes unless a failing test
  proves one is necessary, and all production infrastructure.
  Shared-risk locks: `docs/product/working-features.md` and cross-slice
  integration fixes.
  Dev-server port: 3005.
  Validation: focused E2E, all focused unit suites named by prior slices,
  `npm run lint`, `npx tsc --noEmit`, and `npm test` when feasible.
  Working-features update: owns the combined update.

If a parallel slice discovers that it must edit a file owned by another active
slice, stop that slice and serialize the conflicting change. Do not work around
the ownership rule. Package files, Supabase files, auth/consent/safety
boundaries, and `docs/product/working-features.md` remain shared-risk files and
must not be edited outside their assigned serialized slice.

## Surprises & Discoveries

- Observation: the accepted factory inventory is already fully present in the
  runtime search path, not absent from the app.
  Evidence: `lib/game-engine/assets.test.ts` imports batch 001 and batch 002
  manifests and checks their search metadata, while the current
  `lib/game-engine/assets.ts` imports `batch003ArcadeCatalog.json` and exposes
  all 37 batch-003 entries through `findSharedAssetCatalogEntries`.

- Observation: the three accepted batches contain 64 entries across eight
  packs. Batch 001 has 13, batch 002 has 14, and batch 003 has 37. Combined
  roles are 6 arcade player objects, 6 backgrounds, 12 collectibles, 9
  effects, 10 hazards, 6 NPCs, 4 props, 2 tilesets, 8 UI icons, and 1
  player-character.
  Evidence: grouping each
  `docs/Planning/asset-factory/batches/batch-00*/accepted-catalog-manifest.json`
  by `role` and `packId` produces those counts.

- Observation: catalog integration is inconsistent across batches. Batch 003
  uses a generated JSON projection, while many batch-001 and batch-002 entries
  are manually reconstructed in `lib/game-engine/assets.ts`.
  Evidence: `assets.ts` imports `batch003ArcadeCatalog.json`, then separately
  defines moon-garden, coral-cove, star-catcher, and bubble-reef entries.

- Observation: starter documents, rather than catalog availability, are the
  immediate bottleneck. Catch/avoid always calls `createArcadeCatchAvoidAssets`
  with `star-catcher-basket-01`, `falling-star-01`, and `falling-rock-01`.
  Dodge/collect always begins with `bubble-submarine-01`, `star-seed-01`, and a
  non-arcade rock.
  Evidence: the fixed helper functions and entity visual IDs are in
  `lib/starter-prompts/starterGeneration.ts`.

- Observation: current AI planner output already contains useful bounded visual
  intent without containing trusted asset references.
  Evidence: `StarterPromptIntentFrame` includes `theme`, `playerRole`,
  `environment`, and `requestedAssets`; `StarterPlannerProposal` includes a
  bounded palette and entity-label map. These are sufficient selector inputs.

- Observation: Chatty currently has only two shared-catalog domain operations:
  add a top-down `prop` decoration and change a compatible top-down
  `player-character`. Arcade player, collectible, hazard, background, effect,
  and HUD swaps do not have shared-catalog operations.
  Evidence: `lib/chatty/pixiAnthropic.ts` exposes
  `add-shared-catalog-decoration` and
  `change-player-avatar-from-catalog`; the corresponding converters in
  `lib/game-engine/domainOperations.ts` hardcode adventure roles and style.

- Observation: background replacement already has a proven document shape in
  the approved generated-image path, but effects, warning markers, and HUD
  icons have no equivalent document/runtime binding.
  Evidence: `lib/chatty/arcadeImageAssets.ts` applies a background as a
  full-scene decoration entity. `GameSystem` has no arcade presentation asset
  references, runtime state has no transient effect/telegraph state, and
  `GameCanvas` renders textual HUD values without document-selected icons.

- Observation: the existing
  `docs/Planning/archive/starter-creation/SEMANTIC_ASSET_CACHE_EXEC_PLAN.md`
  solves a related but later
  problem: fuzzy semantic matching before user-requested image generation.
  It is not required to choose assets for a structured starter or bounded
  Chatty role swap.
  Evidence: that plan introduces pgvector, embeddings, and an offer UI, whereas
  the current starter plan already supplies structured theme/role/requested
  asset terms.

- Observation: the existing semantic cache plan proposes child-facing copy
  such as "I found this in our art collection" and a catalog-offer card.
  Evidence: its Purpose and S4 sections explicitly expose catalog discovery.
  That presentation conflicts with the Custom Creation Contract in this plan
  and must be revised before the semantic cache plan is implemented.

- Observation: the earlier hand-maintained runtime catalog added a few useful
  pack-level search terms that are not repeated on every accepted manifest
  entry.
  Evidence: the focused catalog suite initially stopped finding `tide-door-01`
  for `coral` plus `reef` after direct manifest projection. The generator now
  deterministically adds normalized pack theme terms while preserving all
  accepted tags and aliases.

- Observation: the real starter UI initially split the accepted sky-harvest
  fixture across sky core art and star-catcher background/presentation art.
  Evidence: the first combined E2E red showed the parser preserved the player
  and object labels but reduced the theme to a generic catch-arcade label. A
  bounded deterministic fixture now retains `sky harvest`, and all eight active
  player/object/background/presentation references resolve to one pack.

- Observation: whole-theme replacement could stack a new generated background
  over the starter background because the two proven paths use different
  stable entity IDs.
  Evidence: the combined E2E observed both `arcade-background` and
  `generated-arcade-background` as active. The background upsert now removes
  the superseded starter form while preserving both persisted ID contracts.

- Observation: five curated fixtures are both `supported_now` and mapped to a
  current runtime template. All five retain known-good fallbacks for roles that
  are unavailable from one coherent compatible shared pack after batch 005.
  Evidence: `runtime-coverage-gaps.json` is generated from the fixture module
  and actual starter documents without emitting prompts or identity fields.

- Observation: batch 004's accepted manifest is intentionally compact and must
  be normalized through its production manifest and batch licensing boundary,
  while batch 005 uses the canonical accepted-manifest shape directly.
  Evidence: the post-rebase projection initially rejected the first batch-004
  asset when the conflict resolution dropped the reviewed legacy adapter. Its
  restored regression tests now cover normalization, unavailable request IDs,
  and duplicate compact-manifest entries; the combined projection contains all
  256 accepted assets with no duplicate IDs, missing runtime files, or
  ineligible metadata.

- Observation: adding batch 005 changes deterministic starter selections for
  curated arcade fixtures and one operation-test starter input.
  Evidence: the regenerated coverage report records only roles covered by one
  coherent compatible pack and leaves the remaining roles on known-good
  fallback visuals; the operation test snapshots the complete original visual
  instead of coupling its immutability assertion to the catalog choice that
  happened to win before batch 005.

## Decision Log

- Decision: use a trusted deterministic selector between AI interpretation and
  game-document construction.
  Rationale: the model may describe desired visuals, but it must never invent
  IDs, URLs, storage paths, license states, or compatibility claims. This
  preserves the existing server-owned plan architecture and document
  validation boundary.
  Date/Author: 2026-07-23 / Codex.

- Decision: search globally for explicit requested visuals, then use pack
  cohesion for unspecified supporting roles and tie-breaking.
  Rationale: every accepted compatible character or object should be available
  when the child asks for it, regardless of its source pack. Batch 003's
  complete themes are still valuable for producing coherent defaults, but a
  pack must not behave like a silo or force an entire-theme replacement when
  the child requested only one character.
  Date/Author: 2026-07-23 / Codex.

- Decision: use exact normalized aliases/tags, token overlap, role/style
  compatibility, pack coverage, and a stable hash tie-breaker in the first
  selector.
  Rationale: this gives deterministic, testable variety without a network
  dependency. The semantic embedding plan can later supply ranked candidates
  through the same selection boundary for genuinely fuzzy image requests.
  Date/Author: 2026-07-23 / Codex.

- Decision: do not add asset IDs to the starter planner or Chatty model schema.
  Rationale: AI output should remain bounded descriptive intent. Supplying the
  entire catalog to a model increases prompt size and permits stale or invented
  references. Server-side selection also makes deterministic and AI-routed
  starter paths behave consistently.
  Date/Author: 2026-07-23 / Codex.

- Decision: keep each saved game self-contained by copying only selected
  warehouse assets into `GameDocument.assets`.
  Rationale: the renderer already treats the document manifest as the source of
  truth. Runtime code should not query the broad warehouse, and old saved games
  must keep rendering even as catalog ranking evolves.
  Date/Author: 2026-07-23 / Codex.

- Decision: preserve existing fixed starter assets as a fail-closed fallback.
  Rationale: a missing role, incompatible animation contract, invalid pack, or
  disabled factory usage must not block game creation or produce a broken
  document.
  Date/Author: 2026-07-23 / Codex.

- Decision: include a canonical manifest-to-runtime projection before adding
  more selectors.
  Rationale: future factory batches should become available by regenerating one
  checked-in projection, not by manually duplicating accepted metadata in
  `assets.ts`. The projection must retain enough license/source metadata to
  enforce selection eligibility.
  Date/Author: 2026-07-23 / Codex.

- Decision: keep normalized pack-theme search terms in the generated runtime
  projection rather than retaining manual per-asset metadata.
  Rationale: this preserves the useful existing search behavior while keeping
  accepted manifests and one deterministic projection command as the source of
  truth for future batches.
  Date/Author: 2026-07-23 / Codex.

- Decision: use one optional `presentation` object on the existing
  `arcade-loop` system for effect, warning-marker, and HUD asset IDs; keep the
  background as a normal full-scene asset entity.
  Rationale: effects, spawn telegraphs, and HUD icons are system presentation,
  while a background is ordinary scene content and already has a proven entity
  representation. Optional fields preserve compatibility with every existing
  saved document.
  Date/Author: 2026-07-23 / Codex.

- Decision: treat public/commercial enablement as a hard stop, not as a hidden
  implementation assumption.
  Rationale: all factory batches are approved only for internal prototype or
  pending rights review. This plan can deliver and test internal behavior, but
  `docs/Planning/asset-factory/imagine-gen-license.md` must be approved before
  public/commercial use is enabled.
  Date/Author: 2026-07-23 / Codex.

- Decision: keep warehouse provenance out of every child-facing surface while
  retaining it in documents, logs, admin diagnostics, and developer tooling.
  Rationale: the product experience should feel like the child's prompt became
  a custom game, while internal provenance remains necessary for safety,
  debugging, licensing, and future catalog migration.
  Date/Author: 2026-07-23 / Tony and Codex.

- Decision: describe composition truthfully instead of claiming fresh or
  exclusive image generation.
  Rationale: "I made your sky-catching game" accurately describes assembling
  and configuring the game. "I drew unique art just for you" would be false
  when the selected image already existed.
  Date/Author: 2026-07-23 / Tony and Codex.

- Decision: make prompt-grounded variation part of selection acceptance.
  Rationale: hiding provenance alone is insufficient if every prompt visibly
  receives the same default set. Pack choice and same-role candidate choice
  should respond to theme, requested objects, environment, player role, and a
  stable prompt-derived seed, while labels, palette, objective, difficulty,
  and layout continue to personalize the complete game.
  Date/Author: 2026-07-23 / Tony and Codex.

- Decision: create a fixture-based warehouse coverage report for future asset
  runs without storing raw child prompts.
  Rationale: the library must grow where supported game ideas actually lack
  compatible roles or themes, but warehouse planning does not need private
  prompt text or user identity. Existing curated starter fixtures and bounded
  selector terms can identify the initial gaps safely. Production usage
  telemetry, if desired later, requires its own consent/privacy slice.
  Date/Author: 2026-07-23 / Tony and Codex.

- Decision: keep both existing arcade background entity IDs compatible and
  remove the superseded starter form only when the trusted upsert installs the
  generated-background form.
  Rationale: changing a persisted starter ID would break older assumptions;
  leaving both entities would render two themes. Normalizing at the upsert
  boundary preserves backward compatibility and one visible background.
  Date/Author: 2026-07-24 / Codex.

- Decision: normalize batch 004's earlier accepted-manifest shape through its
  production manifest and batch license record at the canonical projection
  boundary.
  Rationale: batch 004 landed on `main` after S1 from a base that did not yet
  contain the canonical command. Joining its accepted IDs to the richer
  production metadata preserves all 96 newly shipped assets while retaining
  strict runtime-file, generation-provenance, style, and internal-prototype
  eligibility validation. Empty request-ID lists remain acceptable only when
  the checked metadata records why the generation surface exposed no stable ID.
  Date/Author: 2026-07-24 / Codex.

## Outcomes & Retrospective

Planning outcome as of 2026-07-23: the needed work is not a new asset warehouse.
The warehouse and manifest-copy primitives already exist. The initiative should
standardize how accepted manifests enter that warehouse, introduce one trusted
selection layer, call it from starter generation and Chatty, and add document
bindings for the arcade presentation roles that are currently catalog-only.
The child-facing requirement adds a second success criterion: none of those
internal mechanics should appear in creation or editing copy. The visible
result must be presented as one prompt-shaped game, not as a catalog assembly
or stock-art selection workflow.

Implementation outcome through final rebase validation: the integration branch now projects all 256
accepted internal-prototype assets, selects compatible entries deterministically,
uses coherent core visuals in supported arcade starters, and lets Chatty apply
bounded single-role or whole-theme changes. Arcade documents may declare catch
effects, spawn warnings, and score/lives/timer icons without migrating older
documents. Runtime effects are bounded and reset safely; HUD text stays visible
and accessible when optional images are absent or fail to load. Supported
adventure and key-door starters also bind coherent compatible warehouse players,
stationary NPCs, quest items, and goal props; when a chosen pack lacks a fully
authored top-down player, the known-good bundled player remains in place. The
combined browser path verifies that shared selection consumes no generated-
image quota or private preview storage and that the child sees one requested
theme rather than internal provenance.

Focused S5 verification passes 374 unit/component tests and the port-3003
Playwright HUD path. Its full local suite reaches 47 passing files and 693
passing tests; 20 Supabase-dependent suites cannot start without the local
`NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` configuration. The
S6 focused starter/document/render/catalog/selector gate passes 150 tests plus
the port-3004 adventure Playwright path, lint, and typecheck. Its full local
suite reaches 47 passing files and 697 passing tests, with the same 20 missing
local Supabase environment suite starts. S7's focused gate passes 383 tests;
the required Playwright pair covers 13 cases, with 11 passing in the complete
run and the two cold-start timeout cases passing after their current-path
timeouts were corrected. The privacy-bounded runtime coverage report is
current for five curated supported fixtures. After local-review corrections,
the complete local-Supabase suite passes all 69 files / 799 tests without
fake-image mode, and both S7 acceptance scenarios pass together against that
local persistence stack. The public/commercial licensing state is unchanged:
every selected factory asset remains restricted to internal-prototype
eligibility pending explicit rights approval.

After rebasing onto `origin/main` at `730e3d0`, the canonical projection spans
batches 001-005 with 256 accepted assets, zero duplicate IDs, zero missing
runtime files, and zero ineligible metadata. The refreshed coverage report
still evaluates five curated fixtures and truthfully records bounded fallbacks
whenever required roles cannot be covered by one coherent compatible pack. The
current complete local-Supabase suite passes 74 files / 825 tests; lint,
typecheck, catalog and coverage freshness, batch-003 verification, and focused
batch-005 validation are clean. The final integration PR remains open and
unmerged for Tony.

## Context and Orientation

A `GameDocument` is the validated JSON definition of a Pixi game. Its TypeScript
types live in `lib/game-engine/types.ts`. Each document contains an `assets`
array. Scene entities refer to an asset by stable ID, and the renderer resolves
that ID only through the document's own manifest. A warehouse asset therefore
does not affect an existing game merely because it is registered globally. A
trusted operation must first copy it into the document manifest and then point a
scene entity or system presentation slot at the copied ID.

The shared warehouse is currently static. Metadata is defined by
`SharedAssetCatalogEntry` in `lib/game-engine/assetCatalog.ts`, and searchable
entries and their runtime `GameAsset` records are assembled in
`lib/game-engine/assets.ts`. `findSharedAssetCatalogEntries` filters by role,
style contract, tags, and aliases.
`copySharedCatalogAssetToManifest` copies trusted asset data into a document,
replaces any stale same-ID manifest entry, and records
`source.type = "shared-warehouse"` with catalog ID, pack ID, role, and style
contract.

An asset's role describes its allowed use, such as `player-character`,
`arcade-player-object`, `npc`, `prop`, `collectible`, `hazard`, `background`,
`effect`, or `ui-icon`. A style contract describes camera, dimensions, anchor,
and animation expectations. Adventure assets use
`pixi-top-down-adventure-v1`; bounded catch/avoid assets use
`pixi-overhead-arcade-v1`. Role and style are hard compatibility filters, never
soft ranking hints.

The accepted factory manifests live under
`docs/Planning/asset-factory/batches/<batch-id>/accepted-catalog-manifest.json`.
They carry the complete audit record, including generation provenance and
license status. Batch 001 and batch 002 together contain the earlier moon
garden, coral cove, star catcher, and bubble reef packs. Batch 003 adds four
catch/avoid-only packs: sky harvest, garden picnic, rooftop sort, and crystal
glowfall. The runtime currently imports a reduced JSON projection for batch 003
but manually reconstructs much of the first two batches.

Starter prompt interpretation lives in `lib/starter-prompts/`. The server
classifies a prompt into a supported template and builds a bounded
`StarterPromptPlan`. The intent frame already has descriptive visual fields:
`theme`, `playerRole`, `environment`, and `requestedAssets`. The AI proposal is
also limited to a recommended game name, one palette ID, and bounded entity
labels. `lib/starter-prompts/starterGeneration.ts` turns the validated plan into
a `GameDocument`, but its asset helpers currently use fixed IDs.

Pixi Chatty requests are parsed in `lib/chatty/pixiAnthropic.ts` into a closed
set of domain operations. `lib/game-engine/domainOperations.ts` converts those
intent-level operations into lower-level validated document operations in
`lib/game-engine/operations.ts`. This separation is important: the model asks
for a bounded concept, while trusted conversion code locates entities and
assets and creates atomic changes. Shared asset editing must extend this path,
not bypass it with raw JSON patches.

The approved generated-image path in `lib/chatty/arcadeImageAssets.ts` proves
how arcade player, collectible, hazard, and background visuals can be applied.
Shared selection should reuse or extract its pure role-targeting behavior, but
must copy the existing catalog asset rather than create a project-generated
asset. The user-requested image approval/retry flow remains unchanged and is
the fallback when no appropriate shared entry exists.

## Plan of Work

### Milestone S1: Make accepted factory manifests canonical

Create `scripts/asset-factory/build-runtime-catalog.mjs`. It must read every
`docs/Planning/asset-factory/batches/batch-*/accepted-catalog-manifest.json`,
select only entries whose status is `accepted`, validate required runtime and
eligibility fields, reject duplicate stable IDs, sort deterministically by
asset ID, and write one checked-in JSON projection such as
`lib/game-engine/factoryAssetCatalog.json`.

The projection must contain the runtime fields already used by
`FactoryAssetCatalogEntry` plus `batchId`, `licenseType`, and a normalized usage
eligibility value. For the current manifests, that eligibility is
`internal-prototype`. It must retain animation data and contracts without
rewriting paths or IDs. It does not need to embed full prompts or request IDs in
the client bundle; those remain in the accepted manifest. The script must fail
if a source manifest has incomplete generation metadata, indicates app runtime
API-key use, references a missing or zero-byte PNG, or uses a license type that
cannot be mapped to a known usage scope.

Refactor `lib/game-engine/assets.ts` so all factory entries come from this one
projection. Keep original hand-authored bundled assets, such as the first Pixi
forest and girl avatar, in code. Remove only the duplicated factory definitions
after tests prove the generated projection resolves identical IDs, animations,
packs, tags, aliases, anchors, and paths. Add a consistency assertion that every
accepted factory manifest entry appears exactly once in the runtime search
catalog.

Behavior: every QA-accepted factory asset is represented once in the runtime
catalog with explicit usage eligibility.

Zone: 1, pure catalog/build logic.

Test level: unit plus filesystem consistency.

First failing test:
`lib/game-engine/assets.test.ts` —
`"projects every accepted factory manifest entry into the runtime catalog once"`.

Why it fails now: runtime integration is split between a generated batch-003
projection and manually reconstructed earlier entries, and runtime metadata
does not expose license eligibility.

Out of scope: database registry, object-storage migration, embeddings, new art,
public/commercial rights approval, and game behavior.

### Milestone S2: Add deterministic pack-aware selection

Create `lib/game-engine/sharedAssetSelection.ts`. Define a selector request with
a style contract, template ID, stable seed, usage scope, descriptive intent
terms, required slots, and optional slots. A slot names a gameplay use and its
required catalog role; it may additionally require a compatible animation
contract or tags such as `score`, `life`, `timer`, `catch`, or
`warning-marker`.

The selector must perform these steps:

1. Hard-filter candidates by accepted status, usage scope, style contract,
   role, and animation compatibility.
2. Distinguish explicit slot intent from general game/theme intent. Explicit
   slot intent includes requests such as player role `submarine`, collectible
   `glow gem`, or hazard `storm cloud`. Search every hard-compatible entry in
   the catalog for those terms, regardless of pack.
3. Normalize descriptive phrases and candidate tags/aliases to lowercase word
   tokens without retaining child identifiers or raw prompts.
4. For a slot with explicit intent, score exact normalized alias matches above
   exact tag matches, then score token overlap. An explicit compatible match
   outranks pack affinity. Never let a high text score override a hard
   compatibility failure.
5. For slots without an explicit request, score packs by the number of required
   and optional slots they can fill and by general theme-term overlap. Prefer a
   single pack that fills those supporting roles coherently.
6. Within equal scores, use a stable hash of template ID, normalized bounded
   intent, age band, and sorted candidate IDs. The same validated plan must
   produce the same selection across retries, while generic but different
   prompts can distribute across equally suitable packs.
   Apply the same stable ranking within a selected pack when it has multiple
   compatible collectibles, hazards, effects, or icons; do not always choose
   the first registered entry.
7. Fill a missing optional slot with nothing. Fill a missing required slot from
   an individually compatible entry. If none exists, return a structured miss
   so the caller can retain its current known-good fallback.

Suggested interfaces:

    export type SharedAssetSelectionSlot = {
      id: string;
      role: SharedAssetCatalogRole;
      required: boolean;
      requiredTags?: string[];
      explicitIntentTerms?: string[];
      compatibleAnimation?: {
        kind: "adventure-character" | "arcade-profile";
        requiredState: string;
        requiredDirection?: string;
      };
    };

    export type SharedAssetSelectionRequest = {
      styleContract: SharedAssetStyleContract;
      templateId: string;
      ageBand: StarterPromptAgeBand;
      stableSeed: string;
      usageScope: "internal-prototype";
      intentTerms: string[];
      slots: SharedAssetSelectionSlot[];
    };

    export type SharedAssetSelectionResult = {
      preferredPackId: string | null;
      selectedBySlot: Record<string, SharedAssetCatalogEntry>;
      unmatchedRequiredSlots: string[];
    };

    export function selectSharedAssetSet(
      request: SharedAssetSelectionRequest,
    ): SharedAssetSelectionResult;

Do not import starter-planner types into the low-level engine module if that
would create a dependency cycle. If necessary, keep `ageBand` as a string union
local to the request or make the caller build the stable seed.

Behavior: bounded visual intent resolves to one deterministic, compatible
warehouse selection.

Zone: 1.

Test level: unit.

First failing test:
`lib/game-engine/sharedAssetSelection.test.ts` —
`"selects a coherent accepted arcade pack with a stable compatible fallback"`.

Add the global-pool regression:
`"selects an explicitly requested compatible player from another pack without replacing unrelated roles"`.

Why it fails now: catalog search supports only all-terms exact matching and
returns registration order; there is no pack-level coverage score, stable
tie-breaker, eligibility filter, or structured miss.

Out of scope: model calls, embeddings, database search, game-document mutation,
and generated-image approval.

### Milestone S3: Use shared core assets in arcade starters

In `lib/starter-prompts/starterGeneration.ts`, add a small adapter that converts
the validated plan's bounded fields into an S2 selector request. For
`pixi-catch-avoid-arcade` and `pixi-dodge-collect-arcade`, request these core
slots:

- one compatible `arcade-player-object`;
- one `collectible` for the catch/collect entity;
- one `hazard` for the avoid/dodge entity;
- one optional `background`.

Use `intentFrame.theme`, `intentFrame.environment`,
`intentFrame.playerRole`, `intentFrame.requestedAssets`, and the sanitized
entity labels as intent terms. Do not pass a raw unbounded model response or ask
the model for IDs. Copy each selected entry through
`copySharedCatalogAssetToManifest`, update the corresponding entity's asset ID,
animation, transform size, and collider size from trusted catalog metadata, and
add a background entity using the same full-scene shape already proven in
`lib/chatty/arcadeImageAssets.ts`. Extract a pure background application helper
if that avoids duplicating the shape.

Map role-specific plan fields to `explicitIntentTerms` rather than treating all
words as one theme bag. `playerRole` applies to the player slot; the bounded
catch/collect label applies to the collectible slot; the avoid/hazard label
applies to the hazard slot. A requested compatible player from any pack should
win that player slot while the remaining background, effect, HUD, collectible,
and hazard slots may stay with the best coherent supporting pack.

Preserve and apply the rest of the existing prompt customizations so the visual
selection is only one part of a prompt-shaped result. The created document's
title, objective, scene/entity names, palette, age-fit difficulty, spawner
settings, and safe layout variation must continue to come from the validated
plan or trusted template rules. When a pack offers two compatible good or bad
objects, use S2's prompt-derived stable ranking to choose the closer one.

Audit every child-facing New Game string touched by this path. Plan-card and
creation-success copy may describe the theme and concrete game objects, but
must not mention the catalog, warehouse, pack, reuse, stock art, or asset
selection. Do not add a badge or disclosure to the plan card. Internal test
assertions may inspect pack IDs and provenance.

Retain the current fixed asset helpers as fallback selections. A selector miss
must still create a valid playable game. Applying labels after asset choice must
not change gameplay role: the catch/collect object remains positive and the
avoid/dodge object remains negative regardless of its name.

Do not change the capability classifier or planner tool schema. Both the local
deterministic route and the consent-gated AI route already produce the same
validated plan shape, so both should gain the selector automatically.

Behavior: a supported arcade starter uses a coherent shared warehouse core art
set when a compatible pack exists.

Zone: 1.

Test level: unit, followed by existing E2E regression.

First failing test:
`lib/starter-prompts/starterGeneration.test.ts` —
`"uses a matching shared warehouse pack for a sky catch/avoid starter"`.

Add a second child-copy regression in the closest existing New Game action or
component test:
`"keeps shared visual provenance out of the starter plan card"`.

Why it fails now: catch/avoid and dodge/collect builder helpers hardcode their
player, collectible, and hazard IDs.

Out of scope: new mechanics, soft-shooter or maze asset expansion, effects,
spawn markers, HUD icons, semantic embeddings, and new image generation.

### Milestone S4: Extend Chatty shared-asset editing

Add bounded domain operations for:

- replacing an arcade player visual from the shared catalog;
- replacing the catch/collect visual;
- replacing the avoid/hazard visual;
- replacing the arcade background;
- applying one compatible shared pack/theme to all currently supported visual
  slots;
- replacing compatible adventure players, NPCs, collectibles/items, or props
  where a concrete target already exists.

Prefer one generic operation shape such as
`replace-visual-from-shared-catalog` with a closed role enum, bounded tags or
aliases, and an optional entity ID only when the server-provided current
document gives the model an unambiguous target. Use a separate
`apply-shared-catalog-pack` operation for whole-theme changes. The model still
supplies only short descriptive terms. The S2 selector or a role-specific
wrapper chooses the entry.

The domain converter must verify the document has a compatible target, search
the full accepted catalog within the document's style contract, require
animation compatibility for player swaps, copy the trusted entry into the
manifest, and emit lower-level atomic
operations to update visuals. Extract the role-targeting logic from
`lib/chatty/arcadeImageAssets.ts` so project-generated and shared-catalog
application agree about which entities a role targets. Preserve transform,
collider, gameplay components, score/life effects, and entity identity except
for trusted size changes required by the selected catalog entry.

Update `PIXI_CHATTY_OPERATION_TOOL_SCHEMA`, the model system instruction, fake
parser, validation, replies, logging summaries, and operation count bounds as
needed. Add examples such as "use the garden arcade set", "make my catcher the
recycler rover", "use glow gems for the good objects", and "put the crystal
cave background in this game." A request with no safe match must return the
normal friendly unsupported/validation response and leave the document
unchanged. It may offer the existing generated-image flow separately, but must
not call image generation automatically.

The model schema and server may retain internal operation names containing
`catalog` or `shared`, but the reply rendered to the child must not. Replies
should name the visible result, for example "I changed the good objects to glow
gems" or "I gave your game a crystal-cave look." A miss should describe a
current customization limit without saying that no library or catalog match
was found. Sanitized logging summaries may retain catalog IDs because they are
not child-facing.

For a single-character or single-object request, pack affinity is only a
tie-breaker. Do not replace the background or other entities merely because the
chosen character belongs to another pack. A whole-theme request may use the
pack operation and change all compatible roles together.

Behavior: Chatty can persist one compatible shared-warehouse visual change
without generating a new image.

Zone: 1 for schema/conversion logic; the existing server action remains the
integration boundary.

Test level: unit and focused integration.

First failing test:
`lib/game-engine/domainOperations.test.ts` —
`"replaces an arcade collectible with a compatible shared warehouse asset"`.

Add a child-copy regression in `lib/chatty/pixiAnthropic.test.ts`:
`"describes a shared visual change without exposing catalog provenance"`.

Why it fails now: shared-catalog domain operations are hardcoded to top-down
props and player characters, and the model schema has no arcade shared-asset
operation.

Out of scope: arbitrary asset IDs from the model, arbitrary entity creation,
manual asset browser UI, auto-generation on miss, database catalog search, and
reusing another child's project-generated assets.

### Milestone S5: Bind full arcade presentation packs

Extend the optional `arcade-loop` system in
`lib/game-engine/types.ts` with:

    presentation?: {
      catchEffectAssetId?: string;
      hazardWarningAssetId?: string;
      scoreIconAssetId?: string;
      livesIconAssetId?: string;
      timerIconAssetId?: string;
    };

Use the document validator to require every populated ID to exist in
`GameDocument.assets`. If the asset has `source.role`, require `effect` for
effect/marker fields and `ui-icon` for HUD fields. Keep the object optional so
all saved V1 documents remain valid without migration.

Add bounded transient runtime state for a catch effect and a pre-spawn warning.
On positive contact, start the configured catch-effect animation at the contact
position and remove it after the animation frames expire. Before a spawner
reactivates a falling avoid object, show the configured warning marker at the
chosen lane for a short deterministic interval, then spawn the object. Do not
change collision timing, score, life deltas, spawn caps, or retry reset
semantics beyond the explicit warning delay. Reset transient presentation state
on retry and scene change.

Render these transient states through normal document manifest resolution. In
`components/game-engine/GameCanvas.tsx`, resolve optional score/lives/timer
icons from the document manifest and show them alongside the existing textual
values. Text remains visible and accessible; icons are decorative and use empty
alt text. Missing, invalid, or unloaded optional assets fall back to the current
text HUD without breaking play.

Update the starter adapter and whole-pack Chatty operation after S3 and S4 land
so a chosen pack also requests:

- a catch effect tagged `catch`;
- an effect tagged `warning-marker` or `spawn`;
- score, life, and timer UI icons when the pack contains them.

Copy only selected presentation assets into the document. Do not include every
asset from the pack. Background remains a full-scene decoration entity rather
than a new system field.

Behavior: an arcade document renders its declared shared presentation pack.

Zone: 1 for document/runtime/render logic and Zone 3 for visible HUD behavior.

Test level: unit for document/runtime/render, a targeted component test for HUD
fallback/accessibility, and Playwright for the complete visible path.

First failing tests:

- `lib/game-engine/runtime.test.ts` —
  `"emits the configured shared catch effect after a positive arcade contact"`;
- `components/game-engine/GameCanvas.test.tsx` —
  `"renders configured shared HUD icons without replacing score lives or timer text"`.

Why they fail now: arcade-loop documents have no presentation asset contract,
runtime has no transient effect or warning state, and the React HUD does not
resolve document assets.

Out of scope: particle editors, arbitrary effect scripting, sound effects,
custom HUD layout, new factory art, and generated projectile/effect acceptance.

### Milestone S6: Use compatible shared art in adventure starters

Apply the same S2 selector to supported top-down adventure and key-door starter
documents. Request only roles the current document can use safely:

- an optional compatible `player-character` with the required authored
  animation names;
- one or more stationary `npc` entries for existing helper NPC entities;
- one `collectible` or `item` for the existing quest item;
- single-image `prop` entries for existing decorative targets;
- a `tileset` only when its `setMembers` satisfy every terrain palette member
  required by the starter's terrain renderer.

Prefer one adventure pack, but allow the current bundled player or forest
palette to remain when the chosen pack lacks a compatible role. Never turn a
stationary NPC into a moving player asset or claim animation states not present
in its contract. When a tileset is incomplete, retain the known-good forest
terrain rather than mixing partial bank tiles.

Update manifest copies, entity visuals, sizes, animation names, inventory item
asset IDs, and terrain palette references atomically. Preserve the gameplay
shape produced by the selected starter template: objectives, inventory rules,
gate requirements, collisions, spawns, and scene bounds do not change.

Behavior: a supported adventure starter uses compatible art from one shared
warehouse pack without changing its gameplay.

Zone: 1.

Test level: unit plus existing Pixi starter asset E2E.

First failing test:
`lib/starter-prompts/starterGeneration.test.ts` —
`"uses the compatible coral-cove warehouse pack for a reef adventure"`.

Why it fails now: prompt-built adventure documents use the bundled forest
assets and do not resolve factory packs from theme, environment, player role,
or requested assets.

Out of scope: new adventure mechanics, multi-scene map generation, arbitrary
terrain synthesis, NPC dialogue generation, manual editing UI, and database
catalog migration.

### Milestone S7: Prove the combined experience and document it

Add focused E2E coverage to the existing New Game and Pixi editor specs. Use
fake model/image settings and deterministic prompts so tests do not require
external model access. At minimum prove:

- a sky or garden catch/avoid prompt creates a playable document whose player,
  catch object, avoid object, background, effect, and available HUD assets share
  the selected pack ID;
- a second theme selects a different compatible pack;
- the same prompt and signed plan produce the same selection on retry;
- a Chatty request changes an arcade visual or pack from shared warehouse art,
  consumes no image-generation rate-limit slot, creates no preview object,
  persists a new document version, and survives reload;
- an adventure prompt uses compatible factory entries while falling back for
  unavailable roles;
- no selected document references a private preview, another project's
  generated asset, a missing manifest asset, an incompatible style, or a
  nonaccepted factory entry;
- all visible images load without browser warnings.
- New Game, Chatty, History, editor summaries, and approval surfaces do not
  display `catalog`, `warehouse`, `shared asset`, `asset pack`, `pre-generated`,
  `stock art`, `reused asset`, `existing asset`, `art library`, or "found in
  our collection" for the warehouse-backed path;
- warehouse-backed replies do not falsely claim that an individual image was
  drawn, generated, brand new, unique, or made just for the child;
- child-facing summaries name the requested theme or visible game objects so
  the result reads as a prompt-shaped game rather than a generic template.

Run the selector across the repository's curated supported starter fixtures and
write `docs/Planning/asset-factory/runtime-coverage-gaps.json`. The report must
contain only bounded fields such as style contract, required role, sanitized
theme tags, whether fallback was used, and a recommended future pack target.
It must not contain raw child prompts, project IDs, account/profile IDs,
session IDs, names, or model response text. Update
`docs/Planning/asset-factory/catalog-schema.md` and `workflow.md` so the next
asset-factory Game Brief Generator reads this report alongside the most recent
batch's `warehouse-gaps.json`.

Update `docs/product/working-features.md` with the actual shipped coverage,
examples, fallback behavior, tests, and internal-prototype licensing boundary.
Update this plan's progress, discoveries, decisions, and retrospective with
real evidence. If S1 changes the repeatable factory handoff, update
`docs/Planning/asset-factory/workflow.md` so future completed batches regenerate
and verify the runtime projection.

Behavior: the combined create/edit flow safely persists compatible shared
warehouse assets.

Zone: 3 for the user journey, with Zone 1 consistency checks.

Test level: Playwright plus focused unit/integration regression.

First failing test:
`tests/e2e/new-game.spec.ts` —
`"creates and edits an arcade game with one coherent shared warehouse pack"`.

Add the visible-language E2E regression:
`tests/e2e/new-game.spec.ts` —
`"presents warehouse-backed creation as one custom game without exposing provenance"`.

Why it fails now: starter documents use fixed visual IDs and Chatty lacks the
bounded shared-arcade operations needed for the edit half of the journey.

Out of scope: public/commercial rollout, production infrastructure, analytics
optimization, database-backed catalog search, and a manual asset browser.

## Concrete Steps

Run every command from the repository root. At implementation start:

    git fetch origin
    git worktree add -b feat/shared-asset-ai-integration <new-integration-worktree> origin/main

For each slice, create a new branch and worktree from the current remote
integration branch. Before writing production code, write the named first test,
run it, and record the real failure in the PR description. Then implement the
minimum behavior, rerun the focused test to green, and refactor only while it
stays green.

For S1, the intended repeatable projection command is:

    node scripts/asset-factory/build-runtime-catalog.mjs --check

In check mode, expect a summary equivalent to:

    Accepted factory assets: 64
    Duplicate asset ids: 0
    Missing runtime files: 0
    Ineligible metadata: 0
    Runtime projection: current

The exact accepted count may grow after a later factory batch. Tests must derive
the expected count from accepted manifests rather than permanently assert 64.

Focused commands by milestone:

    npx vitest run lib/game-engine/assets.test.ts lib/game-engine/assetCatalog.test.ts

    npx vitest run lib/game-engine/sharedAssetSelection.test.ts

    npx vitest run lib/starter-prompts/starterGeneration.test.ts

    npx vitest run lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts lib/chatty/pixiAnthropic.test.ts

    npx vitest run lib/game-engine/document.test.ts lib/game-engine/runtime.test.ts lib/game-engine/render.test.ts components/game-engine/GameCanvas.test.tsx

    npx playwright test tests/e2e/new-game.spec.ts tests/e2e/pixi-starter-assets.spec.ts

    node scripts/asset-factory/report-runtime-coverage.mjs --check

Before every slice PR:

    npm run lint
    npx tsc --noEmit

Run `npm test` for each completed slice when feasible. If the suite reaches a
local Supabase environment failure, record the exact failing command, error,
and the number of suites/tests that passed before the failure. Do not summarize
that as simply "Supabase blocked."

Before committing any non-documentation slice, run the local `code-reviewer`
subagent against the complete uncommitted diff as required by
`docs/development/workflow.md`, triage every finding, and include the review
result in the PR description. Documentation-only changes may use self-review.
After every push, wait for required checks and the GitHub reviewer signal. A
follow-up push restarts that wait.

## Validation and Acceptance

The initiative is accepted only when all of these statements are true:

1. Every accepted factory manifest entry is represented exactly once in the
   generated runtime projection, and every projected PNG path exists and has
   nonzero size.
2. No planned, retrying, rejected, blocked, or app-runtime-key-generated asset
   is selectable.
3. Selection hard-filters role, style contract, animation compatibility, and
   usage scope before text scoring.
4. The same validated starter plan produces the same asset selection.
5. A complete matching pack is preferred over a visually mixed set; missing
   roles fall back without blocking game creation.
6. Generated starter documents contain only the warehouse assets they actually
   use, with `shared-warehouse` source metadata.
7. Chatty sends bounded descriptive intent, not raw asset IDs or URLs, and a
   failed match leaves the document unchanged.
8. Shared-catalog reuse does not invoke runtime image generation, consume a
   generation rate-limit reservation, or write preview bytes.
9. Player swaps preserve a compatible animation contract; gameplay entity
   roles and score/life behavior remain unchanged during visual swaps.
10. Arcade backgrounds, effects, warning markers, and HUD icons fall back
    safely when omitted or unavailable.
11. Existing saved documents without the optional presentation object remain
    valid and playable.
12. New Game, Chatty edit, save, reload, restore/history, full-screen play, and
    asset loading pass their focused tests.
13. No child-facing creation, editing, History, help, or approval surface
    exposes catalog/warehouse/reuse provenance for a selected visual.
14. Child-facing copy describes the concrete game result without claiming that
    a reused image was freshly drawn, newly generated, unique, or exclusive.
15. Two prompts with materially different supported themes can select different
    compatible visual combinations, while repeating the same validated plan is
    deterministic.
16. An explicit compatible character/object request searches all accepted
    packs and can mix that one visual into the current game without silently
    replacing unrelated roles.
17. A whole-theme request may deliberately replace multiple roles with one
    coherent pack.
18. The fixture-based runtime coverage report identifies unmatched or fallback
    role/theme combinations without containing raw prompts or user/project
    identifiers.
19. Lint and typecheck pass, and full test results or the precise local
    environment blocker are recorded.
20. `docs/product/working-features.md` describes the post-merge behavior and
    still states the unresolved public/commercial rights boundary.
21. The final integration PR to `main` is reviewed and left unmerged for Tony
    unless Tony explicitly approves the merge.

For a human demonstration, start the app with the repository's normal fake
model/image test settings, create a supported sky catch/avoid game, and inspect
the preview. The player, good object, bad object, and background should visibly
belong together; the HUD and catch/warning feedback should use pack art when
available. Ask Chatty to "make it a rooftop recycling game," accept the
structured edit, reload, and verify the changed art persists. History should
show the new saved version without mentioning catalogs, warehouses, packs, or
reused art. No generated-image approval dialog should appear for this internal
reuse path, and Chatty should describe the visible rooftop recycling result
rather than its provenance.

## Idempotence and Recovery

The catalog projection script must be deterministic. Running it twice against
unchanged accepted manifests must produce no diff. `--check` must be read-only
and fail when regeneration is needed.

Selection must not mutate catalog entries or the source document. Manifest-copy
and operation application helpers must clone their inputs, as existing engine
operations do. Reapplying the same selected entry must replace any stale
same-ID manifest record once rather than append a duplicate.

If a selected asset disappears or its metadata becomes invalid, stop at S1's
consistency check and repair the accepted manifest/runtime projection. Do not
silently substitute an unreviewed file. If a role has no compatible match,
retain the existing starter visual and record the structured unmatched slot in
tests or diagnostics; do not loosen role/style/animation filters.

If the new optional arcade presentation fields cause a validation or runtime
regression, remove only those optional references from newly built documents.
Old documents need no migration. The core shared player/collectible/hazard
selection can remain independently functional.

If parallel slices conflict, preserve both worktrees, stop the later conflicting
edit, merge the prerequisite slice into the integration branch, then rebase by
creating a fresh worktree or performing a normal non-destructive merge. Do not
use `git reset --hard`, force-push, or discard another worktree's changes.

If rights review remains pending at integration completion, keep the
public/commercial rollout blocked. Do not relabel license metadata, strip the
warning from product docs, or treat repository inclusion as rights approval.

## Artifacts and Notes

Implementation-start accepted factory baseline:

    batch-001: 13 accepted
    batch-002: 14 accepted
    batch-003: 37 accepted
    total:     64 accepted

    pixi-top-down-adventure-v1: 15
    pixi-overhead-arcade-v1:    49

    arcade-player-object: 6
    background:            6
    collectible:          12
    effect:                9
    hazard:               10
    npc:                   6
    player-character:      1
    prop:                  4
    tileset:               2
    ui-icon:               8

This 64-entry baseline covers accepted factory assets only. It does not include original
hand-authored bundled entries such as `hero-sprite`, `girl-avatar-sprite`,
forest props, message panels, or individual terrain tiles.

The current fixed arcade starter IDs to retire as universal defaults, while
keeping as fallbacks, are:

    catch/avoid:
      star-catcher-basket-01
      falling-star-01
      falling-rock-01

    dodge/collect:
      bubble-submarine-01
      star-seed-01
      rock-small-01

The selector should make batch counts irrelevant to callers. A future accepted
batch becomes eligible after the canonical projection regenerates and passes
the same consistency tests.

## Interfaces and Dependencies

Use the existing TypeScript/Vitest/Playwright stack. Do not add a dependency for
tokenization, hashing, random choice, schema validation, or filesystem
projection. The required normalization and stable hash are small pure
functions.

Continue to use:

- `SharedAssetCatalogEntry`, `SharedAssetCatalogRole`, and
  `SharedAssetStyleContract` from `lib/game-engine/assetCatalog.ts`;
- `findSharedAssetCatalogEntries`,
  `resolveSharedAssetCatalogEntry`, and
  `copySharedCatalogAssetToManifest` from `lib/game-engine/assets.ts`;
- `GameDocument`, `GameAsset`, `GameAssetSource`, and `GameSystem` from
  `lib/game-engine/types.ts`;
- the validated starter plan and bounded customizations from
  `lib/starter-prompts/types.ts`;
- domain-operation conversion in `lib/game-engine/domainOperations.ts` and
  atomic validated mutation in `lib/game-engine/operations.ts`;
- existing generated-image approval only as an explicit user-selected fallback.

Do not call OpenAI, Anthropic, Supabase, or an embedding service from the
selector. Do not add an asset database in this initiative. Keep the selector's
input/output independent of static storage so the future database resolver or
`SEMANTIC_ASSET_CACHE_EXEC_PLAN.md` can provide candidate entries without
changing starter/document application logic.

When the semantic cache plan is implemented later, amend its assumption that
all catalog entries are license-cleared. Its candidate source must first apply
the S1 usage-eligibility and style/role filters, then rank only those eligible
candidates semantically. Also remove its proposed child-facing "art
collection" explanation and catalog-offer presentation. A semantic match may
be previewed or applied as a normal proposed game customization, but its copy
must follow this plan's Custom Creation Contract and must not claim fresh image
generation.

Revision note (2026-07-23): created the initial ExecPlan after auditing the
post-batch-003 `origin/main`. The plan records that the catalog is already
populated, identifies fixed starter selection and narrow Chatty operations as
the main gaps, standardizes the batch projection, and separates immediate
deterministic reuse from later semantic matching and public/commercial rights
approval.

Revision note (2026-07-23): added the Child-facing Custom Creation Contract at
Tony's direction. The revision makes reuse provenance an internal-only detail,
requires prompt-grounded composition and same-pack variation, prohibits both
catalog-revealing copy and false fresh-image claims, adds focused unit/E2E copy
regressions, records the required future change to the semantic cache plan, and
adds a privacy-safe fixture coverage report to guide future asset-factory runs.

Revision note (2026-07-23): clarified that packs are cohesion metadata rather
than selection silos. Explicit character or object requests now search the full
accepted compatible catalog and outrank pack affinity, while whole-theme or
unspecified supporting visuals may still use one coherent pack.

Revision note (2026-07-23): recorded S1's local red/green evidence and the
decision to derive normalized pack-theme search terms during canonical runtime
projection so manual factory metadata can be removed without a search
regression.
