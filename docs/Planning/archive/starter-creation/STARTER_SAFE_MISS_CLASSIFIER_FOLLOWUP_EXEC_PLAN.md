# Make safe starter misses reach a self-consistent classifier

> **Archived historical plan. Do not execute.** This diagnostic follow-up was
> completed in July 2026. Its classifier path is superseded by the active
> AI-first semantic starter creation plans in `docs/Planning/`.

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. This document must be maintained in accordance with
`docs/development/PLANS.md`. Each implementation slice still begins with the
concise TDD slice plan required by `AGENTS.md`: behavior, zone, test level,
first failing test, why it fails now, out of scope, and likely files.

This follow-up extends
`docs/Planning/archive/starter-creation/STARTER_PROMPT_ROUTING_EXEC_PLAN.md` and
`docs/Planning/archive/starter-creation/STARTER_PLANNER_RELIABILITY_EXEC_PLAN.md`.
Those plans established
the deterministic fast path, consent-gated structured classification, trusted
template selection, server-owned plan assembly, bounded retries, and post-plan
safety validation. The work here closes a newly reproduced gap without changing
the safety, privacy, consent, or protected-IP boundaries established there.

## Purpose / Big Picture

A child should be able to describe a safe collection-and-avoidance arcade game
in ordinary language without knowing which verbs the deterministic parser
accepts. In particular, this prompt must produce a plan card and a playable
starter game:

    Make a game where you drive a submarine and try to collect sea gems while avoiding sharks.

On the current `feat/llm-interpreted-creation` branch, the word `drive` matches a
broad planner-output denylist that is also reused as a pre-classifier input
gate. The action returns `not_attempted_ineligible`; the live classifier is
never called; and the modal shows the deterministic
`story-adventure-rpg` / `pixi-top-down-adventure` fallback. Replacing only
`drive` with `pilot` or `are` makes the same prompt classifier-eligible. This is
a false positive caused by semantic regex gating, not a safety or product-scope
decision.

A second failure appears after bypassing that gate. A live bounded classifier
response chose `dodge-collect-arcade` and `pixi-dodge-collect-arcade`, but also
returned `patrol-hazards`. Local validation rejected the otherwise sensible
classification because the dodge/collect family permits `avoidance` and
`falling-objects`, not maze-style `patrol-hazards`. The classifier request shows
runtime template capability IDs while the validator enforces a separate
abstract family capability matrix, so the model is not given the same rules it
must satisfy. The existing classifier retry then repeats the request without
bounded validation guidance and can fail twice.

After this plan, literal safety and product boundaries still fail closed before
the model, while ambiguous gameplay verbs do not decide classifier eligibility.
The classifier receives family-specific abstract capability rules derived from
the same trusted data used by local validation. One malformed classifier result
may receive a bounded repair request. Consent-authorized early routing decisions
record categorical metadata without copying raw prompt or model output into the
diagnostic fields. A ten-run local confidence check of the exact submarine
prompt must return ten plan cards, and accepting one must create the intended
arcade game.

## Progress

- [x] (2026-07-23) Reproduced the exact submarine prompt in the local New Game
      modal. It returned `supported_with_constraints`, category
      `story-adventure-rpg`, and template `pixi-top-down-adventure` without
      creating a project.
- [x] (2026-07-23) Isolated the pre-classifier failure. The original `drive`
      wording was ineligible, while otherwise identical `pilot` and `are`
      variants were eligible.
- [x] (2026-07-23) Replayed the bounded classifier path. The model selected the
      dodge/collect family and template but included `patrol-hazards`; validation
      returned `invalid_classifier_output`.
- [x] (2026-07-23) Confirmed the eligible `pilot` control prompt exhausted two
      classifier attempts. Its consent-gated event recorded
      `attempted_invalid_output`, `invalid_classifier_output`, and
      `classifier_attempt_count: 2`.
- [x] (2026-07-23 15:12Z) Slice C1 separated raw-prompt eligibility and
      post-planner source-prompt validation from
      strict model-output policy. The first local review found that the input
      gate still rejected ambiguous `fly`, `swim`, `jump`, `hop`, and `drift`
      wording; those token bans are now removed and covered by positive
      eligibility counterfactuals. The post-fix `npm run verify` is green and a
      fresh local review returned no findings. GitHub PR #240 received one
      source-prompt-policy finding; it was answered and resolved because raw
      soft-shooter input cannot create an omitted mechanic, while model-authored
      promises remain strict. PR #240 then squash-merged into the integration
      branch at `08018d0`.
- [x] (2026-07-23 15:32Z) Slice C2 aligned live classifier context with the
      authoritative capability matrix. The
      classifier request now receives family-specific abstract capabilities
      joined to available templates from the authoritative validation matrix;
      the first local review required a true joined catalog projection,
      fail-closed catalog/matrix drift handling, and a defensive readonly
      lookup. The fresh review then found that duplicate family or template rows
      could still be hidden by `.find()`; both validator and request lookup now
      require globally unique family and template IDs. The final focused tests
      pass 24/24, and `npm run verify` passes 65 files / 656 tests, ESLint, and
      TypeScript. The final local review returned no findings and independently
      reran the focused suite 24/24. PR #241 received the GitHub reviewer `+1`
      and squash-merged into the integration branch at `279028f`.
- [x] (2026-07-23 15:45Z) Slice C3 is merged. One invalid
      classifier contract now sends bounded validation identifiers only to the
      existing consent-authorized second attempt. The first local review found
      malformed duplicate/wrong-name tool calls were treated as explicit
      declines; they now produce bounded response-shape diagnostics while true
      text-only declines remain non-retryable. A fresh review further required
      malformed tool-free content to differ from genuine non-empty text-only
      declines; empty and wrong-name shapes now have explicit regressions.
      A final review caught whitespace-only text as one remaining malformed
      shape; explicit declines now require trimmed non-empty text. Final focused
      tests pass 71/71, and `npm run verify` passes 65 files / 662 tests, ESLint,
      and TypeScript. The final local review returned no findings and
      independently passed 71/71 focused tests plus diff-check. PR #242 received
      the GitHub reviewer `+1` and squash-merged into the integration branch at
      `116e3ee`.
