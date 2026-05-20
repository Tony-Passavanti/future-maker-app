# Consolidated Recommendation A

## Product Architecture Recommendation

Future Maker Studio should treat starter prompts as requests for bounded,
playable game templates, not as requests for generated application code. The
best architecture is a document-driven 2D game authoring platform with a small
set of reusable game capability modules. Chatty interprets a child prompt,
selects a starter template, emits structured operations, the server validates
and applies those operations to a versioned game document, and the Pixi runtime
renders the result.

This direction matches the existing Pixi JSON and new-engine plans: React owns
editor chrome, Pixi owns game-scene rendering, and the game engine remains
independent from React, Supabase, and AI providers. The current top-down Pixi
document path should become the default foundation, with capability modules
added deliberately instead of creating separate one-off engines for every genre.

The highest-leverage common capabilities across the 1500 prompts are:

- Prompt-to-template interpretation with safe scope reduction.
- Versioned game documents with strict validation and undo/restore.
- A shared scene/entity/component model with stable IDs.
- Core 2D runtime systems: input, camera, collision, interactions, goals,
  scoring, timers, inventory, spawners, and simple state machines.
- A catalog-first asset system with generated images behind approve, retry, and
  cancel.
- Mode-specific starter kits for common loops rather than a universal freeform
  editor.
- Consent-aware AI logging, append-only event history, encrypted safety events,
  and pseudonymized child ownership.

The product should explicitly avoid arbitrary AI-generated JavaScript, imported
packages, executable browser code, raw JSON patch paths from the model, open
social networking, public chat, public publishing, and unrestricted user
uploads in the starter architecture.

The recommended template priority is:

- First: arcade catch, dodge, collect, and score loops because they cover the
  largest prompt share and exercise the most reusable runtime systems.
- Second: top-down adventure puzzle because it extends the current Pixi path
  with scenes, NPCs, items, quests, keys, switches, and dialogue.
- Third: customization and asset authoring because it cuts across characters,
  pets, racing, sports, rooms, tycoons, and story games.
- Fourth: simple simulation modules for pets and shop or care loops because
  they share meters, timers, inventory, unlocks, and persistent play state.
- Later: platformer physics, racing/sports, rhythm timing, large sandbox,
  social sharing, and multiplayer as separate capability families.

## Core User Experience Model

The first user experience should be "prompt to playable draft to guided
iteration." A child should not start with a blank editor, a long form, or a
technical schema. A starter prompt should quickly produce a small playable game
with visible controls, a clear goal, and a short explanation of what was made.

Recommended flow:

1. Child enters a starter prompt.
2. Safety and consent checks run before model calls.
3. Chatty chooses a bounded starter kit and creates a first playable version.
4. The editor shows a live preview, a Play button, and a short "I made..."
   summary naming the goal, controls, and any simplification.
5. The UI offers mode-aware next steps such as "make easier", "change hero",
   "add level", "add clue", "add pet toy", or "add customer".
6. Every accepted edit creates a new document version and can be undone or
   restored.

Age scaling should change defaults and control depth, not the core workflow.
Ages 5-7 need immediate visual cause and effect, large controls, forgiving
rules, and minimal reading. Ages 8-10 need recognizable game structures,
unlock-like rewards, and simple guided choices. Ages 11-13 need more inspectable
systems, validation feedback, and version history. Ages 14-17 need honest
constraints, advanced panels, and enough control to tune rules without exposing
code.

The editor should remain chat-first but not chat-only in practice. Chatty should
drive creation and broad changes, while the UI exposes compact, mode-specific
controls for the things kids naturally want to adjust: character, art, speed,
difficulty, rules, level, item, quest, score, sound, and save state.

## Prompt Interpretation Strategy

Prompt interpretation should be a capability-aware planning step, not a direct
model-to-document write. The interpreter should output a structured starter
plan before operations are applied.

The plan should include:

- Primary category and secondary facets.
- Selected starter kit.
- Support level: supported now, supported with constraints, deferred, or
  blocked for safety.
- Theme, player role, objective, rules, assets, and requested systems.
- Age-fit defaults derived from the child profile age band.
- Safety decisions, IP transformations, and social/privacy constraints.
- Required document operations and validation expectations.
- Child-facing explanation of what will be built and what was simplified.

The interpreter should usually create the smallest playable version rather than
asking questions. It should ask at most one clarifying question only when the
choice materially changes the first playable result, such as choosing between a
local two-player mode and a private share flow.

Important interpretation rules:

- Separate theme from mechanics. "Like Mario but a frog" becomes an original
  platforming-style game with safe assets, not a clone.
- Treat branded references as design shorthand, not copy instructions.
- Treat "no strangers", "not public", "parent approve", "not scary", "no one
  gets hurt", and "save it forever" as hard constraints.
