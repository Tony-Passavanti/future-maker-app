# Final Recommended Architecture For Starter Prompt Game Creation

## Executive Summary

Future Maker Studio should treat a new child's starter prompt as a request for a
small, playable, safe game draft, not as a request for arbitrary generated code
or an unconstrained genre engine. The final recommended path is a
prompt-to-play workflow built on the existing Pixi JSON document/runtime
architecture: Chatty interprets a messy child prompt, resolves it against a
capability registry and template catalog, emits structured domain operations,
the server validates and applies those operations to a versioned game document,
and the Pixi runtime renders the result.

The three consolidated recommendations agree on the major architecture. The
best final path is to keep the current `pixi-top-down-v1` document/runtime
foundation because it already exists in the product, already uses versioned
`game_documents` and append-only `game_document_versions`, and can host several
starter families without creating separate engines.

The prompt corpus is arcade-heavy, and that now sets the first fully fleshed
starter-game priority. Arcade action is the largest category at 389 of 1500
prompts, or 25.9 percent. The product should deepen arcade-style starter kits
on the Pixi V1 foundation before treating top-down adventure as the first
polished game family. The first arcade path should stay narrow and playable:
catch/avoid first, then dodge/collect survival, then safe soft-shooter waves.
Top-down adventure, story, puzzle, pet, customization, and simulation systems
remain important follow-on families that reuse the same validated document,
operation, persistence, safety, and logging layers.

The product promise should be: "Say it, play it, change it." A child types a
rough idea, gets a bounded playable draft quickly, sees what the app made and
what it simplified, then revises through Chatty. Non-Chatty controls should
support playing, reviewing, approving, restoring, and confirming repairs, not
parallel manual game editing. Every accepted change creates a validated document
version with undo/restore. Safety, consent, pseudonymization, asset approval,
and logging remain hard
architectural constraints.

## Areas Of Agreement Across Consolidated Recommendations

All three consolidated recommendations agree that Future Maker Studio should
not become a generic code generator. AI must never write arbitrary JavaScript,
TypeScript, Pixi source, SQL, imports, package changes, iframe games, or raw
JSON Patch paths as the canonical game creation path.

All three agree that the current Pixi JSON direction is the correct foundation:

- A canonical, versioned game document is the source of truth.
- Pixi owns game-scene rendering and runtime visuals.
- React owns editor chrome, Chatty, dialogs, panels, account surfaces, and
  admin or parent views.
- Chatty is the primary game-authoring interface, and system repair or approval
  flows use the same structured operation layer without exposing a parallel
  manual edit panel.
- The server owns validation, operation application, persistence, logging, and
  safety boundaries.
- Runtime play state stays separate from authored document state.

All three agree that new users need an immediate playable result. The system
should usually choose safe defaults instead of asking a questionnaire. It may
ask one clarification question only when the missing answer would materially
change the first playable draft.

All three agree that age bands should influence defaults and progressive
disclosure rather than create separate products. Ages 5-7 need one obvious
goal, large controls, forgiving outcomes, and minimal text. Ages 8-10 need
levels, rewards, recognizable game patterns, and quick prompt chips. Ages 11-13
need more visible systems, validation feedback, version history, and stronger
prompt scaffolding. Ages 14-17 need honest constraints, deeper capability
explanations, and more authoring precision through AI-mediated workflows
without code execution.

All three agree that starter prompt interpretation should be a first-class
pipeline with explicit outputs: category, support level, theme, objective,
mechanics, requested social or persistence features, safety decisions, selected
template, generated operations, and a child-facing summary.

All three agree on a catalog-first content pipeline. Starter games should use
bundled and curated assets by default, with generated image assets used for
high-value personalization through the existing private preview, approve,
retry, cancel, promote, and cleanup flow.

All three agree that the existing locked safety and privacy boundaries are
non-negotiable: parent-only auth, pseudonymization from day one, COPPA-gated raw
AI text, append-only events and consent records, encrypted safety trigger
content, generated-asset approval, and no weakening of consent or safety
logging to make generation easier.

