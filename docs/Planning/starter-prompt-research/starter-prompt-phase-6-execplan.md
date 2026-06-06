# Starter Prompt Phase 6: Asset Warehouse and Safe Customization Foundation

This ExecPlan is a living document. Keep `Progress`, `Surprises & Discoveries`,
`Decision Log`, and `Outcomes & Retrospective` current as work proceeds.

## Purpose

Phase 6 makes assets first-class enough for safe customization prompts. After
this phase, a child should be able to use Chatty to place approved visual assets
from a shared warehouse into a Pixi scene and make one bounded customization,
such as swapping the player avatar to a compatible catalog character.

This phase deliberately does not build a full dress-up closet, room editor,
style scoring system, unlock economy, saved looks, public sharing flow, or broad
generated-everything workflow. It establishes the catalog, provenance, and
operation boundaries that those later features will depend on.

## Current Status

Implementation status: All Phase 6 slices are merged into the Phase 6
integration branch. Final PR #189 from `feat/starter-prompt-phase-6` to `main`
is open and must be reviewed, then left unmerged for Tony.

## Progress

- [x] 2026-06-02 23:01 America/New_York: Read the required workflow docs:
  `AGENTS.md`, `Todo.md`, `docs/development/tdd-rules.md`,
  `docs/development/workflow.md`, and `docs/development/PLANS.md`.
- [x] 2026-06-02 23:01 America/New_York: Refreshed local repository context
  from `origin/main`; main includes `docs: add asset factory workflow`.
- [x] 2026-06-02 23:01 America/New_York: Created docs branch
  `docs/starter-prompt-phase-6-execplan` from `origin/main`.
- [x] 2026-06-02 23:01 America/New_York: Inspected Phase 6 planning docs,
  asset factory docs, current Pixi asset catalog code, Chatty image preview
  code, and starter prompt capability/template code.
- [x] 2026-06-02 23:01 America/New_York: Added this initial Phase 6 ExecPlan.
- [x] 2026-06-02 23:11 America/New_York: Tony accepted the ExecPlan in chat and
  asked to start implementation.
- [x] 2026-06-02 23:11 America/New_York: Created integration branch
  `feat/starter-prompt-phase-6`.
- [x] 2026-06-02 23:14 America/New_York: Wrote S1 red unit test
  `lib/game-engine/assetCatalog.test.ts` for the shared asset catalog contract.
- [x] 2026-06-02 23:14 America/New_York: Red output matched the expected
  missing-code path: Vitest could not import `./assetCatalog`.
- [x] 2026-06-02 23:17 America/New_York: Implemented S1 catalog contract
  validation and bundled catalog compatibility metadata.
- [x] 2026-06-02 23:17 America/New_York: Green output for
  `npm test -- lib/game-engine/assetCatalog.test.ts`: 1 file passed, 2 tests
  passed.
- [x] 2026-06-02 23:17 America/New_York: Regression output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 7 tests passed.
- [x] 2026-06-02 23:25 America/New_York: Local Codex review found one P3 issue:
  the validator did not reject duplicate catalog entry IDs.
- [x] 2026-06-02 23:26 America/New_York: Wrote review follow-up red test
  `reports duplicate catalog entry ids`; it failed because validation returned
  no `duplicate_entry_id` issue.
- [x] 2026-06-02 23:26 America/New_York: Implemented duplicate entry ID
  validation. Green output for `npm test -- lib/game-engine/assetCatalog.test.ts`:
  1 file passed, 3 tests passed.
- [x] 2026-06-02 23:26 America/New_York: Regression output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 7 tests passed.
- [x] 2026-06-02 23:27 America/New_York: Full verification output for
  `npm test`: 58 files passed, 452 tests passed.
- [x] 2026-06-02 23:28 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed.
- [x] 2026-06-02 23:33 America/New_York: Opened PR #182 from
  `feat/asset-catalog-contract` to `feat/starter-prompt-phase-6`.
- [x] 2026-06-02 23:35 America/New_York: GitHub Codex review found one P2
  issue: the animation contract used runtime animation names instead of the
  asset factory `framesPerAnimation` shape.
- [x] 2026-06-02 23:35 America/New_York: Wrote PR-review follow-up red
  assertion for `framesPerAnimation`; it failed because entries still exposed
  `animations`.
- [x] 2026-06-02 23:36 America/New_York: Implemented asset-factory-shaped
  animation contracts with `framesPerAnimation` and future arcade profile
  support. Green output for `npm test -- lib/game-engine/assetCatalog.test.ts`:
  1 file passed, 3 tests passed.
- [x] 2026-06-02 23:36 America/New_York: Regression output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 7 tests passed.
- [x] 2026-06-02 23:38 America/New_York: Full verification output for rerun
  `npm test`: 58 files passed, 452 tests passed. A prior full run had one
  unrelated Chatty DB timeout and was rerun successfully.
- [x] 2026-06-02 23:39 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed after the PR-review
  follow-up.
- [x] 2026-06-02 23:41 America/New_York: Second local Codex review found one
  P3 issue: `framesPerAnimation` accepted extra keys not listed in `states`.
- [x] 2026-06-02 23:42 America/New_York: Wrote review follow-up red test
  `reports frame counts for unknown animation states`; it failed because
  validation returned no `unknown_state_frame_count` issue.
- [x] 2026-06-02 23:42 America/New_York: Implemented unknown-state frame-count
  validation. Green output for `npm test -- lib/game-engine/assetCatalog.test.ts`:
  1 file passed, 4 tests passed.
- [x] 2026-06-02 23:42 America/New_York: Regression output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 7 tests passed.
- [x] 2026-06-02 23:43 America/New_York: Full verification output for
  `npm test`: 58 files passed, 453 tests passed.
- [x] 2026-06-02 23:44 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed after the
  unknown-state validator fix.
- [x] 2026-06-02 23:50 America/New_York: GitHub Codex review found one P2
  issue on the follow-up commit: accepted factory manifests use `assetId` and
  singular `role`, while the runtime shared catalog shape uses `id`, `assetIds`,
  and `roles`.
- [x] 2026-06-02 23:52 America/New_York: Wrote PR-review follow-up red test
  `adapts accepted factory manifest entries into shared catalog entries`; it
  failed because `adaptFactoryAssetCatalogEntry` was not implemented.
- [x] 2026-06-02 23:53 America/New_York: Implemented factory-manifest adapter.
  Green output for `npm test -- lib/game-engine/assetCatalog.test.ts`: 1 file
  passed, 5 tests passed.
- [x] 2026-06-02 23:53 America/New_York: Regression output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 7 tests passed.
- [x] 2026-06-02 23:53 America/New_York: Full verification output for
  `npm test`: 58 files passed, 454 tests passed.