- Collapse overambitious prompts into "playable first slice now, more later".
- Convert combat into safe cartoon actions unless the prompt crosses a safety
  boundary.
- Route real-time online play, chat, public comments, trading, uploads, voice
  recording, and commercial-song import to constrained alternatives.
- Store raw prompt and response text only when AI logging consent allows it.

Model-facing tools should expose domain operations with strict schemas,
explicit enums, numeric bounds, operation-count caps, and
`additionalProperties: false`. The model should not receive tools that can
write code, import packages, mutate database records directly, or bypass
document validation.

## Game Generation/Authoring Architecture

The authoring architecture should use one canonical game document with a core
schema and optional capability modules. Each module adds typed data and
operations, but all modules share the same validation, versioning, asset, event,
and safety paths.

Core document concepts:

- Project metadata: title, schema version, engine, template, capabilities, and
  current document version.
- Assets: bundled, catalog, and approved generated assets with stable IDs.
- Input bindings: keyboard, pointer/touch, and future gamepad abstraction.
- Scenes: tile or coordinate spaces, camera bounds, spawns, exits, layers, and
  terrain rules.
- Entities: stable IDs, kind, transform, visual, collider, interaction, and
  optional behavior components.
- Goals and rules: win states, fail/retry states, scoring, timers, collection,
  inventory, quests, and progression.
- Runtime defaults: starting state for play sessions, not every mutable play
  value.

Capability modules should be composable but bounded:

- Arcade module: collectibles, hazards, spawners, lives, score, timers, waves,
  difficulty curves, and simple powerups.
- Story/puzzle module: NPCs, dialogue, quest facts, items, keys, switches,
  goals, hints, and scene transitions.
- Customization module: cosmetic slots, layered sprites, palettes, saved looks,
  decorations, style tags, and whitelist gameplay modifiers.
- Simulation module: needs, resources, recipes, facilities, visitors, timers,
  upgrades, objectives, and persistent play state hooks.
- Encounter module: safe abilities, enemies, bosses, telegraphs, cooldowns,
  waves, rewards, and balance warnings.
- Rhythm module: tempo, beat charts, sound assets, timing windows, and
  beat-bound actions.
- Social module: local player slots, publish intent, share permissions,
  remix policy, leaderboard eligibility, and communication mode.

The first implementation should not turn every module on. The platform should
use capability flags so Chatty can know what is available, what is experimental,
and what must be deferred.

Every edit should follow this path:

1. Interpret prompt into a structured plan.
2. Emit domain operations.
3. Apply operations to a normalized document copy.
4. Validate schema, references, budgets, safety-sensitive text, and capability
   compatibility.
5. Reject invalid edits without mutating the saved document.
6. Save a new version for accepted edits.
7. Log the operation and outcome under the active session.

## Runtime/Editor Architecture

The runtime should be deterministic enough to test, independent from React, and
owned by the game engine. Pixi should render the game scene. React should render
editor chrome, inspector panels, Chatty, dialogs, version history, and admin or
parent flows.

Runtime foundation:

- Fixed-step simulation with capped per-frame work.
- Input action mapping for keyboard and pointer/touch first.
- Camera, collision, triggers, interact prompts, collectibles, inventory, and
  goals.
- Runtime state separate from authored document state.
- Template-specific systems loaded from document capabilities.
- Play mode that can reset, pause, retry, and return to edit mode without
  corrupting document state.

Editor foundation:

- Live preview using the same renderer as play mode.
- Mode-aware controls generated from document capabilities.
- Canvas selection and simple inspectors for older users.
- Big visual controls, chips, and thumbnails for younger users.
- Chatty edit previews for broad or risky changes.
- Validation warnings with one-click repair where possible.
- Undo, redo, restore previous version, and visible save status.

The editor should not expose raw JSON or schema internals to children. Advanced
users can get more precise controls, but still through typed, bounded widgets:
sliders, steppers, toggles, color swatches, asset pickers, timeline/chart
blocks, rule rows, and map handles.

Runtime modules should be added only when they can be validated and tested. For
example, platformer physics should wait for a dedicated side-view movement
module with jump feel, reachability checks, checkpoints, and assist settings.
Rhythm games should wait for a rhythm clock, sound catalog, latency handling,
and reduced-flash controls. Multiplayer should wait for policy and persistence
before networked rooms.

## Asset/Content Pipeline

The asset pipeline should be catalog-first and approval-gated. Most starter
games should begin with bundled or curated assets so generation is fast,
predictable, and safe. Image generation should be used for high-impact
personalization, not for every object in a generated game.

Recommended asset model:

- Bundled assets: app-owned starter sprites, tiles, UI panels, icons, sounds,
  and effects.
