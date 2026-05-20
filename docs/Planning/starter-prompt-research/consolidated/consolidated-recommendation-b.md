# Consolidated Recommendation B

## Product Architecture Recommendation

Future Maker Studio should be designed as a capability-constrained game authoring
platform, not a universal game generator. New kids will type prompts that sound
like "make a dragon pet race with bosses and my cousin can play" because they do
not know the app's limits. The product should respond by creating a small,
playable starter game, explaining the supported interpretation, and offering
safe next edits.

The highest-leverage architecture is a canonical versioned game document with
template modules layered on top. The current Pixi JSON direction, versioned
`game_documents`, structured Chatty operations, approve/retry asset flow,
pseudonymized event logging, consent-gated raw AI text, and encrypted safety
events are the right foundation. The next architecture should extend those
foundations rather than create separate engines for arcade, pets, puzzle,
story, tycoon, rhythm, and sharing prompts.

Recommendation B prioritizes a "prompt-to-play starter" platform with these
shared capabilities:

- A capability registry that tells the prompt interpreter what the product can
  actually build today.
- A validated game document with reusable modules for scenes, actors,
  interactions, goals, scoring, inventory, timers, progression, customization,
  dialogue, and simple simulation rules.
- Template packs that compose those modules into bounded starter games.
- Structured operations for both Chatty and manual controls.
- A small set of durable runtime systems in Pixi, with React used only for
  editor chrome.
- Version history, undo, and restore as first-class authoring safety features.
- Safety, privacy, and sharing policies evaluated before model calls, before
  document mutation, and before publishing or asset promotion.

The first broad product milestone should not try to satisfy all prompt
categories at full depth. It should make a small, polished starter game from a
messy prompt, let the child play it immediately, and support common follow-up
edits. Depth should come through validated modules over time.

## Core User Experience Model

The core UX should be "Say it, play it, change it." The first successful
experience for a new child should be:

1. The child types one rough game idea.
2. The app creates a playable starter draft quickly.
3. The app shows a short "I made..." summary with goal, controls, and the main
   simplification if any.
4. The child plays immediately.
5. The child can ask Chatty for changes or use visible controls.
6. Every meaningful change can be undone or restored from version history.

The app should ask at most one clarification question before first generation,
and only when the missing choice materially changes the game. For most prompts,
it should choose a safe default and keep momentum. "Make a puppy game" becomes a
single-pet care room. "Make a game like Mario with a frog" becomes an original
jump-and-collect obstacle game. "Make Fortnite but with cats" becomes a safe
bot-based arena tag or dodge game, not online combat.

Age bands should affect defaults, not expose labels:

- Ages 5-7: one obvious goal, large controls, forgiving timing, no permanent
  loss, icon-led edits, simple care/play/collect loops.
- Ages 8-10: clear levels, unlocks, simple difficulty choices, more visible
  goals, quick Chatty edit chips.
- Ages 11-13: structured systems, version history, rule previews, validation
  warnings, optional advanced panels.
- Ages 14-17: more explicit constraints, deeper inspectors, template settings,
  balance controls, and transparent deferrals.

The editor should not be a landing page or a blank schema editor. It should
remain a game-making workspace with a playable canvas as the center of gravity,
Chatty as the natural-language layer, and compact panels for the game type that
was generated.

## Prompt Interpretation Strategy

Prompt interpretation should be a deterministic pipeline around an AI planner,
not a freeform chat response.

Recommended pipeline:

1. Pre-filter prompt for safety, personal data, public sharing, real-money,
   realistic harm, adult content, and unsupported social requests.
2. Classify the primary intent: arcade, platformer, racing/sports, pet,
   customization, puzzle, story, combat, sandbox, rhythm, management, or
   social/persistence.
3. Extract an intent frame: theme, player, goal, objects, hazards, rewards,
   controls, difficulty, desired social behavior, persistence needs, and
   explicit constraints such as "not scary" or "no strangers."