All three agree that open social features are deferred. Online multiplayer,
public chat, free-text comments, public galleries, friend discovery, trading,
global leaderboards, user audio upload, personal photo upload, and public
publishing all require separate parent approval, moderation, revocation,
reporting, retention, and abuse-handling plans.

## Areas Of Disagreement And Resolution

The main disagreement is first implementation priority. Recommendation A gives
the arcade category first priority because it is the largest prompt category.
Recommendations B and C favor the top-down Pixi framework first because it is
the most flexible fit for the current engine path and can cover story, puzzle,
pet, customization, safe combat, sandbox-lite, racing-lite, and management-lite
prompts.

Resolution: keep Pixi V1 as the first production engine foundation, but make
arcade the first fully fleshed starter family. This avoids abandoning the
current V1 work while still respecting the data that many kids ask for fast
reflex games. Early arcade support should be expressed as reusable goals,
scoring, timers, hazards, collectibles, lives, retries, and spawners, not as a
disconnected engine.

The second disagreement is whether the first broad milestone should be a
general top-down framework or a set of category-specific starter kits.

Resolution: ship one shared Pixi starter framework with a small template
catalog, but use arcade templates as the first polished presets. The framework
is shared; the starter kits are thin presets on top. For example, catch/avoid,
dodge/collect, soft-shooter waves, story adventure, puzzle room, pet room, safe
arena, simple shop, checkpoint route, and customization room can all be small
documents using the same scene, entity, interaction, asset, objective, and
operation primitives as each capability lands.

The third disagreement is how soon to expose specialized genres such as
platformers, rhythm games, racing physics, and tycoon simulations.

Resolution: defer full specialized engines until their core risks are designed
and testable. Platformers need side-view movement, jump feel, reachability,
checkpoints, and assist settings. Rhythm needs a timing clock, sound catalog,
chart validation, latency handling, and reduced-flash controls. Racing needs
checkpoint/lap systems, closed-track safety defaults, bot or ghost substitutes,
and bounded movement physics. Tycoon and pet games need persistent play state
separate from authored document versions.

The fourth disagreement is document breadth. The plans vary between a larger
future `GameDocument` shape and the narrower existing Pixi contract.

Resolution: extend the existing `lib/game-engine` document model incrementally.
Do not create a parallel schema just to match planning vocabulary. Add
capability sections only when a slice ships a runtime, editor, operation, and
validation path that uses them.

## Recommended Product Strategy

The product should optimize for the first five minutes of a new kid's
experience. Kids will type vague, ambitious, contradictory, branded, and
socially loaded prompts. The product should respond with a playable first slice
that preserves the child's theme and goal while safely narrowing unsupported
mechanics.

The core promise is "Say it, play it, change it":

1. The child types one starter prompt.
2. Chatty creates a small playable draft from a supported template.
3. The editor shows the game immediately with a short "I made..." summary.
4. The child plays the draft.
5. The child revises through Chatty.
6. Each accepted revision creates a validated document version.
7. The child can undo, restore, and keep building.

The product should be transparent without sounding technical. If a child asks
for "a giant online Fortnite Minecraft Pokemon game with voice chat", the app
should not simply refuse. It should say, in child-facing terms, that it made an
original safe arena or creature quest to play now, and that online chat, public
servers, copied characters, and voice features are not available.

Product depth should come from reliable capability modules, not breadth theater.
Each supported template must be playable, explainable, editable, testable, and
safe. Unsupported features should have constrained substitutes:

- Online multiplayer becomes local co-play, bot opponents, ghosts, or future
  parent-approved sharing.
- Graphic combat becomes tag, stun, shield, dodge, rescue, befriend, or safe
  boss patterns.
- Branded games become original mechanics inspired by the genre shorthand.
- Infinite worlds become one bounded island, room, track, cave, or level.
- Real money becomes fictional earned coins or unlocks.
- Voice/audio upload becomes built-in sounds or tap-to-make rhythm patterns.

The near-term product should favor creation and iteration over publishing.
Sharing, remixing, leaderboards, and social reactions can come later after the
privacy and moderation model is accepted.

