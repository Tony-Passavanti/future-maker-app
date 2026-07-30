# AI-First Semantic Starter Creation, Phase 2: Remaining Families (S6-S9)

This ExecPlan is a living document governed by
`docs/development/PLANS.md`. Keep `Progress`, `Surprises & Discoveries`,
`Decision Log`, and `Outcomes & Retrospective` current. Every implementation
slice still requires the concise TDD slice plan in `AGENTS.md`.

## Purpose / Big Picture

Phase 1 proves that natural language can create a semantically appropriate
dodge/collect game without depending on exact regex vocabulary. This phase
extends that accepted architecture to the remaining supported starter game
families, separates AI-enabled creation from the unchanged AI-disabled regex
fallback, and completes the integration PR for Tony's final review.

This plan is deliberately separate so implementation could not run ahead of
product validation. Tony has manually accepted S5 from
`docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_1_EXEC_PLAN.md`. This
plan became active after the reviewed Phase 1.5 work in
`docs/Planning/ARCADE_HAZARD_VARIETY_PHASE_1_5_EXEC_PLAN.md` completed and Tony
explicitly accepted its hazard-variety result on 2026-07-29.

## Progress

- [x] (2026-07-24) Phase 2 plan authored as a gated continuation.
- [x] (2026-07-24) Phase 1 recovery checkpoint: S1 and S2 are reviewed and
      merged into `feat/ai-first-semantic-starters`; S3 has a locally generated,
      content-addressed 256-entry server-owned semantic index under validation.
      This records provenance only and does not satisfy or modify the manual
      entry gate below.
- [x] (2026-07-24) Phase 1 recovery checkpoint: S3 is reviewed and merged as
      `f1cebd6`, providing a server-only, content-addressed 256-entry semantic
      index. S4's exact server-only hybrid resolver and forty-nine-test matrix
      are locally green while PR #259 completes latest-push review. The manual
      entry gate remains unchanged and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: S4 is reviewed and merged as
      `a0f4510`. S5's semantic dodge/collect generation, pre-persistence
      validation, and snowy preview-confirm-render coverage are locally green
      on `feat/semantic-dodge-collect-integration`; the mandatory local review
      is complete and PR #260 targets the integration branch. This records
      provenance only; the manual entry
      gate remains unchanged and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: PR #260's first GitHub finding
      was reproduced and fixed by scoping the snowy semantic test fixture to
      its anchor prompt; all 11 starter-creation E2E journeys now pass together.
      Fresh local review returned no findings; GitHub follow-up review remains.
      The manual entry gate remains unchanged and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: PR #260's second GitHub
      finding was reproduced and fixed so a low-confidence required asset role
      returns bounded rewording guidance plus a prompt-free categorical
      breadcrumb instead of a generic server failure. Fresh local review
      returned no findings; GitHub follow-up review remains. The manual entry
      gate remains unchanged and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: S5 PR #260 is reviewed and
      merged as `1b9a14f`; current `origin/main` (`bc9a5a8`) is already contained
      in the integration branch. Full unit/integration gates and the semantic
      anchor browser journey pass, and the manual runbook is checked in. Draft
      PR #255 review remains; the manual entry gate remains unchanged and
      unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: draft PR #255 review found the
      documented `jungle runner` character synonym was still rejected by the
      legacy planner input policy. The correction permits only runner-as-player
      dodge/collect wording while preserving every other legacy restriction;
      action regressions keep privacy-sensitive, runner-game, and endless-runner
      prompts away from the provider. Full verification passes 81 files / 926
      tests, lint, and typecheck, and final local review returned no findings.
      Latest-push PR #255 review remains; the manual entry gate remains unchanged
      and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: draft PR #255 received the
      required reviewer `+1` on implementation commit `b456812`, with no open
      review threads. The following evidence-only plan checkpoint is the final
      integration-branch change before manual testing and still requires its
      latest-head reviewer cycle. PR #255 remains draft, open, and unmerged;
      the manual entry gate remains unchanged and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: final PR #255 review found and
      corrected stale environment documentation for the runtime
      `OPENAI_API_KEY` semantic-resolution dependency. No secret or runtime
      behavior changed. Latest-push review remains; the manual entry gate stays
      unchanged and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: PR #255 review found the
      dodge-only interpreter intercepted existing supported non-dodge families.
      Deterministic classification now gates Phase 1 semantics to misses or the
      existing dodge/collect template. A story-family no-fetch regression, the
      60-test action suite, 81-file / 927-test full suite, lint, typecheck, and
      all 11 New Game browser journeys pass; local review returned no findings.
      Latest-push PR #255 review remains. The manual entry gate remains unchanged
      and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: PR #255 follow-up review batched
      the four validated runtime semantic queries into one embedding request and
      added both semantic fake switches to the canonical E2E-only environment
      documentation. Focused and full gates pass, the snowy browser journey
      passes, and local review returned no findings. Latest-push PR #255 review
      remains; the manual entry gate is unchanged and unchecked.