- Catalog assets: reusable moderated items with tags, slot compatibility,
  dimensions, anchors, style, license metadata, and age suitability.
- Generated previews: private, temporary assets that cannot be referenced by a
  saved public document.
- Accepted generated assets: promoted public or project-scoped assets with
  stable IDs, provenance, moderation state, dimensions, and document references.

Generated images should keep the existing approve, retry, and cancel pattern.
Rejected previews should be cleaned up. Accepted assets should be normalized for
runtime fit before document references are saved.

For audio, the first release should use a built-in safe sound catalog. Generated
short instrumental sounds can later use the same private-preview and approval
flow. Commercial-song import, hum recording, voice capture, and lyrics should
be deferred until there is explicit parent consent, moderation, copyright
messaging, retention policy, and deletion support.

For customization, prefer layered sprites, palettes, anchors, and reusable
catalog items over full new character renders for every outfit. For sandbox and
tycoon games, use tagged object packs and generate only a few standout assets.

## Safety, Privacy, And Moderation Model

The current safety and privacy foundations should remain non-negotiable:
parent-only auth, child profiles, pseudonymization from day one, append-only
events, append-only consent records, COPPA-gated raw AI text, and encrypted
safety trigger content.

The starter-game architecture should add safety checks on four surfaces:

- Child prompts before model calls.
- AI-generated structured operations before document mutation.
- AI-generated text, names, dialogue, labels, comments, and asset prompts before
  runtime display or persistence.
- Assets before preview, acceptance, publishing, or sharing.

Default policy choices:

- No arbitrary code generation or executable user content.
- No open chat, free-text comments, public direct messaging, or friend search.
- No public publishing without a later parent approval and moderation workflow.
- No real-money mechanics, ads, paid loot boxes, casino-like rewards, or
  external-value trading.
- No commercial-song import, child voice recording, room scanning, or personal
  photo upload in the first architecture.
- No direct copying of protected characters, brands, distinctive game layouts,
  songs, or logos.
- Combat stays cartoon-safe, non-graphic, and age-appropriate.
- Pet care avoids death, starvation, permanent loss, shame, or coercive return
  loops.
- Relationship systems stay in-game and avoid romance, grooming-like dynamics,
  private identity details, and real-world personal memory.

Social prompts should be handled by capability negotiation. The product can
offer same-computer co-play, bot opponents, private saved versions, or future
parent-approved sharing instead of pretending live online rooms are available.

Admin and research surfaces should show raw prompt/response text only when
consent allows it. Safety trigger content should remain encrypted at rest and
only decrypted server-side for authorized review.

## Data Model Overview

The existing data foundations are a good fit and should be extended rather than
replaced.

Keep:

- `projects` as the project root.
- `game_documents` as the current authored document root.
- `game_document_versions` as immutable append-only document history.
- `sessions` as the sitting-level activity record.
- `events` as the canonical append-only research log.
- `ai_interactions` for consent-gated prompt/response and structured edit
  outcome details.
- `safety_events` for encrypted trigger content and moderation metadata.
- Private preview and accepted asset storage buckets.

Add or formalize over time:

- `game_assets` or equivalent metadata for catalog and generated assets,
  including approval state, moderation state, dimensions, compatibility tags,
  source, and retention status.
- `game_play_states` for mutable per-child/per-project progress such as pet
  needs, inventory, unlocked items, opened chests, shop currency, best times, or
  completed quests. This must be separate from authored game definitions.
- `game_operation_events` as structured metadata inside existing event details
  or a future detail table if query needs justify it.
- `save_slots` and version labels if the UX exposes named restores.
- `published_games`, `share_tokens`, `game_access_grants`, `remix_lineage`,
  `leaderboard_definitions`, `leaderboard_entries`, and `reactions` only when
  sharing and social features become active slices.

Design rules:

- Authored documents are versioned. Runtime play progress is not a document
  version unless the child intentionally authors it.
- Every saved document references approved assets by ID, never private preview
  objects.
- Every AI operation is tied to a session, document version before/after, and
  validation outcome.
- Raw child text remains nullable and consent-gated.
- Public or shared records should never use child real names, emails, raw
  prompts, or external contact handles.

## Implementation Roadmap

Phase 0: Prompt and capability evaluation.

- Turn the 1500 starter prompts into a regression corpus with expected primary
  category, secondary facets, support level, and starter kit choice.
- Build an offline prompt planner contract before wiring new runtime behavior.
- Define a capability matrix that Chatty can use so responses do not overpromise
  unsupported features.

Phase 1: Core authoring kernel.

- Harden the game document core: stable IDs, capabilities, assets, scenes,
  entities, rules, validation issues, and operation envelope.
- Add operation application tests, invalid-operation tests, and document budget
  checks.
- Make version history, undo, and restore visible enough for kids to recover
  from broad AI edits.