- [x] 2026-06-02 23:54 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed after the factory
  adapter fix.
- [x] 2026-06-02 23:56 America/New_York: Local Codex review found one P2 issue:
  the factory adapter adapted non-accepted statuses and dropped the lifecycle
  status.
- [x] 2026-06-02 23:57 America/New_York: Wrote review follow-up red test
  `rejects factory manifest entries that are not accepted`; it failed because
  the adapter did not throw for `needs-retry`.
- [x] 2026-06-02 23:57 America/New_York: Implemented accepted-status adapter
  guard. Green output for `npm test -- lib/game-engine/assetCatalog.test.ts`:
  1 file passed, 6 tests passed.
- [x] 2026-06-02 23:57 America/New_York: Regression output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 7 tests passed.
- [x] 2026-06-02 23:57 America/New_York: Full verification output for
  `npm test`: 58 files passed, 455 tests passed.
- [x] 2026-06-02 23:58 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed after the accepted
  status adapter guard.
- [x] 2026-06-03 00:04 America/New_York: GitHub Codex reviewer gave a `+1`
  reaction after the latest S1 push. The older inline comments had been fixed
  and answered.
- [x] 2026-06-03 00:06 America/New_York: Squash-merged PR #182 into
  `feat/starter-prompt-phase-6` with commit `c351d64`.
- [x] 2026-06-03 00:08 America/New_York: Wrote S2 red unit test
  `copies a matching shared warehouse asset into the document manifest once`.
- [x] 2026-06-03 00:08 America/New_York: Red output matched the expected
  missing-code path: `findSharedAssetCatalogEntries` was not implemented.
- [x] 2026-06-03 00:09 America/New_York: Implemented shared catalog query and
  matching manifest-copy helpers over the current static bundled catalog.
- [x] 2026-06-03 00:09 America/New_York: Green output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 8 tests passed.
- [x] 2026-06-03 00:09 America/New_York: Regression output for
  `npm test -- lib/game-engine/assetCatalog.test.ts`: 1 file passed, 6 tests
  passed.
- [x] 2026-06-03 00:10 America/New_York: Full verification output for rerun
  `npm test`: 58 files passed, 456 tests passed. A prior full run had one
  unrelated RLS seed failure and was rerun successfully.
- [x] 2026-06-03 00:10 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed for S2.
- [x] 2026-06-03 00:13 America/New_York: Local Codex review found one P3 issue:
  the warehouse-facing shared query leaked the legacy bundled-only `style`
  field.
- [x] 2026-06-03 00:14 America/New_York: Wrote review follow-up red assertion
  that shared query results do not expose `style`; it failed because `style`
  was present.
- [x] 2026-06-03 00:14 America/New_York: Fixed shared catalog cloning to return
  only shared catalog fields. Green output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 8 tests passed.
- [x] 2026-06-03 00:14 America/New_York: Regression output for
  `npm test -- lib/game-engine/assetCatalog.test.ts`: 1 file passed, 6 tests
  passed.
- [x] 2026-06-03 00:14 America/New_York: Full verification output for
  `npm test`: 58 files passed, 456 tests passed.
- [x] 2026-06-03 00:15 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed after the shared
  field-leak fix.
- [x] 2026-06-03 00:18 America/New_York: Opened PR #183 from
  `feat/shared-warehouse-query` to `feat/starter-prompt-phase-6`.
- [x] 2026-06-03 00:19 America/New_York: GitHub Codex reviewer gave a `+1`
  reaction after the latest S2 push. There were no inline comments.
- [x] 2026-06-03 00:20 America/New_York: Squash-merged PR #183 into
  `feat/starter-prompt-phase-6` with commit `29fddb8`.
- [x] 2026-06-03 00:22 America/New_York: Wrote S3 red unit tests for rejecting
  private `image-previews` asset URLs and preserving safe project-local source
  metadata.
- [x] 2026-06-03 00:22 America/New_York: Red output matched the expected
  missing behavior: private preview URLs were accepted and source metadata was
  dropped.
- [x] 2026-06-03 00:23 America/New_York: Implemented optional asset source
  metadata normalization and private preview URL rejection.
- [x] 2026-06-03 00:23 America/New_York: Green output for
  `npm test -- lib/game-engine/document.test.ts`: 1 file passed, 35 tests
  passed.
- [x] 2026-06-03 00:24 America/New_York: Related regression output for
  `npm test -- lib/game-engine/document.test.ts lib/chatty/imagePreview.test.ts`:
  2 files passed, 54 tests passed.
- [x] 2026-06-03 00:24 America/New_York: Related regression output for
  `npm test -- lib/game-engine/defaultDocument.test.ts lib/game-engine/assets.test.ts`:
  2 files passed, 11 tests passed.
- [x] 2026-06-03 00:25 America/New_York: Full verification output for
  `npm test`: 58 files passed, 458 tests passed.
- [x] 2026-06-03 00:25 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed for S3.
- [x] 2026-06-03 00:30 America/New_York: Local Codex review found that the
  first S3 guard rejected private previews in `asset.src`, but not in
  `animations[].frames[]`.
- [x] 2026-06-03 00:31 America/New_York: Review follow-up red output for
  `npm test -- lib/game-engine/document.test.ts`: the new animation-frame test
  failed because the private preview frame URL was accepted.
- [x] 2026-06-03 00:31 America/New_York: Added private preview rejection for
  normalized animation frame URLs.
- [x] 2026-06-03 00:31 America/New_York: Review follow-up green output for
  `npm test -- lib/game-engine/document.test.ts`: 1 file passed, 36 tests
  passed.
- [x] 2026-06-03 00:31 America/New_York: Related regression output after the
  review follow-up for
  `npm test -- lib/game-engine/document.test.ts lib/chatty/imagePreview.test.ts`:
  2 files passed, 55 tests passed.
- [x] 2026-06-03 00:31 America/New_York: Related regression output after the
  review follow-up for
  `npm test -- lib/game-engine/defaultDocument.test.ts lib/game-engine/assets.test.ts`:
  2 files passed, 11 tests passed.
- [x] 2026-06-03 00:32 America/New_York: Full verification output after the
  review follow-up for `npm test`: 58 files passed, 459 tests passed.
- [x] 2026-06-03 00:33 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed after the S3 review
  follow-up.
- [x] 2026-06-03 00:35 America/New_York: Opened PR #184 from
  `feat/document-asset-provenance` to `feat/starter-prompt-phase-6`.
- [x] 2026-06-06 08:40 America/New_York: GitHub Codex review on PR #184 found
  that percent-encoded private `image-previews` bucket paths could bypass the
  raw URL substring check.