- [x] (2026-07-23 17:05Z) Slice C4 is locally complete pending its PR cycle.
      Consent-gated, classifier-ineligible routes
      now append a distinct `starter_routing_decision` event containing only
      `routing_status` and a categorical `reason`; logging is best effort so an
      event-store failure cannot change the user route. The exact first live
      submarine run reached `pixi-dodge-collect-arcade`, then the strict output
      gate rejected model-authored movement wording. A red planner-contract test
      now prevents repeating unsupported raw movement promises while leaving the
      strict gate unchanged. A second live attempt showed the advisory wording
      was insufficient, and the next reviewed build showed the raw objective
      and requested assets could fail independently. Dodge/collect now uses
      server-owned safe interpretation text only after every corresponding raw
      model field passes the unchanged centralized safety checks. Focused tests
      pass 76/76. The reliable full serial gate passes 65
      files / 667 tests, ESLint, and TypeScript; parallel full
      runs encountered rotating Supabase test setup failures whose affected
      files passed when rerun alone. Final local review returned no findings.
      Ten consecutive exact-prompt submissions returned plan cards with
      `pixi-dodge-collect-arcade` on one classifier and one planner attempt each.
      Accepted project `79095247-1e3a-462a-872f-e73c88470545` persists
      Submarine, Sea Gem, and Shark entities plus top-down movement, collection,
      hazards, and dodge/collect arcade-loop metadata.
- [ ] Update the open integration PR from `feat/llm-interpreted-creation` to
      `main`, complete the required GitHub checks and reviewer loop after the
      latest push, and leave that PR unmerged for Tony's approval.

## Parallelization Plan

This initiative is intentionally serial. Every slice touches or depends on the
starter routing contract, and C1 through C3 share high-conflict files in
`lib/starter-prompts` and `app/(app)/my-games/actions.ts`. Running them in
parallel would either duplicate policy decisions or test different versions of
the same contract. Each slice uses its own branch and PR based on
`feat/llm-interpreted-creation`, then squash-merges into that integration branch
only after local verification, the required local code-reviewer, GitHub checks,
and the GitHub reviewer signal are complete.

- Slice C1: Let safe ambiguous movement wording reach classification.
  Status: serial.
  Depends on: none.
  Parallel with: none.
  Slice branch: `fix/starter-safe-miss-eligibility`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: `lib/starter-prompts/starterGeneration.ts`,
  `lib/starter-prompts/starterGeneration.test.ts`, the narrow source-prompt
  field-intent check in `app/(app)/my-games/actions.ts`, and focused action
  tests in `app/(app)/my-games/actions.unit.test.ts`.
  Avoids: weakening model-authored planner output safety, capability-matrix
  expansion, Anthropic retry behavior, UI components, migrations, auth, and
  consent code.
  Shared-risk locks: pre-classifier eligibility and deterministic safety
  ordering.
  Dev-server port: none required for implementation; use the existing local app
  only for optional read-only confirmation after unit verification.
  Validation: focused starter-generation and action unit tests, then
  `npm run verify`.
  Working-features update: deferred to C4.

- Slice C2: Send the classifier family-specific capabilities it must obey.
  Status: serial.
  Depends on: C1.
  Parallel with: none.
  Slice branch: `fix/starter-classifier-capability-context`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: `lib/starter-prompts/starterCapabilityClassifier.ts`, its colocated
  test, `lib/starter-prompts/plannerAnthropic.ts`, its colocated test, and any
  narrowly required template-catalog test.
  Avoids: adding templates, changing Pixi runtime behavior, accepting unsupported
  `patrol-hazards`, changing retry counts, output-safety weakening, migrations,
  auth, and UI code.
  Shared-risk locks: classifier schema, capability matrix, live Anthropic
  classifier request, and template context.
  Dev-server port: none.
  Validation: focused classifier and Anthropic adapter tests, focused action
  tests if request integration changes, then `npm run verify`.
  Working-features update: deferred to C4.

- Slice C3: Make one invalid classifier retry corrective.
  Status: serial.
  Depends on: C2.
  Parallel with: none.
  Slice branch: `fix/starter-classifier-repair-guidance`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: classifier result and diagnostic types in
  `lib/starter-prompts/plannerAnthropic.ts`, classifier retry orchestration in
  `app/(app)/my-games/actions.ts`, and their colocated unit tests.
  Avoids: more than two attempts, retrying valid unsupported classifications,
  retrying safety failures, raw model-output logging, semantic regex routing,
  templates, migrations, auth, and UI changes.
  Shared-risk locks: fresh-consent retry checks, AI request metadata, and
  consent-gated routing telemetry.
  Dev-server port: none.
  Validation: focused adapter and action unit tests, then `npm run verify`.
  Working-features update: deferred to C4.

- Slice C4: Record early-gate reasons and close live acceptance.
  Status: serial.
  Depends on: C3.
  Parallel with: none.
  Slice branch: `fix/starter-routing-closeout-observability`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: the smallest routing-telemetry changes in
  `app/(app)/my-games/actions.ts`, action tests, this ExecPlan, the progress and
  outcome sections of the two predecessor starter plans, and
  `docs/product/working-features.md`.
  Avoids: new routing semantics, new templates, broader logging of raw child
  text, migrations, auth, and UI redesign.
  Shared-risk locks: AI interaction logging, consent checks,
  `docs/product/working-features.md`, and final integration acceptance.
  Dev-server port: use the already running app on port 3000; do not start a
  competing dev server.
  Validation: focused action tests, `npm run verify`, local code-reviewer, and
  the ten-run local UI confidence check described below.
  Working-features update: owns the combined post-merge description.

After all slice PRs merge into `feat/llm-interpreted-creation`, update or push
the integration branch, rerun the final integration PR checks and GitHub
reviewer cycle, respond to any findings, and leave the PR to `main` open and
unmerged. No agent may merge the integration branch to `main` without Tony's
explicit approval.

