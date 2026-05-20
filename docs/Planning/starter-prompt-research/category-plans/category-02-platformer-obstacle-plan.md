# Platformer Obstacle Category Architecture Plan
## Category Name

Platformers and Obstacle Traversal.

This category covers prompts where the main play is moving through authored spaces with jumps, platforms, pits, lava-like hazards, parkour, climbing, checkpoints, timers, moving surfaces, and obstacle-course traversal. The category index assigns 84 prompts here: 16 from ages 5-7, 39 from ages 8-10, 17 from ages 11-13, and 12 from ages 14-17.

## Representative Prompt Patterns

- Simple character plus jump plus collectible: "make a bunny jump over puddles and get stars", "a penguin jumps on ice cubes and gets fish", "make a toaster jumping game because why not".
- Familiar platformer references translated into safe templates: "can it be like mario but with a frog", "i want to make a roblox obby with lava but make it not too hard".
- Hazard reskins and kid-safe danger metaphors: lava as orange juice or chocolate, spikes as silly cones, falling into puddles, jellyfish to avoid without touching.
- Movement mechanic requests: double jump, wall jump, wall run, sticky walls, sliding ice, low gravity, gravity flip, jetpack, swimming, dash, rope swings, bounce pads, wind.
- Platform behavior requests: moving platforms, disappearing floors, switch-activated platforms, clouds that disappear after 3 seconds, platforms painted or drawn by the player.
- Level-structure requests: level map, secret paths, hidden doors, each class as a level, every level built around a new mechanic, vertical climb, endless runner.
- Difficulty and fairness requests: "not too hard", checkpoints, instant restarts, optional assist mode, hitbox test mode, smooth jumping, speedrun timer, best times, ghosts, medals.
- Overlapping feature requests that should be constrained: other players testing courses, drawing or painting terrain into platforms, portal physics, split-character puzzles, ragdoll parkour.

## User Needs By Age Band

Ages 5-7 need an immediate playable fantasy with one obvious action. Their prompts are short, concrete, and theme-led: a bunny jumps, a dino jumps on clouds, a pony jumps over fences, a pancake stacks higher. The app should choose the rules for them, avoid exposing physics knobs, use forgiving jumps, large platforms, few hazards, bright reskinned obstacles, and read the request as "make this cute thing jump and collect something." If the child uses a copyrighted pattern such as "like mario", the system should translate the pattern into generic side-scrolling platformer affordances without naming or copying protected characters, levels, art, or music.

Ages 8-10 are the core band for this category. They ask for recognizably platformer-specific mechanics but still mix in broad, vague, or silly themes. The app should support natural language edits like "make it not too hard", "add moving platforms", "make the clouds disappear after 3 seconds", and "save my best time" through bounded mechanics and difficulty presets. They need visible feedback, simple level selection, collectible goals, achievements, and guided choices for movement abilities without requiring formal design language.

Ages 11-13 start asking for design fairness and tool visibility. Their prompts include speedruns, falling floors, split bodies, different character moves, terrain painting, hitbox display, and course testing. They need a more inspectable editor: collision previews, checkpoint placement, playtest mode, difficulty diagnostics, and clear limits when a requested mechanic is too complex for the current template. This band can handle "choose one mechanic for this level" and "test the jump before saving" workflows.

Ages 14-17 often express product-quality expectations: polish, level mechanic progression, portals, precision platforming, assist mode, ghosts, medal targets, and character swapping. They need deeper authoring control and honest constraints. The app should offer advanced template variants while deferring brittle features such as arbitrary portal physics, full multiplayer course sharing, ragdoll simulation, and unlimited mechanic combinations until the runtime and safety model can support them.

## Required Product Behaviors

- Detect Platformer Obstacle intent from starter prompts even when the prompt is vague, misspelled, or references another game pattern.
- Create a playable first draft with a character, movement profile, at least one level, platforms, start, goal, collectibles, hazards, and a fail/retry loop.
- Convert unsafe or high-conflict terms into child-safe, non-graphic obstacle language, such as "lava" as a hot floor hazard with a playful visual skin.
- Map themes to visuals without letting theme imply unbounded mechanics. A "school dungeon" can become classroom levels with platforms and collectibles; it should not require freeform RPG systems.
- Ask follow-up questions only when the missing decision blocks playability. Otherwise choose a safe default and let the child edit after the first playable result.
- Provide difficulty presets such as easy, normal, tricky, and precision, with age-appropriate defaults and assist options.
- Preserve the current architecture principle that Chatty returns structured domain operations against a validated game document.
- Support iterative edits: movement tuning, hazard reskinning, platform placement, level naming, adding checkpoints, adding timers, and changing collectibles.
- Surface constrained deferrals gracefully: "I can make this a portal-style room with teleport pads, but full free-aim portal physics is not in this version."

