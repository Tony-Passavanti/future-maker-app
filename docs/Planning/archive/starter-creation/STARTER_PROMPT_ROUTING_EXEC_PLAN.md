# Starter Prompt Routing Follow-Up

> **Archived historical plan. Do not execute.** This routing follow-up was
> completed in July 2026. Its deterministic-first free-form routing direction
> is superseded by the active AI-first semantic starter creation plans in
> `docs/Planning/`.

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. It must be maintained in accordance with
`docs/development/PLANS.md`. Each implementation slice below still requires its
own `AGENTS.md` TDD slice plan before code is written, including behavior, zone,
test level, first failing test, why it fails now, out of scope, and likely
files.

This plan follows and extends
`docs/Planning/archive/starter-creation/LLM_INTERPRETED_CREATION_EXEC_PLAN.md`.
That earlier plan added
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

After this plan, deterministic starter creation remains a fast path for prompt
families it already understands, but semantic game-design interpretation moves
out of regex gates. The app first runs the existing safety filter. If the prompt
is blocked for safety, it never reaches a generative model. If the prompt is
safe and the deterministic parser recognizes it, the app shows a deterministic
plan card as it does today. If the prompt is safe but the deterministic parser
misses it, the app should use a consent-gated structured LLM classifier to
interpret intent and required capabilities, then validate that structured
classification against the starter builders the app actually has. Regex remains
appropriate for literal hard blockers such as purchases, online accounts, and
protected-IP clone names, but it should not keep trying to understand ambiguous
phrases such as `balanced`, `fire`, `shooting stars`, `party`, `pickup`, or
`dodge`.

Observable outcome: on `/my-games`, a parent/child with active `ai_logging`
consent types the rocket/stars/asteroids prompt above. The modal shows a plan
card and **Make it!** can create a playable Pixi arcade starter. A child without
`ai_logging` consent still gets deterministic starters for recognized prompts,
and unsupported safe deterministic misses still do not call the planner.

As of 2026-07-11, the fake planner path and unit tests can produce the desired
arcade plan card, but the locally running live planner path can still show the
old deterministic `story-adventure-rpg` / `pixi-top-down-adventure` fallback for
the same prompt. The remaining work in this plan is therefore production routing
reliability, not more regex coverage. The fix must separate structured intent
classification from plan generation, force structured model output where a
classification is required, and stop presenting a deterministic fallback as if
it were the final classification when the consent-gated AI path was skipped,
declined, unavailable, invalid, or rejected.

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
- [x] (2026-07-09) PR A GitHub reviewer follow-up kept planned-only pet-care
  prompts such as "feed a puppy cookies" out of planner fallback/output policy,
  while preserving decorative button wording such as "uses glitter buttons as
  decorations".
- [x] (2026-07-09) PR A local reviewer follow-up narrowed pet-care food
  blocking to explicit care/feed/give relationships and kept decorative button
  usage eligible only when it does not also include button actions such as
  pressing or tapping.
- [x] (2026-07-09) PR A local reviewer follow-up added passive pet-care
  feed/give wording and made decorative button action follow-ons robust across
  punctuation and causal wording.
- [x] (2026-07-09) PR A local reviewer follow-up narrowed pet `give/given`
  blocking so normal scoring text for pet protagonists stays safe, while
  blocking pronoun-subject button effects after decorative button clauses.
- [x] (2026-07-09) PR A local reviewer follow-up blocked indirect-object
  pet feeding wording such as "give a puppy treats", preserved `pet cat` /
  `pet dog` protagonist wording, and extended decorative-button follow-on
  blocking to `one`/`those`/`these` references.
- [x] (2026-07-09) PR A local reviewer follow-up scoped `one` decorative-button
  references away from ordinary `create one` / `make one` wording and split
  imperative `pet` verbs from `pet cat` / `pet dog` adjective wording.
- [x] (2026-07-09) PR A local reviewer follow-up blocked modal petting wording
  such as "the player can pet cats" and passive decorative-button pronoun
  actions such as "they are pressed" after decorative clauses.
- [x] (2026-07-09) PR A local reviewer follow-up made pet-care policy
  descriptor-aware for phrases such as "feed a hungry puppy cookies" and
  narrowed `for each` reward exceptions so non-collectible care wording such as
  "a puppy needs food for each level" stays planner-ineligible.
- [x] (2026-07-09) PR A local reviewer follow-up split need/require pet-food
  wording from reward-like get/receive wording and blocked bounded walk-care
  phrasing such as "take my dog for a walk".
- [x] (2026-07-09) PR A local reviewer follow-up blocked prior-pet pronoun
  feeding such as "give it treats" while allowing punctuation before explicit
  arcade reward context such as "gets treats, and avoids rocks".
- [x] (2026-07-09) PR A GitHub reviewer follow-up blocked mixed
  collect/avoid plus projectile-shooting planner text while preserving
  soft-shooter-only prompts.
- [x] (2026-07-09) PR A GitHub reviewer follow-up blocked shooter-plus-collection
  text, milk-to-pet care wording, button-triggered music effects, and bare magic
  door triggers while preserving supported soft-shooter and magic-key wording.
- [x] (2026-07-09) PR A GitHub reviewer follow-up kept ordinary "runs around"
  top-down prompts planner-eligible, while preserving contextual runner-obstacle
  blocking and adding pet eat/drink plus pick-up collection coverage.
- [x] (2026-07-09) PR A local reviewer follow-up verified that singular
  "run through hoops" runner-obstacle wording was already covered by the
  contextual `runs?` regex and added an explicit regression without changing
  production code.
- [x] (2026-07-09) PR A GitHub reviewer follow-up blocked shooter-plus-avoid
  text such as "shoot bubbles at comets and avoid asteroids" because the
  soft-shooter builder does not create a dodge/avoid hazard loop.
- [x] (2026-07-09) PR A GitHub reviewer follow-up kept ordinary "is running
  around" prompts planner-eligible, while blocking running-game and
  runner-obstacle scope plus code/spell clauses where the door target appears
  before the open/unlock action.
- [x] (2026-07-09) PR A GitHub reviewer follow-up validated aggregate AI
  planner text so unsupported mixed mechanics cannot be split across separate
  safe-looking fields.
- [x] (2026-07-09) PR A GitHub reviewer follow-up scoped planned-only
  balancing policy to object/mechanic contexts and narrowed projectile matching
  so harmless "shooting stars" and story "fire" wording remains eligible.
- [x] (2026-07-09) PR A local reviewer follow-up made balancing context
  symmetric for mechanics/systems wording and kept real projectile direct
  objects such as "throw rocks" and "shoot the bubbles" blocked.
- [x] (2026-07-09) PR A local reviewer follow-up kept noun `fire` phrases and
  idioms such as "throw a party" planner-eligible while preserving projectile
  direct-object blocking.
- [x] (2026-07-09) PR A local reviewer follow-up made the safe "shooting
  stars" exception specific to the noun phrase while keeping real "shoot stars
  at asteroids" projectile actions blocked.
- [x] (2026-07-09) PR A local reviewer follow-up made projectile exceptions
  phrase-level so "shooting stars at night" and "throw a birthday party" stay
  eligible while "throw stars" and "throw party hats" remain blocked.
- [x] (2026-07-09) PR A local reviewer follow-up blocked intransitive
  projectile actions such as "shoot at asteroids", "fire at asteroids", and
  "throw at targets" while preserving noun "fire at night" wording.
- [x] (2026-07-09) PR A local reviewer follow-up kept `balanced` adjective
  phrases such as "balanced colors while collecting balls" eligible and blocked
  counted projectile direct objects such as "shoot 3 bubbles" and
  "throw 3 rocks".
- [x] (2026-07-09) PR A local reviewer follow-up blocked direct shoot/fire
  projectile nouns such as "shoot arrows" and "fire darts" plus object-state
  balancing phrases such as "keep the ball balanced".
- [x] (2026-07-09) PR A local reviewer follow-up kept noun-fire location
  phrases such as "a fire at the castle" eligible without unblocking projectile
  action phrases such as "fire at asteroids".
- [x] (2026-07-09) PR A local reviewer follow-up kept modifier-bearing party
  idioms and noun-fire locations eligible while blocking direct projectile
  "shoot stars" / "fire stars" wording.
- [x] (2026-07-09) PR A local reviewer follow-up blocked direct target nouns
  such as "shoot asteroids" and descriptor-bearing balancing phrases such as
  "balance red balls".
- [x] (2026-07-09) PR A GitHub reviewer follow-up treated pickup/collectible
  nouns as collection in shooter-mix policy and blocked keypad/keypad-code door
  triggers.
- [x] (2026-07-09) Plan updated to stop treating PR A as an open-ended semantic
  regex project and to slot structured LLM/capability classification as the
  next implementation PR.
- [x] (2026-07-09) PR A GitHub reviewer follow-up made aggregate AI planner
  output validation composition-only, so valid one-key key-door boilerplate is
  not rejected merely because safe fields repeat "key", while split-field
  literal code/password/keypad door output and spell-triggered door output
  remain blocked. A later passive trigger follow-up also blocked "opened by a
  button" and "unlocked by a switch" wording.
- [x] (2026-07-10) PR A GitHub reviewer follow-up blocked start/turn-on button
  audio wording and bare `by/with magic` door-trigger wording.
- [x] PR A: Finish only the current safe-enough guardrail work on
  `fix/starter-planner-routing`, then merge it into
  `feat/llm-interpreted-creation` without accepting more broad semantic regex
  expansion as in-scope.
- [x] (2026-07-10) PR B local implementation added a structured capability
  classifier contract, required AI planner tool output to include validated
  capability data, kept literal hard blockers in the deterministic retry gate,
  and routed ambiguous soft-shooting, pickup, and balancing misses to the
  consent-gated planner path instead of expanding semantic retry regexes.
- [x] PR B: Replace semantic regex gating for safe deterministic misses with a
  structured LLM classifier plus capability validation.
- [x] (2026-07-10) PR B merged into `feat/llm-interpreted-creation` as PR
  #223. The rocket/stars/asteroids prompt now has action-level coverage proving
  it can return an AI-origin `pixi-catch-avoid-arcade` plan card when
  `ai_logging` consent is active and the fake planner returns a bounded
  structured capability classification.
- [x] PR C: Update product documentation and this ExecPlan after implementation.
- [x] (2026-07-11) Follow-up local implementation on
  `fix/starter-planner-template-context` added available-template catalog
  context to the live starter planner request and an action regression for the
  exact "rocket ship catching stars ... dodge asteroids" prompt.
- [x] (2026-07-11) Tony retested the exact prompt against the locally running
  feature branch and still saw the old `supported_with_constraints`
  `story-adventure-rpg` classification. Investigation showed the prior fix
  proved the fake planner path and request shape, but did not guarantee live
  model behavior or distinguish planner skip/decline/error/invalid-output
  cases in the UI.
- [x] PR D: Add planner/classifier routing observability and tests that
  distinguish no-consent, declined, unavailable, invalid, unsafe-output, and
  deterministic-fallback cases without exposing raw child text in unsafe logs.
- [x] (2026-07-11) PR D local implementation on
  `fix/starter-ai-routing-observability` added bounded server-side
  `aiRoutingStatus` values for no-consent, ineligible, plan-ready, declined,
  unavailable, invalid-output, and unsafe-output planner paths. Focused
  `npm test -- "app/(app)/my-games/actions.unit.test.ts"` first failed because
  `aiRoutingStatus` was absent, then passed with 27 tests. Local review found
  the production server action was dropping the status, so a follow-up red test
  failed until `createV1ProjectFromStarter` logged a non-sensitive diagnostic
  breadcrumb containing only the bounded routing enum. Full `npm run verify`
  passed after transient local Supabase upstream flakes were isolated by
  focused DB test reruns.