## Surprises & Discoveries

- Observation: The modal's `story-adventure-rpg` result did not come from the
  live classifier.
  Evidence: the exact prompt returned immediately with no new AI interaction
  event. A pure local evaluation showed
  `isAiStarterPlannerFallbackEligible(outcome.plan) === false`, and changing only
  `drive` to `pilot` or `are` changed the result to `true`.

- Observation: One regex currently serves two different intents.
  Evidence: `STARTER_PLANNER_OUTPUT_INELIGIBLE_TERMS` is appropriate as one part
  of strict positive planner-output validation, but
  `hasPlannerIneligibleRetryPrompt` also applies it to raw input eligibility.
  The term `drive` therefore blocks both unsupported racing promises and harmless
  player-role wording.

- Observation: The raw prompt is checked a second time after planning with the
  same strict positive-output policy.
  Evidence: `evaluateAiStarterPlannerOutputSafety` passes the server-owned
  `plan.sourcePrompt` to `isStarterPlannerOutputPolicySafeText`. Even after the
  pre-classifier gate is narrowed, `drive` would therefore produce
  `attempted_unsafe_output` before a plan card unless this field keeps raw-input
  policy at the post-planner boundary.

- Observation: The live classifier can understand the broad game family while
  still failing a contract it was not shown.
  Evidence: the bounded tool payload selected `dodge-collect-arcade`,
  `pixi-dodge-collect-arcade`, `supported_now`, and a goal about collecting sea
  gems while avoiding sharks. Its only incompatible required capability was
  `patrol-hazards`.

- Observation: The classifier-facing template context and local validation
  matrix use different capability vocabularies.
  Evidence: `starterPlannerTemplateContext` exposes runtime IDs such as
  `arcade-dodge-collect-loop` and `pixi-basic-movement`, while
  `validateStarterCapabilityClassification` validates abstract IDs such as
  `avoidance`, `falling-objects`, and `patrol-hazards` against
  `STARTER_CAPABILITY_MATRIX`.

- Observation: The original early-gate decision lacks a durable bounded event.
  Evidence: the action returns `not_attempted_ineligible` before
  `logStarterPlannerInteraction`. The later `pilot` control produced a bounded
  `invalid_classifier_output` event, but the original false positive required
  code-level reproduction to distinguish it from classifier failure.

- Observation: This isolated worktree initially had no installed dependencies,
  so the first focused commands stopped before reaching Vitest.
  Evidence: both commands returned `'vitest' is not recognized`; `npm ci`
  installed the locked dependency tree, after which the required behavioral
  reds reproduced exactly.

- Observation: Merely copying the output denylist and removing `drive` did not
  satisfy the accepted field-intent boundary.
  Evidence: the first local code review found that equally ambiguous `fly`,
  `swim`, `jump`, `hop`, and `drift` tokens still prevented classification.
  Moving those prompts from the policy-sensitive corpus into positive
  classifier-eligibility counterfactuals produced 97/97 focused passing tests
  while strict model-output validation remained unchanged.

- Observation: One unrelated image-preview consent integration test was flaky
  under the first full run.
  Evidence: `does not accept a Pixi image after AI logging consent is revoked`
  failed once in the 65-file run, passed 20/20 when its file ran alone, and the
  complete rerun then passed 65 files / 653 tests followed by lint and
  typecheck.

- Observation: The C2 request-context test failed without changing validator
  behavior.
  Evidence: the first focused run had 22 passing tests and one exact failure:
  `available_starter_families` was `undefined`. The submarine-shaped
  dodge/collect fixture already validated successfully without
  `patrol-hazards`, confirming that the missing behavior was request context,
  not a capability-matrix gap.

- Observation: A parallel template array and family array were not sufficient
  to express the intended joined request contract safely.
  Evidence: the first C2 local review found that family entries omitted the
  template name, summary, and constraints; an unmatched available template was
  silently dropped from family context; and the exported lookup returned a live
  matrix object. The corrected builder carries the joined catalog fields,
  throws on catalog/matrix drift, and returns defensive readonly matrix
  projections. A regression test also checks that every currently available
  template maps to exactly one family. A fresh review caught one further
  cardinality edge: `.find()` could hide duplicate matrix rows. The lookup and
  validator now both reject non-unique matrix family or template IDs, and the
  invariant test asserts uniqueness directly over the authoritative matrix.

- Observation: The classifier retry already made two calls, but the second was
  indistinguishable from the first.
  Evidence: C3's first action run had 65 passing focused tests and one exact
  failure: the second classifier request contained the ordinary prompt and
  catalog context but no `repair_guidance`. After carrying the first validation
  diagnostic, the same focused action and adapter suites pass 66/66.

- Observation: The first full C3 run exposed a fake-adapter-only diagnostic type
  mismatch after tests and lint passed.
  Evidence: TypeScript rejected forwarding the broader planner diagnostic union
  from `fakeStarterPlannerClient` through the classifier result. Returning only
  the fake decline reason preserves prior semantics; the complete rerun then
  passed 65 files / 657 tests, ESLint, and TypeScript.

- Observation: Matching-tool cardinality alone did not distinguish a deliberate
  text decline from malformed tool output.
  Evidence: the first C3 local reviewer found duplicate or wrong-name tool calls
  returned `classifier_declined`, so they could not receive corrective guidance.
  The adapter now treats zero tool calls as an explicit decline but any non-one
  or wrong-name tool-call shape as bounded `response_shape` invalid output.
  Adapter and action regressions prove the second request receives only stage,
  code, and path identifiers. The post-finding full rerun passed 65 files / 659
  tests, ESLint, and TypeScript before the subsequent tool-free distinction was
  added.