## Recommended UX Strategy

The first screen of the creation workflow should be the game-making workspace,
not a landing page or schema editor. The playable canvas should be the center
of gravity, with Chatty and compact play/review controls around it.

Recommended surfaces:

- Create: starter prompt input, generation progress, support-level handling,
  and first playable draft.
- Play: focused preview and full-screen play mode using the same Pixi runtime.
- Edit: Chatty as the game-content authoring surface, with contextual summaries
  and suggested next prompts.
- Review: what changed, validation messages, undo, restore, and version labels.
- Assets: generated-image preview, approve, retry, cancel, and accepted asset
  references.
- Share: future parent-approved sharing only, separated from creation.

The editor should not expose a manual game-edit panel that mirrors Chatty.
Game-content changes should originate in Chatty, which emits structured
operations that the server validates and persists. Non-Chatty UI may still
dispatch structured operations for bounded system flows such as approving a
generated asset, restoring a previous version, or accepting a Chatty-proposed
validation repair. This keeps validation, history, logging, and tests aligned
while preserving the product goal of helping kids practice directing AI.

Age-fit UX should be progressive:

- Ages 5-7: one big goal, big buttons, thumbnails, icons, forgiving defaults,
  no permanent loss, and very short summaries.
- Ages 8-10: levels, badges, simple unlocks, visible score goals, prompt chips,
  quick replay, and simple choices.
- Ages 11-13: version history, object names in summaries, repairable validation
  warnings, and more precise prompt scaffolds.
- Ages 14-17: advanced prompt scaffolds, capability limits, balance
  explanations, performance budgets, and explicit deferral explanations.

Validation should read like repair help. Examples: "The red door needs a key",
"This race needs a finish line", "That character name is too long", or "This
scene has too many moving objects." The app should offer one-click repairs when
possible.

## Recommended Technical Architecture

The architecture should remain a document-driven 2D game platform with
capability modules.

Core layers:

- `CapabilityRegistry`: declares what the app can create today, what is
  constrained, what is deferred, and what is blocked. Classifier context and
  local classifier validation must be derived from this same versioned source.
- `TemplateCatalog`: maps intent frames to small starter documents and safe
  default modules.
- `PromptInterpreter`: classifies prompts, extracts mechanics, resolves
  support level, applies safety/IP/social rules, and emits a starter plan.
- `OperationLayer`: accepts domain operations, applies them atomically to a
  normalized document copy, and returns summaries or validation issues.
- `DocumentValidator`: validates schema, references, budgets, text bounds,
  asset approval state, and capability compatibility.
- `VersionedPersistence`: saves accepted documents into `game_documents` and
  `game_document_versions`.
- `RuntimeState`: tracks play-session state separately from authored document
  state.
- `PixiRuntime`: simulates and renders validated documents without React,
  Supabase, or AI provider dependencies.
- `ReactEditor`: renders Chatty, play/review controls, dialogs, version
  history, save state, and non-game UI.

The document model should evolve from the existing Pixi V1 model. Near-term
extensions should include:

- Metadata for template id, capability ids, source category, support level,
  validation status, age-fit defaults, and generated summary.
- Assets with bundled, catalog, approved generated, and primitive fallback
  sources.
- Scenes with maps, camera bounds, spawns, exits, layers, terrain rules, and
  budget metadata.
- Entities with stable IDs, kind, transform, visual, collider, interaction,
  inventory item, container, dialogue, objective, hazard, NPC, pet, customer,
  or decoration components as slices require.
- Rules for objectives, score, timers, collision outcomes, collectibles,
  retry/fail states, inventory, progression, and difficulty.

Capability modules should be additive and versioned. Early module targets:

- `topDownAdventure`: scenes, NPCs, dialogue, exits, items, quests, and goals.
- `arcadeLoop`: collect, avoid, score, timer, lives, waves, and spawners.
- `puzzleRules`: keys, doors, switches, matching, sorting, hints, and repair
  validation.
- `customization`: slots, palettes, layered sprites, decorations, and saved
  looks.
