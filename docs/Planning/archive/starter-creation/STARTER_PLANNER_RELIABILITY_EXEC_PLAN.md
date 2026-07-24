# Make starter planning reliable after successful classification

> **Archived historical plan. Do not execute.** This reliability initiative
> was completed in July 2026. Its free-form planning path is superseded by the
> active AI-first semantic starter creation plans in `docs/Planning/`.

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. Maintain this document in accordance with
`docs/development/PLANS.md`.

This plan is a focused continuation of
`docs/Planning/archive/starter-creation/STARTER_PROMPT_ROUTING_EXEC_PLAN.md`.
That parent initiative
established structured classification, classifier-selected template planning,
and field-aware post-planner safety. This plan addresses the remaining live
planner reliability problem without reopening those completed routing and
safety decisions.

## Purpose / Big Picture

After this work, a safe starter prompt that the classifier already recognizes
as supported should reliably produce a starter plan instead of sometimes
falling back to a misleading `supported_with_constraints` result. The protected
regression is:

    Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.

The current classifier consistently chooses the
`collection-avoidance-arcade` family and `pixi-catch-avoid-arcade` template, but
the second model call is unstable. In a manual five-run sample on July 13,
2026, three attempts returned a plan and two returned
`invalid_planner_output`. The second call currently asks the model to recreate
the complete starter plan and capability classification even though the server
already knows most of those fields. Any harmless variation can therefore fail
validation.

The fix makes the server own deterministic plan structure and makes the model
own only bounded interpretation fields. It preserves the post-planner safety
gate, adds bounded failure diagnostics, and permits one retry for recoverable
formatting failures. A person can verify the result by entering the protected
prompt repeatedly in the local New Game modal, seeing a
`pixi-catch-avoid-arcade` plan every time, accepting one plan, and observing a
new playable game.

## Progress

- [x] (2026-07-13) Reviewed the local findings, current planner adapter,
      validator stack, action flow, and unit coverage.
- [x] (2026-07-13) Recorded the manual reliability sample: three successful
      plan responses and two `supported_with_constraints` responses in five runs.
- [x] (2026-07-13) Chose server-owned plan assembly plus a narrow planner
      interpretation contract as the primary fix.
- [x] (2026-07-13) Slice R1 implemented bounded invalid-planner stages and
      issue codes on `fix/starter-planner-diagnostics`. Red tests first failed
      because diagnostics and `max_tokens` handling were absent; focused suites
      then passed with 17 planner tests and 36 action tests, and `npm run verify`
      passed with 65 files / 641 tests followed by lint and typecheck. The first
      full rerun hit an unrelated admin-session timeout; that focused test passed
      4/4 on retry before the complete verification gate passed.
- [x] (2026-07-13) Slice R2 implemented the bounded interpretation tool
      contract and server-owned plan assembly on
      `fix/starter-server-owned-plans`. The red adapter test first observed the
      missing deterministic request configuration (`temperature` was absent),
      then the focused planner, plan-contract, starter-generation, and action
      suites passed with 128 tests. The complete verification gate passed with
      65 files / 642 tests followed by lint and typecheck after two unrelated
      local Supabase seed requests transiently returned upstream-server errors;
      each affected focused suite passed before the full rerun passed.
- [x] (2026-07-13) Slice R3 implemented exactly one retry for bounded
      recoverable planner-output stages. Red action tests first showed one
      invalid interpretation returned classifier-grounded constraints instead
      of retrying, then showed two invalid responses still returned that same
      misleading classification. After implementation, a valid second response
      returns the plan card, two failures return the existing generic temporary
      error, final bounded diagnostics record `attempt_count: 2`, and explicit
      declines, transport unavailability, missing consent, and safety rejection
      are not retried. Focused planner/action/action-state suites
      passed with 59 tests; `npm run verify` passed with 65 files / 645 tests,
      lint, and typecheck.
- [x] (2026-07-13) R3's local and GitHub review loops completed. The GitHub
      reviewer found that consent needed to be rechecked immediately before a
      planner retry; a red action test reproduced the leak window, the retry
      now requires fresh `ai_logging` authorization, and the follow-up passed
      with 60 focused tests and 65 files / 646 tests in `npm run verify`.
- [x] (2026-07-13) The first post-R3 live confidence attempt failed before the
      planner. Its consent-gated event recorded `invalid_classifier_output`,
      disproving the earlier assumption that classifier output was stable.
- [x] (2026-07-13) Slice R4 implemented one retry for
      `invalid_classifier_output`, a fresh `ai_logging` consent check before
      retry, temperature-zero classifier requests, bounded terminal attempt
      metadata, and single-attempt behavior for valid unsupported results and
      unavailable calls. The first red action test returned neutral retry
      guidance after one malformed response. Review-driven telemetry and
      explicit-decline coverage brought the focused adapter/action suites to 61
      passing tests. The first full verification run hit an unrelated
      image-preview integration timeout, that exact test passed on focused
      retry, and the final complete rerun passed 65 files / 649 tests, lint, and
      typecheck.
- [x] (2026-07-13) The post-R4 confidence run returned two consecutive plan
      cards, then one classifier-supported catch/avoid result was rejected by
      the post-planner safety gate. The bounded event recorded
      `attempted_unsafe_output` with one classifier and one planner attempt, but
      the boolean safety result did not identify a failing field or policy.
- [x] (2026-07-13) Slice R5 refactored the boolean post-planner safety result
      into the same fail-closed decision plus bounded policy codes and stable
      field paths. The red unsafe-output action test first found no diagnostic
      metadata; after implementation it records prompt-filter and aggregate
      stages without rejected text. Focused action/field-aware safety suites
      passed 95 tests; `npm run verify` passed 65 files / 649 tests, lint, and
      typecheck, and the required local reviewer returned no findings.
- [x] (2026-07-13) The post-R5 diagnostic reproduction identified one bounded
      failure: `output_policy` at `plan.intentFrame.environment`, with one
      classifier attempt and one planner attempt. No prompt-filter, aggregate,
      catalog-owned, or constraint field failed, and no rejected text was
      retained.