- [x] (2026-07-24) Phase 1 recovery checkpoint: runner-as-character routing now
      accepts natural collect/avoid gerunds while keeping privacy-sensitive and
      runner-genre prompts away from the provider. Focused and full gates pass,
      and local review returned no findings. Latest-push PR #255 review remains;
      the manual entry gate is unchanged and unchecked.
- [x] (2026-07-25) Phase 1 manual-test recovery checkpoint: the live anchor's
      valid intent arrived inside a whole-response `json` fence and was rejected
      as invalid JSON. Phase 1 now unwraps only that exact bounded wrapper before
      strict validation; surrounding prose remains invalid. The live anchor and
      all local gates pass, and local review returned no findings. Latest-push
      PR #255 review remains; the manual entry gate is unchanged and unchecked.
- [x] (2026-07-25) Phase 1 manual-test recovery checkpoint: a subsequent live
      anchor response was contract-valid but invented unsupported `race` and
      `flying` mechanics, so the fail-closed output policy correctly returned
      `attempted_unsafe_output`. Phase 1 now routes that result through one
      consent-rechecked repair attempt carrying only bounded codes and field
      paths; raw rejected output is not echoed, and a second unsafe response
      remains terminal. This does not expand supported mechanics or alter the
      Phase 2 entry gate, which remains unchanged and unchecked.
- [x] (2026-07-25) Phase 1.5 planning checkpoint: Tony selected bounded
      multi-type and multi-instance hazards, five difficulty levels,
      independent density/frequency/speed/motion controls, and fair off-screen
      top/left/right entry as a prerequisite to S6. The separate Phase 1.5 plan
      owns that work and its manual gate; no implementation is authorized by
      this checkpoint.
- [x] (2026-07-25) Tony manually accepted the repaired Phase 1 S5
      dodge/collect result. Phase 2 remains gated on completed Phase 1.5
      implementation and Tony's subsequent hazard-variety manual acceptance.
- [x] (2026-07-28) Phase 1.5 reached its H14 integration slice after H13 merged
      as `900805e`. The five-level balance matrix, integrated catch/avoid and
      dodge/collect browser fixtures, exhaustive protected-young Chatty
      journey, and manual runbook are prepared for H14 review. This records
      provenance only; the entry gate below remains unchanged and unchecked.
- [x] (2026-07-28) Phase 1.5 H14 implementation, follow-up review corrections,
      and the manual runbook are merged through integration commit `d678344`.
      PR #255 reported no issues on that head. The final planning checkpoint
      must merge and receive one terminal exact-head PR #255 review before H14
      closes; record that signal on PR #255 without another repository push.
      The manual entry gate below remains unchanged and unchecked.
- [x] (2026-07-29) Entry gate: Tony explicitly accepted the completed Phase 1.5
      hazard-variety result and authorized autonomous S6-S9 implementation.
- [x] (2026-07-29) S6: Extended typed interpretation, resolution, and
      generation to soft shooter without modifying Phase 1.5 catch/avoid. PR
      #291 completed local and GitHub review, including four follow-up
      corrections, and squash-merged as integration commit `5c9abf7`. The
      final verified head passed 1,525 tests, lint, typecheck, formatting, and
      the semantic soft-shooter browser journey.
- [x] (2026-07-29) S7: Extended typed interpretation and resolution to adventure, maze/puzzle,
      key/door, and customization-capable starter families that are supported
      by the current template catalog. PR #293 completed local and exact-head
      GitHub review and squash-merged as integration commit `903a993`. Its
      final head passed 200 focused tests, all 1,538 unit/integration tests,
      lint, typecheck, and formatting.