4. Resolve the intent against the capability registry.
5. Select one starter template and a small number of modules.
6. Ask one clarification only if the template cannot be selected safely.
7. Generate structured domain operations.
8. Apply operations server-side through validators.
9. Produce a child-facing summary and safe next-step suggestions.

The AI planner should never emit executable JavaScript, TypeScript, Pixi code,
SQL, package imports, JSON Patch paths, arbitrary URLs, or direct database
mutations. It should emit a bounded operation envelope. The server owns all
validation, defaulting, safe placement, versioning, persistence, and logging.

The prompt interpreter should treat familiar games and brands as shorthand for
mechanics, not as content to copy. "Pokemon" means creature collection or
friendly contests. "Mario" means side-view jumping, coins, and obstacles.
"Roblox obby" means a checkpoint obstacle course. "Minecraft" means a bounded
tile builder or mining/crafting loop. "Beat Saber" means rhythm timing with
safe original visuals. The output should use original names, art, sounds, and
rules.

The 1500 generated prompts should become a durable evaluation corpus. Future
implementation should promote a representative subset into fixture tests for
classification, capability resolution, safety decisions, and structured
operation planning.

## Game Generation/Authoring Architecture

The authoring architecture should have one canonical game document with optional
modules. This avoids twelve unrelated schemas while still letting each category
add real semantics.

Core document concepts:

- `schemaVersion`, `engine`, `title`, `metadata`, and `capabilities`.
- `assets` for bundled, approved storage-backed, and catalog assets.
- `input` for keyboard, pointer, touch-ready, and future gamepad bindings.
- `scenes` for maps, rooms, tracks, arenas, boards, stages, and habitats.
- `entities` for player, NPC, pet, collectible, hazard, obstacle, decoration,
  item, goal, vehicle, shop station, note lane, and projectile-like safe effect.
- `rules` for score, timers, win/loss conditions, collision outcomes,
  triggers, interactions, and progression.
- `modules` for genre-specific data such as puzzle goals, pet needs, style
  slots, rhythm charts, management resources, combat encounters, or racing
  checkpoints.
- `authoring` metadata for source prompt category, chosen template, generated
  operations, validation status, and child-facing summary.

The most valuable first template family is not one narrow genre. It is a
top-down starter framework that can express many starter prompts:

- Story adventure: move, talk, collect, use item, complete quest.
- Puzzle room: key-door, switch-door, matching, sorting, simple maze.
- Pet care room: creature, care buttons, mood, item, small habitat.
- Customization room: character or room style choices with saved looks.
- Safe combat arena: dodge, tag, shield, boss pattern, non-graphic effects.
- Sandbox toy world: place, collect, decorate, simple crafting.
- Management room: serve visitors, earn points, buy one upgrade.
- Racing/sports subset: checkpoint route, timer, boost pads, bot substitute.

This gives broad prompt coverage while keeping runtime and editor scope
realistic. Platformer precision, rhythm lane games, full tycoon simulations,
large sandboxes, and advanced racing physics should be added as dedicated
modules after the core pipeline works.

All edits should flow through the same operation model:

- `createStarterGame`
- `setTheme`
- `addScene`
- `addEntity`
- `moveEntity`
- `setGoal`
- `addInteraction`
- `addCollectible`
- `addHazard`
- `addDialogue`
- `addQuestStep`
- `setScoreRule`
- `setTimer`
- `setDifficulty`
- `addCustomizationItem`
- `addPetCareAction`
- `addPuzzleRule`
- `addManagementResource`
- `addRhythmPattern`
- `requestGeneratedAssetPreview`

Operations should be atomic at the document-version level. If validation fails,
the document should remain unchanged and the child should get a repairable
message, not a partially broken game.

## Runtime/Editor Architecture

