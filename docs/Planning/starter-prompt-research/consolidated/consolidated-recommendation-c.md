# Consolidated Recommendation C

## Product Architecture Recommendation

Future Maker Studio should be architected as a prompt-to-playable game studio, not as a generic code generator. The highest-leverage product promise is: a new kid can type a messy starter idea, get a small playable game quickly, then revise it through Chatty and visual controls without learning the system boundaries first.

The strongest common recommendation across the category plans is to double down on the existing Pixi JSON direction:

- Keep a canonical, versioned game document as the source of truth.
- Keep AI output limited to structured domain operations.
- Keep Pixi responsible for game rendering and runtime visuals.
- Keep React responsible for editor chrome, panels, dialogs, and account surfaces.
- Keep all safety, consent, pseudonymization, asset approval, and append-only logging boundaries intact.

The product should not try to support every requested game genre as a separate engine. It should support a shared 2D game authoring platform with capability modules. The first production shape should be:

- A `GameDocument` with scenes, entities, assets, inputs, rules, objectives, inventory/progress, runtime settings, and template metadata.
- A `CapabilityRegistry` that declares which modules a document uses, such as `topDownAdventure`, `arcadeLoop`, `platformerTraversal`, `puzzleRules`, `customization`, `creatureCare`, `combatSafeEncounter`, `managementSimulation`, `rhythmTiming`, and `localMultiplayer`.
- A `TemplateCatalog` that maps messy kid prompts into starter games with safe defaults.
- An `OperationLayer` that applies small validated edits and creates new document versions.
- A `RuntimeState` layer that keeps transient play state separate from authored document state.

This gives broad prompt coverage without allowing arbitrary generated code. It also matches the current app reality: versioned game documents, Pixi top-down runtime, Chatty structured edits, asset approval gates, session/event logging, and parent/child privacy boundaries already exist.

Near-term product strategy should prioritize common starter-game capabilities over genre completeness:

- Create a playable draft fast.
- Preserve theme, character, and goal.
- Add clear objectives, controls, scoring, retry, and save state.
- Support image assets through approve/retry.
- Support iterative Chatty edits with undo/version restore.
- Explain constraints as scoped alternatives.

Use cases that should be constrained or deferred include open online multiplayer, free chat, public publishing, real audio upload, arbitrary scripting, 3D, VR, massive worlds, true real-time co-editing, public trading, realistic violence, real-money systems, room/photo scanning, and unlicensed songs or brands.

## Core User Experience Model

The core UX should be a loop:

1. Kid types a starter prompt.
2. The app interprets intent and selects a bounded starter template.
3. The app creates a small playable draft.
4. The kid plays immediately.
5. The kid asks Chatty or uses simple controls to revise.
6. The app validates the edit, saves a new version, and explains what changed.
7. The kid can undo, restore, replay, or continue building.

The first generated result should almost always be playable. For a vague prompt, the system should choose a safe starter rather than ask a questionnaire. Clarifying questions should be rare and limited to choices that materially change the first result, such as "one pet or a collection" or "race to the finish or trick score."

Age band should influence defaults, not expose separate products:

- Ages 5-7: one clear goal, big targets, icon-heavy UI, forgiving timing, soft conflict, no dense text, no advanced settings.
- Ages 8-10: visible game structure, unlocks, levels, simple rules, common edit chips, readable summaries, quick playtest.
- Ages 11-13: more inspectable systems, validation warnings, rule panels, version history, difficulty controls, meaningful progression.
- Ages 14-17: advanced bounded controls, transparent tradeoffs, authoring precision, performance and fairness tools, honest scope negotiation.

The editor should be mode-aware but consistent. A racing game should expose track, vehicle, boost, laps, and timer. A story game should expose scenes, NPCs, quests, and dialogue. A pet game should expose creature, care, habitat, items, and collection. These should sit on top of the same document/version/runtime infrastructure.

The UI should separate:

- Create: prompt, template selection, first draft.
- Edit: Chatty plus structured panels.
- Play: full-screen or focused runtime.
- Review: version history, undo, restore, what changed.
- Share: future parent-approved sharing only, separate from build/play.

## Prompt Interpretation Strategy

Prompt interpretation should become a first-class service with explicit outputs, not an implicit part of Chatty response text.

Recommended pipeline:

1. Pre-screen prompt for safety, personal data, IP risk, unsupported social requests, and consent-sensitive content.
2. Classify primary intent using the category taxonomy and capability registry.
3. Extract theme, player, core verb, objective, environment, desired mechanics, tone, difficulty, asset needs, persistence/social requests, and contradictions.
4. Choose a support level: `supported_now`, `supported_with_constraints`, `deferred_with_substitute`, or `blocked_for_safety`.
5. Select a starter template and capability modules.
6. Produce a child-facing build summary.
7. Emit structured operations or a starter document plan.
8. Validate before mutation.

The interpreter should prefer the smallest playable version of the prompt. Examples:

- "A giant world that never ends" becomes one bounded starter island with possible expansion later.
- "Pokemon but friendly" becomes creature collection with safe contests and original creatures.
- "Fortnite battle royale with friends" becomes bot arena or local safe tag, not online public combat.
- "Record my hum for a rhythm game" becomes tap-to-create beat pattern or built-in loops until parent-gated audio capture exists.
- "Like Mario but with a frog" becomes an original frog platformer, not copied characters, music, or level design.

Prompt interpretation should preserve child voice in safe names and flavor, but normalize mechanics into stable domain concepts. It must never output arbitrary JavaScript, JSON Patch paths, SQL, package imports, runtime source edits, or unapproved asset URLs.

The model-facing tool schemas should be narrow and capability-aware:

- Use explicit operation enums.
- Use bounded numbers.
- Use stable scene/entity/asset IDs.
- Cap operation count.
- Set `additionalProperties: false`.
- Return validation-friendly summaries.
- Include support-level metadata and fallback reasons.

The app should store raw prompt and response text only when `ai_logging` consent allows it. Derived non-identifying structured metadata can be logged for product learning without storing raw child text.

## Game Generation/Authoring Architecture

The authoring architecture should use layered domain operations:

- Starter operations create a complete small game from a template.
- Patch operations modify an existing game without replacing it.
- Asset operations request, preview, approve, reject, or apply assets.
- Runtime-setting operations tune input, difficulty, accessibility, scoring, or progression.
- Social operations should remain app-level records, not embedded generated code.

Recommended shared document concepts:

- `metadata`: schema version, engine, template, capabilities, title, age-fit defaults, validation status.
- `assets`: bundled, catalog, approved generated, UI, sound, animation, and fallback metadata.
- `scenes`: maps, rooms, tracks, courts, boards, stages, habitats, shops, and puzzle rooms.
- `entities`: player, NPCs, props, items, hazards, goals, projectiles, vehicles, pets, customers, notes, stations, and decorations.
- `rules`: objectives, scoring, timers, collisions, interactions, triggers, win/loss states, progression, unlocks, and template-specific logic.
- `authoring`: generated-from prompt metadata, locked identity, rejected ideas, suggested next edits, editor hints, and difficulty/accessibility defaults.

Recommended capability modules:

- `arcadeLoop`: catch/avoid, dodge, flappy, snake, breakout, tap target, soft shooter.
- `platformerTraversal`: jumping, platforms, hazards, checkpoints, movement abilities, reachability checks.
- `topDownAdventure`: scenes, NPCs, dialogue, quests, items, exits, story facts.
- `puzzleRules`: keys, doors, switches, matching, sorting, conveyors, robot commands, hints.
- `customization`: slots, layered sprites, palettes, saved looks, decorations, tag scoring.
- `creatureCare`: creatures, needs, care actions, habitats, collection, gentle contests.
- `combatSafeEncounter`: enemies, bosses, abilities, cooldowns, telegraphs, waves, non-graphic effects.
- `managementSimulation`: resources, visitors, recipes, facilities, upgrades, objectives, deterministic ticks.
- `sandboxWorld`: terrain, placed objects, resources, recipes, actors, simulation budgets.
- `racingSports`: courses, checkpoints, vehicles, balls, goals, trick zones, timers, bot/ghost substitutes.
- `rhythmTiming`: tempo, charts, sound catalog, timing windows, score rules, beat bindings.
- `localMultiplayer`: player slots, input maps, local score, same-screen roles.