## Required System Capabilities

- A platformer game document schema or template variant that can coexist with the current versioned game document model.
- A deterministic platformer runtime with bounded physics: gravity, jump velocity, coyote time, input buffering, friction, air control, slope or no-slope policy, and collision resolution.
- A validated level grammar covering tiles or platforms, hazards, collectibles, spawn points, goals, checkpoints, moving platforms, one-way platforms, timed/disappearing platforms, switches, and optional ability gates.
- A mechanic catalog with capability flags, compatibility rules, and age-appropriate defaults. Examples: double jump, wall jump, low gravity, ice, conveyor, bounce pad, wind zone, swim zone, dash, jetpack timer.
- A difficulty analyzer that can estimate jump reachability, hazard spacing, checkpoint coverage, route length, and likely frustration points before saving AI-generated edits.
- Asset generation and selection for characters, platforms, backgrounds, collectibles, and hazard skins, using the existing approve/retry gate before generated assets are applied.
- Prompt interpretation that separates theme, game type, movement mechanics, level objectives, visual style, difficulty, persistence needs, and deferred online/social requests.
- Event logging for creation, edits, playtests, retries, deaths/falls, completions, assist toggles, and safety events using append-only sessions/events and existing consent rules.

## Game-Authoring Model Implications

Platformer prompts should not produce arbitrary game code. They should produce a typed platformer document or a platformer section in the canonical game document. The schema needs enough structure to express most prompts while keeping generation safe and testable.

Recommended document shape:

- Project metadata: template type, title, age band if known indirectly through profile context, content ratings, active version.
- World/theme: background theme, palette, music or sound set references, friendly hazard labels.
- Player: character visual, size, collision shape, movement profile, ability loadout, optional skins.
- Levels: ordered list with name, size, camera mode, spawn, goal, platforms, hazards, collectibles, checkpoints, triggers, zones, and completion rules.
- Mechanics: selected catalog entries with parameters and compatibility constraints.
- Progression: unlocked levels, best times, medals, achievements, optional ghost metadata.
- Editor hints: recommended next edits, unreachable warnings, fairness warnings, generated-from-prompt annotations.

Structured operations should be small and reversible: addPlatform, updateMovementProfile, addHazard, reskinHazard, addCheckpoint, addCollectiblePattern, setDifficultyPreset, addMechanic, addLevel, setLevelGoal, and regeneratePlayableLayout. Each operation should pass schema validation, mechanic compatibility checks, and playability heuristics before it becomes the next game document version.

## AI Prompt Interpretation Requirements

- Classify the prompt as platformer, endless runner, vertical climber, obstacle course, platform puzzle, precision platformer, or platformer-adjacent request.
- Extract the playable fantasy: actor, verb, obstacle, collectible, setting, goal, and tone.
- Normalize references to familiar games into generic mechanics. "Like Mario" becomes side-scrolling jump platformer with collectibles and enemies avoided; "Roblox obby" becomes obstacle course with checkpoints and hazards.
- Identify requested mechanics and map each to the supported catalog, a constrained approximation, or a deferred capability.
- Infer difficulty language from child phrasing. "Not too hard" should lower hazard density, widen platforms, add checkpoints, and turn on forgiving movement. "Precision" can shorten levels, add instant restart, and keep assist optional.
- Split contradictory or overloaded prompts into a playable starter plus suggested next edits. For example, "portal platformer without breaking physics" should start with fixed teleport pads before free placement.
- Preserve raw prompt text only according to COPPA-gated AI logging consent. If consent is off, derived structured intent can still be stored without raw child text.
- Produce transparent response text that tells the child what the game will do in simple language and names any constrained substitutions.

## Game Runtime/Editor Requirements

