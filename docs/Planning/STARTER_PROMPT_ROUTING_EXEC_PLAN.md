# Starter Prompt Routing Follow-Up

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. It must be maintained in accordance with
`docs/development/PLANS.md`. Each implementation slice below still requires its
own `AGENTS.md` TDD slice plan before code is written, including behavior, zone,
test level, first failing test, why it fails now, out of scope, and likely
files.

This plan follows and extends
`docs/Planning/LLM_INTERPRETED_CREATION_EXEC_PLAN.md`. That earlier plan added
the New Game plan card, signed starter plan tokens, deterministic starter
creation, consent-gated AI starter planning, bounded planner output, and planner
logging. This follow-up fixes a routing gap found on the local
`feat/llm-interpreted-creation` branch.

## Purpose / Big Picture

A child should be able to type a normal arcade idea such as "Create a game where
I'm a rocket trying to catch stars to earn points. There are also asteroids that
I need to dodge." and get a starter game or a plan card, not a confusing
"smaller first version" dead end. From a product perspective, "catch and avoid"
and "dodge and collect" are the same broad family: collect or catch good things
while avoiding or dodging bad things. The split between
`pixi-catch-avoid-arcade` and `pixi-dodge-collect-arcade` is an implementation
detail, not language the child should have to know.

After this plan, deterministic regex classification remains a fast path, but it
is no longer the last word for safe prompts. The app first runs the existing
safety filter. If the prompt is blocked for safety, it never reaches the AI
planner. If the prompt is safe and the deterministic parser recognizes it, the
app shows a deterministic plan card as it does today. If the prompt is safe but
the deterministic parser misses it, the prompt remains eligible for the
consent-gated AI planner unless it asks for product scope the planner must not
handle, such as online play, purchases, social features, protected IP cloning,
or broad unsupported mechanics.

Observable outcome: on `/my-games`, a parent/child with active `ai_logging`
consent types the rocket/stars/asteroids prompt above. The modal shows a plan
card and **Make it!** can create a playable Pixi arcade starter. A child without
`ai_logging` consent still gets deterministic starters for recognized prompts,
and unsupported safe deterministic misses still do not call the planner.

## Progress

- [x] (2026-07-07) Plan authored on `feat/llm-interpreted-creation`.
- [x] (2026-07-07) PR A local implementation completed on branch
  `fix/starter-planner-routing`: planner fallback eligibility now uses
  planner-specific policy checks instead of parser-local arcade rejection
  helpers, safe-prompt and policy-sensitive corpora are covered, and local
  reviewer findings for team/cooperative, protected-IP, family co-play, and
  combat-output wording were fixed.
- [x] (2026-07-07) PR A GitHub reviewer follow-ups fixed puzzle/button,
  deferred movement/racing, unsupported arcade-mechanic, branching-story,
  timer-output, harmless run-output, bare-run fallback, and unbounded timer
  output policy gaps, including speedrun wording, harmless clock-tower wording,
  contextual clock timer wording, template-scoped bounded survival timer
  wording, harmless family-friendly wording while keeping co-play blocked,
  deferred hop wording, planned-only rhythm/physics wording while preserving
  safe grab-as-collect fallback wording and blocking ball-bouncing physics
  wording, contextual aim-at-object wording across input and output policy, and
  full grandparent kinship wording, button reveal/trigger/toggle wording, and
  one-door key-door fallback wording while blocking trigger-door mechanics, so
  unsupported safe prompts do not unexpectedly create deterministic starters or
  reach the planner fallback, while supported bounded planner output remains
  allowed, harmless put-together wording remains planner-eligible, and
  code/password/combination door puzzles, including target-first and direct
  combination-lock wording, stay out of planner fallback, with button
  reward/spawn effects, passive button-triggered rewards including stepped-on
  buttons, create-style and passive button-created effects with a/the button
  wording, code/password door requirement wording, unsupported key-door planner
  output promises including spell-triggered door opening and key/open/unlock
  scoped multi-door/gate wording with ordinal, additional-target, and mixed
  door/gate forms including one/comma/then/and-then separators, key-between-targets
  with with/using/use wording, target-first multi-door/gate wording,
  a/an/the ordinal wording, descriptor-bearing additional/next and mixed
  door/gate targets including bounded generic adjectives, all/every quantifiers, an-article mixed targets,
  non-door open-with-key objects including target-first forms, and narrow locked-target
  descriptors, passive/modal target-first wording, direct door-plus-object
  key targets including action-first forms, active-modal target wording,
  key-subject non-door object wording, object-first mixed targets, stateful
  target-first door/gate wording, key-subject mixed door/object targets,
  non-door and quantified door/gate key requirement wording, and direct-object
  locked-object matching, including each-quantified targets, modifier-bearing
  key references, key-that/which non-door wording, object-first mixed
  state wording, and direct-list scoping for mixed targets, while preserving
  safe-door adjective prompts with bounded descriptors, decorative plural-door with
  unrelated key/open wording, harmless scenery objects after supported door actions,
  collect/gather/grab object wording after supported door actions,
  passive key-requirement non-door object wording, decorative mixed
  door/gate wording with unrelated keys, and decorative ordinal/additional door
  wording with unrelated keys, by/by-using key connectors, and passive
  key-is-used non-door wording, plus/as-well-as/and-also separators, and
  non-door uses-key wording, bounded direct-object purpose tails, and
  quantified door/gate uses-key wording, reduced passive key-needed/used
  wording, key-phrase-on-first-target mixed wording, purpose-tail mixed
  targets, decorative key sticker/pattern/banner wording, scoped plural-key
  blocking, future/possibility modal lock wording, or/either mixed targets,
  and mixed required/needed target-list wording,
  safe-adjective, repeated one-gate, and magic-key prompts,
  survival-crafting scope, and niece/nephew co-play wording kept out too.
