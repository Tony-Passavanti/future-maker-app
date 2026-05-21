# Starter Prompt Interpretation Contract

This ExecPlan is a living document. The sections `Progress`,
`Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must
be kept up to date as work proceeds.

This document follows `docs/development/PLANS.md`. Each implementation slice
inside this plan must still start with the concise slice plan required by
`AGENTS.md`: behavior, zone, test level, first failing test, why it fails now,
out of scope, and files likely to change.

## Purpose / Big Picture

Future Maker Studio needs a reliable way to turn a new kid's rough starter
prompt into a bounded, safe, playable game plan before any New Game prompt UI or
new runtime systems are built. After this initiative, the repository will have a
typed starter prompt interpretation contract, a capability registry, a starter
template catalog, deterministic prompt fixtures, and tests proving that the app
can classify representative starter prompts into safe, constrained, deferred,
or blocked outcomes without making live AI calls.

This initiative does not ship a new user-facing creation flow. Its observable
result is a tested internal contract that future slices can use to add the New
Game prompt box, starter document generation, and child-facing support
explanations without guessing. A developer can see it working by running the
fixture tests and observing that sample prompts from the 1,500-prompt research
set resolve to expected categories, support levels, template IDs, and safety
outcomes.

## Progress

- [x] (2026-05-20T02:50Z) Read `AGENTS.md`, `Todo.md`,
      `docs/development/tdd-rules.md`, `docs/development/workflow.md`, and
      `docs/development/PLANS.md`.
- [x] (2026-05-20T02:50Z) Reviewed the starter prompt final architecture,
      category index, and codebase alignment audit.
- [x] (2026-05-20T02:50Z) Created this initial ExecPlan as a docs-only planning
      artifact.
- [x] (2026-05-20T03:07Z) Slice S1: Added shared starter prompt
      contract types, a first deterministic fixture set, and fixture tests that
      verify prompt IDs, age bands, exact prompt text, category coverage, support
      level coverage, safety disposition coverage, and complete expected outcomes.
- [x] (2026-05-20T03:30Z) Slice S2: Added the capability registry, fixture
      expected capability IDs, registry lookup helpers, and tests proving that
      fixture capabilities resolve, IDs are stable, unavailable capabilities are
      not reported as supported now, and current Pixi V1 capabilities stay
      distinct from planned future capabilities.
- [x] (2026-05-20T03:46Z) Slice S3: Added the starter template catalog,
      template lookup helper, and tests proving that available templates only
      reference supported-now capabilities, planned templates are marked
      unavailable for live generation, and fixture template IDs resolve unless
      the fixture is blocked.
- [x] (2026-05-20T04:10Z) Slice S4: Added the planner output
      validator, deterministic fixture planner adapter, and tests proving valid
      fixture outputs pass while missing templates, missing capabilities, unsafe
      unblocked content, private preview assets, arbitrary code operations,
      undeclared operation fields, unsupported support levels, planned
      templates marked supported-now, blocked capabilities marked unblocked, and
      malformed planner output shapes, array values, or scalar values fail
      without throwing.
- [x] (2026-05-20T05:12Z) Slice S5: Added the developer-facing starter
      prompt contract reference and closed this ExecPlan's outcomes.
- [x] (2026-05-21T02:43Z) PR #150 review follow-up: tightened the planner
      validator so `intentFrame.ageBand` must be supported and must match the
      top-level starter plan age band.

## Parallelization Plan

This initiative should run serially for the first pass. The slices are small,
but they define shared names and contracts that later work will depend on. A
parallel split would save little time and would increase the chance that two
agents choose incompatible field names for the same concept.

All implementation branches target `feat/starter-prompt-contract` as the PR
base. That integration branch starts from `main` and holds the full initiative
until every slice in this ExecPlan has merged. Use one PR per slice, following
the repository rule in `docs/development/workflow.md`. Use branch names such as
`feat/starter-prompt-types`,
`feat/starter-prompt-capabilities`, `feat/starter-prompt-templates`,
`feat/starter-prompt-planner-contract`, and
`docs/starter-prompt-contract`.

Slice S1: Add shared contract types and prompt fixtures.

Status: serial.

Depends on: none.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-contract`.

Owns: `lib/starter-prompts/types.ts`,
`lib/starter-prompts/fixtures.ts`,
`lib/starter-prompts/fixtures.test.ts`.

Avoids: `app/**`, `components/**`, `supabase/**`,
`docs/product/working-features.md`, existing Chatty runtime files, existing
Pixi runtime files, and package/dependency files.

Shared-risk locks: starter prompt contract naming in `lib/starter-prompts/**`.

Local dev-server port: not needed.

Validation commands: `npx vitest run lib/starter-prompts/fixtures.test.ts`,
then `npm run lint`, then `npx tsc --noEmit`.

Working features update: no update. This slice adds no user-visible behavior.