- Observation: Absence of a tool call is only an explicit decline when the
  response is genuinely non-empty text-only content.
  Evidence: the fresh C3 review found empty or malformed tool-free content still
  took the non-retryable decline path. The tightened parser accepts only
  well-formed text blocks as an explicit decline; empty content, malformed
  blocks, duplicate calls, and wrong-name calls now yield bounded
  `response_shape` diagnostics. Focused tests pass 70/70 and the full gate passes
  65 files / 661 tests, ESLint, and TypeScript.

- Observation: A text block must contain meaningful non-whitespace text to count
  as an explicit classifier decline.
  Evidence: the final C3 reviewer identified that `text: "   "` still bypassed
  repair. The parser now requires trimmed non-empty text, the parameterized
  malformed-content regression includes whitespace-only text, focused tests pass
  71/71, and the full gate passes 65 files / 662 tests, ESLint, and TypeScript.

- Observation: Diagnostic writes must not become a new availability dependency
  for starter routing.
  Evidence: C4's first green event test passed, but four existing minimal-admin
  action tests returned a temporary error because their fakes intentionally did
  not implement the event store. The logger now catches event-write failures,
  emits only categorical server diagnostics, and preserves the original route.
  The local reviewer then found that the consent lookup itself was still outside
  that protected block. Its regression failed with `consent lookup unavailable`;
  after the lookup moved inside, focused tests passed 75/75 and a fresh review
  found no code issues.

- Observation: The first live C4 attempt reached the intended family and
  `pixi-dodge-collect-arcade`, but the planner echoed unsupported raw movement
  wording into child-facing output.
  Evidence: the consent-gated bounded event recorded
  `planner_output_failed_safety_policy`, `unsafe_output`,
  `attempted_unsafe_output`, attempt counts of one, and only `output_policy`
  codes at `childFacingSummary` and `plan.childFacingSummary`. No raw model
  output was inspected. A red planner prompt-contract test proved the missing
  instruction; green adds explicit guidance to describe only the bounded
  selected-template goal and not repeat raw `drive`, `race`, `fly`, `swim`,
  `jump`, `hop`, or `drift` promises. The strict output gate and non-retryable
  safety behavior are unchanged.

- Observation: Advisory prompt wording alone could not make a ten-run live
  contract deterministic.
  Evidence: after the first wording repair, the next live attempt again failed
  only `childFacingSummary` and `plan.childFacingSummary` with `output_policy`.
  The first deterministic replacement hid the raw model sentence from safety
  evaluation, which local review correctly rejected. A red action regression
  then showed an unsafe raw dodge/collect sentence returning `plan_ready`.
  The final handoff retains that raw sentence solely for the existing field and
  aggregate fail-closed checks, never places it in the plan, token, UI, or
  success log, and uses the server-owned safe sentence only after validation.
  Focused tests pass 76/76 and a fresh local review returned no findings.

- Observation: Fixing only the child-facing summary did not make the remaining
  free-form interpretation fields deterministic.
  Evidence: the next live run failed `output_policy` at
  `plan.intentFrame.objective` and `plan.intentFrame.requestedAssets.7` while the
  server-owned summary itself passed. The outbound dodge/collect tool schema now
  advertises fixed generic interpretation values, and the server independently
  assembles those fields. Normalized raw theme, player role, objective, requested
  assets, and summary remain available only to centralized field and aggregate
  safety evaluation. A safe canonical summary plus unsafe raw objective
  regression proves the route still returns non-retryable `unsafe_output`.
  Proposal labels remain bounded and model-customizable so accepted plans can
  still name Submarine, Sea Gem, and Shark entities. Focused tests pass 76/76,
  the clean serial suite passes 65 files / 667 tests, and the fresh local review
  returned no findings.

- Observation: Parallel full verification can expose unrelated shared Supabase
  setup contention.
  Evidence: repeated `npm run verify` executions rotated failures among session,
  session-detail, and save-config integration setup, while each affected file
  passed focused. The complete serial test run passed 65 files / 667 tests,
  followed by green ESLint and TypeScript checks.

## Decision Log

- Decision: Treat the exact submarine prompt as a supported collection-and-
  avoidance arcade request.
  Rationale: collecting good objects while avoiding hazards is already an
  available user-facing family. A submarine is theme and player-role wording,
  not evidence of an unsupported racing or vehicle simulation by itself.
  Date/Author: 2026-07-23 / Tony with Codex.

- Decision: Use `pixi-dodge-collect-arcade` as the internal target for the exact
  submarine prompt while keeping catch/avoid and dodge/collect one user-facing
  collection-avoidance family.
  Rationale: the prompt says to collect rewards while avoiding independently
  moving sharks, which aligns more closely with the existing dodge/collect
  template than catch-first falling-good-and-bad-object wording. The child should
  not need to know this internal template distinction.
  Date/Author: 2026-07-23 / Codex.

- Decision: Do not fix C1 by adding a submarine exception or by deleting
  `drive` from every denylist.
  Rationale: the defect is field intent. Positive planner output that promises
  unsupported driving or racing behavior should remain strict, while a safe raw
  prompt needs semantic classification. Another prompt-specific regex would
  repeat the failure pattern this initiative is intended to remove.
  Date/Author: 2026-07-23 / Codex.

- Decision: Pre-classifier regex may enforce only literal safety, privacy,
  protected-IP, consent-independent product, and explicit unsupported-scope
  boundaries whose wording is sufficient without interpreting gameplay intent.
  Rationale: deterministic safety screening must remain fail-closed, but words
  such as `drive`, `run`, `fly`, or `swim` require context. Capability support is
  decided after structured interpretation, not by a single ambiguous token.
  Date/Author: 2026-07-23 / Codex.

- Decision: Treat the server-owned `plan.sourcePrompt` as raw input at the
  post-planner safety boundary while keeping every model-authored plan and
  proposal field under the strict positive-output policy.
  Rationale: the source prompt is copied from the already screened request and
  is not a model promise. Applying the model-output denylist to it recreates the
  same ambiguous-verb false positive after successful classification. Literal
  safety, privacy, protected-IP, and explicit product boundaries still fail
  closed before the model and remain enforced for the stored source prompt.
  Date/Author: 2026-07-23 / Codex after GitHub review.