- [x] (2026-07-13) Slice R6 removed `environment` from the model-authored
      interpretation contract and now assembles it from the selected template
      catalog entry. The first planner test failed because the tool schema still
      required `environment`; it passed after the contract change. A local
      reviewer then identified the missing catalog length invariant, whose
      follow-up test failed before the 1-80 character validator was added.
      Focused suites passed 144 tests, `npm run verify` passed 65 files / 650
      tests, lint, and typecheck, and the final local reviewer reported no
      findings. The first live submission no longer failed environment safety,
      but both recoverable planner attempts omitted or invalidated
      `interpretation.playerRole`; bounded telemetry recorded
      `interpretation_contract` / `invalid_interpretation` at that path.
      GitHub review remains pending.
- [x] (2026-07-13) Slice R7 makes the existing recoverable planner retry a
      bounded repair request by including only the prior validation stage,
      codes, and paths. The first action test failed because the second request
      had no `repair_guidance`; focused adapter/action suites then passed 63
      tests, including sanitization and first-attempt omission. Two full runs
      encountered unrelated local Supabase upstream insert failures; each
      affected integration file passed alone, and the final `npm run verify`
      passed 65 files / 651 tests, lint, and typecheck. Local review found no
      issues. Ten consecutive live submissions then returned the
      `pixi-catch-avoid-arcade` plan card, and accepting the tenth created
      `Star Catcher: Rocket Rescue` with Rocket Ship, Star, and Asteroid
      entities plus top-down movement, collection, and arcade-loop systems.
      GitHub review remains pending.
- [ ] Run focused tests, `npm run verify`, local code review, and the GitHub
      reviewer/check loop for each non-documentation slice.
- [x] (2026-07-13) Completed ten consecutive live protected-prompt submissions
      with ten plan cards and zero constrained/temporary outcomes, then created
      and inspected one rocket/star/asteroid catch/avoid game.
- [x] (2026-07-13) Updated `docs/product/working-features.md`, this plan, and
      the parent starter-routing plan with server-owned assembly, bounded retry,
      truthful terminal behavior, and final live acceptance evidence.
- [x] (2026-07-23) Diagnosed a distinct upstream routing and classifier-contract
      gap with the submarine/sea-gems/sharks prompt. The completed R1-R7 work
      remains valid for planner reliability; the new issue is tracked separately
      in
      `docs/Planning/archive/starter-creation/STARTER_SAFE_MISS_CLASSIFIER_FOLLOWUP_EXEC_PLAN.md`.
- [x] (2026-07-23) Completed that C1-C4 follow-up without weakening planner
      safety, retry, consent, or privacy boundaries. The exact submarine prompt
      returned 10/10 plan cards using `pixi-dodge-collect-arcade`; accepted
      project `79095247-1e3a-462a-872f-e73c88470545` contains Submarine, Sea Gem,
      and Shark entities plus the existing dodge/collect systems.
- [ ] Update the existing integration PR from
      `feat/llm-interpreted-creation` to `main`, complete its reviewer/check loop,
      and leave it unmerged for Tony.

## Parallelization Plan

This initiative is intentionally serial. All seven slices modify
`lib/starter-prompts/plannerAnthropic.ts` and its contract with
`app/(app)/my-games/actions.ts`. Running them in parallel would create merge
conflicts and could let the retry slice encode assumptions from the old planner
contract. Each slice starts only after the previous slice has merged into
`feat/llm-interpreted-creation`.

- Slice R1: report bounded planner validation diagnostics.
  Status: serial.
  Depends on: none.
  Parallel with: none.
  Slice branch: `fix/starter-planner-diagnostics`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: `lib/starter-prompts/plannerAnthropic.ts`,
  `lib/starter-prompts/plannerAnthropic.test.ts`,
  `app/(app)/my-games/actions.ts`, and focused action tests.
  Avoids: deterministic semantic routing, classifier intent rules, template
  additions, database migrations, auth, consent, and UI components.
  Shared-risk locks: planner result types and consent-gated starter interaction
  logging.
  Dev-server port: none required for implementation; use port 3000 only for the
  final manual confidence run.
  Validation: focused planner and action unit tests, then `npm run verify`.
  Working-features update: deferred to R3 because R1 has no user-visible
  behavior.

- Slice R2: assemble complete starter plans on the server.
  Status: serial.
  Depends on: R1 merged.
  Parallel with: none.
  Slice branch: `fix/starter-server-owned-plans`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: planner adapter and tests, a colocated pure plan-assembly module and
  tests if separation improves clarity, action wiring, and action unit tests.
  Avoids: deterministic semantic routing, safety denylist removal, new
  templates, database work, and unrelated New Game UI changes.
  Shared-risk locks: planner tool schema, `StarterPlannerClient`,
  `StarterPlannerResult`, and plan-token input construction.
  Dev-server port: none required for implementation.
  Validation: focused planner, plan-contract, starter-generation, and action
  unit tests, then `npm run verify`.
  Working-features update: deferred to R3 so documentation describes the final
  behavior including retry semantics.

- Slice R3: retry recoverable planner output once and finish integration.
  Status: serial.
  Depends on: R2 merged.
  Parallel with: none.
  Slice branch: `fix/starter-planner-retry`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: action retry orchestration, starter action-state mapping and tests,
  focused New Game behavior tests, `docs/product/working-features.md`, this
  ExecPlan, and the parent starter-routing ExecPlan.
  Avoids: retrying safety rejections, new routing rules, new templates,
  database migrations, and unrelated modal redesign.
  Shared-risk locks: New Game action result semantics and working-features
  documentation.
  Dev-server port: 3000 for final local verification.
  Validation: focused planner, action, action-state, and optional targeted UI
  tests, then `npm run verify` and the repeated live-prompt confidence run.
  Working-features update: owns the combined post-merge update.

- Slice R4: retry malformed classifier output once.
  Status: serial.
  Depends on: R3 merged and the post-R3 live failure captured.
  Parallel with: none.
  Slice branch: `fix/starter-classifier-retry`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: classifier request configuration, classifier retry orchestration,
  focused adapter/action tests, `docs/product/working-features.md`, this
  ExecPlan, and the parent starter-routing ExecPlan.
  Avoids: retrying valid unsupported classifications, safety decisions,
  transport failures, missing or revoked consent, new semantic regex routing,
  new templates, migrations, auth changes, and UI redesign.
  Shared-risk locks: consent-gated classifier dispatch and AI routing telemetry.
  Dev-server port: 3000 for final local verification.
  Validation: focused adapter and action tests, `npm run verify`, then the
  repeated live-prompt confidence run.
  Working-features update: extends the R3 reliability description.