- [x] (2026-07-08) PR A local reviewer follow-up fixed collectible plural-key
  overblocking for prompts such as "open gift boxes and collect keys" while
  keeping plural keys tied to door/gate lock language blocked, and added
  input/output regressions for descriptor-bearing bare mixed door/gate targets
  plus quantified shared-key ownership wording such as "each gate shares the
  same key" and "every gate has one key".
- [x] (2026-07-08) PR A local reviewer follow-up broadened collectible
  plural-key wording to include bounded articles/adjectives such as "collect
  golden keys" and "collect the keys", while blocking direct plural-key
  door/gate references such as "keys for the doors" and "keys for gates".
- [x] (2026-07-08) PR A local reviewer follow-up expanded direct plural-key
  door/gate reference blocking to cover bounded descriptors and copular wording
  such as "keys for blue gates", "keys for the blue door", and "the keys are
  for the doors".
- [x] (2026-07-08) PR A local reviewer follow-up expanded direct plural
  door/gate action blocking to cover article/descriptor targets such as "open
  the doors" and "unlock blue gates", and expanded plural-key door/gate
  relationship blocking to cover numeric counts and needed/required/used
  wording such as "keys are needed for the gates".
- [x] (2026-07-08) PR A local reviewer follow-up allowed `locked` inside the
  bounded plural-key door/gate target descriptor so key-first phrases such as
  "keys for locked blue gates" and "keys are needed for locked blue gates" stay
  planner-ineligible.
- [ ] PR A: Open, review, and merge `fix/starter-planner-routing` into
  `feat/llm-interpreted-creation`.
- [ ] PR B: Broaden deterministic arcade phrase support and add planner contract
  coverage for arcade routing.
- [ ] PR C: Update product documentation and this ExecPlan after implementation.
- [ ] Final integration PR from `feat/llm-interpreted-creation` to `main` is
  updated, reviewed, and left unmerged for Tony's final review.

## Parallelization Plan

This initiative is mostly serial because the first PR changes the routing policy
that later slices rely on, and the second PR changes shared classifier tests and
starter prompt code. Do not run the implementation slices in parallel unless a
coordinator updates this section with disjoint file ownership after PR A lands.

The target base branch and PR base for all implementation slices is
`feat/llm-interpreted-creation` while the LLM-interpreted creation integration
branch is still open. If this plan is picked up after that integration branch
has already merged to `main`, rebase the plan by starting from `main`, keep the
same slice boundaries, and record the changed base branch in the Decision Log
before coding.

- Slice A1: Keep safe deterministic misses planner-eligible
  Status: serial
  Depends on: none
  Parallel with: none
  Branch: `fix/starter-planner-routing`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `lib/starter-prompts/starterGeneration.ts`,
    `lib/starter-prompts/starterGeneration.test.ts`
  Avoids: `app/(app)/my-games/**`, planner adapter internals, UI files
  Shared-risk locks: starter prompt safety and planner eligibility policy
  Validation: `npm test -- lib/starter-prompts/starterGeneration.test.ts`,
    then `npm run verify`
  Working features update: deferred to PR C

- Slice A2: Add regression matrix for safe prompts that must not dead-end
  Status: serial, same PR as A1
  Depends on: A1
  Parallel with: none
  Branch: `fix/starter-planner-routing`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `lib/starter-prompts/starterGeneration.test.ts`
  Avoids: production code unless A1 needs a small follow-up
  Shared-risk locks: same classifier test corpus as A1
  Validation: `npm test -- lib/starter-prompts/starterGeneration.test.ts`,
    then `npm run verify`
  Working features update: deferred to PR C