- Decision: Derive classifier-facing family capability context from the same
  trusted local data used by validation.
  Rationale: the model should not be expected to infer a hidden compatibility
  matrix. One source of truth prevents prompt context and validation from
  drifting as families are added.
  Date/Author: 2026-07-23 / Codex.

- Decision: Ordinary sharks in this prompt map to `avoidance`, not
  `patrol-hazards`.
  Rationale: `patrol-hazards` describes the fixed maze-patrol behavior owned by
  the maze family. The current dodge/collect runtime can represent sharks as its
  bounded hazards without claiming maze patrol AI. This plan does not expand
  runtime capabilities.
  Date/Author: 2026-07-23 / Codex.

- Decision: Preserve the two-attempt maximum and fresh `ai_logging` consent
  check before a classifier retry.
  Rationale: one bounded repair request improves contract compliance without
  turning retries into an availability loop or weakening consent.
  Date/Author: 2026-07-23 / Codex.

- Decision: Record only categorical early-gate reason codes in new diagnostic
  metadata.
  Rationale: operators need to distinguish policy ineligibility from accidental
  semantic blocking, but diagnostic fields do not need matched prompt fragments,
  raw model output, or secret values.
  Date/Author: 2026-07-23 / Codex.

- Decision: Record classifier-ineligible decisions as a distinct append-only
  event rather than an AI-interaction detail row, and make the write best effort.
  Rationale: no model interaction occurred, the event needs only bounded route
  status and reason categories, and observability must never alter the creation
  result.
  Date/Author: 2026-07-23 / Codex.

- Decision: Repair the live submarine failure with planner instruction, not by
  weakening output policy or retrying a safety failure.
  Rationale: the classifier selected the intended supported template; only the
  model-authored summary repeated raw movement wording. Keeping strict output
  validation fail-closed preserves the accepted safety boundary.
  Date/Author: 2026-07-23 / Codex.

- Decision: Assemble dodge/collect interpretation text on the server after
  validating the corresponding raw model fields through the unchanged
  centralized safety policy.
  Rationale: fixed generic theme, role, objective, assets, and summary values
  make the plan contract deterministic, while retaining every raw field solely
  for validation ensures unsafe model output still fails closed and remains
  non-retryable. Raw values are not persisted or included in the signed plan
  token. Validated proposal labels retain prompt-specific theming.
  Date/Author: 2026-07-23 / Codex after local review.

## Outcomes & Retrospective

C1 is merged into the integration branch. Its behavioral red first showed
`drive a submarine` returning `false` from eligibility and the action logging
`not_attempted_ineligible` with no classifier call. The green implementation
uses a distinct raw-input policy at eligibility and for the trusted
`plan.sourcePrompt`, while model-authored output keeps the strict positive
policy. The first local review correctly identified additional ambiguous
movement tokens in the new input gate; after removing those token bans and
adding positive counterfactuals, focused results are 53/53 starter-generation
tests and 44/44 action tests. The post-review `npm run verify` passed 65 files /
653 tests, ESLint, and TypeScript, and the fresh local code-reviewer returned no
findings. PR #240's GitHub reviewer raised a concern about relaxed raw
soft-projectile wording; the thread was answered and resolved because raw input
cannot become a created mechanic unless the server-owned classification and
trusted template support it, while all model-authored promises remain strict.

C2's first red showed `available_starter_families` missing from the outbound
classifier request while the valid submarine fixture already passed local
validation. The focused green is 23/23 tests: request context now joins each
available template to the validator's authoritative family, primary category,
and exact supported abstract capabilities. The first local review then found
three implementation gaps in the join and one stale plan sentence; all were
addressed. A fresh review then found the duplicate-row cardinality gap; that is
also fixed. The final focused result is 24/24, and `npm run verify` passes 65
files / 656 tests, ESLint, and TypeScript. The final local review returned no
findings and independently reran the focused suite 24/24.

C2 is now merged through PR #241 at `279028f`. C3's behavioral red showed an
invalid family/capability combination triggering the existing second call with
no corrective metadata. The final focused green is 71/71: the first invalid result
now exposes a bounded stage/code/path diagnostic, the action forwards it only
after the existing fresh consent check, and the adapter re-sanitizes it before
the second request. The first local review's malformed-tool-call finding is
fixed with text-decline versus invalid-shape separation and action/adapter
coverage. The follow-up malformed tool-free distinction is also covered.
`npm run verify` passes 65 files / 662 tests, ESLint, and TypeScript. Final local
review returned no findings and independently passed 71/71 focused tests plus
diff-check. PR #242 received the GitHub reviewer `+1` and squash-merged at
`116e3ee`.

C4's behavior and local acceptance are complete: early no-model routes have
bounded consent-gated append-only observability, and its best-effort
implementation cannot change the user result. The first live attempt confirmed
the exact request reaches the
intended template, then exposed a planner-output wording gap at the unchanged
strict safety gate. After advisory wording failed a second live attempt, the
final implementation validates the raw model interpretation and then uses
server-owned bounded dodge/collect text plus validated proposal labels. The
repaired planner contract and action suites pass 76/76; the full serial gate
passes 65 files / 667 tests plus ESLint and TypeScript, and final local review
returned no findings.

The live confidence run completed 10/10 plan cards. Bounded event metadata for
each run recorded `attempted_plan_ready`, `pixi-dodge-collect-arcade`,
`classifier_attempt_count: 1`, and `planner_attempt_count: 1`:

| Attempt | User-visible outcome | Internal template | Classifier attempts | Planner attempts |
| --- | --- | --- | ---: | ---: |
| 1 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 2 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 3 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 4 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 5 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 6 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 7 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 8 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 9 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |
| 10 | Plan card | `pixi-dodge-collect-arcade` | 1 | 1 |