The runtime should remain independent from React, Supabase, and AI providers.
Pixi should render game scenes, effects, camera, sprites, tile layers, and
in-scene prompts. React should render editor chrome, panels, dialogs, buttons,
Chatty, version history, asset approval, and administrative UI.

Recommended runtime systems:

- Scene loader and validator output normalization.
- Entity/component registry with roles and capability flags.
- Input action mapping for keyboard and pointer first.
- Movement and collision for top-down scenes.
- Interaction prompts and trigger zones.
- Inventory and collected-item runtime state.
- Score, timer, health/stun, lives, and objective systems.
- Dialogue and quest state.
- Simple spawners and deterministic random seeds.
- Basic NPC/pet/bot state machines.
- Template-specific modules for rhythm clocks, management ticks, platformer
  physics, or racing checkpoints when those slices arrive.

Recommended editor surfaces:

- A playable preview and full-screen play mode.
- A Chatty panel that can create and edit only through structured operations.
- A "What changed" card after every applied AI edit.
- Undo, restore, and version labels.
- Template-aware panels: Quest, Puzzle, Pet, Style, Rules, Assets, World,
  Score, Difficulty, and Share.
- Age-scaled progressive disclosure, with simple edit chips first and advanced
  inspectors later.
- Validation warnings written as repair suggestions, such as "The red door has
  no key yet" or "This race has no finish line."

The editor should make capability limits visible in product language. If a
child asks for online chat, the response should offer sticker reactions or local
play when available. If a child asks for infinite world generation, the app
should create one small world with clear boundaries and suggest adding a cave or
island next.

## Asset/Content Pipeline

The asset pipeline should be catalog-first and generation-assisted. The fastest,
safest path to broad prompt coverage is a curated catalog of sprites, tiles,
icons, UI panels, sounds, and style tags that can be recombined across
templates. Image generation should add delight and personalization, but should
not be required for every generated game.

Required pipeline behavior:

- Use bundled catalog assets for starter generation whenever possible.
- Keep generated assets private until accepted.
- Show generated previews through the existing Use, Try Again, and Cancel flow.
- Promote accepted assets to public project storage only after approval.
- Store asset provenance, dimensions, compatibility tags, anchors, and document
  references.
- Clean rejected or expired preview assets.
- Validate that every document asset reference points to an approved or bundled
  asset.
- Normalize generated sprites for size, transparency, safe crop, and template
  compatibility.

Customization and pet prompts need layered sprites and palettes to avoid
generating every possible outfit, mood, pose, and accessory. Sandbox and tycoon
prompts need reusable tile and object packs before bespoke generation. Rhythm
prompts should start with a safe built-in sound catalog. User audio upload,
recorded hums, lyrics, room scans, and personal reference photos should be
deferred until explicit parent consent, retention, moderation, and deletion
rules are designed.

AI-generated text content should also be treated as content, not invisible
implementation detail. Dialogue, quest text, NPC comments, team names, item
names, style feedback, and leaderboard display names need safety filtering and
length limits before runtime display or sharing.

## Safety, Privacy, And Moderation Model

The existing locked boundaries should remain non-negotiable:

- Parent-only auth.
- Pseudonymized child identity from day one.
- Append-only events and consent records.
- COPPA-gated raw prompt and response text.
- Encrypted safety trigger content at rest.
- Generated asset approval before public use.

The architecture should add a capability and policy layer before generation:

- Decide whether a request is supported, supported with constraints, local-only,
  parent-gated, or deferred.
- Check consent and age-band context before model calls.
- Strip or avoid raw text storage when AI logging consent is off.
- Log safety blocks without mutating the game.
- Apply moderation to child prompts, model output, generated assets, public
  names, dialogue, stickers, and future shared content.
- Keep social actions behind explicit parent approval when they leave the
  household or create externally visible content.

Common safety transformations should be productized:

- Graphic or realistic harm becomes cartoon-safe dodge, tag, stun, shield,
  rescue, repair, befriend, or score comparison.