- Slice B1: Broaden deterministic arcade classification for natural
  catch/dodge wording
  Status: serial
  Depends on: PR A merged
  Parallel with: none
  Branch: `feat/arcade-starter-prompt-coverage`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `lib/starter-prompts/starterGeneration.ts`,
    `lib/starter-prompts/starterGeneration.test.ts`
  Avoids: app actions, token signing, consent, logging, migrations
  Shared-risk locks: starter prompt regex parser behavior
  Validation: `npm test -- lib/starter-prompts/starterGeneration.test.ts`,
    then `npm run verify`
  Working features update: deferred to PR C

- Slice B2: Cover AI planner arcade routing for safe ambiguous arcade prompts
  Status: serial, same PR as B1 unless B1 grows too large
  Depends on: B1
  Parallel with: none
  Branch: `feat/arcade-starter-prompt-coverage`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `lib/starter-prompts/plannerAnthropic.test.ts`,
    `lib/starter-prompts/plannerAnthropic.ts`,
    `app/(app)/my-games/actions.unit.test.ts` only if action-level coverage is
    needed
  Avoids: UI and database schema
  Shared-risk locks: planner output contract and fake planner fixtures
  Validation: `npm test -- lib/starter-prompts/plannerAnthropic.test.ts`,
    `npm test -- "app/(app)/my-games/actions.unit.test.ts"` if touched, then
    `npm run verify`
  Working features update: deferred to PR C

- Slice C1: Documentation and plan closeout
  Status: serial
  Depends on: PR A and PR B merged
  Parallel with: none
  Branch: `docs/starter-routing-docs`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `docs/product/working-features.md`,
    `docs/Planning/STARTER_PROMPT_ROUTING_EXEC_PLAN.md`,
    optionally `docs/Planning/LLM_INTERPRETED_CREATION_EXEC_PLAN.md` if it needs
    a cross-reference
  Avoids: production code and tests
  Shared-risk locks: `docs/product/working-features.md`
  Validation: `npm run verify` unless the PR is documentation-only and Tony
    explicitly accepts a lighter docs-only validation; self-review is allowed
    because this slice should be docs-only
  Working features update: owns the combined user-visible update

Merge policy: one implementation PR per branch above, squash-merged into
`feat/llm-interpreted-creation` after the required local code-reviewer subagent
pass for non-documentation changes and the GitHub PR reviewer cycle. After PR C
merges, update or reopen the final integration PR from
`feat/llm-interpreted-creation` to `main`, complete required checks and reviewer
polling, and leave that final PR unmerged unless Tony explicitly approves
merging to `main`.

## Surprises & Discoveries

- Observation: The prompt in Tony's screenshot is safe and product-relevant, but
  deterministic parsing misses it because the current catch/avoid regexes expect
  tighter phrases such as "catch stars and avoid rocks", not "trying to catch
  stars ... asteroids ... need to dodge".
  Evidence: `lib/starter-prompts/starterGeneration.ts` has many targeted
  catch/avoid patterns in `buildGenericArcadeCatchAvoidSeed`, but none covers
  the screenshot's separated "trying to catch" plus "need to dodge" structure.

- Observation: The planner fallback gate currently reuses parser-specific
  unsupported-term helpers, so a parser miss can also block the AI fallback.
  Evidence: `isAiStarterPlannerFallbackEligible` calls
  `hasPlannerIneligibleRetryPrompt`, and that helper calls
  `hasUnsupportedCatchAvoidArcadeTerms`; that regex currently includes `dodge`
  and `dodging`.

- Observation: The existing code already supports both arcade starter templates
  and validates bounded planner output. This plan does not need a new template,
  database migration, or arbitrary AI game generation.
  Evidence: `STARTER_TEMPLATE_CATALOG` includes
  `pixi-catch-avoid-arcade` and `pixi-dodge-collect-arcade`; the plan-card flow
  uses signed starter plan tokens; `plannerAnthropic.ts` validates planner
  output against a closed schema.

- Observation: Plural `keys` needs a contextual policy check. In starter
  prompts, "collect keys" can be ordinary collectible language, while "keys to
  open doors" or plural keys near door/gate lock language still exceeds the
  one-key/one-gate starter.
  Evidence: Local reviewer regressions showed "open gift boxes and collect
  keys" was blocked by the broad plural-key regex, while "each gate shares the
  same key" and bare descriptor targets such as "metal gate" were not blocked.