- [x] 2026-06-06 08:41 America/New_York: GitHub review follow-up red output for
  `npm test -- lib/game-engine/document.test.ts`: the encoded private preview
  URL test failed because the document normalized successfully.
- [x] 2026-06-06 08:42 America/New_York: Updated private preview detection to
  parse and decode URL/path candidates before matching the private bucket.
- [x] 2026-06-06 08:42 America/New_York: GitHub review follow-up green output
  for `npm test -- lib/game-engine/document.test.ts`: 1 file passed, 37 tests
  passed.
- [x] 2026-06-06 08:45 America/New_York: After starting Docker Desktop and
  confirming local Supabase status, related regression output for
  `npm test -- lib/game-engine/document.test.ts lib/chatty/imagePreview.test.ts`:
  2 files passed, 56 tests passed.
- [x] 2026-06-06 08:42 America/New_York: Related regression output for
  `npm test -- lib/game-engine/defaultDocument.test.ts lib/game-engine/assets.test.ts`:
  2 files passed, 11 tests passed.
- [x] 2026-06-06 08:45 America/New_York: Full verification output after the
  GitHub review follow-up for `npm test`: 58 files passed, 460 tests passed.
- [x] 2026-06-06 08:45 America/New_York: `npm run lint` and
  `npx tsc --noEmit` passed after the GitHub review follow-up.
- [x] 2026-06-06 08:52 America/New_York: Replied to and resolved the GitHub
  review thread on PR #184 after pushing the encoded URL fix.
- [x] 2026-06-06 08:53 America/New_York: GitHub Codex reviewer gave a `+1`
  reaction after the latest S3 push. There were no unresolved review threads.
- [x] 2026-06-06 08:56 America/New_York: Squash-merged PR #184 into
  `feat/starter-prompt-phase-6` with commit `641b539`.
- [x] 2026-06-06 09:15 America/New_York: Wrote S4 red unit test
  `stores accepted Pixi previews with safe project-local asset metadata`.
- [x] 2026-06-06 09:15 America/New_York: Red output matched the expected
  missing behavior: the accepted generated Pixi asset had no `source`
  metadata.
- [x] 2026-06-06 09:18 America/New_York: Implemented signed preview
  `assetKind` metadata, project-local Pixi prop source metadata, and document
  source role normalization.
- [x] 2026-06-06 09:18 America/New_York: Green output for
  `npm test -- lib/chatty/imagePreview.test.ts -t "stores accepted Pixi previews with safe project-local asset metadata"`:
  1 file passed, 1 test passed with 19 skipped.
- [x] 2026-06-06 09:19 America/New_York: Regression output for
  `npm test -- lib/chatty/imagePreview.test.ts`: 1 file passed, 20 tests
  passed.
- [x] 2026-06-06 09:19 America/New_York: Regression output for
  `npm test -- lib/game-engine/document.test.ts`: 1 file passed, 37 tests
  passed.
- [x] 2026-06-06 09:20 America/New_York: Targeted E2E output for
  `npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts`: 1 test
  passed.
- [x] 2026-06-06 09:21 America/New_York: First full `npm test` run had one
  Supabase-backed `saveDocument.test.ts` upstream response error while 57 files
  passed; the suite was rerun.
- [x] 2026-06-06 09:23 America/New_York: Full verification output for rerun
  `npm test`: 58 files passed, 461 tests passed.
- [x] 2026-06-06 09:23 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed for S4.
- [x] 2026-06-06 09:25 America/New_York: Local Codex review returned no
  findings for the S4 diff.
- [x] 2026-06-06 09:28 America/New_York: Opened PR #185 from
  `feat/typed-generated-asset-approval` to `feat/starter-prompt-phase-6`.
- [x] 2026-06-06 09:34 America/New_York: GitHub Codex reviewer gave a `+1`
  reaction after the latest S4 push. There were no review threads.
- [x] 2026-06-06 09:37 America/New_York: Squash-merged PR #185 into
  `feat/starter-prompt-phase-6` with commit `8fb3610`.
- [x] 2026-06-06 09:43 America/New_York: Wrote S5 red unit test
  `places a shared catalog decoration in a safe open location`.
- [x] 2026-06-06 09:43 America/New_York: Red output matched the expected
  missing behavior: the domain converter returned `ok: false` for the
  unsupported `add-shared-catalog-decoration` operation.
- [x] 2026-06-06 09:49 America/New_York: Implemented shared catalog prop
  selection, manifest copy with shared-warehouse source metadata, and bounded
  decoration placement operations.
- [x] 2026-06-06 09:49 America/New_York: Green output for
  `npm test -- lib/game-engine/domainOperations.test.ts -t "places a shared catalog decoration in a safe open location"`:
  1 file passed, 1 test passed with 29 skipped.
- [x] 2026-06-06 09:50 America/New_York: Regression output for
  `npm test -- lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts`:
  2 files passed, 55 tests passed.
- [x] 2026-06-06 09:50 America/New_York: Regression output for
  `npm test -- lib/game-engine/assets.test.ts lib/game-engine/document.test.ts`:
  2 files passed, 45 tests passed.
- [x] 2026-06-06 09:51 America/New_York: Wrote S5 Chatty red unit test
  `maps a catalog decoration request to a bounded Pixi domain operation`.
- [x] 2026-06-06 09:51 America/New_York: Chatty red output matched the expected
  missing behavior: fake Chatty returned the friendly decline for the catalog
  decoration prompt.
- [x] 2026-06-06 09:52 America/New_York: Implemented Pixi Chatty schema,
  system prompt guidance, fake prompt mapping, and reply text for shared
  catalog decoration placement.
- [x] 2026-06-06 09:52 America/New_York: Green output for
  `npm test -- lib/chatty/pixiAnthropic.test.ts -t "maps a catalog decoration request"`:
  1 file passed, 1 test passed with 21 skipped.
- [x] 2026-06-06 09:52 America/New_York: Regression output for
  `npm test -- lib/chatty/pixiAnthropic.test.ts`: 1 file passed, 22 tests
  passed.
- [x] 2026-06-06 09:54 America/New_York: Targeted E2E output for
  `npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts -g "Chatty places a shared catalog decoration"`:
  1 test passed.
- [x] 2026-06-06 09:56 America/New_York: Typecheck found that
  `lib/game-engine/logging.ts` needed safe summaries for the new operation
  types; added those summaries.
- [x] 2026-06-06 09:56 America/New_York: Regression output for
  `npm test -- lib/game-engine/logging.test.ts`: 1 file passed, 2 tests
  passed.
- [x] 2026-06-06 09:57 America/New_York: Full verification output after the
  logging summary fix for `npm test`: 58 files passed, 463 tests passed.