- Slice R5: report bounded post-planner safety diagnostics.
  Status: serial.
  Depends on: R4 merged and the post-R4 unsafe-output event captured.
  Parallel with: none.
  Slice branch: `fix/starter-planner-safety-diagnostics`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: post-planner safety evaluation, bounded consent-gated diagnostics,
  focused action tests, and this ExecPlan.
  Avoids: accepting, rewriting, or retrying unsafe planner output; denylist
  changes; semantic regex routing; templates; migrations; auth; and UI changes.
  Shared-risk locks: post-planner safety gate and privacy-safe AI metadata.
  Dev-server port: 3000 for the diagnostic live reproduction after merge.
  Validation: focused action tests, `npm run verify`, local review, and GitHub
  review before one diagnostic live retry.
  Working-features update: not required because this slice changes bounded
  diagnostics only, not user-visible behavior.

- Slice R6: make the selected template own the plan environment.
  Status: serial.
  Depends on: R5 merged and the bounded reproduction identifying only
  `plan.intentFrame.environment` at `output_policy`.
  Parallel with: none.
  Slice branch: `fix/starter-catalog-environment`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: the template catalog contract, planner interpretation schema and
  assembly, focused planner/action fixtures, and this ExecPlan.
  Avoids: safety-policy changes, safety retries, denylist changes, classifier
  routing, semantic regex routing, new templates, migrations, auth, consent,
  and UI changes.
  Shared-risk locks: planner tool schema and server-owned intent-frame
  assembly.
  Dev-server port: 3000 for the final repeated confidence run.
  Validation: focused planner and action tests, `npm run verify`, local review,
  GitHub review, then ten live plan-card attempts and one created game.
  Working-features update: not required because the intended user-visible
  capability is unchanged; this narrows an internal model boundary.

- Slice R7: give a recoverable planner retry bounded repair guidance.
  Status: serial.
  Depends on: R6 merged and the post-R6 live event showing two identical
  `interpretation.playerRole` contract failures.
  Parallel with: none.
  Slice branch: `fix/starter-planner-repair-retry`.
  Target base and PR base: `feat/llm-interpreted-creation`.
  Owns: planner retry input, Anthropic planner request context, focused adapter
  and action tests, and this ExecPlan.
  Avoids: raw model-output feedback, safety retries, denylist changes,
  classifier routing, semantic regex routing, templates, migrations, auth,
  consent, and UI changes.
  Shared-risk locks: retry consent checks and bounded planner diagnostics.
  Dev-server port: 3000 for the final repeated confidence run.
  Validation: focused planner and action tests, `npm run verify`, local review,
  GitHub review, then restart the ten-run live confidence sequence.
  Working-features update: not required because the existing one-retry policy
  is unchanged; this makes that retry corrective rather than identical.

After the final reliability slice merges, update the existing PR from
`feat/llm-interpreted-creation` to `main`. Run required GitHub checks and the
GitHub reviewer cycle after the latest push. Resolve or respond to findings and
leave that final PR unmerged. Only Tony may approve merging the integration
branch into `main`.

## Surprises & Discoveries

- Observation: the failure is nondeterministic rather than a deterministic
  routing or denylist rejection.
  Evidence: the same prompt and local account produced three successful plans
  and two `supported_with_constraints` results in five manual attempts.

- Observation: the failed local run recorded
  `routing_status: attempted_invalid_output` and
  `reason: invalid_planner_output`, not `attempted_unsafe_output`.
  Evidence: the consent-gated local `ai_interaction` event contained status
  `invalid_output`; the browser console contained no errors.

- Observation: `invalid_planner_output` is an umbrella reason. It can represent
  invalid response JSON, response shape, complete-plan validation,
  capability-classification validation, proposal validation, field bounds, or
  cross-field mismatches.
  Evidence: `resultFromToolInput` in
  `lib/starter-prompts/plannerAnthropic.ts` collapses those paths into the same
  decline result.

- Observation: the live planner is asked to return a large nested tool payload
  within `max_tokens: 1000`, while the adapter does not inspect the response
  `stop_reason`.
  Evidence: the Messages API request in
  `starterAnthropicPlannerClient` sets that output limit and immediately parses
  content blocks. The API documents `max_tokens` as a possible stop reason and
  incomplete tool use as a case that should be retried with sufficient output
  space.

- Observation: the catalog already contains every deterministic field needed
  to assemble a validated plan after classification, including the negated
  leaderboard boundary for the catch/avoid template.
  Evidence: R2 now copies template categories, capability IDs, mechanics, and
  constraints directly from `STARTER_TEMPLATE_CATALOG`; the model returns only
  five descriptive interpretation fields, a summary, and proposal data.

- Observation: catalog category order is not a reliable primary-category
  signal for every template. `pixi-top-down-adventure` lists
  `platformer-obstacle` before `story-adventure-rpg`, while its classifier
  family and existing retry guidance use `story-adventure-rpg`.
  Evidence: the R2 GitHub reviewer identified the mismatch; a red adapter test
  reproduced it. Plan assembly and retry guidance now share one exhaustive
  classifier-family primary-category mapping and keep the other catalog
  categories as secondary facets.

- Observation: after R3, the first live confidence attempt failed in the
  classifier rather than the planner.
  Evidence: the bounded local event at `2026-07-13T13:08:35.703Z` recorded
  `status: invalid_output`, `reason: invalid_classifier_output`, and no planner
  diagnostic or attempt count. The UI showed the generic interpretation retry
  message and no plan card.

- Observation: after R4, model-output instability also appears at the strict
  post-planner safety gate.
  Evidence: two consecutive live attempts returned catch/avoid plan cards; the
  third event recorded `status: unsafe_output`,
  `reason: planner_output_failed_safety_policy`,
  `classifier_attempt_count: 1`, and `planner_attempt_count: 1`. The current
  boolean gate did not identify which bounded field or policy failed.