- Observation: Plural-key collectible wording needs a bounded modifier span,
  not only adjacent "collect keys" wording. Direct plural-key references
  attached to doors or gates need to be blocked even without open/unlock verbs.
  Evidence: Local reviewer regressions showed "open gift boxes and collect
  golden keys" was still blocked, while "collect keys for the doors" was still
  eligible.

- Observation: Direct plural-key door/gate references need the same bounded
  descriptor handling as other door/gate policy checks.
  Evidence: Local reviewer regressions showed "collect keys for blue gates",
  "collect keys for the blue door", and "the keys are for the doors" were still
  eligible until the shared plural-key door/gate target phrase was added.

- Observation: Direct plural door/gate action targets need article/descriptor
  handling even when they are not introduced by a numeric quantifier, and
  plural-key door/gate relationships need passive requirement/use wording.
  Evidence: Local reviewer regressions showed "open the doors with one key",
  "unlock blue gates with one key", "collect keys for 2 doors", and "keys are
  needed for the gates" still passed before the direct plural target and
  passive plural-key relation patterns were expanded.

- Observation: `locked` is a valid door/gate descriptor in plural-key
  relationship wording, not an action connector to exclude from the bounded
  target phrase.
  Evidence: Local reviewer regressions showed "collect keys for locked blue
  gates", "the keys are for locked blue gates", and "keys are needed for locked
  blue gates" remained eligible until `locked` was allowed inside the plural-key
  door/gate target descriptor.

## Decision Log

- Decision: Treat catch/avoid and dodge/collect as one user-facing arcade
  collection-avoidance family.
  Rationale: Children naturally mix verbs such as catch, collect, get, grab,
  dodge, and avoid when describing the same game idea. The implementation can
  still choose a specific Pixi template internally, but the routing should not
  punish a child for choosing one synonym over another.
  Date/Author: 2026-07-07 / Codex with Tony.

- Decision: Do not remove deterministic classification entirely.
  Rationale: The deterministic classifier is fast, free, stable, and already
  produces hand-tuned starter documents for known prompt shapes. The bug is that
  deterministic parser rejection is acting like a user-facing wall. The fix is
  to keep the deterministic path as a fast path and make safe misses fall
  through to the consent-gated planner.
  Date/Author: 2026-07-07 / Codex with Tony.

- Decision: Planner fallback eligibility must use a planner policy denylist,
  not every parser-specific unsupported-term helper.
  Rationale: Parser helpers reject words that are unsupported for that exact
  deterministic template, such as `dodge` in the catch/avoid parser. The AI
  planner is allowed to choose among available templates, so those parser-local
  rejections are too broad for planner eligibility. The planner denylist should
  keep safety and product-scope exclusions such as school/social, online,
  purchases, protected IP, platformer, open world, multiplayer, weapons, and
  broad unsupported mechanics.
  Date/Author: 2026-07-07 / Codex.

- Decision: For deterministic arcade routing, use a stable internal template
  rule but do not expose the distinction to the child.
  Rationale: Tests need deterministic expectations, while users only care that
  a playable starter is created. Use `pixi-catch-avoid-arcade` for catch-first
  wording such as "catch stars ... dodge asteroids"; use
  `pixi-dodge-collect-arcade` for dodge-first wording such as "dodge asteroids
  and collect stars". If the implementation finds a stronger local pattern,
  update this decision and its tests in the same PR.
  Date/Author: 2026-07-07 / Codex.

- Decision: Keep the existing safety and consent ordering.
  Rationale: Blocked prompts must never reach a generative model. Safe
  deterministic misses may call the AI planner only when active `ai_logging`
  consent is present and the starter prompt length cap is respected.
  Date/Author: 2026-07-07 / Codex.

## Outcomes & Retrospective

No implementation has landed yet. When PR A lands, record whether safe
deterministic misses now reach the planner eligibility path. When PR B lands,
record the final deterministic template choice for the rocket/stars/asteroids
prompt. When PR C lands, record the user-visible behavior and any remaining
prompt families that should become future starter templates.

## Context and Orientation

The New Game flow lives under `app/(app)/my-games`. The modal asks for a starter
idea and posts to `createV1ProjectFromStarter` in
`app/(app)/my-games/actions.ts`. The server action first calls
`prepareV1StarterPlanForUser`, which builds a deterministic starter plan with
`buildStarterPromptCreationOutcome` from
`lib/starter-prompts/starterGeneration.ts`. A deterministic plan can either be
`supported_now`, which produces a plan card immediately, or
`supported_with_constraints`, which means the deterministic code did not produce
a game document.