Not every capability should ship early. The point is to keep future modules aligned with the same document and operation model.

Generation should use budgets everywhere: scene count, entity count, asset count, chart density, recipe count, dialogue nodes, active projectiles, NPCs, visitors, runtime tick cost, and document size. Every capability needs validators that fail closed and return actionable issues.

## Runtime/Editor Architecture

Runtime should remain independent from React, Supabase, and AI providers. It should accept a validated game document plus runtime state, then simulate and render through Pixi.

Recommended runtime layers:

- Document validation and normalization.
- Runtime state initialization.
- Input action mapping.
- Simulation systems.
- Collision and interaction systems.
- Template/capability systems.
- Pixi renderer adapter.
- Playtest telemetry hooks.

High-leverage runtime systems that satisfy many prompts:

- Stable 2D movement with keyboard, pointer/touch-ready abstraction, and future gamepad support.
- Collision groups and trigger zones.
- Scene transitions and camera bounds.
- Interactions with prompts.
- Inventory, collectibles, objectives, and completion states.
- Timers, score, lives/hearts, retries, checkpoints, and difficulty presets.
- NPC/pet/customer/bot routines with small deterministic state machines.
- Safe visual effects, sound hooks, and accessibility settings.

Editor should expose the same operations that Chatty uses. Manual controls and Chatty should not mutate different state paths. This avoids drift and makes validation, version history, and tests reusable.

Recommended editor model:

- A playable preview/play pane.
- A Chatty panel for natural-language edits.
- Mode-specific structured panels.
- A visual canvas/object selection layer where relevant.
- Version history, undo, restore, and change summaries.
- Asset approval dialogs.
- Validation warnings and one-click repair operations.

The first editor should avoid raw JSON, arbitrary scripts, and hidden AI-only state. Older users can receive advanced bounded controls, but the app should never expose code execution as a workaround for missing features.

## Asset/Content Pipeline

The asset pipeline should be catalog-first and generated-asset-second.

Catalog-first matters because every category asks for many assets: creatures, vehicles, outfits, rooms, backgrounds, shops, notes, bosses, pets, products, sports gear, tiles, props, effects, and icons. Generating everything on demand would be slow, expensive, visually inconsistent, and harder to moderate.

Recommended asset strategy:

- Build a small curated catalog for core templates.
- Store asset metadata with stable IDs, dimensions, anchors, tags, slot compatibility, animation names, suitability, and source.
- Use primitive fallbacks only as development fallback, not as the long-term child-facing visual quality plan.
- Use image generation for high-value personalization, not every object.
- Keep generated previews private until approved.
- Promote only accepted assets into public game asset storage.
- Reference assets by ID or public URL only after approval.
- Clean rejected or expired previews.

For customization and pets, prioritize layered sprites, palette swaps, and attachment anchors to reduce generation load. For rhythm, start with built-in licensed/app-owned sounds and defer raw user audio. For story, use reusable NPC portraits and item icons before generating large cast art. For sandbox and tycoon, use tile/object packs and generate a small number of hero assets.

Generated text is also content. Dialogue, quest text, names, NPC comments, judge feedback, leaderboard handles, decals, and item labels need safety filtering and length limits before persistence or display.

## Safety, Privacy, And Moderation Model

The current locked decisions should remain architectural constraints:

- Parent-only auth.
- Pseudonymization from day one.
- COPPA-gated raw text.
- Append-only events and consent records.
- Safety trigger content encrypted at rest.

The research prompts reinforce that these are not just compliance details. Kids naturally ask for friends, sharing, pets that remember them, story text, voice recording, photos, comments, leaderboards, trading, public galleries, and branded games. Those requests touch privacy and moderation immediately.