Accepting attempt 10 created project
`79095247-1e3a-462a-872f-e73c88470545`. Read-only inspection of version 1 of
its `game-document-v1` found `bubble-submarine-01` and a `Submarine` player,
`Sea Gem` collectible, `Shark` hazard, `top-down-movement`, `collection`, a
`dodge-collect` arcade-loop mode, deterministic collectible/hazard spawners,
and document metadata template `pixi-dodge-collect-arcade`.

Initiative completion now requires only C4's GitHub PR/check/reviewer cycle,
squash merge to the integration branch, and the final integration-PR review
while leaving that PR unmerged.

At each slice boundary, update this section with the behavior delivered, any
remaining gap, and whether the next slice assumptions still hold. Do not mark
the plan complete after C1 alone: that would merely replace the misleading
fallback with the already reproduced invalid-classifier error.

## Context and Orientation

The repository is a Next.js application whose starter creation flow begins in
`app/(app)/my-games/NewGameStarterModal.tsx` and submits to
`createV1ProjectFromStarter` in `app/(app)/my-games/actions.ts`. The action calls
`prepareV1StarterPlanForUser`, which first builds a deterministic outcome through
`buildStarterPromptCreationOutcome` in
`lib/starter-prompts/starterGeneration.ts`.

A deterministic fast path is a local parser that immediately recognizes known
prompt shapes without a model call. When that parser produces the special
unknown fallback plan, `isAiStarterPlannerFallbackEligible` decides whether a
safe prompt may continue to the consent-gated classifier. The current helper
requires the fallback plan shape and also calls
`hasPlannerIneligibleRetryPrompt`. That latter function reuses broad text rules
which include ambiguous game-design words.

The structured classifier is implemented by
`starterAnthropicCapabilityClassifierClient` in
`lib/starter-prompts/plannerAnthropic.ts`. It makes a forced Anthropic tool call
at temperature zero and parses a `StarterCapabilityClassification`. That value
contains support level, starter family, required capabilities, unsupported
capabilities, a recommended template ID, and a bounded normalized goal. The
pure validator and the family-to-template compatibility matrix live in
`lib/starter-prompts/starterCapabilityClassifier.ts`.

Runtime template metadata lives in
`lib/starter-prompts/templateCatalog.ts`. Runtime capability IDs describe the
actual Pixi builder systems, while classifier capability IDs describe requested
gameplay intent. Both are valid layers, but the classifier must receive the
abstract family compatibility rules it is expected to return. It must not infer
those rules solely from the runtime IDs.

When classification succeeds with `supported_now` and an available template,
the action calls `starterAnthropicPlannerClient`. The planner now returns only
bounded interpretation and proposal fields. Server code assembles the complete
plan from the accepted classification and trusted template. The plan and all
model-owned text still pass closed-schema validation and post-planner safety
checks before the plan card is signed.

Raw AI prompt and response text are governed by the existing `ai_logging`
consent. Safety events, pseudonymization, encryption, and consent records are
locked boundaries under `AGENTS.md`. This plan may add bounded categorical
routing metadata, but must not weaken or bypass those systems.

## Plan of Work

### Milestone C1: split safe-miss eligibility from output policy

Start with a red unit test in
`lib/starter-prompts/starterGeneration.test.ts` named
`keeps safe vehicle-role wording classifier eligible`. Construct or derive the
unknown fallback for the exact submarine prompt and assert
`isAiStarterPlannerFallbackEligible` is true. In the same focused test area,
add counterfactual prompts using `pilot`, `control`, and `are`, plus explicit
online multiplayer, purchase, protected-IP, and unsafe controls that remain
ineligible or blocked through their existing boundary.

Add an action-level red test in
`app/(app)/my-games/actions.unit.test.ts` named
`attempts classification for a safe submarine collection-avoidance prompt`.
Mock external Anthropic I/O, not the local routing helper. Before production
changes, it must show that the classifier fetch is never made and the action
returns `not_attempted_ineligible`.

Extend the same action-level coverage through a valid bounded classifier and
planner response and require a plan card rather than
`attempted_unsafe_output`. This second assertion must fail before production
changes because `evaluateAiStarterPlannerOutputSafety` currently treats the
server-owned `plan.sourcePrompt` as positive planner output. Keep all
model-authored interpretation, summary, proposal, and label fields on the
strict output policy.

Refactor input eligibility so it no longer applies the complete positive-output
denylist to raw prompt text. Use the existing deterministic safety filter first.
Keep a narrow classifier-input policy for literal boundaries already locked by
the predecessor plan. The implementation may reuse small helpers for explicit
multiword product boundaries, but it must not add patterns that infer whether
`drive` means racing, whether `fly` means a flight simulator, or similar
semantic questions. Apply that same raw-input field intent when the trusted
source prompt is revalidated after planning; do not weaken validation for any
model-authored output. Rerun the two focused test files and preserve every
negative fixture.

### Milestone C2: align classifier context with validation

Add a red test in `lib/starter-prompts/plannerAnthropic.test.ts` named
`sends family-specific abstract capabilities in classifier context`. Inspect the
outbound mocked request and require the dodge/collect family entry to include its
family ID, template ID, primary category, and exactly the abstract capability
IDs accepted by `STARTER_CAPABILITY_MATRIX`. Require the maze family to own
`patrol-hazards`, proving the context distinguishes the two.

Expose the smallest read-only lookup or context builder needed from
`lib/starter-prompts/starterCapabilityClassifier.ts`. Do not create a second
hand-maintained matrix in `plannerAnthropic.ts`. Join that family data to the
existing available entries in `templateCatalog.ts`, so the model sees both the
classifier capabilities it may return and the runtime template summary it is
selecting. The system or tool description should state that ordinary hazards are
`avoidance`; `patrol-hazards` is reserved for the maze patrol family.

Keep `validateStarterCapabilityClassification` authoritative. The request
context improves compliance but does not replace local validation. Add a valid
submarine-shaped classifier fixture using `dodge-collect-arcade`, required
`avoidance`, `bounded-single-scene`, `collection`, `collectible-pickups`, and
`top-down-movement`, no unsupported capabilities, and
`pixi-dodge-collect-arcade`. Prove it validates without adding
`patrol-hazards` to the family.