- [x] (2026-07-29) S8: On `feat/semantic-authority-evaluation`,
      configured semantic AI is authoritative while the no-key deterministic
      result stays unchanged. Genuine red action and browser failures were
      captured; seven AI-family paraphrases plus the no-AI fallback now pass,
      and adventure, maze, key/door, and customization persist their expected
      semantic catalog roles in one browser journey. A seven-family corpus now
      defines exact, paraphrased, reordered, misspelled, childlike, unsupported,
      and safety inputs for live/manual evaluation; static tests verify corpus
      completeness but do not claim model-quality results. Issue #294 records deferred
      AI-disabled natural-language coverage without modifying fallback regex.
      The complete 23-journey starter/My Games browser suite passes, as do 88
      unit/integration files with 1,548 tests, lint, typecheck, changed-file
      formatting, and `git diff --check`. Product/environment docs and the
      Phase 2 manual runbook are updated. Local review found and corrected the
      partial-provider configuration gap described below; follow-up review
      returned no findings. PR #295's exact-head review found the semantic
      action tests inherited a local OpenAI key. A clean-key red reproduced 13
      failures; the shared test setup now supplies a dummy key while the
      incomplete-configuration regression explicitly clears it. Follow-up
      clean-key validation passes 88 files / 1,548 tests, lint, and typecheck.
      One initial unrelated image-preview integration timeout passed alone and
      in the complete rerun. Local follow-up review returned no findings. PR
      #295's exact-head rereview found no major issues, and the slice
      squash-merged as integration commit `ecfbc80`.
- [x] (2026-07-30) S9 implementation and verification: PR #296 recorded the
      initial latest-main integration
      evidence and merged as `43b120a`. Final-PR review corrections then merged
      through PRs #303, #304, #305, #309, and #310 as `5995d01`, `4f6afb8`,
      `8200da4`, `80a2352`, and `453a831`. Every correction completed local and
      exact-head GitHub review. Latest `origin/main` remains `bc9a5a8`, is an
      ancestor of the integration head, and the comparison is 0 main-only / 55
      integration-only commits before this evidence commit, so no reconciliation
      commit or history rewrite is required. Implementation head `453a831`
      passes clean-key validation with 88 files / 1,563
      tests, lint, typecheck, all 23 starter/My Games browser journeys, and the
      optimized Next.js production build. PR #255 has zero unresolved review
      threads and remains open and unmerged.
- [ ] Terminal handoff gate: after this evidence-only checkpoint merges, complete
      PR #255's exact-head reviewer cycle, record that signal on PR #255 without
      another repository push, and leave it open for Tony's manual verification.

## Parallelization Plan

The target base remains `feat/ai-first-semantic-starters`. Each slice uses a
separate branch/worktree and one PR targeting that integration branch. The
dependency graph is `Phase 1 acceptance -> Phase 1.5 H0, H1-H5D, and H7-H14
(including H3A-H3C and H4A-H4G; H6 retired) -> Phase 1.5 manual acceptance ->
S6 -> S7 -> S8 ->
S9`. Keep it serialized: the slices share the interpreter union, provider
schema, resolver, starter action, and generation switch. The clarity gained by
one contract owner outweighs parallel speed.

S6 owns only the soft-shooter union variant, its interpreter fixtures,
resolution role mappings, and generator integration. Phase 1.5 H5B/H5C fully
own catch/avoid semantic routing, so S6 must not modify that family or replace
its hazard array, scheduler, motion, or tuning contracts. S7 owns
variants and mappings for every remaining currently supported family
discovered in `lib/starter-prompts/templateCatalog.ts`. S8 owns AI-enabled
routing separation in existing classifier, planner, and generation modules plus
the combined evaluation/E2E suite, fallback-regex follow-up issue capture, and
`docs/product/working-features.md`. It must not edit the AI-disabled fallback
regex. S9 owns only
integration conflict resolution, plan records, PR metadata, and verification
fixes proven necessary by the final gates.

Shared-risk locks are `app/(app)/my-games/actions.ts`, all files under
`lib/starter-prompts/`, `lib/game-engine/sharedAssetSelection.ts`, the generated
semantic index, `.env.example`, and `docs/product/working-features.md`. Only the
active slice edits those files. Use port 3012 for browser validation. Every
slice runs focused tests, `npm test`, `npm run lint`, and `npx tsc --noEmit`.
S8 and S9 run all starter-creation Playwright coverage. S8 owns the final
working-features description; S9 may update it only for a real integration
discovery.

## Surprises & Discoveries

This section begins after the manual gate. Copy forward any Phase 1 discovery
that changes thresholds, slot descriptions, privacy behavior, or the family
contract. Do not assume a dodge/collect score threshold works for backgrounds,
projectiles, doors, or maze tokens without measurements.