Recommended safety layers:

- Pre-model deterministic filter for clearly blocked or high-risk prompts.
- Model-side safety instructions and constrained tool schemas.
- Post-model validation and content moderation before mutation.
- Asset-generation prompt rewriting and moderation.
- Asset approval before application.
- Consent-aware logging.
- Encrypted safety-event storage.
- Admin review only through authorized server-side views.

Moderation should cover:

- Raw prompts.
- AI-generated response text.
- Generated dialogue/story/NPC text.
- Child-authored text fields.
- Display names and leaderboard handles.
- Decals, outfit labels, shop names, creature names, and quest names.
- Image and future audio generation prompts.
- Future shared/published content.

Default substitutions should preserve creative intent when safe:

- Combat becomes tag, stun, dodge, shield, rescue, befriend, or cartoon contest.
- Street racing becomes closed fantasy tracks.
- Breeding becomes trait mixing or egg hatching.
- Hacking becomes fictional circuit or node puzzles.
- Public chat becomes stickers or preset reactions.
- Real money becomes earned fictional coins or unlocks.
- Branded inspiration becomes original mechanics and assets.

Open child-to-child communication, public sharing, real-time online play, free-text comments, and trading should stay deferred until parent approval, moderation queues, reporting, rate limits, revocation, audit logs, and abuse handling are designed.

## Data Model Overview

The current database foundation is appropriate: `projects`, `game_documents`, `game_document_versions`, `sessions`, append-only `events`, `ai_interactions`, `safety_events`, image preview/assets storage, child profiles, pseudonyms, and consent records.

Recommended data model direction:

- `projects`: child-owned project root with engine/template metadata.
- `game_documents`: current authored document root per project.
- `game_document_versions`: immutable normalized snapshots, created for accepted edits and restores.
- `game_assets`: approved generated or catalog-linked assets with provenance and moderation state.
- `asset_previews`: private generated previews with expiration, approval, rejection, and cleanup state.
- `runtime_play_state`: future separate table for persistent player progress, keyed by child profile, project, and document version or compatibility version.
- `operation_events`: represented through existing append-only events and AI detail rows, carrying structured operation summaries.
- `published_games`, `share_tokens`, `remix_lineage`, `leaderboard_definitions`, `leaderboard_entries`, and `reactions`: future-only social tables after parent-approved sharing architecture is accepted.

Critical split:

- Authored document state belongs in versioned game documents.
- Transient runtime state belongs in memory during play.
- Persistent play progress, if needed, should live outside document versions.
- Raw child text belongs only in consent-gated detail rows.
- Safety trigger content belongs encrypted in safety events.

This split matters for pets, tycoons, sandbox, story, and multiplayer prompts. A pet's authored default needs, a shop's recipe rules, and a story quest graph should be versioned design data. A pet's current mood, a shop's current coins, and a story session's inventory should not create a new authored document version on every tick.

## Implementation Roadmap

Phase 1: Consolidate the prompt-to-document foundation.

- Define capability registry and template catalog contracts.
- Add prompt interpretation fixtures using the 1500-prompt corpus.
- Standardize support-level responses and constrained alternatives.
- Expand operation envelopes and validators without widening runtime scope prematurely.
- Strengthen version history, undo, restore, and change summaries.

Phase 2: Make top-down adventure the broad first creation surface.

- Extend the current Pixi JSON top-down path with reusable objectives, inventory, NPC dialogue, interactables, simple quests, scene transitions, and safe assets.
- This covers a meaningful slice of story, puzzle, sandbox-lite, pet adventure, customization, simple combat, and collection prompts.
- Keep generation small: one or two scenes, a few entities, one goal, one edit loop.

Phase 3: Add high-frequency loop modules.

- Arcade catch/dodge and score loops.
- Puzzle key-door/switch/matching templates.
- Creature care single-pet template.
- Customization slots and saved looks.
- Safe boss/enemy encounter template.