- [x] 2026-06-06 09:57 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed for S5.
- [x] 2026-06-06 09:59 America/New_York: Updated
  `docs/product/working-features.md` for the user-visible S5 Chatty catalog
  decoration placement behavior.
- [x] 2026-06-06 10:08 America/New_York: Local Codex review found two S5
  issues: shared catalog copy stamped provenance on stale same-ID manifest
  assets, and the Pixi tool schema allowed catalog decoration calls without
  tags or aliases.
- [x] 2026-06-06 10:09 America/New_York: Review follow-up red output for
  `npm test -- lib/game-engine/assets.test.ts -t "replaces stale manifest assets"`:
  the stale manifest asset kept its tampered `src` and animation frames.
- [x] 2026-06-06 10:10 America/New_York: Replaced same-ID manifest entries with
  trusted shared catalog assets before stamping shared-warehouse provenance.
- [x] 2026-06-06 10:10 America/New_York: Review follow-up green output for
  `npm test -- lib/game-engine/assets.test.ts -t "replaces stale manifest assets"`:
  1 file passed, 1 test passed with 8 skipped.
- [x] 2026-06-06 10:10 America/New_York: Review follow-up red output for
  `npm test -- lib/chatty/pixiAnthropic.test.ts -t "requires a tag or alias"`:
  the tool schema accepted an `add-shared-catalog-decoration` call with neither
  tags nor aliases.
- [x] 2026-06-06 10:11 America/New_York: Added `anyOf` schema coverage so the
  catalog decoration tool call must include `tags` or `aliases`.
- [x] 2026-06-06 10:11 America/New_York: Review follow-up green output for
  `npm test -- lib/chatty/pixiAnthropic.test.ts -t "requires a tag or alias"`:
  1 file passed, 1 test passed with 22 skipped.
- [x] 2026-06-06 10:11 America/New_York: Related regression output after the
  review follow-ups for
  `npm test -- lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts`:
  2 files passed, 55 tests passed.
- [x] 2026-06-06 10:11 America/New_York: Related regression output after the
  review follow-ups for
  `npm test -- lib/game-engine/assets.test.ts lib/game-engine/document.test.ts`:
  2 files passed, 46 tests passed.
- [x] 2026-06-06 10:11 America/New_York: Related regression output after the
  review follow-ups for `npm test -- lib/chatty/pixiAnthropic.test.ts`: 1 file
  passed, 23 tests passed.
- [x] 2026-06-06 10:11 America/New_York: Related regression output after the
  review follow-ups for `npm test -- lib/game-engine/logging.test.ts`: 1 file
  passed, 2 tests passed.
- [x] 2026-06-06 10:12 America/New_York: Full verification output after the
  review follow-ups for `npm test`: 58 files passed, 465 tests passed.
- [x] 2026-06-06 10:13 America/New_York: Targeted E2E output after the review
  follow-ups for
  `npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts -g "Chatty places a shared catalog decoration"`:
  1 test passed.
- [x] 2026-06-06 10:14 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed after fixing the Ajv
  import order from the review-follow-up test.
- [x] 2026-06-06 10:17 America/New_York: Second local Codex review returned no
  findings for the updated S5 diff.
- [x] 2026-06-06 10:20 America/New_York: Opened PR #186 from
  `feat/catalog-decoration-placement` to `feat/starter-prompt-phase-6`.
- [x] 2026-06-06 10:28 America/New_York: GitHub Codex reviewer gave a `+1`
  reaction after the latest S5 push. There were no review threads.
- [x] 2026-06-06 10:32 America/New_York: Squash-merged PR #186 into
  `feat/starter-prompt-phase-6` with commit `a9947dd`.
- [x] 2026-06-06 10:39 America/New_York: Wrote S6 red unit test
  `changes the player visual only when the catalog asset is a compatible player character`.
- [x] 2026-06-06 10:39 America/New_York: Red output matched the expected
  missing behavior: the domain converter returned `ok: false` for
  `change-player-avatar-from-catalog` where the test expected a bounded player
  avatar swap.
- [x] 2026-06-06 10:43 America/New_York: Implemented the bounded player avatar
  catalog domain operation. The operation queries only
  `player-character` entries with `pixi-top-down-adventure-v1`, requires a
  single adventure-character asset compatible with the current player
  animation, copies the shared catalog asset into the manifest, and emits the
  existing `changeEntityAsset` document operation for the player.
- [x] 2026-06-06 10:43 America/New_York: Green output for
  `npm test -- lib/game-engine/domainOperations.test.ts -t "changes the player visual only when the catalog asset is a compatible player character"`:
  1 file passed, 1 test passed with 30 skipped.
- [x] 2026-06-06 10:44 America/New_York: Wrote S6 Chatty red unit tests
  `maps a player avatar catalog request to a bounded Pixi domain operation`
  and `requires a tag or alias for player avatar catalog tool calls`.
- [x] 2026-06-06 10:44 America/New_York: Chatty red output matched the
  expected missing behavior: fake Chatty returned the friendly decline for the
  player avatar prompt, and the tool schema rejected valid
  `change-player-avatar-from-catalog` payloads.
- [x] 2026-06-06 10:46 America/New_York: Implemented Pixi Chatty schema,
  system prompt guidance, fake prompt mapping, and reply text for the compatible
  player avatar swap.
- [x] 2026-06-06 10:46 America/New_York: Green output for
  `npm test -- lib/chatty/pixiAnthropic.test.ts -t "maps a player avatar catalog request"`:
  1 file passed, 1 test passed with 24 skipped.
- [x] 2026-06-06 10:46 America/New_York: Green output for
  `npm test -- lib/chatty/pixiAnthropic.test.ts -t "requires a tag or alias for player avatar catalog tool calls"`:
  1 file passed, 1 test passed with 24 skipped.
- [x] 2026-06-06 10:49 America/New_York: Related regression output for
  `npm test -- lib/game-engine/domainOperations.test.ts`: 1 file passed, 31
  tests passed.
- [x] 2026-06-06 10:49 America/New_York: Related regression output for
  `npm test -- lib/game-engine/operations.test.ts`: 1 file passed, 25 tests
  passed.
- [x] 2026-06-06 10:49 America/New_York: Related regression output for
  `npm test -- lib/game-engine/assets.test.ts`: 1 file passed, 9 tests passed.
- [x] 2026-06-06 10:49 America/New_York: Related regression output for
  `npm test -- lib/chatty/pixiAnthropic.test.ts`: 1 file passed, 25 tests
  passed.
- [x] 2026-06-06 10:51 America/New_York: Targeted E2E first run caught a test
  fixture mismatch: story starter documents use `helper-npc`, while the default
  document uses `guide-npc`. The implementation had already changed only the
  player visual.