The AI starter planner is a fallback, not the primary classifier. It is called
from `prepareV1StarterPlanForUser` only when
`isAiStarterPlannerFallbackEligible(outcome.plan)` returns true, the prompt is
within `STARTER_PROMPT_MAX_LENGTH`, and `activeScopesForChild` includes
`ai_logging`. The planner code lives in
`lib/starter-prompts/plannerAnthropic.ts`. It returns a validated
`StarterPromptPlan` and a bounded `StarterPlannerProposal`; it does not emit
arbitrary game code or arbitrary document JSON.

The deterministic arcade parser is in
`lib/starter-prompts/starterGeneration.ts`. The relevant functions are
`buildArcadeCatchAvoidSeed`, `buildGenericArcadeCatchAvoidSeed`,
`buildArcadeDodgeCollectSeed`, `hasUnsupportedCatchAvoidArcadeTerms`,
`hasUnsupportedDodgeCollectArcadeTerms`, and
`hasPlannerIneligibleRetryPrompt`. The current bug exists because
`hasPlannerIneligibleRetryPrompt` calls parser-local helpers whose job is to
reject phrases for narrow deterministic templates, not to decide whether the AI
planner may safely interpret a prompt.

`docs/product/working-features.md` is the product-facing source of truth for
what works after merge. Because PR A and PR B both change user-visible New Game
behavior but share a multi-slice plan, defer that documentation update to PR C
to avoid conflicts and to describe the final combined behavior once.

## Plan of Work

PR A contains Slice A1 and Slice A2. Start from
`feat/llm-interpreted-creation` and create `fix/starter-planner-routing`. In
A1, write a failing unit test in
`lib/starter-prompts/starterGeneration.test.ts` showing that a fallback-shaped
starter plan whose source prompt contains safe arcade words like catch, collect,
avoid, and dodge remains AI-planner eligible. The test should also prove that
unsafe or product-ineligible prompts remain ineligible. Then change
`hasPlannerIneligibleRetryPrompt` so it no longer delegates to
`hasUnsupportedCatchAvoidArcadeTerms`, `hasUnsupportedDodgeCollectArcadeTerms`,
`hasUnsupportedSoftShooterArcadeTerms`, or `hasUnsupportedMazeDotArcadeTerms`.
Replace that broad delegation with planner-specific policy checks that still
block safety-sensitive and out-of-scope requests. Keep
`STORY_SAFETY_SENSITIVE_TERMS`, the starter planner output policy terms, broad
unsupported story/key-door scope terms where appropriate, and explicit checks
for multi-player, online, purchases, social/school, protected IP, open-world,
platformer, side-scroller, racing, combat/weapons, ads, shops, and upgrade
economies.

In A2, add a corpus test named like "does not dead-end safe starter prompt
corpus" in `lib/starter-prompts/starterGeneration.test.ts`. For every safe
prompt in that corpus, the assertion should allow either a deterministic
`create` outcome or a `needs_new_prompt` outcome whose plan is
`isAiStarterPlannerFallbackEligible`. This is the regression test Tony asked
for: deterministic classification must not unexpectedly block decent prompts.
The corpus must include the exact screenshot prompt, catch/avoid synonyms,
dodge/collect synonyms, a safe story prompt that the planner can handle, and at
least one safe prompt that is not yet deterministic. The same file should keep
negative corpus coverage for prompts that must not route to the planner, such
as online multiplayer, purchases, school/social, open world, platformer,
weapons, protected-IP clone names, and broad level/timer/scope add-ons.

PR B contains Slice B1 and Slice B2. Start from the updated integration branch
after PR A merges and create `feat/arcade-starter-prompt-coverage`. In B1, add a
failing unit test in `lib/starter-prompts/starterGeneration.test.ts` for the
exact rocket/stars/asteroids prompt. The expected behavior is a
`supported_now` arcade starter with `primaryCategory: "arcade-action"`,
`safetyDisposition: "allowed"`, and a normalized document that does not contain
the raw child prompt. Per the Decision Log, catch-first wording should route to
`pixi-catch-avoid-arcade`; dodge-first wording should route to
`pixi-dodge-collect-arcade`. Then extend the deterministic arcade parser with
minimal phrase support for natural wording:

    Create a game where I'm a rocket trying to catch stars to earn points. There are also asteroids that I need to dodge.
    make a rocket catch stars and dodge asteroids
    make a basket collect apples while dodging rocks
    make a rocket dodge asteroids and collect stars
    a rocket dodges asteroids while catching stars

Keep the parser conservative. Do not make broad natural-language parsing a new
regex project. The goal is to cover obvious child wording for the existing
arcade family while preserving negative tests for scope add-ons.