- Runtime must support responsive platformer feel before advanced content breadth. Core feel includes stable frame-step physics, coyote time, jump buffering, predictable collisions, quick respawn, and controller/keyboard/touch input.
- Editor needs a 2D level canvas with selectable platforms, hazards, collectibles, start, goal, and checkpoints. It should expose kid-friendly controls first and reveal advanced details only for older or advanced users.
- Live preview must be fast enough for iterative tuning. A child should be able to ask Chatty for a higher jump, immediately playtest, and undo if it feels wrong.
- Authoring controls should include movement preset, difficulty preset, level length, theme, collectible type, hazard skin, checkpoint density, and mechanic toggles.
- Playtest tools should include restart, checkpoint jump, level-complete simulation, hitbox overlay for older users, and warnings for unreachable jumps or unfair hazard placement.
- Endless runner and speedrun variants need timers, best-time records, auto-scroll or procedural segment sequencing, and limits on randomness to preserve fairness.
- Touch support matters for younger users. A tap-to-jump or two-button mobile control scheme should be available for simple runner and jump games.
- Asset UI should distinguish visual skin from rule behavior. "Orange juice lava" changes appearance and label, not the hazard rule.
- Accessibility and assist options should include slower game speed, extra checkpoints, reduced hazard density, wider platforms, no-instant-fail mode where appropriate, and optional visual hitboxes.

## Data Model Implications

- Store platformer documents in the existing versioned game_documents/game_document_versions path rather than creating a separate ad hoc project state store.
- Add a template/type discriminator so runtime and editor can load the correct bounded schema.
- Store derived prompt interpretation separately from raw prompt text when useful for analytics, with raw text governed by ai_logging consent.
- Persist level data as structured JSON with validated object IDs for platforms, hazards, collectibles, triggers, checkpoints, and mechanic zones.
- Persist playtest and play events append-only: play_started, play_ended, level_completed, player_failed, checkpoint_reached, assist_enabled, best_time_set, ai_edit_applied, ai_edit_rejected.
- Keep generated asset lifecycle aligned with the existing approve/retry model: private preview, accepted promotion, document reference update, rejected cleanup.
- For best times, medals, achievements, and ghosts, store per-child/per-project data scoped to the pseudonymized child profile. Ghosts should begin as local deterministic replay metadata, not shared online ghosts.
- Keep multiplayer/course testing requests out of the base platformer document until sharing permissions, moderation, and parent controls are designed.

## Safety/Privacy/Consent Considerations

- Parent-only auth, child profiles, pseudonymization, append-only events, COPPA-gated raw AI text, and encrypted safety events remain required boundaries.
- Do not copy protected characters, levels, music, logos, or exact game names when a child asks for a familiar game pattern. Convert to generic genre mechanics and original assets.
- Treat hazard and combat language through a non-graphic lens. Platformer hazards should be framed as fall, bump, splash, zap, freeze, restart, or obstacle contact rather than injury.
- Prompts involving other players testing courses, sharing, leaderboards, or ghosts must be constrained until sharing and moderation controls exist. Local-only best times are acceptable earlier.
- Generated images for characters or hazards must continue through approve/retry before application, and rejected assets should not be retained beyond the existing cleanup policy.
- Safety filters should run before model calls for harmful self-harm, sexual, violent, or personal-data content, and safety trigger content should be encrypted at rest.
- Avoid soliciting unnecessary personal data in follow-up questions. Ask about game choices, not school names, real friends, or locations.
- If the editor eventually supports publishing courses, it needs parent approval, content moderation, report flows, rate limits, and non-identifying creator display.

## UX Requirements

- Start with a playable draft, not a blank editor. Platformer users expect to jump immediately.
- Show Chatty's interpretation in kid language: "I made a frog jumping game with coins, puddle hazards, and three easy levels."
- Provide simple visible controls for the most common edits: character, theme, difficulty, jump feel, obstacles, collectibles, checkpoints, and level length.
- Use presets instead of raw physics for young users: floaty, bouncy, speedy, slippery, heavy, tiny jumps, big jumps.
- Provide advanced controls for older users without making them mandatory: hitboxes, timer, medal targets, mechanic-per-level planning, and compatibility warnings.
- Make failure feel safe and fast. Restart should be instant, checkpoints obvious, and hazards visually playful.
- Teach constraints through alternatives. For "portal platformer", offer teleport pads or portal doors as the supported version.
- Separate play mode from edit mode, while allowing quick return to the exact object or mechanic that felt wrong during playtest.
- Use clear warnings when AI edits would make a level too hard or impossible, and offer one-click fixes.
- Keep generated layouts legible. Younger users need large objects, obvious goals, and minimal clutter; older users can handle denser arrangements.