### Milestone C3: add bounded classifier repair guidance

Add the first red action test in
`app/(app)/my-games/actions.unit.test.ts` named
`includes bounded validation guidance in a recoverable classifier retry`. The
first mocked tool payload should select a real family but include an incompatible
capability. The second payload should be valid. Before implementation, two calls
may occur, but the second request contains no repair metadata.

Extend invalid classifier results with a bounded diagnostic shape equivalent to:

    type StarterClassifierInvalidOutputDiagnostic = {
      stage: "response_json" | "response_shape" | "tool_payload" | "classification_contract";
      codes: string[];
      paths: string[];
    };

Use fixed allowlists and the same maximum item bound used by planner diagnostics.
Unknown codes or path segments become `$unknown`. The diagnostic must never
contain rejected values, raw prompt fragments, validator messages, raw response
text, URLs, headers, or environment data.

Let `safeStarterCapabilityClassifierCall` carry that diagnostic only to the
already authorized second attempt. The first request omits repair guidance. The
action must re-check `ai_logging` before retry exactly as it does today. Explicit
declines, valid unsupported classifications, transport failures, missing or
revoked consent, and safety decisions remain single-attempt or non-retryable
according to existing behavior.

Add an adapter test proving arbitrary diagnostic input is sanitized before it
enters the outbound request. Keep the temperature-zero forced tool request and
the maximum of two classifier calls unchanged.

### Milestone C4: make early routing diagnosable and prove the result

Add a red action test named
`logs a bounded reason when a starter prompt is classifier-ineligible`. Use an
explicit product-scope prompt such as online multiplayer so the new C1 behavior
does not make the fixture eligible. Require a categorical reason code in
consent-gated routing metadata and assert that matched terms and raw prompt text
are absent from the diagnostic object. Existing consent behavior still controls
whether any AI-interaction detail is stored.

Implement the smallest logging change that records a bounded early decision.
Prefer an allowlisted reason such as `explicit_product_scope`,
`protected_ip`, `safety_blocked`, or `$unknown`; do not expose regex matches.
If the existing `ai_interaction` abstraction is not appropriate for a route that
made no model call, use the existing append-only event path with a distinct
bounded routing event rather than pretending a model interaction occurred.
Document that choice in the Decision Log before committing.

After focused and full verification, update
`docs/product/working-features.md` to describe safe-miss classification in the
post-merge state. Reconcile the Progress, Surprises & Discoveries, Decision Log,
and Outcomes sections of both predecessor starter ExecPlans so they no longer
claim complete coverage of safe semantic misses. Keep this plan current with
the actual red and green output from every slice.

Finally run the exact local UI prompt ten consecutive times with the configured
local test account and active `ai_logging` consent. Every run must reach a plan
card. The internal selected template must be
`pixi-dodge-collect-arcade`, while the child-facing description may use generic
collection-and-avoidance language. Accept one plan and verify, using read-only
local database inspection, that the persisted document contains a submarine
player, sea-gem collectibles, shark hazards, and the expected dodge/collect
arcade systems. Do not delete existing projects or reset the local database for
this confidence run.

## Concrete Steps

Run all commands from:

    C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app

Before C1, confirm the integration base is current and the worktree is clean:

    git switch feat/llm-interpreted-creation
    git pull --ff-only
    git status -sb

For each slice, create its named branch from the updated integration branch.
State the `AGENTS.md` slice plan before editing. Follow red, green, and optional
refactor exactly. Capture the first expected behavioral failure; if it fails for
a different reason, stop and update this ExecPlan before production edits.

The minimum focused commands across the initiative are:

    npm test -- lib/starter-prompts/starterGeneration.test.ts
    npm test -- "app/(app)/my-games/actions.unit.test.ts"
    npm test -- lib/starter-prompts/starterCapabilityClassifier.test.ts lib/starter-prompts/plannerAnthropic.test.ts
    npm run verify

Run the focused commands relevant to the slice after red and after green. Run
`npm run verify` before local review. For every non-documentation slice, invoke
the repository's required local code-reviewer against the uncommitted local
diff, triage all findings, and rerun affected focused tests plus
`npm run verify` after any code change.

Use one conventional commit and one PR per slice. Suggested commit subjects are:

    fix: allow safe starter misses to reach classification
    fix: align starter classifier capability context
    fix: guide starter classifier retries
    fix: record starter eligibility decisions

Each PR targets `feat/llm-interpreted-creation`. After pushing, wait for required
checks and the GitHub reviewer signal for the latest push, address findings, and
squash-merge only into the authorized feature branch. Every follow-up push
restarts the reviewer window.

After C4 and live acceptance, update the existing integration PR from
`feat/llm-interpreted-creation` to `main`. Complete its latest checks and GitHub
reviewer loop and leave it open. Do not merge it to `main` without Tony's
explicit approval.

## Validation and Acceptance

Unit acceptance requires a red-first test for every code slice, green focused
tests, and a green `npm run verify`. Local review is required before every
non-documentation commit. GitHub review is required after every push.

Behavioral acceptance requires all of the following:

1. The exact `drive a submarine` prompt is a safe deterministic miss and reaches
   the classifier when active `ai_logging` consent permits it.
2. The trusted source prompt is not rejected after planning merely because it
   contains ambiguous gameplay wording, while model-authored positive promises
   remain under strict output policy.
3. `drive`, `pilot`, `control`, and `are` variants do not change the broad
   collection-and-avoidance classification outcome.
4. Explicit safety, privacy, purchase, online-account, multiplayer, social, and
   protected-IP boundaries preserve their existing fail-closed behavior.
5. The classifier request includes family-specific abstract capabilities from
   the same trusted data used by local classification validation.
6. The dodge/collect family does not gain `patrol-hazards`; ordinary sharks are
   represented by the existing avoidance capability and bounded template hazard
   behavior.