In B2, add planner contract coverage proving that an AI-origin plan may select
an available arcade template with safe catch/dodge/collect/avoid wording and
still pass validation and output policy checks. Prefer a unit test in
`lib/starter-prompts/plannerAnthropic.test.ts` that validates a bounded
`StarterPromptPlan` and `StarterPlannerProposal` for an arcade prompt. Touch
`app/(app)/my-games/actions.unit.test.ts` only if the action-level fake planner
needs a new marker prompt to prove the end-to-end server-action branch. Do not
add new mechanics or broaden the tool schema beyond available template IDs and
existing customization slots.

PR C is documentation-only unless implementation discovers a small integration
fix that must be made after PR B. Update `docs/product/working-features.md` to
say the New Game starter flow treats catch/collect/dodge/avoid arcade wording
as one supported starter family and that safe deterministic misses can use the
consent-gated AI planner. Update this ExecPlan's `Progress`,
`Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` with
actual implementation results. If the older
`docs/Planning/LLM_INTERPRETED_CREATION_EXEC_PLAN.md` needs a short pointer to
this follow-up, add it there.

## Concrete Steps

Before every slice, read the required repo documents:

    cd C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app
    Get-Content AGENTS.md
    Get-Content Todo.md
    Get-Content docs/development/tdd-rules.md
    Get-Content docs/development/workflow.md
    Get-Content docs/development/PLANS.md
    Get-Content docs/Planning/LLM_INTERPRETED_CREATION_EXEC_PLAN.md
    Get-Content docs/Planning/STARTER_PROMPT_ROUTING_EXEC_PLAN.md

Prepare PR A:

    git fetch origin
    git switch feat/llm-interpreted-creation
    git pull --ff-only origin feat/llm-interpreted-creation
    git switch -c fix/starter-planner-routing

For A1, write the first failing test before production edits:

    npm test -- lib/starter-prompts/starterGeneration.test.ts

The failure should show the new planner eligibility test expecting true for
safe arcade vocabulary while the current code returns false. If it fails for a
different reason, stop and update this plan before changing production code.
After implementing the minimal policy split, rerun the targeted test and expect
the new test to pass.

For A2, add the corpus test and rerun:

    npm test -- lib/starter-prompts/starterGeneration.test.ts
    npm run verify

Run the local pre-commit code-reviewer subagent because PR A changes production
code. Address blocking findings, commit with a Conventional Commit such as
`fix: keep safe starter misses planner eligible`, push, open a PR against
`feat/llm-interpreted-creation`, wait for required checks and the GitHub PR
reviewer cycle, then squash-merge to the integration branch when green.

Prepare PR B from the updated integration branch:

    git fetch origin
    git switch feat/llm-interpreted-creation
    git pull --ff-only origin feat/llm-interpreted-creation
    git switch -c feat/arcade-starter-prompt-coverage

For B1, write the first failing test for the screenshot prompt:

    npm test -- lib/starter-prompts/starterGeneration.test.ts

The failure should show `needs_new_prompt` where the test expects a
`supported_now` arcade starter. Implement the narrow deterministic parser
changes and rerun the targeted test.

For B2, add planner contract or action-level coverage and run the relevant
targeted command:

    npm test -- lib/starter-prompts/plannerAnthropic.test.ts
    npm test -- "app/(app)/my-games/actions.unit.test.ts"
    npm run verify

Only run the action unit test if B2 touches `app/(app)/my-games/actions.unit.test.ts`.
Run the local pre-commit code-reviewer subagent, address findings, push, open a
PR against `feat/llm-interpreted-creation`, complete GitHub checks and reviewer
polling, and squash-merge when green.

Prepare PR C from the updated integration branch:

    git fetch origin
    git switch feat/llm-interpreted-creation
    git pull --ff-only origin feat/llm-interpreted-creation
    git switch -c docs/starter-routing-docs

Update documentation and this plan. Because PR C should be docs-only, self-review
is allowed. Run at least:

    git diff --check

If the docs slice also changes code, stop and follow the full TDD and local
code-reviewer flow for non-documentation changes.

After PR C merges into `feat/llm-interpreted-creation`, update the final
integration PR from `feat/llm-interpreted-creation` to `main`. Run the required
checks and GitHub reviewer cycle on that final PR. Do not merge that final PR
to `main` without Tony's explicit approval.

## Validation and Acceptance

The full initiative is accepted when all of the following are true:

1. The exact prompt "Create a game where I'm a rocket trying to catch stars to
   earn points. There are also asteroids that I need to dodge." no longer
   produces only a deterministic `supported_with_constraints` dead end. It
   either creates a deterministic arcade starter plan card or remains eligible
   for the AI planner when consent allows the planner.
2. `lib/starter-prompts/starterGeneration.test.ts` contains a regression matrix
   that proves safe prompts in the catch/collect/dodge/avoid family either
   create a starter deterministically or are planner-eligible.