- Observation: the R5 reproduction isolated the failure to product-output
  policy on `plan.intentFrame.environment`.
  Evidence: the consent-gated event at `2026-07-13T13:58:41.872Z` recorded
  `safety_validation_codes: ["output_policy"]` and
  `safety_validation_paths: ["plan.intentFrame.environment"]`, with no raw
  model text.

- Observation: model-authored `environment` is not needed by catch/avoid game
  generation and has only one runtime consumer across all current builders: a
  coarse story-scene background-color selector.
  Evidence: the only game-generation read of `plan.intentFrame.environment`
  is `backgroundColorForEnvironment`, which recognizes `jungle` and `village`
  and otherwise returns the existing default color.

- Observation: after R6, the environment safety rejection disappeared, but a
  completed live submission exhausted both recoverable planner attempts on the
  same model-owned field.
  Evidence: the event at `2026-07-13T14:23:56.914Z` recorded
  `status: invalid_output`, `attempt_count: 2`,
  `validation_stage: interpretation_contract`,
  `validation_codes: ["invalid_interpretation"]`, and
  `validation_paths: ["interpretation.playerRole"]`.

- Observation: the current planner retry repeats the same temperature-zero
  request without telling the model which bounded contract field failed.
  Evidence: retry orchestration reuses the accepted classification and invokes
  the same planner client input; the adapter request contains no prior
  diagnostic context.

- Observation: 10/10 live success for one protected prompt proves that prompt's
  planner path, not the general eligibility of safe deterministic misses.
  Evidence: on 2026-07-23, the submarine/sea-gems/sharks prompt was blocked
  before classification by `drive`; an eligible counterfactual then exhausted
  classifier attempts because the model supplied an abstract capability the
  selected family rejects.

## Decision Log

- Decision: keep the structured classifier as the authority for support level,
  starter family, required capabilities, unsupported capabilities, and selected
  template.
  Rationale: manual runs show that classification and template selection are
  already correct. Asking the planner to infer the same classification again
  adds failure surface without adding product value.
  Date/Author: 2026-07-13 / Codex.

- Decision: the model will no longer author the complete
  `StarterPromptPlan`.
  Rationale: prompt text, age band, support level, safety disposition, template
  ID, capability IDs, template constraints, and empty policy arrays are already
  trusted server inputs. Server ownership makes those fields deterministic and
  prevents harmless model variation from invalidating a supported request.
  Date/Author: 2026-07-13 / Codex.

- Decision: retain a small model-owned interpretation object containing only
  bounded descriptive fields needed to customize the game.
  Rationale: the game-document builders need theme, player role, objective,
  and requested assets. These fields benefit from language-model
  interpretation, while the remaining plan structure does not.
  Date/Author: 2026-07-13 / Codex.

- Decision: make `environment` a required catalog-owned template default and
  remove it from the planner tool schema.
  Rationale: live diagnostics identified this unused catch/avoid free-text
  field as the remaining safety-policy instability. Catalog ownership removes
  the model failure surface without accepting, rewriting, or retrying unsafe
  output, and preserves the only current visual behavior through safe template
  defaults.
  Date/Author: 2026-07-13 / Codex.

- Decision: include only bounded prior validation stage, code, and path data in
  a recoverable planner retry request.
  Rationale: the live event proves an identical temperature-zero retry can
  reproduce the same missing field. Stable diagnostic identifiers give the
  model corrective context without returning raw rejected output, validator
  messages, prompt-filter details, or secrets. The existing fresh-consent check,
  two-attempt limit, and non-retryable safety behavior remain unchanged.
  Date/Author: 2026-07-13 / Codex.

- Decision: copy template constraints and capability IDs directly from
  `STARTER_TEMPLATE_CATALOG`.
  Rationale: catalog ownership prevents wording drift, naturally preserves
  field-aware negated boundaries, and avoids adding semantic regex routing.
  Date/Author: 2026-07-13 / Codex.

- Decision: set the planner request temperature to zero and keep forced tool
  use.
  Rationale: the planner task is bounded extraction and interpretation rather
  than open-ended ideation. A low-randomness request complements, but does not
  replace, the smaller contract and strict validation.
  Date/Author: 2026-07-13 / Codex.

- Decision: permit exactly one retry only for recoverable invalid-output
  stages.
  Rationale: a retry handles transient structured-output variation without
  creating an unbounded cost loop. Planner declines, transport unavailability,
  and post-planner safety failures keep their existing fail-closed behavior.
  Date/Author: 2026-07-13 / Codex.

- Decision: permit one classifier retry only when the first result is
  `invalid_classifier_output` and fresh `ai_logging` consent remains active.
  Rationale: the live event proves structured classifier output has the same
  transient format risk as planner output. A bounded retry addresses that risk
  without changing the classifier's product authority or retrying a valid
  unsupported classification, transport error, safety decision, or revoked
  consent.
  Date/Author: 2026-07-13 / Codex.

- Decision: add bounded field-path and policy-stage diagnostics before changing
  post-planner safety behavior.
  Rationale: the safety gate must remain fail-closed. Recording only field paths
  and policy stages can distinguish a policy false positive from unsafe model
  content without persisting rejected values or weakening any boundary.
  Date/Author: 2026-07-13 / Codex.

- Decision: do not add a generic deterministic game fallback in this plan.
  Rationale: silently replacing a requested rocket/stars/asteroids game with
  generic labels would hide planner failure and could misrepresent what will be
  created. After one retry, return a truthful temporary failure and preserve the
  accepted classifier result only in bounded logs.
  Date/Author: 2026-07-13 / Codex.

- Decision: preserve the post-planner safety filter and all consent, privacy,
  child-safety, protected-IP, and product-scope checks.
  Rationale: reliability must come from reducing duplicated model output, not
  from accepting unsafe or unsupported text.
  Date/Author: 2026-07-13 / Codex.

- Decision: future live reliability acceptance must include a counterfactual
  corpus across prompt families and ambiguous verbs, not only repeated runs of
  one protected prompt.
  Rationale: repetition detects model-output instability, while paraphrase and
  counterfactual groups detect deterministic eligibility false positives and
  classifier-contract drift. Both dimensions are required before claiming broad
  routing reliability.
  Date/Author: 2026-07-23 / Codex with Tony.