- S6 discovery: the generic aggregate safety pass treated the server-owned
  constraint `Must avoid realistic weapons, injury, gore...` as unsafe because
  the Chatty prompt filter does not interpret constraint negation. The semantic
  route now keeps the existing per-field output-policy check for those trusted
  catalog constraints while excluding them from model-output aggregate prompt
  filtering. Child text, model-derived fields, the source prompt, and the full
  gameplay aggregate remain filtered. No fallback regex changed.
- S6 GitHub review discovery: the first preview proposal placed the typed
  soft-shooter target label in the generic `goal` slot, but the existing
  runtime target entity is an `avoid` entity. A signed-token regression now
  requires `avoidObject`, and the browser journey verifies that the persisted
  target is named `sleepy cloud` rather than the generic `Asteroids` seed.
- S6 follow-up review discovery: the projectile needed its own closed proposal
  label slot because the soft-shooter projectile is a decoration entity with
  `projectileMotion`; catalog metadata alone changes its visual, not its name.
  The `projectile` customization now targets only entities with that component,
  and the browser journey verifies the persisted `sound wave` name. The same
  review found stale unsupported-family guidance, which now includes harmless
  projectile-and-target ideas. Neither correction changes fallback regex.
- S6 exact-head review discovery: the semantic input gate inherited the legacy
  planner's blanket rejection of `projectile(s)`, so the newly documented
  phrase `harmless projectiles` never reached typed interpretation. The
  semantic-only gate now permits that bounded phrase while the AI-disabled
  fallback retains the original rejection. Low-confidence asset resolution
  also returns family-specific projectile-and-target guidance for signed
  soft-shooter intents. Both behaviors have action-level regressions.
- S6 exact-head review also proposed visual modifiers inside the phrase
  `harmless ... projectiles`. Local safety review proved that broad adjective
  matching can admit contradictory wording, while an adjective allowlist would
  continue the regex-vocabulary loop. Per Tony's process decision, issue #292
  records the sanitized reproduction and semantic, fail-closed acceptance
  criteria; PR #291 retained the bounded exact phrase and unchanged fallback.
- S7 discovery: the remaining available templates require two distinct style
  contracts. Top-down adventure, key/door, and customization roles resolve
  from the adventure catalog; maze roles resolve from the arcade catalog.
  Resolving every required role as one coherent pack prevents mixing unrelated
  themes, and any missing role fails closed as low confidence. The AI-disabled
  deterministic path remains covered and unchanged.
- S7 validation discovery: `.env.local` intentionally enables fake image
  generation for local browser work. The unrelated image-preview unit tests
  must therefore run with `FMS_FAKE_IMAGE_GENERATION=0`; with that command-only
  override, all 1,538 tests pass. No local environment file or secret changed.
- S7 local-review discovery: the shared legacy planner input gate rejected the
  literal word `puzzle` before AI classification, making the new key/door
  family depend on avoiding its natural game-type name. A red action test
  reproduced deterministic routing. The semantic-only gate now permits that
  word so the strict interpreter can classify or reject the requested
  mechanics; the AI-disabled fallback matcher and its vocabulary are unchanged.
- S7 GitHub-review discovery: the first semantic-only allowance still rejected
  natural `solve this puzzle` wording because the shared planner denylist also
  contains puzzle action terms. A second red action run returned
  `not_attempted_ineligible`. The semantic gate now removes the closed benign
  puzzle vocabulary (`puzzle`, `riddle`, and forms of `solve`) before that
  legacy denylist only; model classification and all output/safety validation
  remain authoritative, and the fallback path is unchanged.
- S7 exact-head review discovery: resolved assets alone did not replace text
  captured earlier by legacy deterministic seeds. A reef key/door game could
  therefore render Pearl Shell and Tide Door art while its guide and gate
  prompts still said generic Key and Door; a reef customization room could
  retain forest guide text and a forest-green world. A four-family red server
  table exposed the same stale-seed class in adventure and maze names. The
  validated semantic role labels now travel with the resolved server-owned
  assets into each builder, so scene, entity, inventory, guide, goal, and
  interaction text stay aligned. Semantic customization rooms use a stable
  child-safe palette keyed by the selected catalog asset instead of parsing
  theme vocabulary. Deterministic builders and fallback regex remain unchanged.