These modules satisfy many prompts while reusing movement, collision, assets, objectives, versioning, and Chatty operations.

Phase 4: Add simulation and timing modules only after the core editor/runtime is stable.

- Management shop/service simulation.
- Sandbox world editing with budgets.
- Racing checkpoint/time-trial template.
- Rhythm pattern-copy and falling-note template with built-in sounds.

Each of these introduces specialized runtime risk and should ship as a focused module with validators and tests.

Phase 5: Add safe social and persistence features.

- Better save slots and version labels.
- Local same-screen co-play where runtime supports it.
- Parent-approved immutable share links.
- Remix-as-copy with attribution.
- Scoped leaderboards and reactions only after moderation and policy services exist.

Phase 6: Research deferred advanced capabilities.

- Real-time multiplayer rooms.
- Public gallery.
- Audio capture/import.
- User uploads and room/photo scanning.
- Trading.
- 3D/VR.
- Advanced procedural worlds.

These should not block the core starter-game experience.

## Major Tradeoffs

Breadth versus quality: Kids ask for almost every genre. A capability-module document platform gives broad coverage, but each module must be small and real. A shallow universal generator would disappoint older kids and create safety risk.

Speed versus clarification: The product should generate first and ask later for most prompts. This means the interpreter must make safe assumptions and present editable summaries. Too many questions will kill the first-user experience.

Visual quality versus asset cost: The app needs attractive assets to feel magical, but generated-everything is costly and inconsistent. A catalog-first pipeline with selective generated personalization is the better default.

Safety versus creative freedom: Many prompts use combat, brands, friends, voice, pets, and public sharing casually. The app should redirect more often than reject, but the boundaries around raw text, sharing, social communication, and generated content should stay strict.

Single document versus specialized schemas: One canonical document is easier for versioning, runtime, and Chatty. But specialized modules still need strong validators. The compromise is a shared document core plus capability-specific schema sections.

Manual editor versus AI-first creation: Kids need visible controls and undo, but the product should not become a conventional pro editor. Manual controls should expose the most common safe operations and use the same operation layer as Chatty.

Persistent play state versus version history: Pets, tycoons, sandbox, story, and sharing prompts need durable progress. But storing progress in authored documents would pollute version history. Separate play-state persistence should be added only when the product commits to long-running games.

Online features versus trust: Sharing and multiplayer are emotionally important to kids, but they materially change moderation, consent, identity, abuse, and storage architecture. Local co-play, bots, ghosts, immutable share links, and remix copies are safer stepping stones.

## Explicitly Deferred Capabilities

- Arbitrary AI-generated JavaScript, TypeScript, React, Pixi source, SQL, imports, packages, or JSON Patch paths.
- Open online multiplayer, public matchmaking, massive servers, public rooms, and real-time co-editing.
- Free-text chat, voice chat, public comments, direct messaging, friend discovery, and child-managed public groups.
- Public gallery or public publishing without parent approval, moderation queues, reporting, revocation, and audit logs.
- Real-money purchases, ads, paid loot boxes, cash-out mechanics, manipulative battle passes, or casino-like rewards.
- User audio upload, commercial song import, lyric generation, and voice/hum recording without explicit parent-gated consent, retention, deletion, copyright, and moderation design.
- Personal photo upload, room scanning, reference-photo styling, or doodle-to-asset pipelines without dedicated parent consent and privacy review.
- Realistic violence, gore, weapon instruction, targeted harm, bullying, hate, sexual content, or romance/relationship simulation for children.
- Full physics simulation, fluid simulation, ragdolls, unrestricted portals, massive procedural worlds, or "infinite no lag" generation.
- Full 3D, VR, AR, and advanced camera/replay production.
- Trading items between children, public economies, or irreversible transfers.
- Global leaderboards, public display names, or open social reactions.
- Teacher/classroom workflows unless a separate adult-role, consent, retention, and moderation model is designed.
- Cross-project asset sharing or public asset catalogs from child-generated content without admin review and ownership policy.