- Decision: classifier retries should receive the same kind of bounded prior
  validation identifiers already used for planner repair, without raw rejected
  output or validator prose.
  Rationale: an identical second request cannot correct a family/capability
  contract mismatch it was never shown. Bounded stage, code, and path guidance
  preserves the existing two-attempt, fresh-consent, and privacy boundaries.
  Date/Author: 2026-07-23 / Codex.

## Outcomes & Retrospective

Outcome of R1-R7 as of July 13, 2026: R1 made invalid planner output
diagnosable, R2 removed the primary structural instability, R3 added one bounded
planner retry plus truthful temporary-error exhaustion, and R4 added one
consent-gated classifier-format retry. The classifier is now the sole authority
for support and template selection. The second model call cannot author or vary
template ID, categories, capabilities, constraints, prompt, age, or policy
arrays; the server reconstructs and validates those fields. R5-R7 isolated
post-planner policy failures, moved environment text to catalog ownership, and
made planner retry corrective. The rocket prompt then returned 10/10 plan cards
and created a verified catch/avoid game.

That result closes the planner-output instability this ExecPlan was created to
address. The separate 2026-07-23 submarine reproduction then exposed an earlier
semantic eligibility false positive and hidden classifier capability-context
drift. The completed C1-C4 follow-up fixed those upstream boundaries, added
bounded classifier repair and early-route observability, returned 10/10 exact
submarine plan cards, and created a verified dodge/collect document. Raw model
interpretation still passes the unchanged fail-closed planner safety checks;
retry-count, consent, and privacy decisions recorded here remain intact.

## Context and Orientation

The New Game flow starts in `app/(app)/my-games/actions.ts`. The function
`prepareV1StarterPlanForUser` first runs deterministic starter interpretation.
When that path safely misses and AI logging consent exists, it calls the live
structured classifier. A supported classifier result supplies a family and an
available template ID. The action then calls `safeStarterPlannerCall` with the
prompt, age band, and validated classification. Both structured calls permit
one bounded invalid-output retry only after fresh `ai_logging` authorization.

`lib/starter-prompts/plannerAnthropic.ts` contains both Anthropic adapters. The
classifier tool returns a `StarterCapabilityClassification`. The planner tool
returns only a bounded interpretation, a child-facing summary, and a proposal.
The interpretation contains theme, player role, environment, objective, and
requested assets. A proposal contains a recommended game name and optional
palette and entity-label customizations.

`resultFromToolInput` validates the model-owned interpretation, summary, and
proposal. It then assembles the complete `StarterPromptPlan` from the request,
validated classifier result, and trusted template catalog before invoking
`validateStarterPromptPlan` from
`lib/starter-prompts/plannerContract.ts`. Any bounded contract failure becomes
`invalid_planner_output`; the model cannot vary source prompt, age, template,
categories, capabilities, mechanics, constraints, or policy arrays.

`lib/starter-prompts/templateCatalog.ts` is the trusted catalog of templates.
Each available template defines category IDs, capability IDs, supported ages, a
summary pattern, and constraints. These catalog fields should populate the
server-owned parts of the final plan.

`lib/starter-prompts/starterGeneration.ts` turns a validated plan into the
initial game document. Its template-specific builders use model-interpreted
fields such as `intentFrame.playerRole`, `intentFrame.objective`, and
`intentFrame.requestedAssets`. The narrower planner contract must continue to
provide those bounded descriptive values so the rocket, stars, and asteroids
appear in the generated catch/avoid configuration.

The post-planner safety check remains in
`isSafeAiStarterPlannerOutput` inside
`app/(app)/my-games/actions.ts`. It treats gameplay-facing text strictly and
uses constraint-aware validation only for `intentFrame.constraints`. The final
server-assembled plan and every model-owned string must still pass this gate
before a signed plan token is returned.

Starter interaction logging is consent-gated. The event payload may contain
bounded status metadata, but new diagnostics must never add raw model output,
secrets, or field values. A diagnostic path such as
`intentFrame.requestedAssets.2` is allowed; the rejected text at that path is
not.

## Plan of Work

### Milestone R1: make invalid output diagnosable

Start from `feat/llm-interpreted-creation` and create
`fix/starter-planner-diagnostics`. Before production edits, state the required
slice plan and add a failing unit test in
`lib/starter-prompts/plannerAnthropic.test.ts` named approximately `reports a
bounded validation stage for invalid planner tool payloads`.

Add a bounded diagnostic type to `plannerAnthropic.ts`. It must identify stages
such as response JSON, response shape, maximum-token truncation, tool payload,
plan contract, repeated classifier contract, proposal contract, cross-field
consistency, and field bounds. Reuse existing validator codes and paths where
possible. Do not include validator messages or rejected values in the returned
diagnostic.

Inspect the top-level Anthropic `stop_reason` before treating the tool payload
as complete. Classify `max_tokens` separately. Preserve the existing broad
routing statuses so callers and dashboards remain compatible, but attach the
bounded stage and codes to invalid planner results.

Thread the bounded diagnostic through `safeStarterPlannerCall` and
`logStarterPlannerInteraction`. Store only stage, codes, paths, and attempt
number in the consent-gated `starter_planner` metadata. Add action tests proving
the values are logged and raw planner text is not.

R1 is complete when malformed fixtures identify the correct stage, a
maximum-token response is distinguishable from proposal validation, existing
fail-closed behavior is unchanged, and focused tests plus `npm run verify` pass.

### Milestone R2: make the server own complete plan assembly

After R1 merges, create `fix/starter-server-owned-plans` from the updated
integration branch. The first failing planner test should be named
approximately `accepts bounded interpretation fields without a model-authored
plan or repeated classification`. It must submit a tool payload that omits both
`plan` and `capabilityClassification`; the current adapter should reject it
before implementation.

Replace the planner tool schema with a smaller schema. The model should return
a child-facing summary, recommended game name, optional palette and entity
labels, and a bounded interpretation object containing only `theme`,
`playerRole`, `environment`, `objective`, and `requestedAssets`. Do not ask the
model to echo source prompt, age, support level, safety disposition, template
ID, capability IDs, categories, template constraints, empty policy arrays, or
the classifier result.