- Real-world reckless driving becomes closed tracks.
- Breeding becomes egg hatching, color mixing, or trait discovery.
- Hacking becomes fictional circuit or node puzzles, not real intrusion.
- Battle passes or paid shops become earned in-game unlock tracks.
- Public chat becomes no chat, stickers, or preset reactions.
- Brand clones become original genre-inspired games.

The product should not rely on refusal as the main safety experience. For most
child prompts, a constrained safe alternative is better. Hard refusal is still
required for sexual content, targeted real-person harm, personal data requests,
graphic violence, unsafe contact with strangers, and real-world wrongdoing.

## Data Model Overview

The existing model should remain the spine:

- `projects` as the project root.
- `game_documents` for the current authored document root.
- `game_document_versions` for immutable append-only document snapshots.
- `sessions` for edit and play sittings.
- `events` for canonical append-only research and behavior logs.
- `ai_interactions` for consent-gated prompt and response detail.
- `safety_events` for encrypted safety triggers.
- Supabase Storage buckets for private previews and approved public assets.

Recommended additions when implementation reaches them:

- `game_assets` or equivalent metadata records for generated and catalog asset
  provenance, compatibility, moderation state, and document references.
- `game_play_states` for mutable player progress separate from authored
  documents, keyed by child profile, project, and document version.
- `version_labels` or document-version metadata for undo and restore UX.
- `published_games` for immutable parent-approved shared versions.
- `share_tokens` for expiring, revocable, scoped private links.
- `remix_lineage` for copies with attribution.
- `leaderboard_definitions` and `leaderboard_entries` only after private
  sharing and score validation are designed.
- `reactions` for preset sticker responses before any free-text comments.

Do not store runtime progress by creating a new document version on every coin,
pet mood change, visitor served, or rhythm score. The authored document defines
the game. Runtime state records what happened while playing. This split is
essential for pets, tycoons, sandbox worlds, quests, rhythm progression, and
future sharing.

Event payloads should favor structured metadata: category, template, operation
types, validation result, safety disposition, asset state, play outcome, and
version ids. Raw child text should remain nullable and consent-gated.

## Implementation Roadmap

Phase 1: Capability and prompt contract.

- Define the capability registry, category taxonomy, support levels, and
  structured intent frame.
- Turn representative prompts from all twelve categories into fixture tests for
  classification, safety decisions, and template selection.
- Add a server-owned operation envelope contract with validation failures that
  return issues instead of throwing.

Phase 2: Canonical starter document expansion.

- Extend the Pixi JSON document model with reusable rules, goals, score, timer,
  inventory, dialogue, quest, customization, and simple interaction modules.
- Add strict validators, document budgets, and operation reducers.
- Keep top-down scene play as the first broad runtime target.

Phase 3: Prompt-to-play starter generation.

- Implement `createStarterGame` for a top-down starter that can become an
  adventure, puzzle room, pet room, style room, safe arena, small builder,
  simple shop, or checkpoint challenge.
- Generate a playable first draft from vague prompts with one child-facing
  summary and safe next edit chips.
- Persist each accepted generation as a document version with event logging.

Phase 4: Edit loop and recovery.

- Add Chatty patch operations for the most common follow-ups: make easier,
  change character, change theme, add collectible, add obstacle, add NPC, add
  dialogue, add key/door, add room item, add score rule, and add simple timer.
- Add visible undo, restore previous version, and "what changed" summaries.
- Add validation repair suggestions.

Phase 5: Asset and customization foundation.

- Build a curated reusable asset catalog with tags, anchors, palettes, and
  template compatibility.
- Extend generated image approval for entities, decorations, items, and
  backgrounds.
- Add layered customization for one character or room before broader style
  systems.

Phase 6: Targeted template modules.

- Add category depth one module at a time: catch/dodge arcade loop, key-door
  puzzle, single-pet care, shop/service tycoon, safe boss encounter, checkpoint
  race, and simple sandbox builder.