- [x] 2026-06-06 10:52 America/New_York: Targeted E2E output after fixing the
  assertion for
  `npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts -g "Chatty swaps the player avatar"`:
  1 test passed.
- [x] 2026-06-06 10:52 America/New_York: Updated
  `docs/product/working-features.md` for the user-visible S6 Chatty player
  avatar swap behavior.
- [x] 2026-06-06 10:53 America/New_York: Full verification output for
  `npm test`: 58 files passed, 468 tests passed.
- [x] 2026-06-06 10:54 America/New_York: `npx tsc --noEmit` and
  `git diff HEAD --check` passed for S6.
- [x] 2026-06-06 10:54 America/New_York: `npm run lint` initially caught a
  relative import-order issue in `lib/game-engine/domainOperations.ts`; moved
  the `./assetCatalog` type import before `./assets`.
- [x] 2026-06-06 10:54 America/New_York: `npm run lint` and
  `git diff HEAD --check` passed after the import-order fix.
- [x] 2026-06-06 11:06 America/New_York: Local Codex review returned no
  findings for the S6 diff. Residual risk: the reviewer did not rerun
  verification commands and noted that broader partial-rig animation
  compatibility should remain a later slice if the catalog starts accepting
  partial player-character rigs.
- [x] 2026-06-06 11:08 America/New_York: Post-review verification passed.
  `npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts -g "Chatty swaps the player avatar"`:
  1 test passed. `npx tsc --noEmit` and `git diff HEAD --check` passed.
  `npm test` initially hit a transient existing admin session test timeout, and
  `npm run lint` initially raced with Playwright `test-results` cleanup because
  they were run in parallel; sequential reruns passed with `npm test`: 58 files
  passed, 468 tests passed, and `npm run lint`: passed.
- [x] 2026-06-06 11:11 America/New_York: Opened PR #187 from
  `feat/player-avatar-catalog-swap` to `feat/starter-prompt-phase-6`.
- [x] 2026-06-06 11:13 America/New_York: GitHub Codex reviewer gave a `+1`
  reaction after the latest S6 push. There were no review threads.
- [x] 2026-06-06 11:14 America/New_York: Squash-merged PR #187 into
  `feat/starter-prompt-phase-6` with commit `7ca0f52`.
- [x] 2026-06-06 11:19 America/New_York: Wrote S7 red unit test
  `creates a bounded customization starter game from a decorate prompt`.
- [x] 2026-06-06 11:19 America/New_York: Red output matched the expected
  missing behavior: the deterministic starter prompt outcome was
  `needs_new_prompt` where the test expected `create`.
- [x] 2026-06-06 11:22 America/New_York: Implemented a narrow supported
  customization starter path with the available `pixi-customization-room`
  template, supported-now `safe-customization-asset-swaps` capability, a
  deterministic prompt recognizer, and a prompt-built Pixi document containing
  one shared catalog girl avatar and one shared catalog mushroom decoration.
- [x] 2026-06-06 11:22 America/New_York: Green output for
  `npm test -- lib/starter-prompts/starterGeneration.test.ts -t "creates a bounded customization starter game from a decorate prompt"`:
  1 file passed, 1 test passed with 24 skipped.
- [x] 2026-06-06 11:26 America/New_York: Related regression output for
  `npm test -- lib/starter-prompts/starterGeneration.test.ts`: 1 file passed,
  25 tests passed.
- [x] 2026-06-06 11:26 America/New_York: Related contract/catalog output for
  `npm test -- lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/plannerContract.test.ts lib/starter-prompts/fixtures.test.ts`:
  4 files passed, 43 tests passed.
- [x] 2026-06-06 11:26 America/New_York: Targeted E2E output for
  `npx playwright test tests/e2e/new-game.spec.ts -g "bounded Pixi customization starter"`:
  1 test passed.
- [x] 2026-06-06 11:27 America/New_York: Full verification output for
  `npm test`: 58 files passed, 469 tests passed.
- [x] 2026-06-06 11:27 America/New_York: `npm run lint`,
  `npx tsc --noEmit`, and `git diff HEAD --check` passed for S7.
- [x] 2026-06-06 11:38 America/New_York: Local Codex review found that the
  narrow customization recognizer also accepted deferred customization scope
  such as public sharing, saved looks, unlock progression, manual placement,
  style scoring, body customization, photo/room-scan inputs, and online posting.
- [x] 2026-06-06 11:56 America/New_York: Wrote review follow-up red coverage in
  `keeps broad customization requests out of the bounded starter path`; the
  failing output showed broad customization prompts still returned `create`
  instead of `needs_new_prompt`.
- [x] 2026-06-06 11:57 America/New_York: Added the unsupported customization
  scope guard before returning the deterministic customization seed, and updated
  `working-features.md` to name the deferred customization cases.
- [x] 2026-06-06 11:58 America/New_York: Latest S7 verification passed.
  `npm test -- lib/starter-prompts/starterGeneration.test.ts`: 1 file passed,
  26 tests passed. Related contract/catalog tests: 4 files passed, 43 tests
  passed. Targeted E2E: 1 test passed. Full `npm test`: 58 files passed, 470
  tests passed. `npm run lint` passed. `npx tsc --noEmit` initially failed on a
  stale ignored `.next/dev/types/validator.ts` artifact; removing that generated
  file and rerunning made typecheck pass. `git diff HEAD --check` passed before
  and after the final documentation evidence update.
- [x] 2026-06-06 12:08 America/New_York: A follow-up local review found that a
  deny-list recognizer could still accept unlisted social/editor clauses such as
  "shareable" or "room editor controls." Added red coverage for those examples;
  the focused guard test failed because "make it shareable" still returned
  `create`.
- [x] 2026-06-06 12:09 America/New_York: Replaced the customization recognizer
  with an explicit bounded allow-list shape. Focused customization create and
  guard tests passed, `npm test -- lib/starter-prompts/starterGeneration.test.ts`
  passed with 26 tests, related contract/catalog tests passed with 43 tests, and
  the targeted New Game Playwright customization test passed.
- [x] 2026-06-06 12:17 America/New_York: Final local Codex review for S7
  returned no findings.
- [x] 2026-06-06 12:18 America/New_York: Opened PR #188 from
  `feat/customization-starter-path` to `feat/starter-prompt-phase-6`.
- [x] 2026-06-06 12:21 America/New_York: GitHub Codex reviewer gave a `+1`
  reaction after the latest S7 push. There were no review threads.
- [x] 2026-06-06 12:22 America/New_York: Squash-merged PR #188 into
  `feat/starter-prompt-phase-6` with commit `306e681`.