- [x] PR E: Add a forced structured live starter classifier before plan
  generation, validate its capability output with pure local code, and route
  the rocket/stars/asteroids prompt to the collection-avoidance arcade family
  without adding semantic regex gates.
- [x] (2026-07-11) PR E local implementation on
  `feat/starter-forced-classifier` added a forced Anthropic classifier tool
  request, reused the pure capability validator for live classifier payloads,
  and changed AI-eligible starter routing so a supported classifier result
  constrains the planner to the classifier-selected template. Red tests first
  failed because the classifier client did not exist and the exact
  rocket/stars/asteroids action path still returned the deterministic
  `story-adventure-rpg` fallback; after implementation, focused tests passed:
  `lib/starter-prompts/starterCapabilityClassifier.test.ts` (1 test),
  `lib/starter-prompts/plannerAnthropic.test.ts` (14 tests), and
  `app/(app)/my-games/actions.unit.test.ts` (29 tests). Full `npm run verify`
  also passed with 65 test files / 625 tests, then lint and typecheck.
- [x] (2026-07-11) PR E merged into `feat/llm-interpreted-creation` as PR
  #227 after the GitHub reviewer bot added a `+1` reaction and no checks were
  configured.
- [x] PR F: Generate the bounded starter plan from the classifier-selected
  template, clean up misleading fallback UX for AI-path failures, update product
  docs, and run the final acceptance check.
- [x] (2026-07-11) PR F local implementation on
  `fix/starter-live-routing-closeout` added classifier-grounded retry
  classification for planner decline, invalid, unavailable, and unsafe-output
  paths after a supported classifier result selects a template. The first red
  action test showed the exact rocket/stars/asteroids prompt still returned the
  old `story-adventure-rpg` / `pixi-top-down-adventure` classification when the
  planner declined after catch/avoid classification; after implementation,
  `npm test -- "app/(app)/my-games/actions.unit.test.ts"` passed with 31 tests
  and full `npm run verify` passed with 65 test files / 627 tests, then lint
  and typecheck. A GitHub reviewer follow-up then fixed the retry
  classification category for `top-down-adventure` so it uses the classifier
  family (`story-adventure-rpg`) instead of the first catalog category
  (`platformer-obstacle`).
- [x] (2026-07-11) PR F merged into `feat/llm-interpreted-creation` as PR
  #228 after the GitHub reviewer follow-up and a fresh reviewer bot `+1`.
- [x] (2026-07-11) Final integration PR #221 reviewer follow-up added a
  second `ai_logging` consent check after classifier routing but before the
  bounded planner call, and added server-side `STARTER_PROMPT_MAX_LENGTH`
  validation for direct classify submissions. Focused action tests passed with
  33 tests after the fix, and full `npm run verify` passed with 65 test files /
  629 tests, then lint and typecheck.
- [x] (2026-07-12) Follow-up branch
  `fix/starter-live-capability-validation` captured Tony's local live failure
  where Claude selected the right catch/avoid arcade family but local validation
  rejected `collectible-pickups`, then updated the capability matrix, neutral
  classifier-failure UX, and forced planner tool choice. Red tests first showed
  the live-shaped classifier output was rejected and invalid classifier output
  displayed the old top-down fallback; after implementation, focused starter
  tests passed and a direct live client sanity check returned a
  `pixi-catch-avoid-arcade` plan for the exact rocket/stars/asteroids prompt.
- [x] (2026-07-12) Final integration PR #221 reviewer follow-up made AI-origin
  catch/avoid document creation use the validated plan intent frame as the seed
  fallback when the source prompt does not match deterministic seed parsing. Red
  test first showed a valid AI catch/avoid plan with generic source text created
  a Basket/Stars/Rocks document instead of Rocket Ship/Stars/Asteroids; focused
  starter-generation and action tests passed after the fix.
- [x] (2026-07-12) Final integration PR #221 reviewer follow-up moved
  over-length classify rejection behind deterministic safety classification so
  blocked over-500-character prompts still write encrypted safety events while
  planner/model calls remain skipped. Red test first showed the safety RPC was
  not called for an unsafe over-length prompt; focused action tests passed after
  the fix.
- [x] (2026-07-12) Follow-up branch
  `fix/starter-field-aware-planner-safety` made the post-planner safety gate
  field-aware. Planner gameplay text remains strict, while clearly negated
  unsupported product boundaries in `intentFrame.constraints` are accepted.
  Red tests first showed the exact rocket/stars/asteroids plan was classified as
  `attempted_unsafe_output`; focused starter-generation and action tests then
  passed with 52 and 36 tests respectively. Local review then found mixed-clause
  and catalog-backed constraint gaps; adversarial red tests reproduced both
  before bounded negated-feature validation and exact catalog constraints made
  the focused suites green again.
- [x] (2026-07-13) Execute the focused planner reliability follow-up in
  `docs/Planning/archive/starter-creation/STARTER_PLANNER_RELIABILITY_EXEC_PLAN.md`.
  Repeated local
  testing returned three plans and two `invalid_planner_output` failures for
  the same correctly classified rocket/stars/asteroids prompt. The follow-up
  added bounded diagnostics, moved deterministic plan structure and environment
  text to trusted server/catalog ownership, narrowed the model-owned
  interpretation contract, retried malformed classifier/planner output once,
  and supplied bounded repair identifiers to the authorized planner retry
  without weakening safety or consent gates. Final acceptance returned ten plan
  cards in ten consecutive live submissions and created one verified
  rocket/star/asteroid catch/avoid game.
- [x] (2026-07-13) Reliability slices R1-R3 implemented bounded validation
  diagnostics, server-owned catalog-backed plan assembly from a narrow
  interpretation response, temperature-zero forced tool use, one recoverable
  planner retry, and a generic temporary error after retry exhaustion. Focused
  R3 suites passed with 59 tests and `npm run verify` passed with 65 files / 645
  tests, lint, and typecheck. The ten-run local confidence check and one created
  game remain before the reliability follow-up can be marked complete.
- [x] (2026-07-13) The first post-R3 live attempt exposed a separate
  `invalid_classifier_output` before planning. Reliability slice R4 adds one
  malformed-classifier retry with a fresh `ai_logging` consent check,
  temperature-zero forced tool use, bounded terminal attempt metadata, and no
  retry for valid unsupported results or unavailable calls. Review-driven
  bounded telemetry and explicit-decline coverage brought focused
  adapter/action suites to 61 passing tests; after one unrelated image-preview
  timeout passed on focused retry, the final `npm run verify` passed 65 files /
  649 tests, lint, and typecheck. The repeated live confidence run remains
  pending.
- [x] (2026-07-12) Final integration PR #221 reviewer follow-up updated all 13
  remaining Pixi Chatty/full-screen E2E setup flows from the removed one-step
  New Game controls to `See plan` -> plan-card name -> `Make it!`. The chest
  spec first timed out waiting for the old pre-plan Game name field and then
  for the old `Starter prompt` label. A browser probe of the corrected `Starter
  idea` -> `See plan` -> plan-card name -> `Make it!` flow passed, Playwright
  discovered all 13 updated tests, and `npm run verify` passed 65 test files /
  638 tests, lint, and typecheck. The full fake-service Chatty specs could not
  start while an existing Next dev server held the workspace lock.
- [x] (2026-07-23) Reproduced a new safe deterministic miss with the exact
  submarine/sea-gems/sharks prompt. The original `drive` wording was blocked
  before classification, while `pilot` and `are` variants reached the live
  classifier. An eligible control then exposed capability-context drift when
  `patrol-hazards` was rejected for the selected dodge/collect family.
- [x] (2026-07-23) Executed the serial C1-C4 follow-up in
  `docs/Planning/archive/starter-creation/STARTER_SAFE_MISS_CLASSIFIER_FOLLOWUP_EXEC_PLAN.md`:
  narrow
  pre-classifier decisions to literal boundaries, derive classifier context from
  trusted capability rules, add bounded classifier repair guidance, and close
  with observable multi-prompt live acceptance. The exact submarine prompt
  returned 10/10 plan cards using `pixi-dodge-collect-arcade`, and accepted
  project `79095247-1e3a-462a-872f-e73c88470545` persisted Submarine, Sea Gem,
  and Shark entities with the existing dodge/collect systems.
- [ ] Final integration PR from `feat/llm-interpreted-creation` to `main` is
  updated, reviewed, and left unmerged for Tony's final review.

## Parallelization Plan

This initiative is serial. PR A changed the routing guardrail policy, PR B added
the first structured capability-classification contract, PR C updated the
documentation, and the template-context follow-up improved the live planner
request. Tony's 2026-07-11 local retest showed that those completed slices are
not sufficient for production routing reliability. PR D, PR E, and PR F now
continue the same initiative by adding observable failure states, a forced
structured classifier, fixed-template plan generation, and fallback UX cleanup.
Do not run these slices in parallel unless a coordinator rewrites this plan with
disjoint file ownership; the current shared files make parallel work more
expensive than useful.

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

- Slice B1: Add structured starter capability classification contracts
  Status: serial
  Depends on: PR A merged
  Parallel with: none
  Branch: `feat/starter-capability-classifier`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `lib/starter-prompts/starterGeneration.ts`,
    `lib/starter-prompts/starterGeneration.test.ts`,
    `lib/starter-prompts/plannerAnthropic.ts`,
    `lib/starter-prompts/plannerAnthropic.test.ts`,
    new `lib/starter-prompts/*capability*.ts` files if introduced
  Avoids: app actions, token signing, consent, logging, migrations
  Shared-risk locks: starter prompt routing policy and planner output contract
  Validation: `npm test -- lib/starter-prompts/starterGeneration.test.ts`,
    `npm test -- lib/starter-prompts/plannerAnthropic.test.ts`,
    then `npm run verify`
  Working features update: deferred to PR C

- Slice B2: Route safe semantic misses through the structured classifier
  Status: serial, same PR as B1 unless B1 grows too large
  Depends on: B1
  Parallel with: none
  Branch: `feat/starter-capability-classifier`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `lib/starter-prompts/starterGeneration.ts`,
    `lib/starter-prompts/starterGeneration.test.ts`,
    `lib/starter-prompts/plannerAnthropic.ts`,
    `lib/starter-prompts/plannerAnthropic.test.ts`,
    `app/(app)/my-games/actions.unit.test.ts` only if action-level coverage is
    needed
  Avoids: UI and database schema
  Shared-risk locks: planner fallback eligibility, capability validation, and
    fake planner fixtures
  Validation: `npm test -- lib/starter-prompts/plannerAnthropic.test.ts`,
    `npm test -- lib/starter-prompts/starterGeneration.test.ts`,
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
    `docs/Planning/archive/starter-creation/STARTER_PROMPT_ROUTING_EXEC_PLAN.md`,
    optionally
    `docs/Planning/archive/starter-creation/LLM_INTERPRETED_CREATION_EXEC_PLAN.md`
    if it needs
    a cross-reference
  Avoids: production code and tests
  Shared-risk locks: `docs/product/working-features.md`
  Validation: `npm run verify` unless the PR is documentation-only and Tony
    explicitly accepts a lighter docs-only validation; self-review is allowed
    because this slice should be docs-only
  Working features update: owns the combined user-visible update