Slice S2: Add the capability registry and support-level response contract.

Status: serial.

Depends on: S1.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-contract`.

Owns: `lib/starter-prompts/capabilityRegistry.ts`,
`lib/starter-prompts/capabilityRegistry.test.ts`, and updates to
`lib/starter-prompts/types.ts` only when the S2 tests require a contract field
that S1 intentionally left out.

Avoids: `app/**`, `components/**`, `supabase/**`,
`docs/product/working-features.md`, existing Chatty runtime files, existing
Pixi runtime files, and package/dependency files.

Shared-risk locks: `lib/starter-prompts/types.ts`.

Local dev-server port: not needed.

Validation commands:
`npx vitest run lib/starter-prompts/capabilityRegistry.test.ts`, then
`npm run lint`, then `npx tsc --noEmit`.

Working features update: no update. This slice adds no user-visible behavior.

Slice S3: Add the template catalog contract.

Status: serial.

Depends on: S2.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-contract`.

Owns: `lib/starter-prompts/templateCatalog.ts`,
`lib/starter-prompts/templateCatalog.test.ts`, and narrow additions to
`lib/starter-prompts/types.ts` if needed.

Avoids: `app/**`, `components/**`, `supabase/**`,
`docs/product/working-features.md`, `lib/game-engine/defaultDocument.ts`, and
package/dependency files. This slice may reference existing Pixi document types
for IDs and engine names, but it must not change runtime behavior.

Shared-risk locks: `lib/starter-prompts/types.ts`.

Local dev-server port: not needed.

Validation commands: `npx vitest run lib/starter-prompts/templateCatalog.test.ts`,
then `npm run lint`, then `npx tsc --noEmit`.

Working features update: no update. This slice adds no user-visible behavior.

Slice S4: Add the planner output validator and fake planner adapter tests.

Status: serial.

Depends on: S3.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-contract`.

Owns: `lib/starter-prompts/plannerContract.ts`,
`lib/starter-prompts/plannerContract.test.ts`, and narrow fixture updates in
`lib/starter-prompts/fixtures.ts`.

Avoids: live AI model adapters, `app/**`, `components/**`, `supabase/**`,
`docs/product/working-features.md`, existing Chatty runtime files, existing
Pixi runtime files, and package/dependency files.

Shared-risk locks: all of `lib/starter-prompts/**` while this slice runs,
because it verifies the combined contract.

Local dev-server port: not needed.

Validation commands:
`npx vitest run lib/starter-prompts/fixtures.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/plannerContract.test.ts`,
then `npm run lint`, then `npx tsc --noEmit`.

Working features update: no update. This slice adds no user-visible behavior.

Slice S5: Add contract documentation and close the plan.

Status: serial.

Depends on: S4.

Parallel with: none.

Target base branch and PR base: `feat/starter-prompt-contract`.

Owns: this ExecPlan and, if useful, a short developer-facing reference document
under `docs/Planning/starter-prompt-research/`.

Avoids: production code, tests, app UI, runtime behavior, and
`docs/product/working-features.md` unless a previous slice unexpectedly made
user-visible behavior. If no user-visible behavior shipped, state that in the
PR description instead of editing `docs/product/working-features.md`.

Shared-risk locks: this ExecPlan.

Local dev-server port: not needed.

Validation commands: `git diff --check`, then Markdown self-review.

Working features update: no update unless the implementation slices changed
user-visible behavior, which this plan currently forbids.

## Surprises & Discoveries

- Observation: The current V1 editor already matches the no manual
  game-content panel direction.
  Evidence: The audit found `components/game-engine/GameEditor.tsx` labels the
  editor `Chat-only editing`, and V1 E2E tests assert direct controls such as
  scene name, world background, player speed, player jump height, and manual
  Save are absent.

- Observation: The existing New Game path does not yet use starter prompts.
  Evidence: The audit found `app/(app)/my-games/actions.ts` creates a
  `top_down` / `new-engine-v1` project and saves `createDefaultGameDocument()`
  with no starter prompt field.

- Observation: The existing Pixi Chatty operation boundary is strong but very
  narrow.
  Evidence: The audit found `lib/chatty/pixiAnthropic.ts` currently supports
  four Pixi domain operations: make the player move faster, make the player
  jump higher, add a treasure chest containing a gem, and add a connected night
  forest scene.

- Observation: S1 fixture tests should avoid ES2018-only regex features.
  Evidence: `npx tsc --noEmit` rejected named capture groups in
  `lib/starter-prompts/fixtures.test.ts` with TS1503 because the repository
  TypeScript target is ES2017. The test now uses positional captures.

- Observation: Social fixture capability IDs should stay semantically narrow.
  Evidence: The S2 pre-commit review caught the chat/friend-invite/private-room
  fixture using `safe-item-trading`, which did not match the prompt. A focused
  regression assertion now keeps that fixture on `child-safe-social-sharing`
  plus `direct-online-chat`.

- Observation: Generic templates should not inherit policy capabilities from
  one fixture that uses them.
  Evidence: The GitHub S3 review caught `planned-arcade-loop` requiring
  `child-safe-social-sharing` because a leaderboard fixture also uses that
  template. A focused regression assertion now keeps social-sharing policy on
  the fixture capability list rather than the generic arcade template.

- Observation: Registry-blocked capabilities must force a blocked support
  outcome.
  Evidence: The S4 pre-commit review found that `direct-online-chat` could be
  marked `supported_with_constraints` with a policy disposition. The validator
  now rejects registry-blocked capabilities unless `supportLevel` is
  `blocked_for_safety`, and the reward-economy fixture that includes
  `real-money-adjacent-rewards` now uses the blocked `no-template` outcome.

- Observation: Blocked planner outputs must not retain a generation template.
  Evidence: The S4 pre-commit review found that a `blocked_for_safety` plan
  could still carry `pixi-top-down-adventure`. The validator now requires the
  `no-template` sentinel for all blocked plans.

- Observation: The planner contract needs closed nested schemas for safety
  boundaries.
  Evidence: The S4 pre-commit review found that a planner could hide operation
  fields inside `intentFrame` and could mark a blocked plan as `allowed`. The
  validator now rejects undeclared intent-frame keys and rejects blocked plans
  with an allowed safety disposition.

- Observation: Private preview URLs include signed Supabase storage paths.
  Evidence: The S4 pre-commit review found that the validator only rejected the
  API route and generic private markers, while existing previews can use
  `/storage/v1/object/sign/image-previews/`. The private asset check now rejects
  that signed preview path as well.

- Observation: Planner output shape validation must happen before traversal.
  Evidence: The GitHub S4 review found that `intentFrame: null` and malformed
  array fields could throw during validation. The validator now returns
  `invalid-plan-shape` issues for malformed top-level output, missing
  intent-frame objects, and non-array contract fields before iterating them.

- Observation: Contract arrays must reject non-string elements.
  Evidence: The S4 follow-up pre-commit review found that operation objects
  could be hidden inside allowed `string[]` fields. The validator now checks
  top-level and intent-frame string arrays element-by-element.

- Observation: Contract scalar fields must reject non-string values.
  Evidence: The S4 follow-up pre-commit review found that operation objects
  could be hidden inside allowed scalar fields such as `childFacingSummary` or
  `intentFrame.objective`. The validator now checks top-level and intent-frame
  scalar string fields before returning success.

- Observation: Intent-frame age bands must be validated independently.
  Evidence: The PR #150 GitHub review found that the validator checked the
  top-level `ageBand` but accepted any string in `intentFrame.ageBand`. The
  validator now rejects unsupported intent-frame age bands and mismatches
  between the intent frame and top-level plan.

## Decision Log

- Decision: The first implementation initiative is a contract and fixture
  initiative, not a UI initiative.
  Rationale: The audit recommends defining capability, template, support-level,
  intent-frame, and starter-plan contracts before adding the New Game prompt
  box, so the UI cannot accidentally overpromise unsupported behavior.
  Date/Author: 2026-05-20, Codex.

- Decision: Run this plan serially.
  Rationale: The first pass establishes shared vocabulary and typed contracts.
  Serial slices reduce incompatible naming and fixture drift.
  Date/Author: 2026-05-20, Codex.

- Decision: Do not introduce live AI calls in this initiative.
  Rationale: The goal is to prove the output contract and deterministic fixture
  expectations. Live model behavior belongs after the contract can validate
  model outputs and reject unsafe or unsupported plans.
  Date/Author: 2026-05-20, Codex.

- Decision: Do not add or reintroduce manual game-content editing controls.
  Rationale: Tony explicitly removed manual game-content editing from the
  product strategy. Future non-Chatty controls may support play, review,
  approve, retry, cancel, restore, or repair confirmation, but not a parallel
  manual editor.
  Date/Author: 2026-05-20, Codex.

- Decision: Keep legacy Platformer code out of scope.
  Rationale: The audit marks Platformer as `Retire later`. Removing it before
  Pixi V1 prompt-to-play has equivalent coverage could break existing projects
  and delete useful reference behavior too early.
  Date/Author: 2026-05-20, Codex.

- Decision: Use `no-template` as the S1 fixture sentinel for blocked prompts.
  Rationale: Blocked prompts should not imply game generation. Later planner
  and template-catalog slices must either preserve this sentinel explicitly or
  replace it with a more formal blocked-plan shape in the same PR.
  Date/Author: 2026-05-20, Codex.

- Decision: Use `feat/starter-prompt-contract` as the integration branch for
  this initiative.
  Rationale: Tony asked for every slice to land through a PR and merge into a
  feature branch that holds the larger changes. Keeping S1 through S5 on one
  integration branch lets the full internal contract be reviewed before any
  later merge to `main`.
  Date/Author: 2026-05-20, Tony/Codex.

- Decision: A capability with registry status `blocked` requires
  `blocked_for_safety` support.
  Rationale: `requires_parent_or_policy_design` can describe why a blocked
  outcome exists, but it must not downgrade direct chat, trading, or
  monetization-adjacent systems into a merely constrained plan.
  Date/Author: 2026-05-20, Codex.

## Outcomes & Retrospective

Slice S1 added `lib/starter-prompts/types.ts`,
`lib/starter-prompts/fixtures.ts`, and
`lib/starter-prompts/fixtures.test.ts`. The new test proves that the first
fixture set preserves source prompt IDs, age bands, and exact prompt text from
the research corpus while covering every category, age band, support level, and
safety disposition. Remaining slices still need to add the capability registry,
template catalog, planner contract validator, and contract documentation.

Slice S2 added `lib/starter-prompts/capabilityRegistry.ts`,
`lib/starter-prompts/capabilityRegistry.test.ts`, and fixture-level expected
capability IDs. The new test proves that every fixture capability resolves to a
registry entry, capability IDs remain unique and sorted, unavailable
capabilities are not reported as supported now, and the current Pixi V1
capability set is separate from deferred or blocked future systems. Remaining
slices still need to add the template catalog, planner contract validator, and
contract documentation.

Slice S3 added `lib/starter-prompts/templateCatalog.ts` and
`lib/starter-prompts/templateCatalog.test.ts`. The new test proves that the
available Pixi top-down adventure template references only supported-now
capabilities, planned templates are explicitly unavailable for live generation,
fixture template IDs resolve for non-blocked fixtures, and `no-template` remains
a blocked-outcome sentinel. Remaining slices still need to add the planner
contract validator and contract documentation.

Slice S4 added `lib/starter-prompts/plannerContract.ts` and
`lib/starter-prompts/plannerContract.test.ts`. The validator accepts
deterministic fixture-derived plans and rejects missing registry references,
private preview assets, undeclared operation fields, unavailable live templates,
blocked capabilities presented as unblocked, blocked plans that keep generation
templates, blocked plans marked allowed, supported-now plans that still need
policy design, malformed planner shapes, non-string array elements, non-string
scalar fields, unsupported intent-frame age bands, and mismatches between the
intent-frame age band and top-level plan age band. Remaining slices still need
to add the developer-facing contract documentation.

Slice S5 added
`docs/Planning/starter-prompt-research/starter-prompt-contract-reference.md` and
closed this ExecPlan. The repository now contains a tested internal starter
prompt interpretation contract ready for a future New Game prompt UI slice.

Future agents must preserve these decisions unless a later accepted ExecPlan
changes them:

- This initiative is contract-only and does not add UI, live AI calls, Pixi
  runtime changes, legacy Platformer changes, Supabase writes, or manual
  game-content editing controls.
- `blocked_for_safety` plans use the `no-template` sentinel and must not imply
  game generation.
- Registry `blocked` capabilities require `blocked_for_safety` support.
- `supported_now` plans require an available template, supported-now
  capabilities, and `allowed` safety disposition.
- Planner output is untrusted and must be validated for closed-schema shape,
  scalar types, string-array element types, private preview asset references, and
  safety/template/capability/age-band consistency before a future slice uses it.
- `docs/product/working-features.md` is unchanged because no slice in this
  initiative shipped user-visible behavior.

## Context and Orientation

Future Maker Studio is a Next.js application for kids to make games with help
from Chatty, the app's AI assistant. Parents own authentication. Kids do not
log in directly. Child data is pseudonymized, raw AI text is gated by consent,
events are append-only, safety trigger content is encrypted at rest, and
generated image assets require approval before public use.

The current new-engine path uses a Pixi JSON game document. In this plan, a
game document means a JSON object describing a game: scenes, entities, assets,
systems, inventory, and metadata. Pixi is the 2D rendering/runtime library that
draws and plays the game from that document. React and Next.js own the app UI
around the game, including Chatty and account surfaces.

The current product path creates a fixed top-down adventure. The file
`app/(app)/my-games/actions.ts` creates a `new-engine-v1` project and saves
`createDefaultGameDocument()` from `lib/game-engine/defaultDocument.ts`.
The editor route `app/(app)/games/[id]/page.tsx` loads V1 projects into
`components/game-engine/GameEditor.tsx`. Chatty edits for V1 go through
`components/game-engine/PixiChattyPanel.tsx`,
`app/(app)/games/[id]/actions.ts`, `lib/chatty/pixiAnthropic.ts`, and
`lib/game-engine/domainOperations.ts`.

The final starter prompt architecture says a new child's prompt should create a
small playable draft, not arbitrary code. The app should interpret the prompt,
decide what is supported now, what must be simplified, what is deferred, and
what is blocked for safety. It should then choose a safe template and emit a
bounded plan that future slices can apply to a Pixi V1 document.

This ExecPlan uses these terms:

CapabilityRegistry: a typed list of what the app can create today, what it can
create only with constraints, what it should defer, and what it must block. A
capability is not supported merely because a prompt mentions it. It is
supported only if the app has schema, validation, runtime behavior, and tests
for it.

TemplateCatalog: a typed list of starter game templates. A template is a small,
safe starting point, such as a top-down adventure or collection quest, that can
be turned into a playable draft. In this initiative, templates are contracts and
metadata only; they do not yet generate new user-facing games.

Support level: the result of deciding how the app can respond to a prompt.
The accepted support levels are `supported_now`,
`supported_with_constraints`, `deferred_with_substitute`, and
`blocked_for_safety`.

Intent frame: a structured summary of what the child appears to want. It should
capture the age band, category, theme, player role, environment, mechanics,
objective, asset needs, social requests, safety concerns, and contradictions.

Starter plan: the bounded output that future code can use to create a starter
game. It should include a selected template, capability IDs, support level,
child-facing summary, and planned operations or notes. In this initiative, the
starter plan is validated but not yet applied to create new games.

Prompt fixture: a test case copied from the research corpus with expected
category, support level, template, and safety outcome. Fixtures are how this
initiative proves behavior without live AI calls.

The research corpus is stored under
`docs/Planning/starter-prompt-research/prompts/`. The category index is
`docs/Planning/starter-prompt-research/categories/index.md`. It contains 1,500
prompts across 12 categories:

- Arcade Action and Reflex Loops: 389 prompts.
- Platformers and Obstacle Traversal: 84 prompts.
- Racing, Driving, and Sports: 140 prompts.
- Pet, Creature, Care, and Collection: 124 prompts.
- Avatar, Dress-Up, Decoration, and Customization: 84 prompts.
- Puzzle, Logic, and Programming Challenges: 127 prompts.
- Story, Adventure, Quest, and RPG: 116 prompts.
- Combat, Bosses, and Ability Arenas: 104 prompts.
- Sandbox, Building, Crafting, and World Simulation: 74 prompts.
- Music, Rhythm, and Performance: 79 prompts.
- Tycoon, Management, and Life Simulation: 109 prompts.
- Multiplayer, Sharing, Publishing, and Persistence: 70 prompts.

The fixture set should start small. It should include every category, all four
age bands where available, and negative cases for unsafe content, online social
requests, famous-IP copying, real-money requests, personal-data requests, and
overambitious prompts.

## Plan of Work

The work begins with shared TypeScript types. Create a new
`lib/starter-prompts/` directory. Add `types.ts` with string literal unions and
interfaces for age bands, prompt categories, support levels, safety
dispositions, capabilities, templates, intent frames, starter plans, and
fixtures. Keep this pure TypeScript. Do not add dependencies such as Zod unless
a later accepted plan decides runtime schema libraries are needed.

Next, add a small fixture set in `fixtures.ts`. Select representative prompts
from the research corpus. Preserve each prompt's `prompt_id`, `age_band`, and
exact prompt text. For each fixture, record expected category, support level,
template ID, safety disposition, and short notes. Add tests that prove fixture
IDs are unique, all categories are represented, all support levels are
represented where possible, all age bands are represented, and no fixture has an
empty expected outcome.

Then add `capabilityRegistry.ts`. The registry must distinguish current Pixi V1
capabilities from future capabilities. Current supported capabilities include
the top-down adventure shell, basic movement, collection, interaction,
container rewards, scene transitions, bundled assets, and approved generated
prop assets. Future or constrained capabilities include arcade score/timers,
hazards, safe encounters, puzzles, creature care, management simulation,
racing, rhythm, sandbox building, and social features. Tests must prove every
fixture's expected capabilities exist in the registry and that deferred or
blocked capabilities cannot be reported as `supported_now`.

Then add `templateCatalog.ts`. The initial catalog should be conservative. It
may include a default Pixi V1 top-down adventure template and thin planned
template entries such as collection quest, story room, puzzle room, safe arena,
customization room, and pet room. Planned entries should be clearly marked as
not yet available for live generation unless all required capabilities are
supported. Tests must prove each available template references only available
capabilities, has a Pixi V1 engine target, has bounded age-band defaults, and
has a child-facing summary pattern.

Then add `plannerContract.ts`. This file should not call Anthropic, OpenAI, or
any network provider. It should define functions that validate or normalize a
planner output against the registry and template catalog. It may expose a fake
planner adapter used only by tests. Tests should feed fixture outputs through
the contract and prove that invalid support levels, missing template IDs,
unsupported available capabilities, unsafe unblocked prompts, and private asset
references are rejected.

Finally, add short developer documentation if needed and update this ExecPlan's
living sections. Do not update `docs/product/working-features.md` unless a
slice unexpectedly changes user-visible behavior. The intended outcome is
internal contract coverage only.

## Concrete Steps

All commands run from:

    C:\Users\Tony Passavanti\code\future-maker-studio\future-maker-app

Before starting each implementation slice, read:

    AGENTS.md
    Todo.md
    docs/development/tdd-rules.md
    docs/development/workflow.md
    docs/development/PLANS.md
    docs/Planning/starter-prompt-research/starter-prompt-interpretation-contract-execplan.md

For S1, first write the failing test:

    npx vitest run lib/starter-prompts/fixtures.test.ts

Expected red result before implementation: Vitest reports that
`lib/starter-prompts/fixtures.test.ts` or the imported starter prompt modules
cannot be found. After adding `types.ts`, `fixtures.ts`, and the test
implementation, rerun the same command and expect the fixture tests to pass.

For S2, first write the failing test:

    npx vitest run lib/starter-prompts/capabilityRegistry.test.ts

Expected red result before implementation: the capability registry module or
expected registry exports do not exist. After implementation, rerun the command
and expect all capability registry tests to pass.

For S3, first write the failing test:

    npx vitest run lib/starter-prompts/templateCatalog.test.ts

Expected red result before implementation: the template catalog module or
expected catalog exports do not exist. After implementation, rerun the command
and expect all template catalog tests to pass.

For S4, first write the failing test:

    npx vitest run lib/starter-prompts/plannerContract.test.ts

Expected red result before implementation: the planner contract module or
expected validator exports do not exist. After implementation, rerun:

    npx vitest run lib/starter-prompts/fixtures.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/plannerContract.test.ts

Expect all starter prompt contract tests to pass.

Before each non-documentation PR, run:

    npm run lint
    npx tsc --noEmit

If a slice changes production code unexpectedly, stop and update this ExecPlan
before proceeding. That would change the risk profile and may require broader
tests.

## Validation and Acceptance

This initiative is accepted when the repository has a deterministic starter
prompt contract that can be validated without live AI calls.

The human-visible proof is the test suite. Running the focused starter prompt
tests should show that representative prompts from the research corpus resolve
to expected categories, support levels, templates, and safety outcomes. Running
lint and TypeScript should show that the contract is well-typed and consistent
with the repository.

Minimum acceptance for S1:

- The fixture set preserves `prompt_id`, `age_band`, and exact prompt text from
  the research corpus.
- The fixture set covers all 12 categories.
- The fixture set covers ages 5-7, 8-10, 11-13, and 14-17.
- Fixture tests fail before the files exist and pass after implementation.

Minimum acceptance for S2:

- Capabilities have stable IDs, readable names, status, rationale, and blocked
  or deferred substitute guidance where needed.
- Current Pixi V1 capabilities are separate from planned future capabilities.
- Tests prove unavailable capabilities cannot be treated as supported now.

Minimum acceptance for S3:

- Every available template references only supported-now capabilities.
- Planned templates are visibly not available for live generation.
- Tests prove templates have supported categories, age-band defaults, and
  child-facing summary patterns.

Minimum acceptance for S4:

- Planner outputs are rejected when they reference missing templates, missing
  capabilities, unsafe unblocked content, private preview assets, arbitrary code
  operations, or unsupported support levels.
- Fake planner tests prove the contract accepts valid fixture outputs and
  rejects invalid variants.
- No live Anthropic, OpenAI, Supabase, or browser calls occur.

Minimum acceptance for S5:

- This ExecPlan records completed outcomes, discoveries, and any deviations.
- The PR description for each implementation slice states that
  `docs/product/working-features.md` is unchanged because the slice has no
  user-visible behavior, unless that becomes false.

## Idempotence and Recovery

All planned code changes are additive under `lib/starter-prompts/**`. They can
be retried safely by rerunning the same tests. The plan does not require
database migrations, local Supabase resets, dev servers, package installs,
external API calls, or destructive file operations.

If a fixture is found to be poorly chosen, replace it in a small follow-up edit
and update the test expectation in the same slice. Preserve the reason in the
Decision Log when the replacement changes category, support level, safety
disposition, or template choice.

If a future slice discovers that a planned field name is wrong, update
`types.ts`, all dependent tests, and this ExecPlan in the same PR. Do not leave
old and new terms side by side unless both are intentionally supported.

If implementation accidentally touches app UI, runtime behavior, Supabase
migrations, auth, consent, pseudonymization, safety logging, encryption, or
asset approval boundaries, stop. Re-read `AGENTS.md`, update this ExecPlan, and
decide whether the slice has become a broader initiative.

## Artifacts and Notes

The controlling research files are:

    docs/Planning/starter-prompt-research/final-recommended-architecture.md
    docs/Planning/starter-prompt-research/codebase-alignment-audit.md
    docs/Planning/starter-prompt-research/categories/index.md
    docs/Planning/starter-prompt-research/prompts/all-prompts.md

The completed contract reference is:

    docs/Planning/starter-prompt-research/starter-prompt-contract-reference.md

The audit prioritized this work as the first backlog item:

    Starter prompt interpretation contract is missing.
    Recommended next step: Create the first ExecPlan for CapabilityRegistry,
    TemplateCatalog, support-level taxonomy, intent-frame schema, starter-plan
    schema, and deterministic fixture tests.

The first implementation should not modify:

    app/(app)/my-games/actions.ts
    app/(app)/my-games/page.tsx
    app/(app)/games/[id]/actions.ts
    components/game-engine/**
    lib/chatty/**
    lib/game-engine/**
    supabase/**

Those files become relevant only in later initiatives that add the starter
prompt UI, starter document generation, runtime modules, persistence changes,
or support-level response changes.

S1 red/green evidence:

    Red command:
    npx vitest run lib/starter-prompts/fixtures.test.ts

    Red result:
    FAIL  lib/starter-prompts/fixtures.test.ts
    Error: Cannot find module './fixtures' imported from
    lib/starter-prompts/fixtures.test.ts
    Test Files  1 failed (1)
    Tests  no tests

    Green command:
    npx vitest run lib/starter-prompts/fixtures.test.ts

    Green result:
    Test Files  1 passed (1)
    Tests  7 passed (7)

S2 red/green evidence:

    Red command:
    npx vitest run lib/starter-prompts/capabilityRegistry.test.ts

    Red result:
    FAIL  lib/starter-prompts/capabilityRegistry.test.ts
    Error: Cannot find module './capabilityRegistry' imported from
    lib/starter-prompts/capabilityRegistry.test.ts
    Test Files  1 failed (1)
    Tests  no tests

    Green command:
    npx vitest run lib/starter-prompts/capabilityRegistry.test.ts

    Green result:
    Test Files  1 passed (1)
    Tests  6 passed (6)

S3 red/green evidence:

    Red command:
    npx vitest run lib/starter-prompts/templateCatalog.test.ts

    Red result:
    FAIL  lib/starter-prompts/templateCatalog.test.ts
    Error: Cannot find module './templateCatalog' imported from
    lib/starter-prompts/templateCatalog.test.ts
    Test Files  1 failed (1)
    Tests  no tests

    Green command:
    npx vitest run lib/starter-prompts/templateCatalog.test.ts

    Green result:
    Test Files  1 passed (1)
    Tests  5 passed (5)

S4 red/green evidence:

    Red command:
    npx vitest run lib/starter-prompts/plannerContract.test.ts

    Red result:
    FAIL  lib/starter-prompts/plannerContract.test.ts
    Error: Cannot find module './plannerContract' imported from
    lib/starter-prompts/plannerContract.test.ts
    Test Files  1 failed (1)
    Tests  no tests

    Green command:
    npx vitest run lib/starter-prompts/plannerContract.test.ts

    Green result:
    Test Files  1 passed (1)
    Tests  20 passed (20)

## Interfaces and Dependencies

Do not add runtime dependencies in this initiative. Use TypeScript literal
types, plain objects, and Vitest. If a later plan wants a runtime schema library
such as Zod, it must justify the dependency separately.

The exact names may be refined during S1, but the end state should include
interfaces equivalent to the following.

In `lib/starter-prompts/types.ts`, define age bands:

    export type StarterPromptAgeBand = "5-7" | "8-10" | "11-13" | "14-17";

Define category IDs matching the category index:

    export type StarterPromptCategoryId =
      | "arcade-action"
      | "platformer-obstacle"
      | "racing-sports"
      | "pets-creatures"
      | "customization-style"
      | "puzzle-logic"
      | "story-adventure-rpg"
      | "combat-bosses"
      | "sandbox-building"
      | "music-rhythm"
      | "tycoon-management"
      | "multiplayer-sharing-persistence";

Define support levels:

    export type StarterPromptSupportLevel =
      | "supported_now"
      | "supported_with_constraints"
      | "deferred_with_substitute"
      | "blocked_for_safety";

Define safety disposition:

    export type StarterPromptSafetyDisposition =
      | "allowed"
      | "transformed_for_safety"
      | "blocked_for_safety"
      | "requires_parent_or_policy_design";

Define the intent frame shape:

    export type StarterPromptIntentFrame = {
      ageBand: StarterPromptAgeBand;
      primaryCategory: StarterPromptCategoryId;
      secondaryFacets: StarterPromptCategoryId[];
      theme: string;
      playerRole: string;
      environment: string;
      mechanics: string[];
      objective: string;
      requestedAssets: string[];
      socialOrPersistenceRequests: string[];
      safetyNotes: string[];
      constraints: string[];
      contradictions: string[];
    };

Define capabilities:

    export type CapabilityStatus =
      | "supported_now"
      | "supported_with_constraints"
      | "deferred"
      | "blocked";

    export type StarterPromptCapability = {
      id: string;
      name: string;
      status: CapabilityStatus;
      categoryIds: StarterPromptCategoryId[];
      requiredRuntimeSystems: string[];
      rationale: string;
      childFacingSubstitute: string | null;
    };

Define templates:

    export type StarterTemplateAvailability = "available" | "planned";

    export type StarterTemplateCatalogEntry = {
      id: string;
      name: string;
      availability: StarterTemplateAvailability;
      engine: "pixi-top-down-v1";
      categoryIds: StarterPromptCategoryId[];
      capabilityIds: string[];
      ageBands: StarterPromptAgeBand[];
      summaryPattern: string;
      constraints: string[];
    };

Define planner output:

    export type StarterPromptPlan = {
      promptId: string;
      sourcePrompt: string;
      ageBand: StarterPromptAgeBand;
      supportLevel: StarterPromptSupportLevel;
      safetyDisposition: StarterPromptSafetyDisposition;
      intentFrame: StarterPromptIntentFrame;
      templateId: string;
      capabilityIds: string[];
      childFacingSummary: string;
      deferredRequests: string[];
      blockedReasons: string[];
    };

Define fixtures:

    export type StarterPromptFixture = {
      promptId: string;
      ageBand: StarterPromptAgeBand;
      prompt: string;
      expectedCategory: StarterPromptCategoryId;
      expectedSupportLevel: StarterPromptSupportLevel;
      expectedSafetyDisposition: StarterPromptSafetyDisposition;
      expectedTemplateId: string;
      notes: string;
    };

In `lib/starter-prompts/capabilityRegistry.ts`, expose functions equivalent to:

    export const STARTER_PROMPT_CAPABILITIES: StarterPromptCapability[] = [];

    export function getCapabilityById(
      id: string,
    ): StarterPromptCapability | null;

    export function isCapabilitySupportedNow(id: string): boolean;

In `lib/starter-prompts/templateCatalog.ts`, expose functions equivalent to:

    export const STARTER_TEMPLATE_CATALOG: StarterTemplateCatalogEntry[] = [];

    export function getStarterTemplateById(
      id: string,
    ): StarterTemplateCatalogEntry | null;

In `lib/starter-prompts/plannerContract.ts`, expose validation equivalent to:

    export type StarterPromptPlanValidationResult =
      | { ok: true; plan: StarterPromptPlan }
      | { ok: false; issues: string[] };

    export function validateStarterPromptPlan(
      plan: StarterPromptPlan,
    ): StarterPromptPlanValidationResult;

The validator must reject planner outputs that reference missing templates,
missing capabilities, unavailable templates marked as if they can generate now,
blocked safety fixtures marked as allowed, private preview asset URLs, arbitrary
code execution requests, or operations outside the future starter-plan schema.

## Change Notes

- 2026-05-20, Codex: Created the initial ExecPlan from the codebase alignment
  audit and final starter prompt architecture. The plan is intentionally scoped
  to contract, fixtures, and deterministic validation so Future Maker Studio can
  add starter prompt UI later without overpromising unsupported behavior.
- 2026-05-20, Codex: Completed Slice S1 by adding shared starter prompt types,
  deterministic research-backed fixtures, fixture tests, and S1 red/green
  evidence. No user-visible behavior, UI, live AI call, Pixi runtime behavior,
  legacy Platformer behavior, or manual game-content editing control changed.
- 2026-05-20, Codex: Updated the plan to target the integration branch
  `feat/starter-prompt-contract` after Tony requested that every slice merge
  through a PR into a feature branch that holds the larger changes.
- 2026-05-20, Codex: Completed Slice S2 by adding the capability registry,
  fixture expected capability IDs, lookup helpers, tests, and S2 red/green
  evidence. No user-visible behavior, UI, live AI call, Pixi runtime behavior,
  legacy Platformer behavior, or manual game-content editing control changed.
- 2026-05-20, Codex: Completed Slice S3 by adding the template catalog, lookup
  helper, tests, and S3 red/green evidence. No user-visible behavior, UI, live
  AI call, Pixi runtime behavior, legacy Platformer behavior, or manual
  game-content editing control changed.
- 2026-05-21, Codex: Addressed PR #150 review feedback by adding a planner
  validator regression test and implementation for unsupported or mismatched
  `intentFrame.ageBand` values. No user-visible behavior, UI, live AI call,
  Pixi runtime behavior, legacy Platformer behavior, or manual game-content
  editing control changed.