- [x] 2026-06-06 12:25 America/New_York: Final integration-branch local
  verification passed before opening the PR to `main`: `npm test` passed with 58
  files and 470 tests, `npm run lint` passed, `npx tsc --noEmit` passed, and
  `git diff HEAD --check` passed.
- [x] 2026-06-06 12:26 America/New_York: Opened final integration PR #189 from
  `feat/starter-prompt-phase-6` to `main`; it must be left unmerged for Tony's
  final review.
- [x] 2026-06-06 14:01 America/New_York: GitHub Codex review on PR #189 found
  that `copyMatchingSharedCatalogAssetToManifest` delegated to the bundled copy
  helper, so query-matched shared catalog assets could lose `shared-warehouse`
  provenance and keep stale same-id manifest data.
- [x] 2026-06-06 14:02 America/New_York: Wrote review follow-up red coverage in
  `copies a matching shared warehouse asset into the document manifest once`;
  the focused test failed because the tampered tree asset stayed in the manifest
  and shared provenance was missing. Changed the query-matched copy helper to
  delegate to `copySharedCatalogAssetToManifest`.
- [x] 2026-06-06 14:03 America/New_York: PR #189 review follow-up verification
  passed: focused assets test passed, related asset/domain/document tests passed
  with 77 tests, related Pixi Anthropic tests passed with 25 tests, full
  `npm test` passed with 58 files and 470 tests, `npm run lint` passed, and
  `npx tsc --noEmit` passed.

## Context

The recommended architecture lists Phase 6 as "Asset and customization
foundation." It calls for a curated asset catalog with tags, anchors,
suitability, dimensions, and compatibility metadata; expanded generated-image
approval for decorations, items, NPCs, and backgrounds; and eventual support for
layered sprites, palettes, cosmetic slots, and saved looks.

The customization-style category plan is broader than this first implementation
phase. It includes room decoration, avatar styling, cosmetics, vehicles,
scoring, unlocks, editor controls, and generated assets. Phase 6 should not try
to deliver that full category surface in one pass. The first useful vertical is
catalog-backed placement plus a compatible avatar swap.

The asset factory docs are now merged into `main`. They define the shared asset
warehouse contract, license metadata, quality gates, and the distinction between
system-authored warehouse assets and project-local generated assets. The current
license file allows internal prototype, planning, fixture, and non-commercial
demo use after QA and complete metadata. Public or commercial launch still
requires final approved rights terms recorded in
`docs/Planning/asset-factory/imagine-gen-license.md`.

Current Pixi documents have an `assets` manifest and visual entities can point
at asset ids. The bundled catalog lives in `lib/game-engine/assets.ts`, but its
metadata is lighter than the asset factory contract. Current Chatty generated
image approval promotes a private preview into public project assets and places
a generic decoration. It does not yet store a typed role, provenance, catalog
compatibility metadata, or warehouse/project-local distinction on the document
asset.

## Definitions

- Shared warehouse asset: a reviewed, system-authored or licensed asset with
  complete metadata that is safe for reuse across projects.
- Project-local generated asset: a child or session generated asset accepted
  into one project. It is not promoted into the shared warehouse by default.
- Style contract: a rendering compatibility label such as
  `pixi-top-down-adventure-v1` that lets code match assets to games safely.
- Role: a catalog classification such as `player-character`, `npc`, `prop`,
  `item`, `background`, or `ui-panel`.
- Document asset manifest: the `GameDocument.assets` list used by scenes and
  entities to reference image assets.
- Domain operation: a structured Pixi document edit that can be validated,
  applied, and tested without relying on free-form text mutation.

## Decision Log

- Decision: Use the asset factory catalog schema as the upstream shared
  warehouse contract.
  Rationale: Avoids a second asset schema and keeps future factory output
  compatible with runtime selection.

- Decision: Treat generated warehouse assets as allowed for internal prototype
  integration after QA and complete metadata.
  Rationale: Tony moved the previous license blocker for prelaunch work, while
  public and commercial release remain gated by the license file.

- Decision: Keep child/project generated assets separate from shared warehouse
  assets.
  Rationale: Project-local generation has different consent, review,
  provenance, and reuse expectations.

- Decision: Keep Phase 6 narrow: catalog-backed decoration placement and one
  compatible avatar swap path.
  Rationale: This delivers visible customization value while avoiding a broad
  layered sprite, closet, saved look, unlock, or room editor project.

- Decision: Execute implementation serially on a named integration branch.
  Rationale: The early slices touch shared schema, catalog, document, and Chatty
  code that would be high-conflict if split across parallel branches.

- Decision: Expose factory-compatible `packId` and `styleContract` through the
  bundled catalog compatibility layer instead of rewriting every internal
  bundled catalog entry in S1.
  Rationale: The existing `style` field still supports current runtime behavior,
  while public catalog callers can now validate against the asset factory
  contract.

- Decision: Treat duplicate catalog entry IDs as a catalog-level validation
  issue.
  Rationale: Later query and placement slices resolve catalog entries by ID, so
  duplicate IDs would make behavior order-dependent.

- Decision: Model shared catalog animation contracts with the asset factory
  `framesPerAnimation` fields instead of a derived runtime animation-name list.
  Rationale: Future accepted factory manifests should validate without a schema
  rewrite before they are adapted into runtime animation frame URLs.

- Decision: Require every `framesPerAnimation` key to match a declared
  animation state.
  Rationale: Extra frame-count keys would create unvalidated animation metadata
  for future factory manifest ingestion and runtime adapters.

- Decision: Add an adapter from accepted factory manifest entries to the runtime
  shared catalog entry shape.
  Rationale: Factory files use `assetId` and singular `role`, while current
  runtime catalog callers use `id`, `assetIds`, and `roles`; S2 should be able
  to ingest accepted manifests without rewriting their schema.

- Decision: The factory-manifest adapter only adapts entries with
  `status: "accepted"`.
  Rationale: Planned, rejected, blocked, or retry-needed assets must not become
  queryable or placeable shared catalog entries.

- Decision: Implement S2 shared catalog query and copy as a thin warehouse-facing
  layer over the current static bundled catalog.
  Rationale: The asset factory docs identify `lib/game-engine/assets.ts` as the
  static catalog source until a registry exists, and S2 should not treat fixture
  batch files as live art.

- Decision: Do not expose legacy bundled-only fields from shared catalog query
  results.
  Rationale: Warehouse-facing callers should use asset factory fields such as
  `styleContract`, not the older bundled `style` compatibility field.

- Decision: Keep asset source metadata optional for existing documents, but
  require project-generated source metadata to record `storageBucket:
  "game-assets"` when present.
  Rationale: Existing documents must continue loading, while accepted
  project-local generated assets should not be confused with private preview
  storage.