- `creatureCare`: needs, mood, care actions, habitat items, collection, and
  gentle contests.
- `combatSafeEncounter`: enemies, bosses, cooldowns, telegraphs, shields,
  stun/tag effects, and balance warnings.
- `managementSimulation`: resources, visitors, recipes, upgrades, objectives,
  and deterministic ticks.
- `racingSports`: checkpoints, routes, laps, timers, goals, boost pads, and
  bot/ghost substitutes.
- `rhythmTiming`: tempo, beat charts, timing windows, sound catalog references,
  score rules, and accessibility settings.
- `localMultiplayer`: local player slots and input maps only when runtime
  support exists.

Each module must ship with schema, validators, runtime behavior, Chatty
affordances, runtime UI, validation messages, prompt fixtures, logging, and
tests. A capability is not "supported" just because the interpreter can name it.

## Prompt-To-Game Pipeline

The pipeline should be deterministic around the AI planner and fail closed.

1. Load child profile age band, active consent scopes, project context, current
   document version, and active editor session.
2. Run deterministic pre-screening for literal safety, personal-data,
   unsupported social, real-money, unsafe-content, and obvious IP-copying
   boundaries. Do not make a final product decision from an ambiguous gameplay
   verb or noun that requires surrounding intent.
3. If blocked, do not call the model, do not mutate the document, and log an
   encrypted `safety_event`.
4. If required AI consent is absent, do not call the model; return the truthful
   non-AI routing state and retain only metadata allowed by the consent policy.
5. Build a capability-aware classifier and planner request from the same
   versioned registry and template catalog used by local validation. Include the
   supported family-capability combinations the classifier output must satisfy.
6. Classify the prompt into primary category and secondary facets from the
   starter prompt taxonomy.
7. Extract an intent frame: theme, player role, goal, environment, mechanics,
   assets, rules, persistence/social requests, tone, difficulty, contradictions,
   and explicit constraints.
8. Resolve support level: `supported_now`, `supported_with_constraints`,
   `deferred_with_substitute`, or `blocked_for_safety`.
9. Select one template and capability set.
10. Emit a starter plan or operation envelope with explicit bounded operations.
11. Apply operations server-side to a normalized document copy.
12. Validate schema, references, budgets, safety-sensitive text, asset
    references, and capability compatibility.
13. On success, save a new document version, log structured operation metadata,
    and show a child-facing "I made..." summary.
14. On a recoverable structured-output failure, permit only the bounded retry
    policy authorized for that stage and supply sanitized validation identifiers
    rather than raw rejected text. On terminal failure, leave the saved document
    unchanged, log a categorical outcome, and return truthful repair or retry
    guidance.

The routing invariant is: every deterministic miss that passes literal input
policy and request bounds reaches structured classification when the required
consent is active. Deterministic matching is a fast path, not a semantic product
gate. Planner-output validation remains separately strict about unsupported
positive promises; sharing a literal safety helper does not make raw-prompt and
model-output policy interchangeable.

The model-facing schema should use explicit enums, stable IDs, bounded numbers,
operation count caps, short text limits, and `additionalProperties: false`.
The model should never receive tools that can write source code, execute code,
import packages, mutate database rows directly, create unapproved asset URLs,
or bypass document validation.

The 1500 generated prompts should become a long-term evaluation corpus.
Implementation should promote representative prompts into fixtures for:

- Category classification.
- Safety disposition.
- IP transformation.
- Support-level selection.
- Template selection.
- Intent-frame extraction.
- Operation planning.
- Child-facing simplification summaries.

## Game Editor/Runtime Design

The runtime should remain independent from React, Next.js, Supabase, and AI
providers. It should accept a validated document and runtime state, then run
simulation and rendering through Pixi.

Runtime requirements:

- Deterministic stepping where practical.
- Input action mapping for keyboard and pointer first.
- Camera bounds and scene transitions.
- Top-down movement and collision.
- Trigger zones and interaction prompts.
- Inventory and collectible runtime state.
- Goals, score, timers, lives/hearts, retries, checkpoints, and completion
  states.