- Slice D1: Add starter AI routing observability
  Status: serial
  Depends on: PR C and the `fix/starter-planner-template-context` follow-up
    merged into `feat/llm-interpreted-creation`
  Parallel with: none
  Branch: `fix/starter-ai-routing-observability`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `app/(app)/my-games/actions.ts`,
    `app/(app)/my-games/actions.unit.test.ts`, and narrow logging/status types
    in `lib/starter-prompts/**` only if actions need a shared enum
  Avoids: deterministic parser regexes, template builders, migrations,
    UI components, and product docs
  Shared-risk locks: consent gating, AI interaction logging, and starter action
    fallback behavior
  Validation: `npm test -- "app/(app)/my-games/actions.unit.test.ts"`, then
    `npm run verify`
  Working features update: deferred to Slice F because this slice should not
    change the intended user-visible behavior beyond non-sensitive diagnostics

- Slice E1: Add forced structured starter classification
  Status: serial
  Depends on: Slice D1 merged
  Parallel with: none
  Branch: `feat/starter-forced-classifier`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `lib/starter-prompts/starterCapabilityClassifier.ts`,
    `lib/starter-prompts/starterCapabilityClassifier.test.ts`,
    `lib/starter-prompts/plannerAnthropic.ts`,
    `lib/starter-prompts/plannerAnthropic.test.ts`,
    `app/(app)/my-games/actions.ts`, and
    `app/(app)/my-games/actions.unit.test.ts`
  Avoids: deterministic semantic regex broadening, Pixi builder internals,
    database schema, auth, encryption, and UI components
  Shared-risk locks: starter planner Anthropic adapter, capability matrix, fake
    planner/classifier fixtures, and consent-gated AI routing
  Validation: `npm test -- lib/starter-prompts/starterCapabilityClassifier.test.ts`,
    `npm test -- lib/starter-prompts/plannerAnthropic.test.ts`,
    `npm test -- "app/(app)/my-games/actions.unit.test.ts"`, then
    `npm run verify`
  Working features update: deferred to Slice F

- Slice F1: Fixed-template planning, fallback UX, and docs closeout
  Status: serial
  Depends on: Slice E1 merged
  Parallel with: none
  Branch: `fix/starter-live-routing-closeout`
  Target base / PR base: `feat/llm-interpreted-creation`
  Owns: `app/(app)/my-games/actions.ts`,
    `app/(app)/my-games/actions.unit.test.ts`,
    any narrow New Game modal files that render the fallback classification,
    `docs/product/working-features.md`, and this ExecPlan
  Avoids: deterministic semantic regex broadening, unrelated routes,
    Supabase migrations, dependency files, and Pixi engine internals
  Shared-risk locks: user-visible New Game fallback behavior and
    `docs/product/working-features.md`
  Validation: focused action/UI tests for touched files, optional Playwright
    only if visible modal behavior cannot be proven by unit/action tests, then
    `npm run verify`
  Working features update: owns the final combined update

Merge policy: one implementation PR per branch above, squash-merged into
`feat/llm-interpreted-creation` after the required local code-reviewer subagent
pass for non-documentation changes and the GitHub PR reviewer cycle. After PR C
and the new PR D through PR F production-routing slices merge, update or reopen
the final integration PR from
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

- Observation: PR B validated structured planner output, but the live planner
  request only told the model the available template IDs. That left the model
  under-informed about which template should handle natural catch/dodge arcade
  wording.
  Evidence: The red test
  `lib/starter-prompts/plannerAnthropic.test.ts` ->
  `sends available template context to the live planner` failed because the
  request body contained `available_template_ids` but no
  `available_templates` catalog entries.

- Observation: The template-context follow-up improved the live request shape
  but did not guarantee live behavior. The same rocket/stars/asteroids prompt
  can still surface the deterministic `story-adventure-rpg` fallback in the
  local app.
  Evidence: Tony's 2026-07-11 screenshot shows support level
  `supported_with_constraints`, category `story-adventure-rpg`, template
  `pixi-top-down-adventure`, and capability
  `pixi-top-down-adventure-shell` for the exact prompt. The existing action
  regression uses `FMS_FAKE_STARTER_PLANNER=1`, so it proves the fake planner
  and bounded output path, not that the live model will emit the required tool.

- Observation: The current action path collapses different AI-path outcomes
  into the same deterministic fallback. A missing `ai_logging` consent scope,
  a network/API failure, a model text-only decline, a missing tool call, an
  invalid tool payload, and a safety rejection can all look like the same
  top-down-adventure classification to the user.
  Evidence: `prepareV1StarterPlanForUser` returns the original deterministic
  `needs_new_prompt` classification after the safe planner fallback fails to
  return a safe validated plan. `safeStarterPlannerCall` catches errors and
  returns `null`, so unavailable and invalid-output cases are not distinguished
  at the routing boundary.

- Observation: The live forced classifier can understand the exact
  rocket/stars/asteroids prompt correctly and still be rejected by local
  capability validation.
  Evidence: A 2026-07-12 direct local call returned
  `starterFamily: collection-avoidance-arcade`,
  `recommendedTemplateId: pixi-catch-avoid-arcade`, and required capabilities
  including `collection`, `avoidance`, `falling-objects`, and
  `collectible-pickups`. `validateStarterCapabilityClassification` rejected the
  payload as `unsupported_capability_combination` only because
  `collectible-pickups` was allowed for `dodge-collect-arcade` but not for
  `collection-avoidance-arcade`. This is a capability-matrix mismatch, not a
  need for another semantic prompt regex.

- Observation: After the classifier output validates, the planner should also
  use a forced bounded tool call when the classifier has already selected one
  supported template.
  Evidence: A 2026-07-12 direct local sanity check after the capability-matrix
  fix returned a valid `collection-avoidance-arcade` classification, then the
  planner declined when `tool_choice` was still `auto`. Changing the planner
  request to `tool_choice: { type: "tool", name: "propose_starter_plan" }`
  made the same exact prompt return a validated `pixi-catch-avoid-arcade` plan.

- Observation: The confirm path must seed AI-origin starter documents from the
  validated plan intent, not only from deterministic source-prompt parsing.
  Evidence: Final integration PR #221 review found that a valid AI catch/avoid
  plan may omit optional `entityLabels`. A red unit test with generic source text
  and validated intent assets first created a Basket/Stars/Rocks document, even
  though the plan described a Rocket Ship catching Stars and avoiding Asteroids.

- Observation: The live planner is currently doing two jobs at once: intent
  classification and starter plan generation. Because the Anthropic request can
  use automatic tool selection, a prompt that needs classification may receive a
  prose decline or no tool call instead of structured capability data.
  Evidence: The prior fix added `available_templates` context to the planner
  request, but did not add a separate forced classifier tool or a distinct
  classifier failure state. The screenshot after that fix still shows fallback,
  which is consistent with no tool call, a decline, an invalid payload, a
  swallowed error, or skipped consent.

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

- Observation: Planned-only pet-care scope needs contextual policy coverage,
  and button mechanic blocking must not treat decorative button usage as an
  interaction.
  Evidence: GitHub reviewer regressions showed "make a game where I feed a
  puppy cookies" could reach the planner even though `planned-pet-room` is not
  available, while "make a game that uses glitter buttons as decorations" and
  equivalent output were overblocked by the broad `use ... buttons` mechanic
  pattern.

- Observation: Pet-care food blocking must not catch ordinary arcade collection
  wording, and decorative button wording is safe only while it remains purely
  decorative.
  Evidence: Local reviewer regressions showed "a cat collects treats and avoids
  rocks" was overblocked, "give treats to a puppy" was still eligible, and
  "use glitter buttons as decorations and press them" bypassed the button
  mechanic guard before the helper was narrowed.

- Observation: Decorative button text should be removed as harmless context
  before checking any remaining button action, and pet-care policy needs passive
  feed/give wording.
  Evidence: Local reviewer regressions showed "use glitter buttons as
  decorations, press them", "use glitter buttons as decorations so pressing
  them spawns coins", "treats are given to a puppy", and "a puppy is fed
  cookies" remained eligible before the stripped follow-on and passive pet-care
  checks were added.

- Observation: Pet protagonists can appear in ordinary scoring/arcade text, so
  `give`/`given` must be scoped to food-to-pet care relationships, and
  decorative button follow-ons can use pronoun-subject phrasing.
  Evidence: Local reviewer regressions showed "a puppy gives points for each
  star", "a dog catches food and gives points", and "treats are given when a
  cat catches stars" were overblocked, while "use glitter buttons as
  decorations so they spawn coins" stayed eligible before pronoun-subject button
  effects were blocked.

- Observation: Pet-care wording also appears as indirect-object feeding, and
  `pet` can be a harmless adjective before an animal protagonist. Decorative
  button follow-ons can refer to the button with `one`, `those`, or `these`.
  Evidence: Local reviewer regressions showed "give a puppy treats" and "give
  the dog food" were still eligible, "my pet cat catches stars" was overblocked,
  and "use glitter buttons as decorations so pressing one spawns coins" stayed
  eligible before the scoped fixes.

- Observation: `one` after a decorative button clause is not always a button
  reference, and imperative pet-care verbs need different treatment from
  `pet` used as an adjective.
  Evidence: Local reviewer regressions showed "use glitter buttons as
  decorations and create one small scene" was overblocked, while "pet my cat"
  and "pet cats" needed to remain blocked.

- Observation: Planned-only petting can be expressed with modal/auxiliary
  wording, and decorative button follow-ons can describe passive pronoun
  interactions after the harmless decoration clause.
  Evidence: Local reviewer regressions showed "I can pet cats", "the player can
  pet the dog", "coins appear when they are pressed", and "rewards appear when
  it is tapped" remained eligible until the petting and passive pronoun checks
  were extended.

- Observation: Plural child subjects can request planned-only petting, and
  decorative button context should not make ordinary room-shaping prose look
  like a button mechanic.
  Evidence: Local reviewer regressions showed "kids can pet cats" and
  "children can pet cats" remained eligible, while "use glitter buttons as
  decorations and make it a cozy room" was overblocked by the stripped
  decorative-button pronoun check.

- Observation: Petting intent can use "want to" or "get to" phrasing, generic
  `pet/pets` nouns are care targets only in care/feeding contexts, and
  decorative button wording can use `for decoration` phrasing.
  Evidence: Local reviewer regressions showed "I want to pet cats", "kids get
  to pet dogs", "feed my pet treats", "take care of my pet", and "uses glitter
  buttons for decoration" were not classified with the intended planner policy.

- Observation: Decorative button pronoun-subject effects need mechanic-output
  objects, petting intent can use "would like to", and article-free pet
  protagonists can be safe arcade subjects.
  Evidence: Local reviewer regressions showed "they make the room cozy" and
  "it gives the scene sparkle" were overblocked after decorative button text,
  "I would like to pet cats" stayed eligible, and "Pet cat catches stars" was
  treated as an imperative petting command before the checks were narrowed.

- Observation: Petting intent can combine modal and "get to" phrasing, and
  button reward mechanics can use "add" or "award" instead of "give" or
  "create".
  Evidence: Local reviewer regressions showed "kids will get to pet cats",
  "kids can get to pet cats", "kids are able to pet cats", plus related
  modal-desire forms such as "kids might want to pet cats" and "kids would love
  to pet cats", decorative buttons that "add coins" or "award points", and
  direct/passive button reward wording such as "a button awards points" remained
  eligible until the intent and mechanic-output checks were extended.

- Observation: Passive pet-care wording can use `get/gets/got`, and decorative
  button pronoun mechanics can open or unlock objects after harmless decorative
  wording is stripped.
  Evidence: Local reviewer regressions showed "a puppy gets fed cookies" and
  "a puppy got given treats" stayed eligible, while "uses glitter buttons as
  decorations and they open a chest" and "it unlocks a crate" bypassed the
  button mechanic guard until passive pet-care and pronoun target-object checks
  were extended.