Change `StarterPlannerClient` input so it receives the already validated
`StarterCapabilityClassification`, not merely a list of template IDs. Validate
that the classification is `supported_now`, recommends one available template,
and matches the requested template before making the external request. Send the
classification and selected catalog entry to the model as read-only context,
but do not require the model to return them.

Add a pure server-side plan assembly function. It may remain in
`plannerAnthropic.ts` if it stays small, or move to a colocated module such as
`lib/starter-prompts/plannerPlanAssembly.ts` with a colocated test. It must build
the complete `StarterPromptPlan` from the request, validated classifier result,
selected catalog entry, bounded interpretation, and child-facing summary.

The assembly function must set source prompt and age from the request, support
level from the validated classifier, safety disposition to `allowed` on this
already-safe supported route, template ID from the classifier, capability IDs
and constraints from the catalog, primary and secondary categories from the
catalog, mechanics from catalog capability IDs, and policy-related arrays to
empty arrays. It must copy the same bounded child-facing summary into the plan
and result so the two cannot drift.

Continue to run `validateStarterPromptPlan` on the assembled plan. Continue to
run proposal validation and all post-planner text safety checks. Configure the
Anthropic request for forced planner tool use and temperature zero. Choose an
output-token limit with comfortable headroom for the reduced payload, and keep
the R1 maximum-token diagnostic rather than assuming the limit can never be
reached.

Add the protected rocket regression at both adapter and action levels. Assert
that the assembled plan uses `pixi-catch-avoid-arcade`, catalog capability IDs,
catalog constraints including the negated leaderboard boundary, player role
`rocket ship` or `rocket`, requested assets for stars and asteroids, and an
objective that preserves catching and dodging. Assert that positive unsupported
gameplay text still fails the post-planner safety gate.

R2 is complete when the planner cannot vary server-owned plan fields, the
protected payload returns a valid plan from the narrow interpretation response,
all existing supported templates retain unit coverage, and focused tests plus
`npm run verify` pass.

### Milestone R3: add one recoverable retry and truthful terminal behavior

After R2 merges, create `fix/starter-planner-retry`. The first failing action
test should be named approximately `retries one recoverable invalid planner
response before returning the starter plan`. Mock only the external Anthropic
network boundary: the first planner response should be invalid at a recoverable
R1 stage and the second should contain a valid narrow interpretation. Assert
two planner requests, one classifier request, and one returned plan card.

Update `safeStarterPlannerCall` to allow at most two planner attempts. Retry
only invalid structured output, maximum-token truncation, and bounded proposal
or interpretation validation failures. Reuse the same accepted classifier
result and selected template. Do not rerun deterministic routing or the
classifier. Do not retry an explicit planner decline, missing consent,
transport unavailability, or a plan that reaches and fails the post-planner
safety gate.

Add the companion red test `returns a temporary error after two recoverable
planner failures`. On exhaustion, the action should map the failure to the
existing generic temporary creation error state rather than constructing a
`supported_with_constraints` classification. Preserve the bounded routing log
with final stage and `attempt_count: 2`. Do not show internal validation codes
to the child.

Update `docs/product/working-features.md` to say that a supported classifier
result is converted into a server-assembled, safety-checked starter plan and
that one recoverable structured-output retry is allowed. Update the parent
starter-routing ExecPlan and this plan with final evidence.

R3 is complete when retry tests prove the exact attempt policy, safety failures
remain single-attempt and fail closed, focused tests and `npm run verify` pass,
and the local confidence run succeeds.

### Milestone R4: retry malformed classifier output once

After R3 merges, create `fix/starter-classifier-retry`. The first failing
action test is `retries one invalid classifier response before preparing the
starter plan`. Mock only the Anthropic network boundary: return one structurally
invalid classifier tool payload, then a valid supported classification, then a
valid narrow planner payload. The current action should stop after the first
classifier response; after implementation it must make two classifier requests,
one planner request, and return the catch/avoid plan card.

Update `safeStarterCapabilityClassifierCall` to allow at most two classifier
attempts. Retry only `invalid_classifier_output`. Require a fresh
`ai_logging` consent check immediately before the retry and preserve truthful
attempted-invalid telemetry if authorization is absent. Do not retry a valid
unsupported classification, an explicit classifier decline, transport
unavailability, or any safety result. Record the final bounded attempt count in
the existing consent-gated starter metadata.

Set the Anthropic classifier request temperature to zero while preserving
forced tool use and strict schema validation. Add companion tests proving two
invalid payloads stop after two classifier requests, valid unsupported output
and transport failure remain single-attempt, and consent revocation prevents
the second request.

Update working-features and both starter-routing plans with the final behavior
and evidence. R4 is complete when focused tests, `npm run verify`, local code
review, the GitHub reviewer loop, ten consecutive live plan-card attempts, and
one created rocket/star/asteroid catch-avoid game all succeed.

### Milestone R5: diagnose post-planner safety rejection by field

After R4 merges and the live event records `attempted_unsafe_output`, create
`fix/starter-planner-safety-diagnostics`. Extend the existing unsafe-output
action test first so it requires bounded safety policy codes and field paths in
the consent-gated starter metadata while asserting that rejected field values
are absent. The current boolean gate should fail that assertion.

Refactor the field-aware safety evaluation to return a bounded result containing
only safe/unsafe status, policy-stage codes, and stable field paths. Preserve
the existing gameplay, constraint, aggregate, prompt-filter, child-safety, and
product-scope checks exactly. The action must still reject the same output and
must not retry it. Log the bounded diagnostic only when `ai_logging` consent is
active; never log rejected text, matched terms, validator messages, or secrets.

R5 is complete when the red test is green, existing safety tests remain green,
`npm run verify` and both reviewer layers pass, and one local reproduction
identifies the failing bounded field/policy for the next focused decision.

### Milestone R6: make environment catalog-owned

After R5 identifies `plan.intentFrame.environment` as the sole failing field,
create `fix/starter-catalog-environment`. Add the failing planner adapter test
`uses the selected template environment without asking the planner to author
it`. The request must omit `environment` from both the interpretation schema and
the model tool payload, while the assembled plan must contain the selected
catalog entry's bounded environment.