- NPC, pet, customer, bot, and boss routines as small deterministic state
  machines.
- Safe visual effects and sound hooks.
- Runtime budgets for entities, active hazards, projectiles/effects, dialogue
  nodes, chart density, visitors, recipes, and scene size.
- Play telemetry hooks that record structured outcomes without storing raw
  child text unless consent allows it.

The authoring flow should be Chatty-driven and operation-backed:

- Chatty creates starter games and edits through structured operations.
- Asset dialogs dispatch asset operations.
- Validation repairs are presented as Chatty-proposed fixes or concise repair
  confirmations, then dispatch repair operations.
- Undo and restore use document versions, not hidden editor state.

Editor requirements:

- Live preview and full-screen play mode use the same renderer.
- Chatty displays a short summary after each accepted edit.
- Suggested prompts and support-level explanations are contextual to the current
  game state.
- Version history shows labels, summaries, and restore actions.
- Save state and validation state are visible.
- Non-Chatty controls stay limited to play, pause, approve, retry, cancel,
  restore, and repair confirmation flows.
- Raw JSON editing remains out of scope for children.

The first production expansion should keep the V1 Pixi editor/runtime as the
base and add systems in this order: arcade catch/avoid hardening, arcade
dodge/collect survival, arcade soft-shooter waves, authoring recovery,
story/puzzle interactions, customization/assets, creature care, and simple
simulation.

## Safety/Privacy/Consent Requirements

The existing locked decisions remain architectural requirements:

- Parent-only auth.
- Pseudonymization from day one.
- COPPA-gated raw prompt and response text.
- Append-only `events` and `consent_records`.
- Safety trigger content encrypted at rest.
- Generated asset approval before persisted public use.

Safety checks must happen at multiple boundaries:

- Before model calls.
- Before structured operations mutate a document.
- Before AI-generated text is shown or persisted.
- Before generated image previews are accepted.
- Before any future shared or public content is created.

Moderation must cover child prompts, AI response text, operation summaries,
dialogue, NPC lines, item names, team names, leaderboard handles, decals, shop
names, generated asset prompts, generated images, and future shared content.

Consent-aware logging rules:

- Store raw prompt and response text only when `ai_logging` consent is active.
- Store derived non-identifying structured metadata for product learning when
  allowed by policy.
- Log blocked prompts as safety events with encrypted trigger content.
- Tie AI interactions, safety events, play events, asset actions, and operation
  outcomes to the active `sessions` row where available.
- Never expose child real names, parent emails, raw prompts, or contact handles
  in public or shared records.

Default safety transformations:

- Graphic combat becomes safe cartoon contest mechanics.
- Street racing becomes closed fantasy tracks.
- Hacking becomes fictional circuit puzzles.
- Breeding becomes egg hatching, color mixing, or trait discovery.
- Public chat becomes no chat, stickers, or preset reactions.
- Trading becomes local collection or non-transferable unlocks.
- Real money becomes fictional earned coins.
- Branded prompts become original mechanics and assets.

Hard refusals remain required for sexual content, targeted real-person harm,
graphic violence, unsafe contact with strangers, real-world wrongdoing,
requests to share personal data, and attempts to bypass safety, consent, or
logging controls.

## Data/Storage Model

Keep the existing data spine:

- `projects` as the project root.
- `game_documents` as the current authored document root.
- `game_document_versions` as immutable append-only document snapshots.
- `sessions` as edit/play sitting records.
- `events` as the canonical append-only research and behavior log.
- `ai_interactions` for consent-gated prompt/response details and structured
  edit outcomes.
- `safety_events` for encrypted safety triggers and moderation metadata.
- Supabase Storage private previews and approved game assets.

Formalize or add later:

- `game_assets` for catalog and approved generated asset metadata, provenance,
  moderation state, dimensions, anchors, tags, compatibility, retention state,
  and document references.
- `asset_previews` if private preview lifecycle needs queryable state beyond
  storage object metadata and existing image request rows.
- `runtime_play_state` or `game_play_states` for persistent progress separate
  from authored document versions.