- S8 routing discovery: treating the mere presence of a deterministic starter
  result as authority prevented configured semantic AI from seeing natural
  paraphrases and preserved brittle vocabulary as the effective production
  classifier. The route now chooses semantic authority based on provider
  configuration. Both Anthropic interpretation and OpenAI runtime embeddings
  must be configured before semantic authority is enabled; otherwise the
  established deterministic outcome remains byte-for-behavior unchanged and
  makes no provider call.
- S8 browser discovery: the deterministic E2E provider originally covered only
  the snowy, bakery catch, and moonlight shooter anchors. Four exact test-only
  fixtures and catalog-vector mappings were sufficient to exercise the real
  adventure, maze, key/door, and customization builders. No fuzzy matching or
  production fallback vocabulary was added to support the browser suite.
- S8 local-review discovery: enabling authority with only Anthropic configured
  could show a valid semantic plan that confirmation could never fulfill because
  runtime resolution also requires OpenAI embeddings. A genuine red partial-
  configuration regression reproduced `attempted_unavailable`; semantic
  authority now requires both providers, while fake E2E mode remains isolated
  and the incomplete/no-AI configurations retain deterministic behavior.
- S8 GitHub-review discovery: the first full suite passed locally because
  `.env.local` supplied OpenAI configuration to older semantic action tests.
  With `OPENAI_API_KEY` set to whitespace, 13 tests failed before reaching the
  interpreter. The shared test setup now owns a dummy OpenAI key, and the one
  partial-configuration case overrides it to empty. Clean-key focused coverage
  passes 130 tests without depending on developer secrets.
- S9 final-review discovery: review exposed four state-integrity gaps outside
  semantic family classification. Exact concurrency and hazard-tuning setters
  could append redundant versions, protected-young history restore could retain
  stale hazard tuning, and an already-stale Pixi image request could reserve a
  rate-limit slot and call the provider before inevitable rejection. PRs #303,
  #304, #309, and #310 add focused TDD coverage and preserve the existing
  consent, safety, signed-token, append-only-history, and optimistic-concurrency
  boundaries.
- S9 semantic-review discovery: repeated references to the same key across
  provider fields were mistaken for requests for multiple keys. PR #305 replaces
  that cross-field count with bounded AI-output token analysis. Broader definite
  key markers and qualified acquisition phrases remain intentionally deferred
  to issues #307 and #308 instead of expanding Phase 2 parser scope. The
  AI-disabled fallback remains unchanged.
- S9 verification discovery: running database-backed integration tests at the
  same time as lint and typecheck caused one existing image-preview test to
  exceed its five-second timeout. The test passed alone in 1.2 seconds, and the
  complete suite then passed without competing verification processes. No
  timeout or production behavior was changed.

## Decision Log

- Decision: This plan is blocked by explicit human product acceptance, not only
  automated tests. Reason: Tony wants to verify the feel and semantic quality
  of the new architecture on one game type before it spreads. Date: 2026-07-24.
- Decision: Extend the Phase 1 discriminated union rather than creating an
  untyped bag of requested assets. Reason: each game family has distinct roles;
  required slots make missing meaning visible and validate provider output.
  Date: 2026-07-24.
- Decision: Freeze the legacy regex used when AI features are disabled. The
  AI-enabled creation path may add or modify parsing required by a new typed
  family, but Phase 2 must not change fallback regex behavior. Whenever a slice
  or reviewer identifies a desirable fallback-regex change, create a GitHub
  follow-up issue with sanitized reproduction and expected behavior instead of
  implementing it. Reason: Tony wants Phase 2 effort concentrated on the real
  AI production path while preserving the existing no-AI fallback for later
  deliberate review. Date/Author: 2026-07-29, Tony and Codex.
- Decision: Continue using the Phase 1 local generated index unless measured
  catalog size or latency demonstrates the need for pgvector. Reason: storage
  is behind an interface and should change based on evidence, not speculation.
  Date: 2026-07-24.
- Decision: Map the closed soft-shooter slots to existing compatible catalog
  roles: environment to background, player to arcade-player-object, projectile
  to projectile, and target to hazard. Resolve all four descriptions in one
  server-side embedding batch and require confidence for every role before
  generation. Reason: the current engine expresses exactly those four visual
  roles, and the model still never sees or selects catalog IDs. Date:
  2026-07-29.