## Technical Risks

- Platformer feel is sensitive. Poor jump physics can make even simple generated levels feel broken.
- AI-generated layouts can be impossible, unfair, or boring without reachability and difficulty validation.
- Mechanic combinations can conflict: gravity flip plus moving platforms plus portals plus wall jump can produce untestable edge cases.
- Endless or procedural requests can hide impossible segments unless generation is segment-based and validated.
- Touch, keyboard, and controller inputs can diverge in difficulty if not tuned together.
- Hitbox display, terrain painting, drawing platforms, portals, ragdoll movement, and split characters can expand scope quickly.
- IP-adjacent requests require careful transformation so the product satisfies intent without cloning protected material.
- Social/course-testing requests appear even inside platformer prompts, but they imply moderation, parent consent, persistence, and abuse prevention beyond the platformer runtime itself.
- Best times, ghosts, and medals can become fairness problems if AI edits change a level after records are set.
- Storing raw prompts or replay data without consent discipline would violate the project's privacy model.

## Proposed Implementation Slices

1. Platformer document schema and validator: define the bounded platformer document, operation types, migration path from existing template assumptions if needed, and tests for valid and invalid documents.
2. Core platformer runtime: implement deterministic movement, collision, hazards, collectibles, goals, checkpoints, and quick restart against the schema.
3. Prompt-to-platformer starter generation: map starter prompts into a playable document using generic themes, safe hazard skins, age-appropriate difficulty defaults, and structured operations.
4. Chatty platformer edit operations: support movement tuning, theme changes, collectibles, hazards, platforms, checkpoints, and difficulty preset edits with validation and append-only event logging.
5. Level editor basics: visual edit mode for platforms, hazards, collectibles, spawn, goal, and checkpoints, with live preview and undo/version restore.
6. Playability and difficulty analyzer: add reachability checks, jump-distance estimates, hazard-spacing warnings, checkpoint recommendations, and one-click fixes.
7. Movement mechanic catalog: add double jump, wall jump, moving platforms, disappearing platforms, ice, low gravity, bounce pads, and switch platforms as individually validated capabilities.
8. Timers and local progress: add level timers, best times, medals, achievements, and local deterministic ghosts with records invalidated or version-scoped when levels change.
9. Advanced authoring tools: add hitbox overlay, mechanic-per-level guidance, terrain-paint approximations, teleport-pad approximation for portal prompts, and assist-mode controls.
10. Deferred social path: design course sharing, friend testing, and public leaderboards only after parent approval, moderation, reporting, and consent requirements are planned.

## Validation Strategy

- Unit-test schema validation, operation validation, mechanic compatibility rules, movement profile normalization, and difficulty preset mapping.
- Run deterministic runtime tests for collision resolution, jump arcs, coyote time, input buffering, moving platforms, disappearing platforms, checkpoints, hazards, collectibles, and goals.
- Add playability tests that generated levels are reachable under their selected movement profile and difficulty preset.
- Add prompt interpretation fixtures based on this category file, covering each age band and representative patterns: simple jump, "like Mario", obby with not-too-hard difficulty, disappearing clouds, gravity flip, wall jump, hitbox request, precision assist, portal-style request, and speedrun timer.
- Add consent tests to verify raw prompt/response text is stored only when ai_logging consent allows it, while structured derived operations remain safe to store.
- Add safety tests for hazard reskinning, IP transformation, and blocked harmful prompts that should produce encrypted safety events and no game mutation.
- Use Playwright coverage for starter prompt to playable draft, Chatty edit to live preview, save/version restore, play mode, checkpoint restart, and best-time display.
- Include age-band usability reviews: 5-7 should understand the first play screen without reading much, 8-10 should successfully request a common mechanic, 11-13 should diagnose an unfair jump, and 14-17 should configure a speedrun or precision variant.
- Track analytics through append-only events to measure first-play success, death clustering, edit retry rates, assist usage, completion rate, and abandoned generation flows without storing unnecessary personal data.