7. A first invalid supported-family capability combination results in exactly
   one consent-authorized retry containing bounded codes and paths.
8. First attempts omit repair guidance, valid unsupported classifications are
   not retried, and terminal invalid output still produces a truthful temporary
   error after two attempts.
9. Diagnostic metadata contains no rejected model values, raw model output,
   secret values, or unbounded prompt fragments.
10. Early ineligible routing records a bounded categorical reason when the
   applicable existing consent policy permits the event.
11. Ten consecutive local submissions of the exact prompt return plan cards
    using `pixi-dodge-collect-arcade` internally.
12. Accepting one plan creates a persisted playable document with submarine,
    sea-gem, and shark labels plus the existing dodge/collect systems.
13. No new template, semantic prompt regex routing, migration, package, external
    service, or weakened safety/consent behavior is introduced.

If any live run fails, do not declare the initiative complete. Read the newest
bounded event, add a red regression for the observed stage, update Surprises &
Discoveries, and revise the affected milestone before changing behavior.

## Idempotence and Recovery

All unit and verification commands are safe to rerun. The local confidence run
may create one project only after ten plan cards succeed. Do not reset Supabase,
delete user projects, clear consent records, or discard unrelated worktree
changes to obtain a clean test state.

If a slice is interrupted, inspect `git status -sb`, this plan's Progress
section, and the most recent test transcript. Resume the same red, green, or
review phase. Never use `git reset --hard`, force-push, or discard user changes.

If C1 exposes a prompt that appears safe but falls under a locked safety or
privacy decision, stop and record the exact category without raw sensitive text.
Do not broaden eligibility until the plan explains why the locked boundary still
holds.

If C2 cannot express the family rules without duplicating the matrix, refactor a
read-only catalog projection from `starterCapabilityClassifier.ts`; do not add a
second hand-maintained capability list. If the Anthropic tool schema cannot
represent a useful cross-field restriction, keep the schema bounded, send the
trusted family context in the request, and rely on the existing local validator
plus C3 repair guidance.

If C3 diagnostics would require including a rejected value or validator prose,
use `$unknown` and the nearest allowlisted stage, code, and path. Diagnostic
precision is secondary to privacy and boundedness.

If local model output selects catch/avoid instead of the decided dodge/collect
template after C2, treat that as a failed acceptance run. Inspect the bounded
classification and improve catalog-backed selection guidance; do not add a
submarine regex or accept nondeterministic template choice.

## Artifacts and Notes

The original reproduced UI result was:

    support level: supported_with_constraints
    category: story-adventure-rpg
    template: pixi-top-down-adventure
    capabilities: pixi-top-down-adventure-shell

The pure eligibility comparison was:

    drive a submarine  -> eligible false
    pilot a submarine  -> eligible true
    are a submarine    -> eligible true

The bounded live classifier payload after bypassing the input gate selected:

    supportLevel: supported_now
    starterFamily: dodge-collect-arcade
    recommendedTemplateId: pixi-dodge-collect-arcade
    requiredCapabilities included: patrol-hazards

The validator rejected that payload as an unsupported family capability
combination. The eligible `pilot` control then recorded:

    status: invalid_output
    reason: invalid_classifier_output
    routing_status: attempted_invalid_output
    classifier_attempt_count: 2

These artifacts contain enough bounded evidence to start C1 through C3. No raw
Anthropic response body should be checked into the repository.

## Interfaces and Dependencies

Use the existing Anthropic Messages adapter, forced tool selection,
`STARTER_CAPABILITY_MATRIX`, `STARTER_TEMPLATE_CATALOG`,
`validateStarterCapabilityClassification`, `validateStarterPromptPlan`, and
post-planner safety functions. Do not add another model provider, parser library,
package, database table, migration, or environment variable.

At the end of C1, `isAiStarterPlannerFallbackEligible(plan)` remains a pure
boolean function over a validated fallback plan. Its input policy must be
separate from positive planner-output validation. The exact helper names may
differ, but code must make the field-intent boundary obvious.

At the end of C2, expose a read-only classifier family context equivalent to:

    type StarterClassifierFamilyContext = {
      starterFamily: StarterCapabilityClassifierFamilyId;
      templateId: string;
      primaryCategory: StarterPromptCategoryId;
      supportedCapabilities: readonly StarterCapabilityClassifierCapabilityId[];
      templateName: string;
      summary: string;
      constraints: readonly string[];
    };

The outbound JSON naming may use snake case, but values must derive from the
trusted matrix and template catalog. `patrol-hazards` belongs only to the family
whose validator entry supports it.

At the end of C3, invalid classifier output may carry a bounded diagnostic and
`StarterCapabilityClassifierInput` may carry optional repair guidance. The
first request omits it. Only the second existing attempt may include it after a
fresh consent check. Store or log only allowlisted stage, code, path, and attempt
metadata.

At the end of C4, early classifier ineligibility has a bounded categorical reason
available to the action and its logging path. The exact event shape may follow
the existing event contract, but it must truthfully distinguish a no-model route
decision from an Anthropic interaction.

## Revision Notes

- 2026-07-23 / Codex: Recorded C1's behavioral red and focused green evidence.
  The exact submarine prompt now reaches classification and survives the
  post-planner source-prompt check without weakening model-authored output
  policy; full verification and review remain pending.

- 2026-07-23 / Codex: Addressed GitHub review by making C1 cover the second
  raw-prompt policy boundary in post-planner safety. The server-owned
  `plan.sourcePrompt` now has an explicit red regression and planned field-intent
  remedy, while model-authored output remains strictly validated.

- 2026-07-23 / Codex: Created this follow-up after local reproduction proved the
  exact submarine prompt was blocked before classification by the ambiguous term
  `drive`, and a classifier replay then exposed a hidden family-capability
  context mismatch involving `patrol-hazards`. The plan adds four serial slices
  against `feat/llm-interpreted-creation`, preserves all locked safety and consent
  boundaries, rejects more semantic regex routing, and requires ten successful
  live plan cards plus one verified created game before closeout.