- Decision: S7's remaining available catalog families are exactly
  `pixi-top-down-adventure`, `pixi-maze-dot-collector`,
  `pixi-key-door-story-puzzle`, and `pixi-customization-room`. Planned
  templates are not semantic creation targets. Reason: catch/avoid,
  dodge/collect, and soft shooter are already typed; these four are the only
  other entries marked `available` in the server-owned catalog. Date:
  2026-07-29.
- Decision: Preserve every locked child-safety, consent, pseudonymization, and
  encrypted-logging boundary. Reason: architecture replacement is not authority
  to change privacy or safety policy. Date: 2026-07-24.
- Decision: Track the seven observed AI-disabled paraphrase gaps together in
  GitHub issue #294 and leave fallback behavior unchanged in Phase 2. Reason:
  one later design pass can define a coherent no-AI experience without
  optimizing regex around individual evaluation phrases. Date: 2026-07-29.

## Outcomes & Retrospective

Phase 2 extends the accepted typed semantic route to all seven currently
available starter families: dodge/collect, catch/avoid, harmless soft shooter,
top-down adventure, maze/dot collector, key/door puzzle, and customization
room. S6 PR #291 merged as `5c9abf7`, S7 PR #293 merged as `903a993`, and S8 PR
#295 merged as `ecfbc80`. The AI-disabled deterministic fallback regex and
vocabulary were not changed.

Automated evaluation passes nine semantic-authority configuration cases, 142
focused contract/action/generation tests, the complete 88-file / 1,563-test
suite, and 23 integrated starter/My Games browser journeys. The final S9 run
also passes lint, typecheck, and an optimized production build. The 49-case
seven-family wording/refusal/safety corpus is curated for live/manual provider
evaluation; static completeness checks do not substitute for model-quality,
latency, drift, or real-embedding evaluation.

The remaining product boundary deliberately excludes arbitrary mechanics,
online multiplayer/chat, public sharing or marketplaces, protected-layout
clones, combat/injury, arbitrary keypad logic, photo uploads, and other roles
outside the seven typed builders. Follow-up issue #292 records broader benign
soft-shooter wording for the AI-enabled semantic route while keeping fallback
unchanged, and issue #294 records the cross-family no-AI paraphrase gap.

PR #255 remains the final integration PR to `main` and must remain open and
unmerged. Phase 2 manual feedback is pending Tony's execution of
`docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_2_MANUAL_TEST_RUNBOOK.md`.
Production-readiness work intentionally deferred to that evidence includes
live semantic-quality pass rates, provider latency/reliability measurements,
and any catalog-confidence tuning revealed by real prompts.

## Context and Orientation

Read the complete Phase 1 plan first. Its accepted artifacts are the source of
truth: `lib/starter-prompts/semanticIntent.ts` defines trusted model output;
`lib/starter-prompts/semanticInterpreter.ts` interprets a safe and consented
prompt; `lib/game-engine/semantic-assets/` embeds validated slot descriptions
and resolves a compatible coherent asset set; and the server-owned generator
builds and validates the final document. If implementation chose slightly
different names, update both ExecPlans before starting S6 so a novice can find
the actual files.

The template catalog in `lib/starter-prompts/templateCatalog.ts` is the
authoritative list of game families the app can build. Do not have the model
invent a family merely because the child asks for it. A discriminated union is
a TypeScript type with a `family` field that selects a different required set
of fields. For example, catch/avoid requires `player`, `catchObject`, and
`avoidObject`; a soft shooter additionally needs a target and projectile; an
adventure may need a player, destination or goal, obstacle, and environment.
Use the actual template capabilities when finalizing each variant.

The asset resolver must continue to filter hard constraints before semantic
ranking. A background cannot become a player because its words are similar; a
non-animated decoration cannot fill a role that requires directional
animation. Confidence is role-specific. A semantically weak result should be
reported as a bounded fallback rather than presented as if it matched the
request.

## Plan of Work

### S6: Soft-shooter semantic family

Inspect the accepted Phase 1 and Phase 1.5 contracts and current template
catalog. Phase 1.5 owns multi-hazard catch/avoid semantic creation; do not
reimplement or modify its semantic roles, hazard array, scheduler, motion, or
tuning. Add only the typed soft-shooter variant. Soft shooter must represent
setting, player, target, projectile, and any template-supported hazard. Do not
add fields the existing engine cannot express.