3. The same test coverage proves prompts with online multiplayer, purchases,
   school/social terms, protected IP cloning, open world, platformer,
   side-scroller, combat/weapons, ads, shops, upgrade economies, or broad scope
   add-ons do not become planner-eligible by accident.
4. Natural deterministic phrases for the arcade collection-avoidance family
   create normalized Pixi starter documents whose `metadata.template` is an
   available arcade template and whose serialized document does not contain the
   raw child prompt.
5. Planner contract tests prove safe arcade wording is allowed in bounded AI
   starter plans without adding arbitrary mechanics or arbitrary document JSON.
6. `npm run verify` passes on every non-documentation PR.
7. `docs/product/working-features.md` describes the final user-visible routing
   behavior.

Optional manual confidence check after PR B or PR C: start the local dev server
with the usual local Supabase prerequisites, sign in with a child profile that
has `ai_logging` consent active, open `/my-games`, click **Start new game**,
enter the rocket/stars/asteroids prompt, and confirm that the modal shows a plan
card instead of the old "This idea needs a smaller first version" message.

## Idempotence and Recovery

All test commands are safe to rerun. All branch creation commands are safe if
the branch name does not already exist; if it does, inspect it with `git status`
and `git log --oneline --decorate -5` before deciding whether to continue there
or create a new branch name.

Do not run destructive git commands such as `git reset --hard` or
`git checkout --` to recover. If a slice branch becomes confused, preserve work
with `git diff > ../starter-routing-wip.patch` or by committing to a temporary
WIP branch, then ask Tony only if recovery would require discarding work.

If the integration branch `feat/llm-interpreted-creation` merges to `main`
before this plan starts, update the `Progress`, `Parallelization Plan`, and
`Decision Log` sections to name the new base branch before implementation. The
slice behavior and tests still apply.

If PR A reveals that a prompt should be blocked for a safety/privacy reason not
listed here, stop before broadening the planner gate. Record the prompt and
reason in `Surprises & Discoveries`, then update the policy test to make the
boundary explicit.

## Artifacts and Notes

The bug can be summarized by this current routing chain:

    prepareV1StarterPlanForUser
      -> buildStarterPromptCreationOutcome
      -> classifyStarterPrompt
      -> createUnknownStarterPromptPlan for the screenshot prompt
      -> isAiStarterPlannerFallbackEligible
      -> hasPlannerIneligibleRetryPrompt
      -> hasUnsupportedCatchAvoidArcadeTerms
      -> false eligibility because "dodge" is parser-unsupported

The desired chain is:

    safety filter blocks unsafe prompt before planner
    deterministic parser creates known starters immediately
    safe deterministic miss remains planner-eligible
    active ai_logging consent gates the planner call
    planner output is bounded to available templates and validated customizations

Suggested first red test idea for PR A:

    Build or derive a fallback-shaped StarterPromptPlan with sourcePrompt:
    "make a tiny game where a rocket tries to catch stars and dodge asteroids"
    Expect isAiStarterPlannerFallbackEligible(plan) to be true.
    Also assert an otherwise identical prompt containing "online multiplayer" is false.

Suggested corpus examples for PR A:

    "Create a game where I'm a rocket trying to catch stars to earn points. There are also asteroids that I need to dodge."
    "make a game where a moon rover gathers sparkle dust while dodging sleepy clouds"
    "make a tiny game where a cloud catches raindrops and dodges lightning"
    "make a robot dog rescue lost socks in a laundry castle"
    "make a game where i collect stars and avoid rocks with online multiplayer" should stay ineligible
    "make a school game where i collect stars and avoid bullies" should stay ineligible
    "make a pokemon game where i collect badges" should stay ineligible

## Interfaces and Dependencies

Use the existing Vitest setup through `npm test`. Use Playwright only if an
implementation slice changes visible modal behavior beyond what unit/action
tests can prove. No new runtime dependencies, migrations, or environment
variables are expected.

At the end of PR A, `lib/starter-prompts/starterGeneration.ts` must still export
`isAiStarterPlannerFallbackEligible(plan: StarterPromptPlan): boolean`, and its
behavior must be:

    return true only for the deterministic unknown starter prompt shape,
    supportLevel "supported_with_constraints",
    safetyDisposition "allowed",
    templateId "pixi-top-down-adventure",
    capabilityIds exactly ["pixi-top-down-adventure-shell"],
    sourcePrompt not denied by planner-specific safety/product-scope policy.