- Observation: Planned-only petting can appear after an otherwise safe
  collection action, and decorative button follow-ons can omit the pronoun in
  passive shorthand.
  Evidence: Local reviewer regressions showed "collect stars and pet cats",
  "collect stars then pet dogs", and "collect stars to pet my cat" stayed
  eligible, while "uses glitter buttons as decorations and when pressed, coins
  appear" bypassed the button mechanic guard until connector petting and
  shorthand passive button checks were added.

- Observation: Decorative button shorthand can open/unlock target objects,
  `look after` is pet-care scope, and care words can also be ordinary arcade
  nouns or hazards.
  Evidence: Local reviewer regressions showed "when pressed, a door opens" and
  "when tapped, a chest unlocks" bypassed the stripped decorative-button guard,
  "look after my puppy" stayed eligible, and "a dog avoids washing machines" or
  "my pet cat collects care packages" were overblocked until care relationships
  were narrowed.

- Observation: Planned-only petting can use common actor nouns, pet-food care
  can use gets/needs/receives wording, target-object button effects can create
  or appear, and care/grooming/washing words can be item nouns in arcade text.
  Evidence: Local reviewer regressions showed "a girl pets cats", "a zookeeper
  pets dogs", and "my character pets a dog" stayed eligible, "a cat gets
  treats", "a puppy needs food", and "a cat receives treats" were not blocked,
  decorative buttons that "create a chest" or make "a door appear" bypassed the
  stripped button guard, and safe "care packages" / "washing machines" wording
  after needs was overblocked until the helpers were narrowed.

- Observation: Generic actor petting must not cross starter-intro phrasing,
  passive feeding can omit a food object, pet-food reward exceptions need
  explicit reward context, and button mechanics can use click or verb-first
  shorthand.
  Evidence: Local reviewer regressions showed "the child can pet cats", "a
  farmer pets dogs", "a dog is fed", "a puppy gets fed", "a puppy needs food
  when hungry", "click buttons to get coins", "click them for coins", and "when
  pressed, add coins" stayed misclassified, while "my pet cat catches stars"
  caught a generic-actor overblock until the actor fallback was narrowed.

- Observation: Article-free actor petting can appear in output text, passive
  no-object feeding can continue into another clause, reward-context exceptions
  need pronoun subjects, and shorthand target button mechanics can use
  verb-first wording.
  Evidence: Local reviewer regressions showed "Farmer pets dogs", "a puppy gets
  fed then collects stars", "a cat gets treats when it catches stars", "a cat
  receives treats when she collects stars", "when pressed, open a door", "when
  tapped, unlock a chest", and "when clicked, reveal a gift box" stayed
  misclassified until the helpers were extended; this also exposed and fixed a
  target-object typo where `boxes?` failed to match `box`.

- Observation: Decorative-button shorthand should treat any stripped `when
  clicked/pressed/tapped` follow-on as interaction, pet-food care needs bounded
  determiners, passive feeding can continue with `by/when/while`, and
  decorative target-object wording can be harmless.
  Evidence: Local reviewer regressions showed "when clicked, treasure appears",
  "when pressed, cupcakes appear", and "when tapped, music plays" bypassed the
  stripped decorative-button guard; "a cat gets a treat", "a puppy needs some
  food", and "a puppy gets fed by the player" stayed eligible; while safe
  "uses glitter buttons decoratively", "uses glitter buttons as room
  decorations", and "they make a door colorful" were overblocked until the
  decorative and target-object checks were narrowed.

- Observation: Care-action words can appear object-first as safe hazards, and
  button mechanics can use touch/touched/touching.
  Evidence: Local reviewer regressions showed "washing machines fall while a
  dog dodges them" was overblocked, while "touch buttons to get coins", "touch
  them for coins", and "when touched, coins appear" stayed eligible until the
  direct-care and button-action patterns were narrowed/extended.

- Observation: Passive feeding can be expressed as "needs/has/should be fed",
  pet-food reward wording can continue into avoid/dodge arcade goals, and
  decorative button prose can mention stars/items without creating mechanics.
  Evidence: Local reviewer regressions showed "a puppy needs to be fed", "a dog
  has to be fed", and "a dog should be fed" stayed eligible; "a cat gets treats
  and avoids rocks" and "a cat gets treats but dodges rocks" were overblocked;
  and "they make the stars colorful", "they make items colorful", and "they
  give stars sparkle" were overblocked until the passive feeding, reward
  context, and decorative effect checks were narrowed.

- Observation: Reward exceptions must require actual avoid/dodge hazard wording,
  care words can be item modifiers before a pet subject, and decorative visual
  tails can include extra sparkle or look-colorful phrasing.
  Evidence: Local reviewer regressions showed "a puppy needs food and does not
  get hungry" stayed eligible, "grooming kits fall while a dog dodges them" and
  "washing-machine hazards fall while a dog dodges them" were overblocked, and
  "they give stars extra sparkle" / "they make the stars look colorful" were
  overblocked until the patterns were narrowed.

- Observation: Common pet-care verbs need scoped care relationships, `pet` can
  still be an adjective after ordinary arcade verbs/adjectives, reward timing
  clauses can use after/whenever/if, and button rewards can drop/release/grant
  output objects.
  Evidence: Local reviewer regressions showed "I brush my dog", "I clean my
  cat cage", "I walk my dog", "I play with my pet", "I train my dog", and "I
  give water to my pet" stayed eligible; "cute pet cats collect stars", "magic
  pet dogs catch bones", and "I collect pet cats and avoid dogs" were
  overblocked; "a cat gets treats after/whenever/if it catches stars" was
  overblocked; and "a button drops coins", "a button releases stars", "a button
  grants points", and decorative buttons that "grant points" stayed eligible
  until the helpers were narrowed/extended.

- Observation: Pet-water care has the same planner-only scope as pet-food care,
  button reward objects can use bounded determiners, and passive given/fed food
  can be safe reward text when explicit reward context follows.
  Evidence: Local reviewer regressions showed "give my pet water", "a puppy
  needs water", and "a dog receives water" stayed eligible; "a button adds one
  coin", "a button awards one point", and decorative buttons that "add one
  coin" stayed eligible; while "a cat is given treats when it catches stars" and
  "treats are given to a cat when it catches stars" were overblocked until the
  helpers were extended.

- Observation: Planned-only pet-care prompts often include descriptors between
  the determiner and pet noun, and a bare `for each` phrase is not enough to
  prove reward context.
  Evidence: Local reviewer regressions showed "feed a hungry puppy cookies",
  "walk the fluffy dog", "pet the sleepy cat", and "a hungry puppy needs food
  for each level" remained eligible until pet-care subject matching allowed
  bounded descriptors and the `for each` exception required collectible or
  scoring nouns such as "star".

- Observation: Need/require pet-food wording is care scope even if the same
  sentence later says avoid or dodge, and walk-care can be phrased as taking a
  pet for or on a walk.
  Evidence: Local reviewer regressions showed "a puppy needs food and avoids
  rocks", "a puppy requires treats and dodges rocks", "take my dog for a walk",
  and "take the sleepy cat on a walk" remained eligible until need/require was
  split from reward-like get/receive wording and a bounded take-pet-for-walk
  pattern was added.

- Observation: Pronoun care actions need a prior pet subject to stay scoped,
  and safe reward exceptions need to tolerate punctuation before the arcade
  continuation.
  Evidence: Local reviewer regressions showed "a dog follows me and I give it
  treats", "a puppy follows you and you feed it cookies", and "cats follow you
  and you feed them treats" remained eligible, while "a cat gets treats, and
  avoids rocks" and "a cat receives treats, whenever it catches stars" were
  overblocked until pronoun feeding and punctuation-aware reward exceptions
  were added.

- Observation: Soft-shooter prompts are supported on their own, but mixing
  projectile shooting into a collect/avoid loop exceeds the available starter
  builders.
  Evidence: GitHub reviewer regressions showed "make a game where i collect
  stars and avoid rocks while shooting bubbles" and output text such as
  "Collect stars, avoid asteroids, and shoot bubbles." remained eligible until
  collection, avoidance, and projectile verbs were blocked only when they appear
  together.

- Observation: Some unsupported planner promises omit one of the earlier
  trigger words but still exceed the available builders.
  Evidence: GitHub reviewer regressions showed "a ship shoots bubbles at
  asteroids and collects stars", "give milk to a kitten", "a button plays
  music", and "magic opens a door" remained eligible until projectile-plus-
  collection, milk pet consumables, button music effects, and bare magic door
  triggers were added to the policy checks.

- Observation: The input-only `runs` blocker was too broad, but removing it
  needs a contextual replacement for runner-style obstacle prompts.
  Evidence: GitHub reviewer regressions showed "a robot runs around the castle
  to find gems" was overblocked, while the existing policy corpus still needed
  "a dog runs through hoops" to remain planner-ineligible. Later reviewer
  regressions also showed "a puppy drinks milk", "a puppy eats cookies", and
  "shoot bubbles at asteroids and pick up stars" needed explicit policy
  coverage.

- Observation: The contextual runner-obstacle helper already covered singular
  `run` through the `runs?` token, even though the local reviewer read it as
  only `runs`.
  Evidence: Adding "make a game where a robot run through hoops" to the
  policy-sensitive corpus passed immediately without production changes.

- Observation: Shooter-plus-avoid text can exceed the soft-shooter builder even
  when no collection action appears.
  Evidence: GitHub reviewer regressions showed "make a game where a ship shoots
  bubbles at comets and avoids asteroids" and output text such as "Shoot
  bubbles at comets and avoid asteroids." stayed eligible until projectile
  actions were paired with avoid/dodge wording in the combat policy.

- Observation: Door trigger helpers must catch both action-before-target and
  target-before-action clause order.
  Evidence: GitHub reviewer regressions showed "enter a code and the door
  opens" and "casts a spell and the door opens" stayed eligible after earlier
  code/password and spell-door fixes because those checks only matched
  open/unlock before the door target.

- Observation: `running` has the same overblocking risk as `runs` when it
  describes ordinary top-down movement.
  Evidence: GitHub reviewer regressions showed "a robot is running around the
  castle to find gems" was still blocked by the context-free input-only
  denylist, while "a running game" and "running through hoops" remain
  unsupported starter scope.

- Observation: AI planner output policy must consider the proposal as a whole,
  not only each field in isolation.
  Evidence: GitHub reviewer regressions showed a live planner could put "Shoot
  bubbles at asteroids" and "Collect stars" in separate mechanics entries; each
  field was safe alone, but the combined plan promised a soft-shooter plus
  collection loop the builder does not implement.

- Observation: Planned-only balancing and projectile-action policy must not
  treat ordinary nouns or adjectives as mechanics.
  Evidence: GitHub reviewer regressions showed "make a balanced cozy room",
  "Use balanced colors", "Collect shooting stars.", and "Help a dragon collect
  gems to restore its fire." were overblocked before balancing was scoped to
  object/mechanic contexts and projectile matching required action context.

- Observation: Scoped balancing and projectile policy still needs reversed and
  determiner-bearing forms.
  Evidence: Local reviewer regressions showed "make the mechanics balanced" and
  "systems are balanced" needed to remain planned-only, while "throw rocks" and
  "shoot the bubbles" needed to remain real projectile actions when mixed with
  collection.

- Observation: Projectile verbs can also appear as nouns or idioms near
  collection wording.
  Evidence: Local reviewer regressions showed "collect gems near a fire at
  night" and "collect stars and throw a party" were still overblocked until the
  projectile helper required a real non-idiomatic direct object.

- Observation: The `shooting stars` safe exception must not allow real
  projectile actions where stars are the projectile.
  Evidence: Local reviewer regressions showed "collect coins and shoot stars at
  asteroids" and "collect coins and shoot the stars at asteroids" stayed
  eligible until trajectory phrases were separated from bare adjectival
  shooting-star wording.