Extend the provider schema, strict validator, semantic fixture corpus, asset
role mapping, and server document builders. Test reversed clauses, synonyms,
adjectives, misspellings, and ambiguous nouns for soft shooter. Verify an exact
alias improves ranking but does not bypass interpretation. The first failing
test is a new table-driven test in
`lib/starter-prompts/semanticInterpreter.test.ts` named `extracts required
semantic slots for soft shooter`; it fails because the accepted union has no
`soft_shooter` variant, role set, resolver mapping, or builder route.

### S7: Adventure, puzzle, and customization-capable families

Enumerate every still-supported template from
`lib/starter-prompts/templateCatalog.ts` and record the list in the Decision
Log before coding. Group only families that share engine capabilities; do not
pretend superficially similar words imply identical mechanics. Add the smallest
typed slot set that lets each builder express its player, environment, goal,
obstacle, tokens, doors/keys, or customization subject as applicable.

Extend interpretation, validation, semantic retrieval, safe manifest copying,
and generation for these families. Add an unsupported result for requested
mechanics the catalog cannot build. The first failing test is a table-driven
contract test named `requires the engine-supported slots for every remaining
starter family`. Add integration tests per family, not only provider parsing
tests.

### S8: Separate semantic authority and prove cross-family behavior

Trace free-form starter routing with `rg` through
`app/(app)/my-games/actions.ts` and `lib/starter-prompts/`. Route AI-enabled
creation through the accepted interpreter without editing or deleting the
legacy regex fallback used when AI features are disabled. Remove only generic
AI-enabled `requestedAssets`/`playerRole` reductions that are proven unreachable
and are not part of the fallback. Retain deterministic safety screening,
explicit UI-choice handling, signed plan-token verification, privacy-safe
logging, and document validation. When a failing evaluation or reviewer asks
for a fallback-regex change, leave production and fallback tests unchanged and
open a GitHub issue containing the sanitized prompt, current result, expected
result, and why the change was deferred. Avoid unrelated cleanup.

Expand the evaluation corpus so every family has exact wording, paraphrases,
word-order changes, common misspellings, childlike grammar, unsupported
mechanics, and safety cases. Assertions should verify family, semantic role,
pack coherence, and fallback reason, not pin every result to one asset ID.
Create E2E tests for representative families. Update
`docs/product/working-features.md`, environment/runbook docs, and both ExecPlans.
The first failing test proves a natural paraphrase for each family succeeds on
the AI-enabled semantic path while an existing AI-disabled fallback regression
continues to return its unchanged result.

### S9: Final integration and handoff

Fetch the latest `main` and incorporate it into
`feat/ai-first-semantic-starters` with a normal rebase when it can be pushed
without rewriting a published shared branch; otherwise merge `origin/main`
non-destructively. Never force-push. Resolve conflicts by preserving both the
latest main behavior and the accepted semantic architecture. Run the complete
suite, lint, typecheck, all relevant Playwright specs, and a production build if
the repository's normal verification requires it.

Update the existing integration PR from
`feat/ai-first-semantic-starters` to `main`. Complete required checks and the
GitHub reviewer cycle after the latest push, address every actionable finding,
and restart the reviewer window after each follow-up push. Update the ExecPlan
with evidence. Leave the reviewed PR open and unmerged for Tony's explicit final
approval.

## Concrete Steps

Do nothing until the Progress entry gate contains Tony's explicit Phase 1.5
acceptance and date. Then, from the repository root, fetch the integration
branch and make a slice worktree, for example:

    git fetch origin
    git worktree add ../future-maker-s6 -b feat/semantic-arcade-families origin/feat/ai-first-semantic-starters

Before production code, state the TDD slice plan and run the named first test to
capture a relevant failure. After green, run:

    npm test
    npm run lint
    npx tsc --noEmit

Run the relevant Playwright files in S8 and S9, using port 3012 when a manual
server is necessary. Invoke the required local `code-reviewer` subagent for
each non-documentation diff. Commit intentionally, push, open one slice PR to
the integration branch, complete GitHub review, squash-merge, update this plan,
and branch the next slice from the new integration head.

## Validation and Acceptance

Each currently supported template family must accept natural prompts whose
meaning is stable while wording varies. Each typed intent must contain exactly
the roles its server-owned builder supports. Provider output containing unknown
fields, URLs, asset IDs, document JSON, code, or invalid lengths must fail
closed. Unsafe input must be blocked before provider calls, and absent consent
must prevent interpreter and runtime embedding calls.