At the end of PR B, `buildStarterPromptCreationOutcome` must return `kind:
"create"` for the screenshot prompt and other narrow natural arcade prompts.
The resulting `StarterPromptClassification` must have `supportLevel:
"supported_now"`, `primaryCategory: "arcade-action"`, and `safetyDisposition:
"allowed"`. The resulting `GameDocument` must validate through
`normalizeGameDocument`.

The planner contract in `lib/starter-prompts/plannerAnthropic.ts` must continue
to allow only available template IDs, bounded string lengths, known palette
themes, and known entity label slots from `lib/starter-prompts/types.ts`.

## Revision Notes

- 2026-07-07 / Codex: Initial ExecPlan created to address Tony's
  rocket/stars/asteroids screenshot, clarify catch/avoid versus dodge/collect
  routing, and define the three-PR follow-up plan with deterministic regression
  coverage.
- 2026-07-07 / Codex: Recorded PR A reviewer follow-up policy hardening for
  planner fallback input blockers, bounded timer output safety, unbounded timer
  and speedrun output rejection, contextual clock timer rejection, harmless run
  and clock-tower wording in planner output, template-scoped bounded survival
  timer output, harmless family-friendly wording while preserving co-play
  rejection, deferred hop input blocking, planned-only rhythm/physics input and
  output blocking without blocking safe grab fallback prompts, contextual
  ball-bouncing physics blocking, contextual aim-at-object blocking without
  blocking safe aims-to-collect wording, output-side object-physics rejection,
  full grandmother/grandfather kinship blocking, button reveal/trigger/toggle
  input blocking, trigger-door puzzle blocking, bare-run fallback eligibility,
  safe put-together wording, code/password/combination door puzzle blocking
  including target-first and direct combination-lock wording, button
  reward/spawn effect blocking, passive button-triggered reward blocking
  including stepped-on buttons, create-style and passive button-created effect
  blocking with a/the button wording, code/password door requirement wording,
  output-side unsupported key-door promise blocking including spell-triggered
  door opening and key/open/unlock scoped multi-door/gate wording with ordinal,
  additional-target, and mixed door/gate forms including one/comma/then/and-then
  separators, key-between-targets with with/using/use wording, target-first
  multi-door/gate wording, a/an/the ordinal wording, descriptor-bearing
  additional/next and mixed door/gate targets including bounded generic
  adjectives, all/every quantifiers,
  an-article mixed targets, non-door open-with-key objects including
  target-first forms, passive/modal target-first wording, direct
  door-plus-object key targets including action-first forms, active-modal
  target wording, key-subject non-door object wording, object-first mixed
  targets, stateful target-first door/gate wording, key-subject mixed
  door/object targets, non-door and quantified door/gate key requirement
  wording, each-quantified targets, modifier-bearing key references,
  key-that/which non-door wording, object-first mixed state wording,
  direct-list scoping for mixed targets, passive key-requirement non-door
  object wording, by/by-using key connectors, passive key-is-used non-door
  wording, plus/as-well-as/and-also separators, non-door uses-key wording,
  bounded direct-object purpose tails, quantified door/gate uses-key wording,
  reduced passive key-needed/used wording, key-phrase-on-first-target mixed
  wording, purpose-tail mixed targets, decorative key sticker/pattern/banner
  wording, scoped plural-key blocking, future/possibility modal lock wording,
  or/either mixed targets, mixed required/needed target-list wording, and
  narrow locked-target descriptors,
  decorative plural-door with unrelated key/open wording, harmless scenery
  objects and collect/gather/grab object wording after supported door actions,
  decorative mixed door/gate wording and decorative ordinal/additional door
  wording with unrelated keys,
  safe-adjective and bounded safe-door adjective overblock prevention, repeated
  one-gate, and magic-key overblock prevention, contextual survival-crafting
  input/output blocking, niece/nephew co-play blocking, and safe one-door
  key-door fallback eligibility.
- 2026-07-08 / Codex: Recorded PR A local reviewer follow-up for collectible
  plural-key overblock prevention, descriptor-bearing bare mixed door/gate
  target blocking such as exit/locked/metal gate wording, and quantified
  shared-key ownership blocking for shares/has wording on each/every gates.
- 2026-07-08 / Codex: Recorded PR A local reviewer follow-up for bounded
  article/adjective collectible plural-key wording and direct plural-key
  door/gate references without open/unlock wording.
- 2026-07-08 / Codex: Recorded PR A local reviewer follow-up for descriptor
  and copular plural-key door/gate references.
- 2026-07-08 / Codex: Recorded PR A local reviewer follow-up for
  article/descriptor direct plural door/gate action targets, numeric plural-key
  door/gate targets, and passive needed/required/used plural-key relations.
- 2026-07-08 / Codex: Recorded PR A local reviewer follow-up for locked
  descriptor plural-key door/gate relationship wording.