- `version_labels` or metadata on document versions for child-readable undo and
  restore.
- `published_games`, `share_tokens`, `game_access_grants`, `remix_lineage`,
  `leaderboard_definitions`, `leaderboard_entries`, and `reactions` only after
  parent-approved sharing and moderation are designed.

Critical state split:

- Authored game definitions live in versioned game documents.
- Transient play state lives in memory during a play session.
- Persistent play progress lives in a separate play-state table when needed.
- AI operation metadata lives in events/detail rows.
- Raw child text remains nullable and consent-gated.
- Safety trigger content remains encrypted.
- Saved documents may reference only bundled, catalog, or approved generated
  assets, never private previews.

Full document snapshots are the right early default. Diffs can be considered
later if large sandbox documents make snapshot size a real issue.

## Phased Implementation Roadmap

Phase 0: Planning artifacts and evaluation corpus.

- Treat the 1500 prompt set as a regression corpus.
- Use `arcade-first-priority-audit.md` as the current priority decision for
  first fully fleshed starter-game family.
- Use `arcade-game-creation-execplan.md` as the living implementation roadmap
  for the arcade-first game creation experience.
- Define expected category, secondary facets, support level, and starter
  template for a representative subset.
- Define the capability registry and template catalog contracts.
- Define a versioned family-capability contract that generates both
  classifier-facing context and local classifier validation.
- Add counterfactual prompt groups that hold mechanics constant while varying
  ambiguous verbs such as drive/pilot/control, shoot/launch, and
  balance/arrange.
- Define child-facing support-level response patterns.

Phase 1: Prompt interpretation contract.

- Build the intent frame schema and operation planning contract.
- Add fixtures for classification, safety disposition, IP transformation,
  support-level resolution, and template selection.
- Prove that safe deterministic misses reach structured classification unless a
  literal policy boundary applies, and that classifier retries receive only
  bounded validation guidance.
- Ensure unsupported requests produce constrained alternatives without document
  mutation.

Phase 2: Arcade starter generation on the existing Pixi V1 path.

- Use the current `game_documents` and `game_document_versions` persistence.
- Start from the available `pixi-catch-avoid-arcade` template.
- Generate small arcade starter documents with one scene, one goal, clear
  controls, score/lives/retry, and bounded assets.
- Save the generated draft as a new version and log the operation outcome.
- Show the child-facing "I made..." summary and suggested next edits.

Phase 3: Authoring recovery and trust.

- Add visible undo, restore, version labels, and "what changed" summaries.
- Add validation issue display and repair operations.
- Make failed operations leave the saved document unchanged.

Phase 4: Arcade family expansion and shared game systems.

- Extend the document/runtime with objectives, score, timers, lives, retries,
  collectibles, hazards, spawners, checkpoints, and difficulty presets.
- Harden catch/avoid, add dodge/collect survival, and then add safe
  soft-shooter waves inside the shared architecture.
- Use the resulting systems as the foundation for later racing, combat,
  puzzle, and story minigames.

Phase 5: Story, puzzle, and interaction depth.

- Add key/door, switch, matching, simple maze, dialogue, quest step, hint, item,
  and scene-transition operations.
- Prioritize validation issues that repair broken references, missing keys,
  unreachable exits, or incomplete objectives.

Phase 6: Asset and customization foundation.

- Create or formalize a curated asset catalog with tags, anchors, suitability,
  dimensions, and compatibility metadata.
- Extend generated image approval for decorations, items, NPCs, and backgrounds
  while preserving private preview and promotion rules.
- Add layered sprites, palettes, cosmetic slots, and saved looks before broad
  generated-everything workflows.

Phase 7: Creature care and simple simulation.

- Add single-pet care, habitat items, mood/needs, care actions, and gentle
  contests.
- Add simple shop/service management with resources, visitors, recipes,
  upgrades, objectives, and deterministic ticks.
- Introduce persistent play state only when these systems need progress across
  play sessions.

Phase 8: Specialized modules.

- Add platformer traversal with reachability checks and assist settings.
- Add racing/sports with checkpoints, laps, timer goals, boost pads, and
  bot/ghost substitutes.