Add a required environment string to every template catalog entry so future
templates must choose this boundary explicitly. Remove `environment` from the
model-owned interpretation type, schema, parser, and test fixtures. Assemble
`intentFrame.environment` from the validated selected template. Do not accept,
rewrite, or retry rejected model text, and do not change any post-planner safety
check.

R6 is complete when the red test is green, all supported-template adapter tests
remain green, focused action and safety tests pass, `npm run verify` and both
reviewer layers pass, ten consecutive protected-prompt submissions return the
catch/avoid plan card, and accepting one creates the intended game.

### Milestone R7: turn retry into a bounded repair request

After the post-R6 event records the same interpretation field failure on both
attempts, create `fix/starter-planner-repair-retry`. Add the failing action test
`includes bounded validation guidance in a recoverable planner retry`. The
first mocked planner payload should omit `playerRole`; the test must inspect the
second Anthropic request and require the prior diagnostic stage, code, and path.
The current second request is identical and should fail that assertion.

Extend the planner client input with optional bounded repair guidance derived
only from `StarterPlannerInvalidOutputDiagnostic`. Pass it only on the existing
second recoverable attempt and only after the existing fresh `ai_logging`
consent check succeeds. Include it as a separate structured user-message field,
not system-prompt prose. Never include raw tool payloads, rejected values,
validator messages, prompt-filter matches, or safety diagnostics. Preserve the
same maximum of two planner attempts and do not make safety, explicit decline,
unavailable, or missing-consent paths retryable.

R7 is complete when request-contract and action tests prove the second request
contains bounded repair guidance, first attempts do not, consent revocation
still prevents retry, exhausted failure remains truthful, focused tests and
`npm run verify` pass, both reviewer layers pass, and the restarted ten-run
confidence sequence plus one created game succeeds.

## Concrete Steps

Run all commands from:

    C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app

Before each slice, fetch the remote and confirm the integration branch is clean
apart from explicitly preserved user-owned files:

    git fetch origin
    git status --short
    git branch --show-current

Create each slice branch from the updated integration branch only after the
prior slice merges:

    git switch feat/llm-interpreted-creation
    git pull --ff-only origin feat/llm-interpreted-creation
    git switch -c fix/starter-planner-diagnostics

Use the equivalent R2, R3, and R4 branch name for later slices. Do not discard the
untracked local findings document or any unrelated user changes.

For R1, run the new failing test first and capture the failure:

    npm test -- lib/starter-prompts/plannerAnthropic.test.ts
    npm test -- "app/(app)/my-games/actions.unit.test.ts"

For R2, run:

    npm test -- lib/starter-prompts/plannerAnthropic.test.ts
    npm test -- lib/starter-prompts/plannerContract.test.ts
    npm test -- lib/starter-prompts/starterGeneration.test.ts
    npm test -- "app/(app)/my-games/actions.unit.test.ts"

For R3, run:

    npm test -- lib/starter-prompts/plannerAnthropic.test.ts
    npm test -- "app/(app)/my-games/actions.unit.test.ts"
    npm test -- "app/(app)/my-games/starterActionState.test.ts"

For R4, run:

    npm test -- lib/starter-prompts/plannerAnthropic.test.ts
    npm test -- "app/(app)/my-games/actions.unit.test.ts"

If a red test fails for a reason other than the stated missing behavior, stop
and update this plan before production edits. After each green/refactor cycle,
run:

    npm run verify

Before every non-documentation commit, run:

    git diff HEAD --check
    git diff HEAD --stat
    git diff HEAD

Invoke the required local `code-reviewer` subagent against the complete local
diff. Triage every finding before staging. Then commit with the slice's planned
Conventional Commit subject:

    fix: expose bounded planner validation diagnostics
    fix: build starter plans from planner customizations
    fix: retry invalid starter planner output
    fix: retry invalid starter classifier output

Push each slice, open a PR targeting `feat/llm-interpreted-creation`, complete
required GitHub checks and reviewer polling, resolve findings, and squash-merge
only into that integration branch. Never merge a slice directly to `main`.

For the final confidence run, start or reuse the local app on port 3000 with the
local Supabase stack and consented test account. Enter the protected prompt ten
times through the New Game modal. Each attempt must show a plan card for
`pixi-catch-avoid-arcade`; no attempt may show
`supported_with_constraints`. Accept one plan, create the game, and verify that
the resulting game uses rocket, star, and asteroid labels with a catch/avoid
loop. Record only bounded outcomes and counts in this plan.

## Validation and Acceptance

Unit acceptance requires a red-first test for every slice and green focused
tests after implementation. `npm run verify` must pass before local review and
again after any review-driven code edits.

Behavioral acceptance requires all of the following:

1. The protected prompt's classifier result remains `supported_now`, family
   `collection-avoidance-arcade`, template `pixi-catch-avoid-arcade`, with no
   unsupported capabilities.
2. The planner tool response no longer contains a complete plan or repeated
   capability classification.
3. The server-assembled plan takes template ID, categories, capabilities, and
   constraints from trusted classifier and catalog data.
4. The plan preserves rocket, stars, and asteroids in bounded interpretation
   fields used by game-document generation.
5. Clearly negated catalog constraints remain safe, while positive unsupported
   gameplay text and mixed positive constraint requests still fail closed.
6. One recoverable invalid planner response results in exactly one retry and a
   successful plan when the second response is valid.
7. Two recoverable invalid responses produce a generic temporary error, not a
   `supported_with_constraints` classification.
8. Planner declines, unavailable requests, missing consent, and post-planner
   safety failures are not retried by this slice.
9. Consent-gated logs contain bounded stage, code, path, and attempt metadata
   without raw model output or secret values.
10. Ten consecutive local submissions of the protected prompt return the
    correct plan card, and accepting one creates the intended game.

If the ten-run check records any failure, do not declare the initiative
complete. Use the R1 diagnostic stage to update `Surprises & Discoveries`, add a
new red regression, and revise the plan before changing behavior again.

## Idempotence and Recovery

All unit and verification commands are safe to rerun. The local confidence run
may create one test project only after plan reliability has been established;
do not delete existing projects or reset the local database merely to obtain a
clean project count.