- Decision: Record only safe preview classification in S4 tokens and documents.
  S4 stores explicit Pixi prop approvals as `role: "prop"` project-generated
  assets in the public `game-assets` bucket, while preserving compatibility for
  older Pixi preview tokens that had no `assetKind`.
  Rationale: The game document needs typed placement/provenance metadata without
  storing raw prompts or promoting project-local generated assets into the
  shared warehouse.

- Decision: S5 places only single-image shared catalog prop entries.
  Rationale: This delivers bounded catalog-backed decoration placement without
  solving layered or multi-part prop layout. Existing manifest assets are
  stamped with shared-warehouse source metadata when copied through the S5
  operation.
- Decision: S6 swaps the player avatar through a new domain operation that
  emits existing manifest-copy and `changeEntityAsset` document operations.
  Rationale: This keeps customization bounded at the catalog-selection boundary
  instead of adding another low-level document mutation path. The domain
  converter enforces shared catalog role, Pixi style contract, single-asset
  shape, and current-animation compatibility before the generic asset-change
  operation can run.
- Decision: S7 supports only one narrow customization starter prompt shape.
  Rationale: The accepted Phase 6 scope is asset and customization foundation,
  not a full customization product. A deterministic `pixi-customization-room`
  starter with one compatible player avatar and one decoration proves the
  shared catalog path end to end while keeping manual placement controls, body
  customization, saved looks, scoring, unlocks, and sharing out of scope.

## Surprises & Discoveries

- The asset factory docs are merged, but the documented `batch-001` content is a
  fixture/planning example, not proof of real accepted image files ready for live
  catalog use.
- Existing bundled catalog entries use `style` values such as
  `first-pixi-forest`; they do not yet use the asset factory `styleContract`
  naming.
- Existing tileset `setMembers` keys are local labels such as `forestFloor`,
  not asset IDs. The validator should require referenced member values to exist
  in `assetIds`, but should not require the label keys themselves to use
  kebab-case asset ID formatting.
- GitHub Codex review caught that the first S1 implementation modeled animation
  contracts as runtime animation names. The asset factory schema expects
  `framesPerAnimation`, with arcade contracts carrying a profile value.
- Local review caught that the first `framesPerAnimation` validator accepted
  extra keys not listed in `states`.
- GitHub Codex review caught that the shared runtime catalog shape needed a
  first-class adapter for accepted factory manifest entries that use `assetId`
  and singular `role`.
- Local review caught that the first factory adapter dropped lifecycle status
  and would have adapted non-accepted assets.
- Local review caught that the first S2 shared query leaked the legacy bundled
  `style` field through the warehouse-facing API.
- Local review caught that the first S3 private-preview guard only checked
  top-level asset URLs, while animation frame URLs can also load images.
- GitHub Codex review caught that the S3 private-preview guard also needed to
  decode percent-encoded URL paths before matching the private bucket.
- `ImagePreviewAssetKind` already exists in Chatty generation, but the accepted
  preview token and document write path still create a generic generated prop.
- A full S4 test run hit one transient local Supabase upstream response error
  in `saveDocument.test.ts`; an immediate full-suite rerun passed.
- The default starter manifest already includes many simple prop assets. S5's
  shared copy operation updates matching existing assets with safe provenance
  metadata instead of only adding missing assets.
- Local review caught that S5 needed to replace same-ID manifest entries with
  trusted catalog assets before stamping provenance.
- Local review caught that S5's tool schema needed to require at least one
  catalog decoration tag or alias instead of relying only on domain validation.
- `safe-customization-asset-swaps` already exists in the starter prompt
  capability registry as `supported_with_constraints`, but no bounded runtime
  operation implements that behavior yet.
- Story starter documents use `helper-npc` for the guide character, while the
  default document uses `guide-npc`. S6's E2E assertion needed to check the
  story starter fixture shape after confirming the implementation changed only
  the player visual.

## Parallelization Plan

Implementation should be serial for this phase.

Target integration branch: `feat/starter-prompt-phase-6`.

Each implementation slice should branch from the integration branch and open a
PR back into the integration branch. After all slice PRs merge, open a final PR
from `feat/starter-prompt-phase-6` to `main`, complete the required review
cycle, and leave that final PR unmerged for Tony.

Parallel work is not recommended until after S3 because S1 through S3 define the
shared asset contract and document persistence behavior. Later slices also share
Chatty operation and starter prompt files, so serial execution remains the
safest low-conflict path.

## Plan of Work

### S0: ExecPlan

Behavior: Document the Phase 6 implementation plan.

Zone: documentation-only.

Test level: self-review.

Files likely to change:

- `docs/Planning/starter-prompt-research/starter-prompt-phase-6-execplan.md`

Validation:

- `git diff --check`

### S1: Asset Catalog Contract

Behavior: Shared catalog entries validate against the asset factory contract.

Zone: 1 pure logic.

Test level: unit.

First failing test:

- `lib/game-engine/assetCatalog.test.ts` -
  `validates bundled catalog entries against the asset factory contract`

Why it fails now:

- The runtime catalog has bundled entries, but there is no shared validator or
  factory-compatible metadata contract in code.

Files likely to change:

- `lib/game-engine/assetCatalog.ts`
- `lib/game-engine/assets.ts`
- `lib/game-engine/assetCatalog.test.ts`

Out of scope:

- Adding new visual art files.
- Chatty placement operations.
- Starter prompt routing.

### S2: Shared Warehouse Query and Manifest Copy

Behavior: Approved shared warehouse assets can be queried by role, style
contract, tag, or alias and copied into a document manifest without duplicates.

Zone: 1 pure logic.

Test level: unit.

First failing test:

- `lib/game-engine/assets.test.ts` -
  `copies a matching shared warehouse asset into the document manifest once`

Why it fails now:

- Existing helpers copy bundled assets, but they do not expose the asset factory
  role/style/tag contract or a warehouse-aware selection path.

Files likely to change:

- `lib/game-engine/assets.ts`
- `lib/game-engine/assetCatalog.ts`
- `lib/game-engine/assets.test.ts`

Out of scope:

- Treating documented fixture batch output as live production art.
- Project-local generated image promotion.
- Editor UI.

### S3: Document Asset Provenance

Behavior: Pixi documents can carry safe asset provenance and reject private
preview image URLs.

Zone: 1 pure logic.

Test level: unit.

First failing test:

- `lib/game-engine/document.test.ts` -
  `rejects document assets that reference private image previews`

Why it fails now:

- `GameAsset` has only `id`, `kind`, `src`, and `animations`; document
  normalization does not distinguish warehouse, bundled, public project-local,
  or private preview sources.