- Add rhythm with built-in sounds, timing windows, chart validation, latency
  handling, and reduced-flash controls.
- Add sandbox building with object budgets, placement validation, and bounded
  crafting.

Phase 9: Safe sharing and social persistence.

- Start with parent-approved immutable private share links.
- Add remix-as-copy with attribution.
- Add scoped leaderboards and preset reactions only after display-name,
  moderation, revocation, reporting, and score-validation policies exist.
- Keep real-time online rooms as a separate future program.

## Testing And Validation Strategy

Each implementation slice should follow the repository TDD rules for its zone.
Documentation-only planning does not require tests, but every future code slice
should include targeted red/green verification.

Prompt interpretation validation:

- Unit tests for deterministic safety pre-screening.
- Unit tests separating literal raw-prompt boundaries from strict positive
  planner-output feature promises.
- Fixture tests for category classification, support level, IP transformation,
  and template selection.
- Contract tests proving classifier request context and local family-capability
  validation come from the same versioned data.
- Golden examples from all twelve prompt categories and all four age bands.
- Negative fixtures for unsupported social, code, unsafe, and privacy-sensitive
  requests.
- Counterfactual fixtures that preserve one intended mechanic while varying
  ambiguous vocabulary, sentence structure, subjects, and themes.

Document and operation validation:

- Unit tests for valid and invalid documents.
- Unit tests for each operation reducer.
- Atomicity tests proving failed operation batches do not mutate saved
  documents.
- Validator tests for references, budgets, text limits, asset approval state,
  unique IDs, capability compatibility, and runtime-safe numeric bounds.

Runtime validation:

- Unit tests for simulation stepping, collision, triggers, inventory, goals,
  timers, retries, and state machines.
- Renderer smoke tests or focused browser tests proving Pixi mounts and renders
  nonblank scenes.
- Playwright tests for create, play, edit, save, reload, restore, and asset
  approval flows.

Data and safety validation:

- Integration tests against local Supabase for document version persistence,
  ownership scoping, event logging, consent-gated raw text, encrypted safety
  events, and asset promotion.
- Tests that disabled `ai_logging` prevents raw prompt/response storage.
- Tests that blocked prompts do not call the model and do not mutate documents.
- Tests that private preview assets cannot be referenced by saved documents.

Product validation:

- Use the 1500-prompt corpus as an offline evaluation set.
- Track percentage supported now, constrained, deferred, and blocked.
- Track safe-prompt pre-classifier false-block rate, classifier contract-valid
  rate, family/template accuracy, retry rate, and plan-card completion rate.
- Review failures by age band and category.
- Manually play representative generated games for fun, clarity, and trust.
- Add child-facing summary review to ensure constraints are understandable.

## Open Questions And Decisions Needed

- What is the first accepted support-level taxonomy and exact child-facing
  language for `supported_with_constraints`, `deferred_with_substitute`, and
  `blocked_for_safety`?
- Which representative prompts from the 1500-prompt corpus should become the
  first committed fixture set?
- What is the first post-audit arcade catalog scope: catch/avoid hardening
  only, or catch/avoid plus planned dodge/collect metadata?
- Which second arcade starter kit should follow catch/avoid: dodge/collect
  survival or safe soft-shooter waves?
- What document budget limits should V1 enforce for scenes, entities, assets,
  dialogue nodes, active effects, and generated operations?
- What exact `game_assets` metadata belongs in a new table versus in document
  asset manifests for the next asset slice?
- When should persistent play state be introduced, and should it be keyed to a
  document version, a compatibility version, or the project current document?
- What parent approval UX and policy must exist before any private share link
  or remix feature ships?
- Should older users ever see an "advanced" rule inspector, and what bounded
  operation set would keep it from becoming code editing?
- What is the retirement plan for legacy Platformer support once the Pixi V1
  prompt-to-play path covers the necessary starter experience?
- What existing manual game-editing controls or planned manual panels should be
  removed, hidden, or reclassified as non-authoring review controls during the
  codebase alignment audit?