- Observation: Safe projectile-word exceptions must be phrase-level, not broad
  word exclusions.
  Evidence: Local reviewer regressions showed "collect shooting stars at
  night" was overblocked, while "throw stars" and "throw party hats" were
  underblocked when `stars` and `party` were excluded as object words. Stripping
  only safe noun/idiom phrases before projectile-action matching fixed both
  directions.

- Observation: Projectile actions can omit an explicit projectile object.
  Evidence: Local reviewer regressions showed "collect coins and shoot at
  asteroids", "collect stars and fire at asteroids", and "collect stars and
  throw at targets" stayed eligible until intransitive projectile preposition
  phrases were blocked, while noun "fire at night" was stripped as safe context.

- Observation: Balancing scope must stay phrase-level, and projectile direct
  objects can include numeric counts.
  Evidence: Local reviewer regressions showed "balanced colors while
  collecting balls" and "balanced cozy room with blocks as decorations" were
  overblocked when `balanced` matched across unrelated later nouns, while
  "shoot 3 bubbles at asteroids" and "throw 3 rocks" were underblocked until
  numeric object modifiers were accepted by the projectile grammar.

- Observation: Direct projectile actions and object-state balancing need
  phrase-specific coverage even without trajectory words.
  Evidence: Local reviewer regressions showed "collect coins and shoot arrows"
  and "collect stars and fire darts" stayed eligible because direct shoot/fire
  objects were limited to the original short noun list, while "keep the ball
  balanced" and "the blocks are balanced" stayed eligible after the broad
  `balanced` planned-only term was removed.

- Observation: `fire at` can be either a projectile action or a noun-fire
  location phrase.
  Evidence: Local reviewer regressions showed "collect gems near a fire at the
  castle" was overblocked by the intransitive `fire at...` projectile matcher,
  while "collect stars and fire at asteroids" still needs to stay blocked.

- Observation: Safe idiom and noun exceptions need bounded modifiers, while
  direct star projectiles still need blocking.
  Evidence: Local reviewer regressions showed "throw a surprise party" and
  "a small fire at the castle" were overblocked by direct throw/fire matching,
  while "shoot stars" and "fire stars" were underblocked without a trajectory
  phrase.

- Observation: Direct shoot/fire actions can target objects without a
  preposition, and balance actions can include descriptors before the object.
  Evidence: Local reviewer regressions showed "collect coins and shoot
  asteroids" and "collect stars and fire targets" stayed eligible without
  `at...` wording, while "balance red balls" and "balance colorful blocks"
  stayed eligible until balancing object modifiers were bounded and local.

- Observation: Collection in a shooter mix can be expressed with pickup nouns,
  not only collection verbs.
  Evidence: GitHub reviewer regressions showed "a ship shoots bubbles at
  asteroids with star pickups" and aggregate planner text such as "Shoot
  bubbles at asteroids. Star pickups." stayed eligible because no collection
  verb appeared.

- Observation: Keypad/keypad-code door prompts are code-door mechanics, not
  visible-key door starters.
  Evidence: GitHub reviewer regressions showed "uses a keypad to open a door"
  and planner output "Use a keypad to open a door." stayed eligible until
  keypad wording was included in the code/password door guard.

- Observation: Semantic regex gating has become the dominant implementation
  risk for this initiative.
  Evidence: PR A review cycles repeatedly found ordinary English variants that
  flipped between false positives and false negatives: `balanced colors` versus
  balancing objects, `shooting stars` versus shooting stars at targets, noun
  `fire` versus the verb `fire`, party idioms versus thrown party objects,
  pickup nouns versus visible key pickups, and keypad text versus visible-key
  door unlocking. Each patch made one local distinction but exposed the same
  broader problem: regex is being asked to infer intent.

- Observation: the `drive` false positive proves the semantic-regex risk remains
  on the current feature branch even after the protected rocket prompt passed
  its live acceptance run.
  Evidence: `drive a submarine ... collect sea gems ... avoiding sharks` returns
  `not_attempted_ineligible`, so the classifier is never called. Replacing only
  `drive` with `pilot` or `are` makes the request eligible. This is ordinary
  player-role wording, not a literal safety or product boundary.

- Observation: classifier eligibility alone is insufficient when the model is
  not shown the same abstract family capability rules used by local validation.
  Evidence: an eligible submarine control selected `dodge-collect-arcade` and
  `pixi-dodge-collect-arcade`, but returned `patrol-hazards`; local validation
  rejected both attempts because that family permits avoidance and
  falling-object capabilities instead. Runtime template IDs and the validator's
  abstract capability matrix currently describe related but different contracts.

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

- Decision: Send available template catalog context to the live planner, not
  only available template IDs.
  Rationale: The structured planner can choose an existing builder more
  reliably when it sees each template's name, categories, capabilities, summary,
  and constraints. This keeps interpretation in the LLM/capability path instead
  of adding another semantic regex for every natural wording variant.
  Date/Author: 2026-07-11 / Codex.

- Decision: Treat the remaining rocket/stars/asteroids failure as a production
  routing reliability bug, not as another deterministic parser bug.
  Rationale: The fake planner path already proves that the app can create the
  intended `pixi-catch-avoid-arcade` plan when it receives bounded structured
  capability data. The remaining failure is that the live path can skip,
  decline, fail, or return invalid output and then present the deterministic
  top-down fallback. Adding more regex would continue the fragile pattern that
  caused PR A to become resource-intensive.
  Date/Author: 2026-07-11 / Codex with Tony.

- Decision: Add a separate forced structured classifier before bounded plan
  generation.
  Rationale: Classification is the step where ordinary language such as
  "catching stars" and "dodge asteroids" should be interpreted. The model must
  return machine-readable capability data for this step, and local pure code
  must validate that data against the starter builders. Plan generation should
  happen only after classification has selected a supported family and
  recommended template.
  Date/Author: 2026-07-11 / Codex.

- Decision: Force the bounded planner tool after a supported classifier result
  selects one template.
  Rationale: At that point the product decision has already been made by the
  structured classifier and local capability validation. Allowing automatic
  tool choice lets the model decline in prose even though the request has been
  validated as supported. The planner should still be locally validated and
  rejected if its tool payload is unsafe or out of bounds, but it should be
  asked for the bounded plan shape explicitly.
  Date/Author: 2026-07-12 / Codex.

- Decision: Do not show the deterministic top-down-adventure fallback as the
  final classification when a consent-gated AI path was attempted or skipped for
  an AI-specific reason.
  Rationale: The deterministic fallback is useful as an internal retry shape,
  but it is misleading user-facing information for safe prompts that should be
  interpreted by AI classification. The user needs either a plan card, a clear
  no-consent/try-again style state, or a safe unsupported message grounded in
  validated capability output.
  Date/Author: 2026-07-11 / Codex.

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
  and collect stars". This decision applies only to deterministic prompts the
  parser already recognizes; it no longer directs PR B to broaden semantic
  regex coverage.
  Date/Author: 2026-07-07 / Codex.

- Decision: Keep the existing safety and consent ordering.
  Rationale: Blocked prompts must never reach a generative model. Safe
  deterministic misses may call the AI planner only when active `ai_logging`
  consent is present and the starter prompt length cap is respected.
  Date/Author: 2026-07-07 / Codex.

- Decision: every deterministic miss that passes literal input safety and product
  boundaries must reach structured classification when `ai_logging` consent and
  request bounds permit.
  Rationale: deterministic matching is a fast path, not the semantic authority.
  Ambiguous verbs such as `drive`, `pilot`, `control`, `shoot`, or `balance`
  require surrounding intent and must not independently produce a final
  ineligibility decision.
  Date/Author: 2026-07-23 / Codex with Tony.

- Decision: raw-prompt eligibility policy and planner-output policy are separate
  contracts, even when they share literal safety helpers.
  Rationale: output validation must stay strict about unsupported promises, but
  applying its semantic feature terms to unclassified child language creates
  false pre-model blocks. Shared safety, privacy, protected-IP, and consent
  boundaries remain fail closed; ambiguous product semantics move to structured
  classification and local capability validation.
  Date/Author: 2026-07-23 / Codex.

- Decision: classifier request context and classifier validation must be derived
  from the same versioned capability and template data.
  Rationale: a model cannot reliably satisfy a hidden abstract family matrix by
  seeing only runtime-oriented template capability IDs. One trusted contract
  prevents prompt-specific instruction patches and makes future template changes
  visible to both the classifier and validator.
  Date/Author: 2026-07-23 / Codex.

- Decision: Pet-care policy may match bounded descriptive pet subjects, but
  reward exceptions must name collectible or scoring objects.
  Rationale: Descriptors such as "hungry", "fluffy", and "sleepy" are ordinary
  child phrasing and should not let planned-only pet-care requests reach the
  planner. Conversely, pet protagonists can still collect or receive treats as
  points in arcade games, so the exemption must remain tied to explicit arcade
  reward language such as "for each star" or "when it catches stars".
  Date/Author: 2026-07-09 / Codex.

- Decision: Do not apply arcade reward exceptions to `needs` or `requires`
  pet-food wording.
  Rationale: A pet that needs or requires food is describing care state, not a
  scoring reward, even when the same sentence includes supported arcade verbs
  such as avoid or dodge. Reward exceptions remain limited to result-like
  wording such as gets or receives treats in explicit arcade contexts.
  Date/Author: 2026-07-09 / Codex.

- Decision: Pronoun feeding is blocked only when a pet subject appears earlier
  in the same policy text.
  Rationale: Blocking every `feed it` or `give it` phrase would be too broad for
  non-pet objects, but a prior puppy, dog, cat, bunny, rabbit, hamster, or pet
  subject gives enough local context to classify the request as planned-only
  pet-care scope.
  Date/Author: 2026-07-09 / Codex.

- Decision: Mixed collect/avoid plus projectile-shooting text is planner
  ineligible, but pure soft-shooter text remains allowed.
  Rationale: The current builders can produce either a collect/avoid loop or a
  soft-shooter loop, not a single starter that combines both. The policy should
  reject the unsupported combination while preserving the existing safe
  soft-shooter template path.
  Date/Author: 2026-07-09 / Codex.

- Decision: Reject projectile-plus-collection text even without avoid/dodge
  wording.
  Rationale: The available soft-shooter starter supports clearing targets and
  saving harmless objects, while the collect/avoid starters support collection
  without projectiles. A plan card promising both shooting and collection would
  exceed the builder output, so the planner policy rejects that combination and
  still allows soft-shooter-only text such as shooting bubbles to save moons.
  Date/Author: 2026-07-09 / Codex.

- Decision: Reject projectile-plus-avoid text even without collection wording.
  Rationale: The available soft-shooter starter creates projectile and target
  entities, but it does not create a separate avoid/dodge hazard loop. A plan
  card promising both shooting and avoidance would exceed the generated starter,
  so the planner policy rejects that combination while preserving soft-shooter-
  only text.
  Date/Author: 2026-07-09 / Codex.

- Decision: Treat `run` / `runs` / `running` as planner-eligible unless they
  appear in contextual runner-game or runner-obstacle phrases.
  Rationale: Ordinary top-down movement can be described as running around a
  place and should reach the planner. Runner-style prompts such as running
  games or running through hoops remain outside the available starter templates,
  so the policy blocks those contextual phrases instead of the movement word
  itself.
  Date/Author: 2026-07-09 / Codex.

- Decision: Reject code/password and spell/magic door triggers when the door
  target appears before the open/unlock action.
  Rationale: The available key-door builder supports one visible key and one
  locked gate, not code-entry or spell-triggered door mechanics. The unsupported
  policy must therefore cover both "enter code to open door" and "enter code
  and the door opens" clause order.
  Date/Author: 2026-07-09 / Codex.