- Each module should add schema, runtime, editor, prompt fixtures, validation,
  and Playwright coverage together.

Phase 7: Specialized engines and deeper systems.

- Add platformer physics only after top-down starter generation and operation
  validation are stable.
- Add rhythm with a built-in sound catalog and chart validation before generated
  audio.
- Add management simulation ticks and play-state persistence before offline or
  long-running progress.
- Add advanced story graphs, creature collections, racing bots, and sandbox
  crafting only after their simpler modules are proven.

Phase 8: Private sharing and social persistence.

- Expose version history and save slots first.
- Add parent-approved immutable share links.
- Add remix-as-copy and attribution.
- Add scoped leaderboards and preset reactions only after share revocation,
  moderation, display-name policy, and score validation exist.
- Keep real-time online play as a later research program.

## Major Tradeoffs

- Breadth versus depth: A shared top-down starter framework covers more prompts
  sooner, but older kids asking for precision platforming, serious racing
  physics, or rhythm charts will need explicit constraints until specialized
  modules ship.
- Templates versus arbitrary code: Bounded templates can be validated, tested,
  moderated, and explained. They will disappoint some advanced users who ask for
  unrestricted scripting, but they are required for child safety and product
  reliability.
- Catalog-first assets versus generative assets everywhere: Catalog assets are
  faster, cheaper, safer, and more consistent. Generated assets are better for
  personalization but require moderation, approval, normalization, and storage
  lifecycle controls.
- Single canonical document versus per-genre schemas: A canonical document
  reduces fragmentation and sharing complexity. It requires careful module
  boundaries so each genre does not pollute every starter game.
- Full document versions versus diffs: Full versions are simpler and safer
  early. Large sandbox worlds may eventually need compact diffs, but only after
  document size proves painful.
- Local and asynchronous social versus real-time online: Local co-play,
  immutable sharing, remixes, and private leaderboards satisfy many prompts with
  far less risk. Real-time rooms require a separate platform investment.
- Age-aware defaults versus age-specific products: One editor can serve the
  full age span if complexity is progressively disclosed. Separate experiences
  would increase maintenance and make shared architecture harder.
- Runtime play-state separation versus simplicity: A separate play-state model
  adds data complexity, but pets, tycoons, story quests, collections, and
  sandbox progress need it to avoid corrupting authored game versions.

## Explicitly Deferred Capabilities

- Arbitrary AI-generated JavaScript, TypeScript, HTML, Pixi code, SQL, package
  imports, or executable scripts.
- AI-generated games in iframes as the canonical runtime.
- Public online multiplayer, open matchmaking, massive servers, ranked ladders,
  and real-time co-editing.
- Free-text chat, free-text public comments, direct messages, friend discovery,
  and kid-managed public groups.
- Public galleries without parent approval, moderation queues, reporting,
  takedown, rate limits, and display-name policy.
- Trading systems, especially any transfer with scarcity, pressure, external
  value, or real-money implications.
- Real-money purchases, ads, paid loot boxes, casino-like gacha, battle passes,
  cash-out mechanics, or monetization lessons.
- User audio upload, hum recording, commercial song import, lyrics generation,
  and public music sharing.
- Personal photo uploads, bedroom scanning, reference-photo styling, face-based
  avatars, or real-person asset generation.
- Full 3D, VR, AR, ragdoll physics, realistic vehicle simulation, real fluid
  simulation, and unbounded physics sandboxes.
- Infinite worlds, unlimited procedural generation, forever servers, and
  uncapped object or actor counts.
- Open-ended NPC memory or AI companions that remember real personal
  information.
- Direct copying of protected brands, characters, music, maps, distinctive
  game rules, or visual styles.
- Graphic violence, realistic weapons, targeted harm toward real people,
  sexualized content, hate, self-harm content, and unsafe contact with
  strangers.