For every family, hard gameplay-role, animation, style, provenance, and usage
filters must precede ranking. The chosen set should be coherent when the catalog
contains an appropriate pack. Low confidence must produce an observable,
diagnosable safe fallback. Existing persisted game validation, confirmation
tokens, and manifest copying must remain intact.

Phase 2 is complete when S6-S9 are merged into the integration branch, all
validation gates pass on the latest main base, the final GitHub reviewer cycle
is complete, documentation reflects the post-merge behavior, and the
integration PR is open for Tony. It must remain unmerged until Tony explicitly
authorizes merging it into `main`.

## Idempotence and Recovery

Use the Phase 1 content-addressed catalog-index process. Re-running generation
without source changes must produce no diff. Provider failures and invalid
outputs must not partially persist a project. Preserve failed slice branches
and record the last green command rather than resetting or discarding work.

If Tony rejects Phase 1 behavior, do not alter this phase to work around the
gate. Return to the Phase 1 branch/integration flow, implement the requested
change with TDD and review, repeat the manual runbook, and update both plans.
If latest-main integration conflicts with a shared-risk file, resolve it only
in S9 and rerun the focused tests for both sides of the conflict.

## Interfaces and Dependencies

Extend, do not weaken, the Phase 1 interfaces. `SemanticStarterIntent` remains
a closed, versioned discriminated union. `SemanticStarterInterpreter` returns
only validated union members. `EmbeddingClient` remains server-only and
replaceable with a fake. `resolveSemanticAssetSet` accepts typed slots and
server catalog data, applies hard compatibility filters, then returns selected
assets, confidence, and privacy-safe diagnostics. The model never receives the
catalog and never chooses IDs or URLs.

No new database dependency is planned. A move to pgvector requires measured
evidence, an amendment to this Decision Log, and a dedicated TDD slice rather
than being folded into S6-S9. Reuse the provider and SDK decisions already
accepted in Phase 1. Do not introduce another model provider solely for a game
family.

## Artifacts and Notes

The required predecessor is
`docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_1_EXEC_PLAN.md`. The
historical plans listed there remain useful evidence but are not alternative
implementation paths. The integration branch is
`feat/ai-first-semantic-starters`; its final target is `main`.

Revision note (2026-07-24): Initial gated continuation authored at Tony's
request. S6-S9 are separated from the dodge/collect vertical slice so no other
game family changes before manual product validation.

Revision note (2026-07-25): Added the Phase 1 unsafe-output repair recovery
checkpoint so future S6 work inherits the consent and fail-closed boundaries.
The Phase 2 entry gate remains unchecked.

Revision note (2026-07-25): Inserted the dedicated arcade hazard-variety Phase
1.5 plan before S6 and revised S6 to consume its accepted multi-hazard
catch/avoid contract. The Phase 2 entry gate now requires explicit Phase 1.5
manual acceptance and remains unchecked.

Revision note (2026-07-25): Recorded Tony's Phase 1 S5 manual acceptance. This
does not unlock S6; Phase 1.5 implementation and its separate manual product
gate remain mandatory predecessors.

Revision note (2026-07-25): Phase 1.5 H5B/H5C now fully own catch/avoid
semantic routing and multi-hazard creation. S6 is narrowed to soft shooter only;
its red fails on the missing `soft_shooter` variant rather than a stale
dodge/collect-only assumption.

Revision note (2026-07-28): Synchronized Phase 2 with the reviewed Phase 1.5
H14 implementation and its final planning checkpoint. The post-checkpoint
exact-head PR #255 reviewer signal remains the last automated H14 gate, and the
separate Tony acceptance gate still blocks S6.

Revision note (2026-07-29): Tony accepted the completed Phase 1.5 result and
authorized autonomous S6-S9 implementation. Phase 2 now freezes the legacy
AI-disabled fallback regex; requested improvements to that fallback become
sanitized GitHub follow-up issues. Regex required strictly inside the
AI-enabled path for a newly added typed family remains allowed.

Revision note (2026-07-29): Recorded reviewed S6-S8 merge provenance, latest-
main ancestry, fresh-worktree S9 verification, the Phase 2 retrospective, and
the pending manual/live evaluation boundary so a future agent can recover the
final integration state without overstating static model-quality evidence.

Revision note (2026-07-30): Recorded final-PR correction PRs #303-#305 and
#309-#310, deferred semantic-parser issues #307-#308, verified implementation
head `453a831`, 1,563-test and 23-journey final verification, latest-main
ancestry, and the zero-unresolved-thread checkpoint before terminal PR #255
review.