- Decision: Validate AI planner text per-field and with a separate aggregate
  composition policy string.
  Rationale: Per-field checks catch unsafe or unsupported text wherever it
  appears. The aggregate check catches unsupported combinations split across
  mechanics, requested assets, summaries, labels, or constraints without
  re-running every per-field regex over unrelated safe boilerplate.
  Date/Author: 2026-07-09 / Codex.

- Decision: Treat `balanced` as ordinary descriptive text unless it is tied to
  objects, platforms, rules, mechanics, or systems.
  Rationale: Balanced colors or rooms are safe starter-description language,
  while balancing balls, platforms, or mechanics still requires a planned
  physics-style template that is not available for live generation. The context
  can appear before or after `balance` / `balanced`, including object-state
  phrases such as `keep the ball balanced`. Bounded local descriptors such as
  `red balls` or `colorful blocks` are part of the object phrase and do not
  re-enable broad cross-text `balanced` matching.
  Date/Author: 2026-07-09 / Codex.

- Decision: Treat projectile words as combat/projectile policy only in action
  context.
  Rationale: `shooting` can describe stars, and `fire` can be a story object
  such as a dragon's fire. The mixed-mechanic policy should still block actual
  projectile actions such as shooting bubbles, firing bubbles, or throwing
  sparkles when they are combined with collection or avoidance, including
  determiner-bearing or broader direct objects such as shooting the bubbles or
  throwing rocks. Noun phrases and idioms such as fire at night or throwing a
  party remain planner-eligible. `Shooting stars` is allowed as an adjectival
  noun phrase, including time/sky phrases such as shooting stars at night, but
  `shoot stars at...` remains a projectile action. Party idioms are allowed only
  as complete party phrases; thrown party objects remain projectile actions.
  Intransitive action phrases such as `shoot at`, `fire at`, and `throw at`
  remain projectile actions when they target an object. Counted projectile
  objects such as `shoot 3 bubbles` and `throw 3 rocks` are treated the same as
  spelled-out object phrases, and common direct shoot/fire projectile nouns
  such as arrows and darts remain blocked when mixed with collection or
  avoidance. Determiner-bearing noun-fire locations such as `a fire at the
  castle` are stripped before projectile matching; bare action wording such as
  `fire at asteroids` remains blocked. Bounded modifier-bearing party idioms and
  noun-fire phrases such as `throw a surprise party` or `a small fire at the
  castle` remain eligible, while direct projectile wording such as `shoot
  stars`, `fire stars`, or `shoot asteroids` remains blocked.
  Date/Author: 2026-07-09 / Codex.

- Decision: Treat pickup/collectible nouns as collection only in the mixed
  projectile policy.
  Rationale: A standalone visible key pickup can be valid for key-door
  starters, but projectile templates do not implement an additional collectible
  pickup loop. Pairing projectile action text with `star pickups` or
  `collectibles` should therefore be planner-ineligible.
  Date/Author: 2026-07-09 / Codex.

- Decision: Treat keypad/keypad-code door text as unsupported code-door scope.
  Rationale: The current key-door starter creates one visible key and one gate,
  not keypad input or invisible code entry. Keypad wording belongs with the
  existing code/password/combination guard.
  Date/Author: 2026-07-09 / Codex.

- Decision: Cap PR A as a safe-enough guardrail and stop expanding semantic
  regex coverage in that PR.
  Rationale: PR A has already made the current route safer by separating
  planner fallback eligibility from parser-local rejection helpers and by
  addressing concrete review findings. Continuing to encode every ambiguous
  English variant in regex is resource-intensive and fragile. Future semantic
  interpretation comments should move to PR B unless they reveal a safety,
  consent, privacy, literal policy, or direct PR A regression.
  Date/Author: 2026-07-09 / Codex with Tony.

- Decision: Replace the old PR B deterministic-regex broadening slice with a
  structured LLM/capability classifier.
  Rationale: Deterministic starter creation remains useful for known prompt
  shapes, and literal regex blockers remain useful for clear policy words, but
  phrases such as `dodge`, `pickup`, `fire`, `shooting`, `balanced`, and
  `party` require intent interpretation. The LLM should return structured
  capabilities, and local pure code should validate those capabilities against
  the builders the app actually has.
  Date/Author: 2026-07-09 / Codex with Tony.

## Outcomes & Retrospective

Interim outcome as of 2026-07-11: PR A landed as a safe-enough guardrail PR and
kept safe deterministic misses planner-eligible without continuing open-ended
semantic regex expansion. PR B landed the structured capability classifier
interface in
`lib/starter-prompts/starterCapabilityClassifier.ts`, required AI starter
planner tool calls to include `capabilityClassification`, and validates that
the classifier's support level, starter family, required capabilities,
unsupported capabilities, recommended template, and normalized goal fit the
current starter capability matrix. The matrix currently supports bounded
collection-avoidance, dodge/collect, key-door, maze-dot, soft-shooter,
customization, and top-down adventure families while rejecting combinations
such as soft shooting plus collectible pickups or keypad-code door unlocking.

The exact rocket/stars/asteroids prompt is still a deterministic miss, but it
now reaches the consent-gated planner path and can return an AI-origin
`pixi-catch-avoid-arcade` plan card when `ai_logging` consent is active and the
fake planner returns a bounded structured response. Tony's 2026-07-11 local
retest showed that the live app can still fall back to the old deterministic
top-down-adventure classification. The plan is therefore not complete. PR D
through PR F must add failure-state observability, a forced structured live
classifier, fixed-template plan generation, and fallback UX that does not
misrepresent an AI-path failure as a top-down adventure classification.

User-visible documentation should not claim the live starter routing is fully
fixed until PR F lands. After PR F, `docs/product/working-features.md` should
state that New Game treats catch/collect and dodge/avoid arcade wording as one
collection-avoidance family for AI planning, while literal hard blockers such
as purchases, online accounts, protected-IP clone names, keypad/code-door
wording, and unsafe terms remain blocked before a planner result is shown.

Prompt-specific reliability outcome as of 2026-07-13: the protected live prompt
returned the `pixi-catch-avoid-arcade` plan card in ten consecutive submissions.
The tenth plan created `Star Catcher: Rocket Rescue`; its persisted document
uses Rocket Ship, Star, and Asteroid entities with top-down movement, collection,
and arcade-loop systems.

Broader routing outcome as of 2026-07-23: the safe-miss follow-up is complete.
Ambiguous raw movement wording reaches structured classification, live family
context matches authoritative validation, one invalid classifier result receives
bounded repair guidance, and early no-model decisions have consent-gated
categorical observability. The submarine/sea-gems/sharks prompt returned 10/10
plan cards with `pixi-dodge-collect-arcade`; its accepted project contains the
requested labels and existing dodge/collect systems. This broad closeout remains
distinct from the earlier prompt-specific rocket reliability result. The
integration PR to `main` remains open and must not be merged without Tony's
explicit approval.

Remaining future template opportunities include richer soft-shooter plus
collection hybrids, keypad/code-door puzzles, broader physics/balancing toys,
side-scrolling runners, and other families that require new builders rather
than more semantic retry regex.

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

The current production-routing defect is that the fallback planner is still
being asked to infer intent and produce a plan in one step. If that live call is
not made, declines in prose, returns no tool call, returns invalid structured
data, throws, or is rejected by safety validation, the server action returns the
original deterministic fallback classification. That fallback is useful as an
internal marker that the deterministic parser missed, but it is not reliable
user-facing classification for safe prompts that require model interpretation.
The next slices must introduce a separate structured classifier step. A
classifier is a model call whose only job is to translate ordinary prompt text
into a bounded list of intended starter family, required capabilities,
unsupported capabilities, and recommended template. It must not generate game
documents or arbitrary proposal prose.

The deterministic arcade parser is in
`lib/starter-prompts/starterGeneration.ts`. The relevant functions are
`buildArcadeCatchAvoidSeed`, `buildGenericArcadeCatchAvoidSeed`,
`buildArcadeDodgeCollectSeed`, `hasUnsupportedCatchAvoidArcadeTerms`,
`hasUnsupportedDodgeCollectArcadeTerms`, and
`hasPlannerIneligibleRetryPrompt`. The current bug exists because
`hasPlannerIneligibleRetryPrompt` calls parser-local helpers whose job is to
reject phrases for narrow deterministic templates, not to decide whether the AI
planner may safely interpret a prompt.

This plan now distinguishes literal policy regex from semantic regex. Literal
policy regex means a word or phrase is itself enough to reject or route the
prompt, such as `online multiplayer`, `purchase`, `password`, `keypad`, a
protected brand name, or a safety term. Semantic regex means the code is trying
to infer intent from ordinary language, such as whether `fire` is a noun or a
verb, whether `balanced` describes colors or physics, or whether `party` is an
idiom or a thrown object. PR A may keep literal policy regex and the current
short-term guardrails. PR B introduced structured capability validation, and PR
E through PR F must complete the live classifier and fixed-template planning
path without expanding semantic regex coverage.

`docs/product/working-features.md` is the product-facing source of truth for
what works after merge. Because PR A and PR B both change user-visible New Game
behavior but share a multi-slice plan, their original documentation update was
handled in PR C. The new PR D and PR E slices should defer product-doc changes
to PR F so the docs describe the final live-routing behavior, not another
intermediate internal state.

## Plan of Work

PR A contains Slice A1 and Slice A2. It is a guardrail PR, not the final
semantic-routing architecture. Start from `feat/llm-interpreted-creation` and
create `fix/starter-planner-routing`. In A1, write a failing unit test in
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

PR A must stop after it is safe enough to merge. "Safe enough" means the
current known reviewer findings are fixed with tests, the final local
verification passes, the required local code review for the code diff is clean,
and the GitHub reviewer loop either has no new findings after the latest push
or has findings that are explicitly triaged. Fix a new reviewer finding in PR A
only when it is a literal hard blocker, a safety/privacy boundary, a consent
boundary, or a small direct regression in the guardrail code already changed by
PR A. Do not keep adding semantic regex coverage for every new English variant.
When a reviewer comment demonstrates that ambiguous wording needs semantic
interpretation, reply that the finding is accepted as follow-up scope for PR B
and cite this ExecPlan. If branch protection or reviewer state prevents merging
with a follow-up-classified comment, stop and report that blocker instead of
turning PR A into another regex-expansion loop.

PR B replaces the old deterministic-regex broadening slice. Start from the
updated integration branch after PR A merges and create
`feat/starter-capability-classifier`. In B1, define a structured starter
capability classification contract. A "capability" is a game behavior the
starter builders can actually implement, such as collection, avoidance,
visible-key door unlocking, or soft shooting. The classifier output should be
machine-readable, not prose to be rescanned with regex. It should include, at
minimum, the support level, intended starter family, required capabilities,
unsupported capabilities, recommended template id when one is available, and a
short normalized starter goal. The exact TypeScript shape may be adjusted to
match local code, but it must let tests assert capability combinations without
parsing English sentences.

In B1, also add a pure capability validator. The validator compares the
structured classifier output with a local capability matrix that names what the
current builders support. For example, collection plus avoidance is supported by
the arcade collection-avoidance family; soft shooting plus a separate
collectible pickup loop is not supported until a builder exists for that
combination; keypad-code door unlocking is not supported by the visible-key
door builder. The validator should reject unsupported capability combinations
from structured data rather than scanning planner prose for words like
`shoot`, `fire`, `pickup`, or `balanced`.