Phase 2: Arcade starter kit.

- Implement catch, dodge, collect, score, lives, timer, hazard, collectible,
  and simple spawner systems.
- Add prompt-to-arcade starter generation and Chatty patch operations for
  speed, lives, difficulty, art, collectibles, hazards, and level goals.
- This satisfies the largest prompt category and creates reusable systems for
  combat, racing, puzzle hazards, and management minigames.

Phase 3: Top-down adventure puzzle kit.

- Extend current Pixi top-down work with keys, doors, switches, NPC dialogue,
  items, simple quests, inventory, hints, and scene transitions.
- Support story, puzzle, gentle combat, creature companion, and exploration
  prompts through a single reusable module.

Phase 4: Customization and asset kit.

- Add cosmetic slots, palette overrides, saved looks, room decorations, layered
  rendering, and catalog tags.
- Reuse the existing generated image approval path for accepted project assets.
- Add safety handling for names, decals, outfits, generated labels, and
  identity-adjacent character attributes.

Phase 5: Simple simulation kit.

- Add needs, resources, timers, recipes, inventory, visitors, upgrades,
  objectives, and optional persistent play state.
- Start with one pet care template and one shop/service template rather than
  full sandbox or tycoon breadth.

Phase 6: Specialized movement and timing kits.

- Add platformer physics only after a side-view movement module, reachability
  checks, checkpoints, and assist mode are designed.
- Add racing/sports after shared top-down movement can support checkpoints,
  laps, timers, bot substitutes, and score rules.
- Add rhythm after a sound catalog, rhythm clock, chart validation, latency
  handling, and reduced-flash settings exist.

Phase 7: Social and sharing foundation.

- Start with version history and local same-screen play where practical.
- Add parent-approved immutable private sharing, revocation, remix-as-copy, and
  scoped leaderboards later.
- Defer real-time online rooms until policy, moderation, server authority,
  abuse controls, and cost models are designed.

## Major Tradeoffs

Breadth versus depth: The prompt corpus spans many genres, but a child will
trust the product more if the first generated game is small and playable than
if it promises a shallow version of every genre. Starter kits should be narrow
but polished.

One document model versus many engines: A shared document model reduces safety,
validation, persistence, and editor complexity. It may make some genre-specific
features slower to add, but it prevents fragmentation and makes Chatty edits
auditable.

Top-down first versus platformer-first: The current new-engine path is
top-down Pixi, and many story, puzzle, pet, tycoon, sandbox, racing, combat,
and customization prompts can fit it. Platformers are important, but high-quality
jump feel needs a dedicated physics investment and should not distort the core
document model.

Catalog-first assets versus fully generated assets: Catalog assets are faster,
safer, cheaper, and more consistent. Generated assets create delight but need
approval gates, normalization, moderation, cleanup, and latency management.

Chat-first versus manual editor: Chat should make creation approachable, but
kids need visible controls to understand and fix games. The right compromise is
Chatty plus mode-specific bounded controls.

Social demand versus child safety: Kids ask for friends, cousins, sharing,
trading, comments, and leaderboards. Local play, immutable private sharing,
remix copies, and preset reactions can cover much of the desire before open
online systems exist.

Persistent play state versus simple versioned documents: Pets, tycoons,
sandbox, achievements, and leaderboards need state that changes during play.
That state should be separated from authored documents to avoid version spam
and accidental loss of progress.

## Explicitly Deferred Capabilities

- Arbitrary AI-generated JavaScript, TypeScript, HTML games, app code, imports,
  package installs, SQL, or executable scripts.
- Raw JSON editing by children as a primary authoring surface.
- Open online multiplayer, matchmaking, massive servers, real-time co-editing,
  ranked ladders, public rooms, and battle royale networking.
- Free-text child-to-child chat, public comments, friend search, direct
  messaging, and unmoderated usernames.
- Public gallery publishing without parent approval, moderation, reporting,
  revocation, and takedown flows.
- Real-money mechanics, ads, paid loot boxes, casino-like gacha, external-value
  trading, and manipulative offline earning.
- Commercial song import, lyrics generation, child voice or hum recording, and
  user audio upload.
- Personal photo upload, bedroom scanning, face-based avatar generation, and
  reference-photo style cards.
- Full 3D, VR, advanced physics sandboxes, fluid simulation, ragdoll systems,
  unrestricted portals, and arbitrary rule graphs.
- Fully realistic vehicle, ball, surf, tire, weather, and damage simulation.
- Universal puzzle solving, open-ended programming, and arbitrary visual code
  blocks.
- Open-ended NPC chatbot memory. NPCs should remember bounded in-game facts,
  not personal child details.
- Complex social economies, item trading, class/school networks, teacher
  dashboards, and public remix communities until separate safety and consent
  plans exist.