Files likely to change:

- `lib/game-engine/types.ts`
- `lib/game-engine/document.ts`
- `lib/game-engine/document.test.ts`

Out of scope:

- Encrypting prompts or changing consent storage.
- Promoting project-local generated assets to the shared warehouse.

### S4: Typed Generated Asset Approval

Behavior: Accepting a Pixi generated-image preview saves a typed approved
project-local asset instead of an untyped generic prop.

Zone: 1 pure logic with existing I/O seams.

Test level: unit plus existing E2E coverage.

First failing test:

- `lib/chatty/imagePreview.test.ts` -
  `stores accepted Pixi previews with safe project-local asset metadata`

Why it fails now:

- The preview accept path always calls `addGeneratedPixiPropAsset` and writes a
  generic decoration without preserving safe role or provenance metadata.

Files likely to change:

- `lib/chatty/imagePreview.ts`
- `lib/chatty/imagePreview.test.ts`
- `tests/e2e/pixi-chatty-image-accept.spec.ts`

Out of scope:

- Broad generated NPC or background insertion.
- Shared warehouse promotion.
- Storing raw prompts in the game document.

### S5: Chatty Catalog Decoration Placement

Behavior: Chatty can add a bounded decoration from the shared catalog by tag or
alias without generating a new image.

Zone: 1 pure logic with Chatty integration.

Test level: unit plus E2E.

First failing test:

- `lib/game-engine/domainOperations.test.ts` -
  `places a shared catalog decoration in a safe open location`

Why it fails now:

- There is no domain operation for selecting a catalog decoration, copying its
  asset into the manifest, and placing a scene entity.

Files likely to change:

- `lib/game-engine/domainOperations.ts`
- `lib/game-engine/operations.ts`
- `lib/game-engine/assets.ts`
- `lib/chatty/pixiAnthropic.ts`
- `lib/chatty/pixiAnthropic.test.ts`
- `tests/e2e/pixi-chatty-structured-edit.spec.ts`

Out of scope:

- Drag-and-drop room editing.
- Multi-item layout solving.
- Generated-image fallback if no catalog match exists.

### S6: Compatible Player Avatar Swap

Behavior: Chatty can swap the player to a compatible catalog
`player-character` asset.

Zone: 1 pure logic with Chatty integration.

Test level: unit plus E2E if the UI flow changes.

First failing test:

- `lib/game-engine/domainOperations.test.ts` -
  `changes the player visual only when the catalog asset is a compatible player character`

Why it fails now:

- Existing color and asset-change operations do not enforce catalog role,
  style-contract, or animation compatibility for player avatar swaps.

Files likely to change:

- `lib/game-engine/domainOperations.ts`
- `lib/game-engine/operations.ts`
- `lib/game-engine/assets.ts`
- `lib/chatty/pixiAnthropic.ts`
- `lib/chatty/pixiAnthropic.test.ts`

Out of scope:

- Layered outfits.
- Body customization.
- Pronoun or identity inference.
- Saved looks.

### S7: Narrow Customization Prompt Support and Working Features

Behavior: A narrow customization-style starter prompt creates or routes to a
supported Pixi customization path.

Zone: 1 pure logic and 3 UI only if the New Game flow needs copy or state
updates.

Test level: unit plus E2E.

First failing test:

- `lib/starter-prompts/starterGeneration.test.ts` -
  `creates a bounded customization starter game from a decorate prompt`

Why it fails now:

- `customization-style` templates remain planned and starter generation does
  not produce a customization-focused Pixi document.

Files likely to change:

- `lib/starter-prompts/capabilityRegistry.ts`
- `lib/starter-prompts/templateCatalog.ts`
- `lib/starter-prompts/starterGeneration.ts`
- `lib/starter-prompts/starterGeneration.test.ts`
- `tests/e2e/new-game.spec.ts`
- `docs/product/working-features.md`

Out of scope:

- Full custom room editor.
- Style scoring.
- Unlock progression.
- Public sharing.

## Validation Gates

For S0:

- `git diff --check`

For each code slice:

- The slice-specific first failing test must fail for the predicted reason.
- The same test must pass after implementation.
- Run targeted related tests for changed modules.
- Run `npm test`.
- Run `npm run lint`.
- Run `npx tsc --noEmit`.
- Run Playwright tests when UI or browser-visible Chatty behavior changes.
- Invoke the local Codex code-review loop before committing non-documentation
  changes.

For the final integration PR:

- Run the full per-slice verification set again.
- Wait for required GitHub checks.
- Poll GitHub reviewer comments and reactions after every push.
- Treat a `+1` reaction from `chatgpt-codex-connector[bot]` after the latest
  push as reviewer completion with no findings for that push.
- Leave the final PR to `main` unmerged for Tony.

## Acceptance Criteria

- Shared asset metadata is represented in code with the asset factory contract
  fields needed by runtime selection.
- Current bundled assets either validate against the compatible catalog contract
  or are adapted through a clear compatibility layer.
- Pixi documents can persist safe asset source/provenance metadata.
- Documents reject private preview image URLs.
- Accepted Chatty generated image previews remain project-local and carry safe
  typed metadata.
- Chatty can place at least one shared catalog decoration through a structured
  operation.
- Chatty can swap the player visual only to a compatible player-character asset.
- At least one narrow customization-style starter path is supported or clearly
  constrained by the updated capability/template registry.
- `docs/product/working-features.md` reflects the post-merge user-visible
  behavior.
- No privacy, consent, pseudonymization, safety logging, or encryption boundary
  is weakened.

## Recovery Notes

If implementation stalls on generated warehouse files, continue with the current
bundled assets and the asset factory schema contract. The important Phase 6
foundation is the metadata and operation boundary; new art can land in a later
slice once accepted files are present.

If S7 grows beyond a narrow starter path, defer S7 to a follow-up phase and end
Phase 6 after S6 with working-features documentation updated to describe the new
Chatty customization abilities.

## Outcomes & Retrospective

To be filled in after implementation.

## Revision Notes

- 2026-06-06, Codex: Recorded S6 local implementation progress, validation
  evidence, the compatible-player-avatar domain operation decision, and the E2E
  story starter fixture discovery so the next agent can resume at the local
  review and PR loop without rediscovering the work.
- 2026-06-06, Codex: Recorded S7 local implementation progress, validation
  evidence, and the narrow customization starter-path decision before local
  review.
- 2026-06-06, Codex: Added S7 review-follow-up evidence for deferred
  customization scope guards and refreshed the final local verification counts.
- 2026-06-06, Codex: Replaced the S7 customization deny-list recognizer with an
  explicit bounded prompt allow-list after local review found missed social and
  editor suffixes.