In B2, wire safe deterministic misses to the structured classifier instead of
continuing to expand semantic regex gates. Preserve the existing ordering:
safety-sensitive prompts are blocked before any generative model call, literal
hard blockers may still be rejected cheaply, deterministic recognized starters
still return immediately, and safe misses require active `ai_logging` consent
before calling the classifier. The classifier may be implemented through the
existing Anthropic planner adapter or as a new adapter next to it, but tests
must be able to use fake structured responses without hitting the network. The
rocket/stars/asteroids prompt should be accepted by structured classification
as the collection-avoidance family even if no deterministic regex recognizes
the exact wording. Do not add arbitrary mechanics, arbitrary document JSON, or
new live-generation capabilities in PR B.

PR C is documentation-only unless implementation discovers a small integration
fix that must be made after PR B. Update `docs/product/working-features.md` to
say the New Game starter flow treats catch/collect/dodge/avoid arcade wording
as one supported starter family and that safe deterministic misses can use the
consent-gated AI planner. Update this ExecPlan's `Progress`,
`Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` with
actual implementation results. If the older
`docs/Planning/archive/starter-creation/LLM_INTERPRETED_CREATION_EXEC_PLAN.md`
needs a short pointer to
this follow-up, add it there.

PR D adds diagnostic structure before changing routing behavior. Start from the
updated integration branch and create `fix/starter-ai-routing-observability`.
Write action-level tests in `app/(app)/my-games/actions.unit.test.ts` that
exercise safe deterministic misses when `ai_logging` is missing, when the AI
adapter returns a decline, when it returns `null` for unavailable, when it
returns invalid structured data, and when safe-output validation rejects the
plan. The observable result can remain `needs_new_prompt` for this slice, but
the code must record a distinct non-sensitive status for each case so future
work can tell which path happened. Do not add deterministic regexes or change
which prompts are eligible in this slice. Keep raw prompt/model text handling
inside the existing consent and safety boundaries.

PR E adds the production structured classifier. Start from the updated
integration branch and create `feat/starter-forced-classifier`. Define a live
classifier adapter next to the existing planner adapter or inside
`plannerAnthropic.ts`, whichever is smaller in the current code. The classifier
request must use a forced tool choice, or the closest Anthropic API equivalent
available in the existing client, so classification cannot silently become a
prose decline when the app requires structured capability data. The tool schema
must return bounded fields only: support level, starter family, required
capabilities, unsupported capabilities, recommended template id when available,
and a normalized starter goal. Reuse the existing capability matrix and pure
validator. The exact rocket/stars/asteroids prompt must classify as the
collection-avoidance arcade family with `pixi-catch-avoid-arcade` or the
appropriate existing arcade collection-avoidance template, without adding a
regex for that sentence. The tests should mock the external model response and
assert the app behavior from structured data.

PR F finishes the live routing behavior. Start from the updated integration
branch and create `fix/starter-live-routing-closeout`. After the classifier
selects a supported template, call the bounded planner/generator with that
template fixed in the prompt context or input shape so the planner is not asked
to rediscover the category. If the planner still cannot produce a safe bounded
plan, the UI should not show the old deterministic
`story-adventure-rpg` / `pixi-top-down-adventure` classification for this safe
AI-eligible prompt. Instead, the action should return a neutral retry or
unsupported state that is grounded in classifier/capability output, or a
no-consent state when the AI path was skipped because `ai_logging` is inactive.
Update `docs/product/working-features.md` and this plan with the final
behavior. Use Playwright only if the changed fallback UI cannot be proven by
server action tests and focused component tests.

## Concrete Steps

Before every slice, read the required repo documents:

    cd C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app
    Get-Content AGENTS.md
    Get-Content Todo.md
    Get-Content docs/development/tdd-rules.md
    Get-Content docs/development/workflow.md
    Get-Content docs/development/PLANS.md
    Get-Content docs/Planning/archive/starter-creation/LLM_INTERPRETED_CREATION_EXEC_PLAN.md
    Get-Content docs/Planning/archive/starter-creation/STARTER_PROMPT_ROUTING_EXEC_PLAN.md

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
reviewer cycle, then squash-merge to the integration branch when green. If new
review comments after the current guardrail fixes ask for more ambiguous
English interpretation, classify them as PR B follow-up unless they meet the
PR A stop-rule exception above.

Prepare PR B from the updated integration branch:

    git fetch origin
    git switch feat/llm-interpreted-creation
    git pull --ff-only origin feat/llm-interpreted-creation
    git switch -c feat/starter-capability-classifier

For B1, write the first failing tests for structured capability validation:

    npm test -- lib/starter-prompts/starterGeneration.test.ts
    npm test -- lib/starter-prompts/plannerAnthropic.test.ts

The first red should show that a structured classifier response requiring
collection plus avoidance has no capability validator yet, or that an
unsupported combination such as soft shooting plus star pickups is not rejected
from structured capabilities. Implement the minimal capability types, matrix,
and validator needed to make the tests pass. Do not add new semantic regexes to
make these tests pass.

For B2, add planner contract or action-level coverage proving safe deterministic
misses use the structured classifier and run the relevant targeted command:

    npm test -- lib/starter-prompts/plannerAnthropic.test.ts
    npm test -- lib/starter-prompts/starterGeneration.test.ts
    npm test -- "app/(app)/my-games/actions.unit.test.ts"
    npm run verify

Only run the action unit test if B2 touches `app/(app)/my-games/actions.unit.test.ts`.
The screenshot prompt should be accepted through structured capability
classification as a collection-avoidance starter family even if deterministic
regex still misses the exact sentence. Run the local pre-commit code-reviewer
subagent, address findings, push, open a PR against
`feat/llm-interpreted-creation`, complete GitHub checks and reviewer polling,
and squash-merge when green.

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

Prepare PR D from the updated integration branch:

    git fetch origin
    git switch feat/llm-interpreted-creation
    git pull --ff-only origin feat/llm-interpreted-creation
    git switch -c fix/starter-ai-routing-observability

For D1, state the required `AGENTS.md` slice plan before code edits. The first
failing test should be in `app/(app)/my-games/actions.unit.test.ts` and should
show that two different AI-path outcomes, such as missing `ai_logging` consent
and planner unavailable, are currently indistinguishable at the routing/logging
boundary. Implement the smallest status/logging structure needed to make the
tests pass without changing deterministic regex eligibility. Then run:

    npm test -- "app/(app)/my-games/actions.unit.test.ts"
    npm run verify

Run the local pre-commit code-reviewer subagent because PR D changes production
code. Address blocking findings, commit, push, open a PR against
`feat/llm-interpreted-creation`, complete GitHub checks and reviewer polling,
and squash-merge when green.

Prepare PR E from the updated integration branch:

    git fetch origin
    git switch feat/llm-interpreted-creation
    git pull --ff-only origin feat/llm-interpreted-creation
    git switch -c feat/starter-forced-classifier

For E1, state the required `AGENTS.md` slice plan before code edits. Write the
first failing tests around the classifier adapter and action routing. One test
should prove the Anthropic request forces the classifier tool or otherwise
cannot complete classification as plain prose. Another should mock a structured
classification for the exact rocket/stars/asteroids prompt and assert that the
action chooses the collection-avoidance arcade family without adding a new
deterministic parser regex. Run the red tests first, implement the minimum
classifier adapter/routing code, then run:

    npm test -- lib/starter-prompts/starterCapabilityClassifier.test.ts
    npm test -- lib/starter-prompts/plannerAnthropic.test.ts
    npm test -- "app/(app)/my-games/actions.unit.test.ts"
    npm run verify

Run the local pre-commit code-reviewer subagent, address blocking findings,
commit, push, open a PR against `feat/llm-interpreted-creation`, complete
GitHub checks and reviewer polling, and squash-merge when green.

Prepare PR F from the updated integration branch:

    git fetch origin
    git switch feat/llm-interpreted-creation
    git pull --ff-only origin feat/llm-interpreted-creation
    git switch -c fix/starter-live-routing-closeout

For F1, state the required `AGENTS.md` slice plan before code edits. Write the
first failing tests showing that after a supported classifier result selects
`pixi-catch-avoid-arcade`, plan generation is constrained to that selected
template, and that planner failure no longer returns a misleading
`story-adventure-rpg` / `pixi-top-down-adventure` classification for the
AI-eligible rocket/stars/asteroids prompt. Update any focused modal UI tests
only if the server action response shape changes visible text. Then run the
focused tests for touched files and:

    npm run verify

Run the local pre-commit code-reviewer subagent for any non-documentation code,
update `docs/product/working-features.md`, update this ExecPlan's living
sections, commit, push, open a PR against `feat/llm-interpreted-creation`,
complete GitHub checks and reviewer polling, and squash-merge when green.

After PR F merges into `feat/llm-interpreted-creation`, update the final
integration PR from `feat/llm-interpreted-creation` to `main`. Run the required
checks and GitHub reviewer cycle on that final PR. Do not merge that final PR
to `main` without Tony's explicit approval.

## Validation and Acceptance

The full initiative is accepted when all of the following are true:

1. The exact prompt "Create a game where I'm a rocket trying to catch stars to
   earn points. There are also asteroids that I need to dodge." and the exact
   prompt "Create a game where I'm a rocket ship catching stars in space. I
   also need to dodge asteroids." no longer produce the deterministic
   `story-adventure-rpg` / `pixi-top-down-adventure`
   `supported_with_constraints` classification when `ai_logging` consent is
   active and the structured classifier returns a supported
   collection-avoidance result.
2. `lib/starter-prompts/starterGeneration.test.ts` contains a regression matrix
   that proves safe prompts in the catch/collect/dodge/avoid family either
   create a starter deterministically or are planner-eligible.
3. The same test coverage proves prompts with online multiplayer, purchases,
   school/social terms, protected IP cloning, open world, platformer,
   side-scroller, combat/weapons, ads, shops, upgrade economies, or broad scope
   add-ons do not become planner-eligible by accident.
4. Structured capability tests prove safe arcade collection-avoidance wording is
   classified as supported, and unsupported capability combinations such as
   soft shooting plus star pickups or keypad-code door unlocking are rejected
   without parsing proposal prose with semantic regex.
5. Classifier contract tests prove the live classifier request requires
   structured tool output for classification rather than relying on an automatic
   prose response.
6. Action tests distinguish no-consent, planner unavailable, planner declined,
   invalid planner output, and unsafe planner output cases without exposing raw
   child text outside the existing consent/safety boundaries.
7. Planner tests prove safe arcade wording is allowed in bounded AI starter
   plans after the classifier has selected an available template, without
   adding arbitrary mechanics or arbitrary document JSON.
8. If the planner fails after a supported classifier result, the user-facing New
   Game state does not display the deterministic top-down-adventure fallback as
   if it were the final classification.
9. `npm run verify` passes on every non-documentation PR.
10. `docs/product/working-features.md` describes the final user-visible routing
   behavior after PR F.

Optional manual confidence check after PR F: start the local dev server
with the usual local Supabase prerequisites, sign in with a child profile that
has `ai_logging` consent active, open `/my-games`, click **Start new game**,
enter both rocket/stars/asteroids prompt variants, and confirm that the modal
shows a plan card instead of the old "This idea needs a smaller first version"
message. The manual check does not require the prompt to become deterministic;
it should route through the structured classifier and consent-gated planner
path. If the live model or network is unavailable during manual testing, the UI
should show the new non-misleading fallback state, and the server-side
diagnostic status should identify the unavailable path.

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

The original PR A bug was this routing chain:

    prepareV1StarterPlanForUser
      -> buildStarterPromptCreationOutcome
      -> classifyStarterPrompt
      -> createUnknownStarterPromptPlan for the screenshot prompt
      -> isAiStarterPlannerFallbackEligible
      -> hasPlannerIneligibleRetryPrompt
      -> hasUnsupportedCatchAvoidArcadeTerms
      -> false eligibility because "dodge" is parser-unsupported