If an Anthropic response stops at `max_tokens`, preserve the diagnostic and
adjust the reduced response budget in R2 or R3 with a red test. Do not restore
the complete model-authored plan contract.

If the narrow interpretation lacks data needed by a specific existing template,
add only the smallest bounded descriptive field that has a live game-document
consumer. Do not add speculative fields, a new template, or prompt-semantic
regex extraction.

If a safety test fails after server-owned plan assembly, stop and repair the
assembly or field routing. Do not delete denylist terms, bypass the safety gate,
or mark model-owned text as catalog-owned.

If a slice is interrupted, inspect `git status`, this plan's `Progress`, and the
latest test output. Resume the same red/green/refactor stage. Do not use
destructive Git commands or discard the untracked local findings document.

## Artifacts and Notes

The initial live failure evidence is recorded in
`docs/Planning/STARTER_PROMPT_LOCAL_UI_TEST_FINDINGS.md`. The key bounded event
was:

    response_disposition: unsupported
    starter_planner.status: invalid_output
    starter_planner.routing_status: attempted_invalid_output
    starter_planner.reason: invalid_planner_output

The current unstable request asks the model for these top-level tool fields:

    plan
    capabilityClassification
    childFacingSummary
    proposal

The intended R2 request asks the model only for bounded interpretation and
customization data. The complete final plan remains subject to
`validateStarterPromptPlan` and `isSafeAiStarterPlannerOutput`.

No new environment variables, packages, migrations, external services, or
production access are required.

## Interfaces and Dependencies

At the end of R1,
`lib/starter-prompts/plannerAnthropic.ts` must export or internally use a
bounded diagnostic shape equivalent to:

    type StarterPlannerInvalidOutputDiagnostic = {
      stage: StarterPlannerInvalidOutputStage;
      codes: string[];
      paths: string[];
    };

The exact names may differ. Values and free-form validator messages must not be
included. `StarterPlannerResult` may attach this diagnostic only to an invalid
decline result.

At the end of R2, `StarterPlannerClient` must accept the already validated
classification:

    type StarterPlannerClientInput = {
      prompt: string;
      ageBand: StarterPromptAgeBand;
      classification: StarterCapabilityClassification;
    };

The model-owned interpretation must remain bounded and contain only descriptive
fields with live consumers:

    type StarterPlannerInterpretation = {
      theme: string;
      playerRole: string;
      objective: string;
      requestedAssets: string[];
    };

Each `StarterTemplateCatalogEntry` must provide a bounded `environment` string,
and server assembly must copy that value to `plan.intentFrame.environment`.

The planner proposal continues to use `StarterPlannerProposal` for recommended
name, palette, and entity labels. The server assembly function must return a
normal `StarterPromptPlan` so downstream token signing and game-document
generation do not require a second architecture migration.

At the end of R3, the planner attempt result must record attempt count and
bounded final diagnostic metadata. The public child-facing state must expose
either a validated plan card, the existing classification for genuine product
constraints, or the existing generic temporary error for exhausted operational
failure. It must never label an exhausted invalid planner response as
`supported_with_constraints`.

The implementation must use the existing Anthropic Messages endpoint,
`STARTER_TEMPLATE_CATALOG`, `validateStarterPromptPlan`,
`validateStarterCapabilityClassification`, `validateStarterPlannerProposal`,
and `isSafeAiStarterPlannerOutput`. Do not add another model provider or parser
library.

## Revision Notes

- 2026-07-13 / Codex: Created this focused reliability ExecPlan after repeated
  local testing showed three planner successes and two invalid-output failures
  for the same correctly classified rocket/stars/asteroids prompt. The plan
  chooses bounded diagnostics, server-owned plan assembly, a narrow
  model-owned interpretation contract, temperature zero, and one recoverable
  retry while preserving every existing safety and consent boundary.
- 2026-07-13 / Codex: Recorded the R1 GitHub reviewer follow-up that preserved
  the fixed `intentFrame` diagnostic path segment while numeric indexes remain
  normalized to `$index` and model-supplied segments remain `$unknown`.
- 2026-07-13 / Codex: Recorded R2 implementation evidence. The planner request
  now uses forced tool selection at temperature zero, accepts only bounded
  interpretation and proposal fields, and reconstructs a complete validated
  plan from the accepted classification and trusted template catalog.
- 2026-07-13 / Codex: Recorded the R2 GitHub reviewer follow-up that made
  classifier-family primary categories authoritative while requiring that the
  selected primary category still belong to the selected template's catalog
  categories.
- 2026-07-13 / Codex: Recorded R3 red/green evidence for one recoverable retry,
  generic temporary failure after two invalid responses, bounded attempt
  logging, and single-attempt decline, unavailable, consent, and safety paths.
- 2026-07-13 / Codex: Added R6 after bounded R5 evidence isolated the remaining
  live rejection to product-output policy on the model-owned environment field.
  The revision moves that low-value field to the trusted template catalog and
  leaves every safety and retry decision unchanged.
- 2026-07-13 / Codex: Recorded R6 red/green evidence and the local-review
  follow-up that restored the former planner schema's trimmed 1-80 character
  bound at the catalog lookup boundary.
- 2026-07-13 / Codex: Added R7 after the first post-R6 live submission exhausted
  two identical recoverable attempts at `interpretation.playerRole`. The
  revision supplies only bounded validation identifiers to the existing retry
  and does not change safety, consent, or retry-count boundaries.
- 2026-07-13 / Codex: Recorded R7 red/green evidence. The first request omits
  repair metadata, the authorized second request receives sanitized bounded
  identifiers, and the final complete verification rerun passed after isolated
  confirmation of transient local Supabase setup failures.
- 2026-07-13 / Codex: Recorded final live acceptance: 10/10 consecutive plan
  cards, followed by a created `pixi-catch-avoid-arcade` project whose persisted
  document contains Rocket Ship, Star, and Asteroid entities and the expected
  movement, collection, and arcade-loop systems.
- 2026-07-23 / Codex: Qualified the final acceptance as prompt-specific after
  the submarine/sea-gems/sharks prompt exposed an upstream `drive` eligibility
  false positive and classifier capability-context drift. Linked the separate
  C1-C4 ExecPlan and expanded future acceptance to include counterfactual prompts
  as well as repeated-run model stability.