That original bug has been addressed. The current 2026-07-11 live-routing bug
is this chain:

    prepareV1StarterPlanForUser
      -> buildStarterPromptCreationOutcome
      -> deterministic result remains a top-down-adventure fallback
      -> safe deterministic miss becomes AI-planner eligible
      -> active ai_logging consent may allow a live Anthropic call
      -> live call may be skipped, unavailable, declined, text-only, invalid,
         or rejected by safe-output validation
      -> action returns the original deterministic fallback classification
      -> UI shows story-adventure-rpg / pixi-top-down-adventure even though the
         user wrote a collection-avoidance arcade prompt

The fix for the current bug is not to add a regex for "rocket ship catching
stars in space" or "dodge asteroids". The fix is to force structured
classification before plan generation, validate that classification against the
local starter capability matrix, constrain plan generation to the selected
template, and show a non-misleading fallback when the AI path cannot complete.

The desired chain is:

    safety filter blocks unsafe prompt before planner
    deterministic parser creates known starters immediately
    active ai_logging consent gates the planner call
    safe deterministic miss reaches forced structured capability classification
    capability validation rejects unsupported builder combinations
    supported classifier result fixes the selected template for plan generation
    planner output is bounded to available templates and validated customizations
    AI-path skip/failure states are logged distinctly and do not render as
    top-down adventure classifications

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

At the end of PR B, safe deterministic misses must be classified through
structured capability data rather than by adding more semantic regexes. The
exact exported interfaces may be local to `lib/starter-prompts`, but tests must
be able to construct a classifier result for the screenshot prompt that names
the collection-avoidance family, required collection and avoidance
capabilities, no unsupported capabilities, and an available template or planner
route. Tests must also prove unsupported combinations such as soft shooting plus
separate pickups and keypad-code door unlocking are rejected by capability
validation.

The planner contract in `lib/starter-prompts/plannerAnthropic.ts` must continue
to allow only available template IDs, bounded string lengths, known palette
themes, and known entity label slots from `lib/starter-prompts/types.ts`.

At the end of PR D, the starter action layer must expose or log a bounded
AI-routing status that distinguishes at least these cases:

    not_attempted_no_ai_logging
    not_attempted_ineligible
    attempted_plan_ready
    attempted_declined
    attempted_unavailable
    attempted_invalid_output
    attempted_unsafe_output

The exact enum names may differ, but tests must assert distinct cases without
depending on raw child prompt text or raw model response text.

At the end of PR E, there must be a live starter classifier adapter that can be
tested without network access and whose live request requires structured output
for classification. The classifier result must be plain structured data, not
proposal prose to be rescanned with semantic regex. Its fields must cover at
least:

    supportLevel
    starterFamily
    requiredCapabilities
    unsupportedCapabilities
    recommendedTemplateId
    normalizedGoal

At the end of PR F, `prepareV1StarterPlanForUser` must use the classifier result
to select or constrain the planner template for safe deterministic misses. A
supported collection-avoidance classifier result for the rocket/stars/asteroids
prompt must lead to a `pixi-catch-avoid-arcade` plan card when the planner
returns a safe bounded plan. If plan generation fails after a supported
classifier result, the returned state must not claim that the prompt is a
`story-adventure-rpg` / `pixi-top-down-adventure` idea.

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
- 2026-07-09 / Codex: Recorded PR A GitHub reviewer follow-up for contextual
  pet-care blockers and decorative button-use overblock prevention.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for scoped
  pet-care food relationships and decorative-button action follow-ons.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for passive
  pet-care wording and punctuation/causal decorative-button action follow-ons.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for pet
  protagonist scoring overblock prevention and pronoun-subject decorative
  button effect blocking.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for
  indirect-object pet feeding, pet-adjective protagonist wording, and
  one/those/these decorative-button references.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for scoped `one`
  decorative-button references and imperative pet-verb matching.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for modal petting
  and passive decorative-button pronoun actions.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for plural child
  petting prompts and safe decorative-button room wording. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the policy helper was narrowed, then passed with 45 tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for petting intent
  phrasing, generic pet-care nouns, and `for decoration` decorative-button
  variants. Focused `npm test -- lib/starter-prompts/starterGeneration.test.ts`
  failed on the new regressions before the helper was extended, then passed
  with 45 tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for
  pronoun-subject decorative-button prose, "would like to" petting intent, and
  article-free pet-protagonist arcade wording. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed, then passed with 45 tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for modal-plus
  get-to petting intent and add/award button reward mechanics. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was extended, including modal-desire petting
  variants in the same intent family, then passed with 45 tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for get/got
  passive pet-care wording and decorative-button pronoun open/unlock object
  mechanics. Focused `npm test -- lib/starter-prompts/starterGeneration.test.ts`
  failed on the new regressions before the helper was extended, then passed
  with 45 tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for connector
  petting after collection actions and shorthand passive decorative-button
  mechanics. Focused `npm test -- lib/starter-prompts/starterGeneration.test.ts`
  failed on the new regressions before the helper was extended, then passed
  with 45 tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for shorthand
  decorative-button target-object open/unlock effects, look-after pet-care
  wording, and safe washing-machine/care-package arcade wording. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed/extended, then passed with 45
  tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for broader
  petting actors, gets/needs/receives pet-food care wording, target-object
  create/appear button effects, and safe reward/item contexts such as "gets
  treats by catching stars" and "needs care packages". Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed/extended, then passed with 45
  tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for generic actor
  petting, no-object passive feeding, narrowed pet-food reward exceptions, click
  button mechanics, and verb-first shorthand button rewards. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed/extended, then passed with 45
  tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for article-free
  generic actor petting, no-object passive feeding continuations, pronoun reward
  clauses, and verb-first shorthand target-object button mechanics. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was extended and the `box` target noun pattern
  was corrected, then passed with 45 tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for general
  shorthand decorative-button interactions, pet-food determiners, passive
  feeding continuations with by/when/while, safe decorative adverb/room wording,
  and safe target-object decoration prose. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed/extended, then passed with 45
  tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for object-first
  washing-machine hazard wording and touch button mechanics. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed/extended, then passed with 45
  tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for passive
  needs/has/should-be-fed pet-care wording, safe pet-food reward avoid/dodge
  continuations, and decorative visual prose using stars/items. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed/extended, then passed with 45
  tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for narrowing the
  negative reward-context exception, object-first grooming/washing item hazards,
  and decorative visual tails such as extra sparkle/look-colorful. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed, then passed with 45 tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for additional
  pet-care verbs, safe `pet` adjective arcade wording, after/whenever/if reward
  timing clauses, and drop/release/grant button reward verbs. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was narrowed/extended, then passed with 45
  tests.
- 2026-07-09 / Codex: Recorded PR A local reviewer follow-up for pet-water care
  equivalents, quantified button reward objects, and passive food reward
  wording with explicit reward context. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on the new
  regressions before the helper was extended, then passed with 45 tests.
- 2026-07-09 / Codex: Revised the plan after Tony called out the resource cost
  and fragility of semantic regex gating. PR A is now explicitly capped as a
  safe-enough guardrail, the old PR B deterministic-regex broadening slice is
  superseded, and the next implementation PR is now structured
  LLM/capability classification with pure capability validation.
- 2026-07-09 / Codex: Recorded PR A GitHub reviewer follow-up for aggregate
  output validation overcounting valid one-key key-door boilerplate. Focused
  `npm test -- "app/(app)/my-games/actions.unit.test.ts"` first failed because
  the deterministic key-door starter claimed the prompt, then failed as intended
  with `needs_new_prompt` for a planner-eligible safe key-door-adjacent prompt.
  The first local review found that the aggregate helper still needed a narrow
  split-field literal code/password/keypad door guard; a second red test failed
  with `plan_ready` for `Use a keypad` plus `Open the door` split across planner
  fields. A later GitHub review found the same aggregate gap for split-field
  spell-triggered door output; a third red test failed with `plan_ready` for
  `A wizard casts a spell` plus `The door opens` split across planner fields.
  The fix split aggregate validation into a composition-only helper with narrow
  literal code/password/keypad door and trigger-door guards; the action test
  then passed with 23 tests.
- 2026-07-09 / Codex: Recorded PR A GitHub reviewer follow-up for passive
  trigger-opened door wording. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on
  `gate is opened by a button` source/output wording before the trigger-door
  helper included passive `opened`/`unlocked` forms, then passed with 45 tests.
- 2026-07-10 / Codex: Recorded PR A GitHub reviewer follow-up for start-style
  button audio and prepositional magic door triggers. Focused
  `npm test -- lib/starter-prompts/starterGeneration.test.ts` failed on
  `button starts music` source/output wording before the button-audio helper
  included start/turn-on verbs and the trigger-door helper included `by/with
  magic` forms. Local review then caught the false-positive risk for `magic
  key` wording; focused testing failed until the magic preposition guard
  excluded `magic key` from bare magic triggers, then passed with 45 tests.
- 2026-07-11 / Codex: Recorded follow-up for Tony's second
  rocket/stars/asteroids screenshot. The issue was not another unsupported
  `dodge` term in the fake planner path; with `ai_logging` and
  `FMS_FAKE_STARTER_PLANNER=1`, the exact prompt returns an AI-origin
  `pixi-catch-avoid-arcade` plan card. The live planner request was
  under-contextualized, so the follow-up sends available template catalog
  entries with IDs, names, categories, capabilities, summaries, and constraints
  to the model.
- 2026-07-11 / Codex: Revised the plan after Tony retested the same prompt and
  still saw the deterministic top-down-adventure fallback in the local app. The
  remaining work is now PR D through PR F: add distinct AI-routing failure
  observability, add a forced structured starter classifier before plan
  generation, constrain planning to the classifier-selected template, and clean
  up fallback UX/docs. This revision explicitly rejects further semantic regex
  expansion for ordinary game-design language as the path to fixing the prompt.
- 2026-07-12 / Codex: Recorded the field-aware post-planner safety follow-up.
  Constraint fields may carry clearly negated product-scope boundaries from the
  template catalog, while gameplay fields, mixed positive requests, and
  safety-sensitive language continue through the strict existing policy gates.
- 2026-07-13 / Codex: Linked the focused planner reliability ExecPlan after a
  five-run local sample demonstrated nondeterministic invalid planner output
  despite stable classifier and template selection. The child plan owns the
  diagnostic, server-assembly, and bounded-retry slices against
  `feat/llm-interpreted-creation`.
- 2026-07-13 / Codex: Extended the reliability follow-up with serial slice R4
  after the first post-R3 live event recorded `invalid_classifier_output`.
  Retry only malformed classifier structure once, require fresh consent before
  retry, and preserve valid unsupported, unavailable, safety, and routing
  decisions without adding semantic regex gates.
- 2026-07-13 / Codex: Closed the reliability follow-up after catalog-owned
  environment assembly and bounded planner-repair guidance produced ten
  consecutive live plan cards and one verified rocket/star/asteroid game. The
  post-planner safety gate, fresh-consent retry checks, two-attempt maximum, and
  non-retryable safety behavior remain intact.
- 2026-07-23 / Codex: Reopened broad safe-miss routing acceptance after the
  submarine/sea-gems/sharks prompt was blocked before classification by `drive`.
  Linked the focused C1-C4 follow-up for literal-only pre-classifier boundaries,
  shared classifier/validator capability context, bounded classifier repair, and
  observable counterfactual live acceptance. The completed rocket prompt result
  remains valid but is now described as prompt-specific evidence rather than
  proof of general routing completeness.
