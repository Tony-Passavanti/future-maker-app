# Racing Sports Category Architecture Plan

## Category Name

Racing, Driving, and Sports

Category slug: `racing-sports`

Source category count: 140 prompts

Age-band distribution:

- Ages 5-7: 34 prompts
- Ages 8-10: 44 prompts
- Ages 11-13: 35 prompts
- Ages 14-17: 27 prompts

This category covers vehicle races, creature races, movement sports, ball sports, trick scoring, delivery races, track switching, course editors, timed challenges, tournaments, and fair-rule competitive games.

## Representative Prompt Patterns

- Simple fast-vehicle fantasy: rainbow cars, tiny monster trucks, rockets, trains, scooters, submarines, sleds, flying cars, and vehicles that transform into boats.
- Whimsical sports substitutions: soccer with cupcake or beach balls, baseball with stars, tennis with marshmallow balls, volleyball with crabs, and animal football to cookie goals.
- Race-course structure: finish lines, lap counters, checkpoints, tunnels, ramps, rings, boost pads, shortcuts, hazards, weather, changing tracks, and moving finish lines.
- Physics-first movement: waves pushing boats, planets pulling rockets, low-gravity volleyball, mud and tires, wobbling bridges, realistic-ish golf, wall and ceiling driving, surfing waves, and drone camera movement.
- Trick and score attack play: skateboards, bikes, scooters, ramps, combos, flips, rails, manuals, route shortcuts, and clean tricks refilling boost.
- Sports rules and scoring: penalty kicks, goalie timing, bracket tournaments, season mode, stamina, lanes, play calling, team bots, power shots, catches, and "out" states without injury.
- Customization and progression: paint, decals, funny horns, garage upgrades, wheels, engines, ships, jetpacks, bats, swimsuits, sponsors, reputation, tips, and unlockable gear.
- AI-edit expectations: prompts like "make it more like a race" imply that Chatty should recognize genre shifts and apply bounded rule changes to an existing game document.
- Multiplayer-adjacent expectations: cousin racing, ghost replay, rival bots, teams, brackets, and shared course ideas imply social competition, but online co-play should be constrained or deferred unless handled by the multiplayer and persistence architecture.
- Overambitious mashups: race plus quests, friends, bosses, personality systems, season mode, course editors, physics realism, and replay cameras in a single starter prompt.

## User Needs By Age Band

- Ages 5-7 need instant recognition and delight. Their prompts are short, concrete, and theme-heavy: "rainbow car," "unicorn race," "soccer cupcake," "blue one wins." They need the app to produce a playable toy with one clear control, one goal, visible rewards, forgiving collisions, and highly literal art.
- Ages 5-7 often specify the desired winner or outcome. The product should translate this into a gentle setup, such as "race as the blue dinosaur" or "try to win a medal," rather than hard-coding unfair success.
- Ages 8-10 begin asking for real game structure: lap counters, finish flags, boost pads, shortcuts, coins, unlocks, teams, tournaments, garages, and simple simulators. They need presets that turn a fun idea into a complete loop without asking them to design every rule.
- Ages 8-10 also ask for familiar genre patterns, such as kart powerups and trick combos. The app should copy the broad mechanic shape, not protected branding, exact characters, or distinctive assets.
- Ages 11-13 ask for multi-system games: drifting, powerups, upgrades, waves, stamina, park design, season mode, team management, and "change the rules" edits. They need the editor to expose more parameters while still keeping the document bounded and validated.
- Ages 11-13 also use more precise mechanical language. The app should preserve intent in the generated design summary, including track surfaces, vehicle stats, scoring rules, and hazards.
- Ages 14-17 expect craft and polish: ghost replays, career saves, closed-track street racing, rival bots, teammate AI, route planning, course editors, weather, damage represented safely, sponsors, strategy, and physics that "actually work." They need honest scoping, advanced controls, and graceful fallback when the first version cannot support a requested simulation.

## Required Product Behaviors

- Convert a vague racing or sports prompt into a small playable prototype with a named mode, objective, controls, win condition, lose or retry condition, and visible score or timer.
- Choose one safe default format when the prompt is broad: time trial, checkpoint race, lap race, trick score attack, target-shot challenge, goalie challenge, simple team sport, or obstacle course.
- Preserve whimsical themes while mapping them to supported mechanics. A "rocket shopping cart race" can be a wheeled vehicle with boost and slippery aisles; it does not require real 3D vehicle physics.
- Summarize the interpreted design in kid-readable language before or after generation, especially when the app narrows a request.
- Treat branded references as genre inspiration. Generate original names, art direction, rules, and characters.
- Offer age-appropriate clarification only when a prompt cannot be safely or coherently reduced. For example: "Do you want a race to the finish or a trick score game?"
- Default social competition to local single-player substitutes: bot opponents, ghost replays, split course comparisons, or asynchronous scores inside the child's private project context.
- Support safe substitutions for risky prompts. Street racing becomes closed tracks with cones, signal mistakes are cartoon slowdowns, crashes become spinouts or wobble states, and dodgeball uses "out" rules with foam balls.
- Maintain the existing approve/retry gate for generated vehicle, character, court, field, board, or track art before assets are applied.
- Log prompt interpretation and edits through consent-aware AI interaction events, preserving pseudonymization and append-only session/event history.

## Required System Capabilities

- A racing/sports intent classifier that distinguishes between lap race, checkpoint race, trick challenge, ball sport, target sport, team sport, delivery route, obstacle race, vehicle customizer, and course editor requests.
- A bounded operation set for Chatty, such as `setMode`, `createTrack`, `addCheckpoint`, `setLapCount`, `setTimer`, `configureVehicle`, `addOpponentBots`, `addBoostPad`, `addObstacle`, `configureScoring`, `configureSportsGoal`, `addPowerup`, `configurePhysicsPreset`, `setTournament`, and `addCustomizationOption`.
- A validated game document schema that can represent top-down courses, checkpoints, lanes, sports zones, goals, ball objects, vehicles, player avatars, bot racers, scoring rules, timers, unlockable cosmetics, and lightweight progression.
- Preset libraries for common rule packs: kart race, hoverboard race, boat race, flying ring race, marble race, downhill race, skate trick attack, mini golf, penalty shootout, basketball trick shots, dodgeball, swimming lanes, and delivery race.
- Physics presets rather than arbitrary physics code: arcade car, hover, boat, flying, rolling ball, skate, swim, low gravity, slippery mud, bounce pad, wind/fan, portal, and wave push.
- Bot behavior primitives for racers, goalies, teammate bots, rival bots, and moving obstacles.
- Track and field generation helpers that produce bounded layouts from semantic inputs: closed loop, point-to-point, lane race, ring course, obstacle arena, court, field, golf hole, skate park, and delivery map.
- Difficulty and fairness controls: rubber-banding limits, spawn spacing, collision forgiveness, checkpoint validation, off-track recovery, stamina caps, cooldowns, and deterministic scoring.
- Replay-adjacent capability staged in levels: first support best-time ghosts from recorded positions; defer full replay camera and shareable replay publishing.

## Game-Authoring Model Implications

- The current Pixi JSON top-down game document path should expand toward reusable game modes, not one-off generated code.
- Racing and sports should be modeled as declarative rule packs attached to a common scene graph. The same map can support a race, trick score, or ball challenge by changing mode rules and object roles.
- The authoring model needs a first-class `mode` concept. A starter prompt should select a mode such as `checkpoint_race`, `lap_race`, `trick_score`, `target_shot`, `team_goal`, `delivery_route`, or `course_builder`.
- Game objects need roles, not just sprites. Examples: `player_vehicle`, `opponent`, `checkpoint`, `finish_line`, `boost_pad`, `hazard`, `goal`, `ball`, `lane`, `ramp`, `rail`, `portal`, `shop`, and `customization_station`.
- Movement should use parameterized controller profiles. A hoverboard, boat, car, dragon, and shopping cart can share a top-down movement interface with different acceleration, turn rate, drift, drag, collision response, and boost settings.
- Sports prompts need rule objects for scoring, possession, shot timing, target zones, out-of-bounds behavior, timer periods, and tournament progression.
- Progression should be declarative and small: coins unlock cosmetics or stat presets, trophies mark completion, and upgrades are capped to prevent impossible physics.
- The system should keep starter games editable. Track pieces, goals, vehicles, balls, boost pads, and scoring rules should appear as structured editor controls and Chatty-editable fields.

## AI Prompt Interpretation Requirements

- Parse child language, misspellings, and incomplete requests into an intent frame with theme, mode, playable avatar or vehicle, environment, objective, hazards, rewards, and requested complexity.
- Detect age-band-relevant ambiguity. Younger prompts should be completed with simple defaults; older prompts can receive a short scoping response when they ask for several advanced systems at once.
- Identify safety-sensitive sports and driving terms. The interpreter should prefer closed courses, cartoon contact, no injury framing, no realistic reckless driving, and no real-world unsafe instructions.
- Convert "like X" references into generic mechanics. For example, kart powerups, creative obstacle arenas, team car soccer, or elimination obstacle races should become original rule packs and assets.
- Split overambitious prompts into a minimum viable starter plus future suggestions. Example: "ship stats, upgrades, sponsors, and seasons" starts as a race with three ship stats and a local trophy ladder.
- Generate bounded operations against the validated game document. The AI must not emit arbitrary JavaScript, app code, database writes, or unbounded physics formulas.
- Return a confidence and fallback reason when a request cannot be represented. The UI can then say what was created and what was simplified.
- Maintain an interpretation audit trail in consent-aware AI logs, with raw text stored only when consent allows and safety triggers encrypted according to existing policy.

## Game Runtime/Editor Requirements

- Runtime should support top-down movement with collision, off-track detection, checkpoints, laps, timers, finish states, collectible rewards, boost pads, hazards, and simple bot opponents.
- Runtime should support sports objects with ball or puck physics, goals or target zones, scoreboards, shot timing, goalie or teammate bots, out-of-bounds reset, and period or round timers.
- Trick runtime should detect air time, ramp contact, rail zones, landing quality, combo windows, and score multipliers without needing a fully realistic physics engine.
- Course elements should be reusable Pixi entities with clear editor handles: track segments, road boundaries, ramps, rails, checkpoints, goals, balls, obstacles, boost pads, portals, fans, mud, waves, and lanes.
- Editor should provide mode-specific panels. A lap race panel exposes laps, checkpoints, boost, opponents, and track style; a penalty shootout panel exposes shot controls, goalie behavior, and tournament rounds.
- Editor should offer quick preview and playtest loops. Racing prompts depend on feel, so changing speed, turn rate, drift, boost, or gravity should be testable immediately.
- Generated assets should be previewed before applying: vehicles, boards, balls, courts, tracks, trophies, decals, and sports outfits.
- The editor needs safe reset controls because physics-heavy edits can make a course unwinnable. Provide "fix track," "move checkpoint," "make easier," and "restore last playable version" operations.
- Advanced requests like weather, tire feel, damage, camera replay, and course editors should be represented as progressive capability flags. The MVP can expose simple visual weather and handling presets before simulation-grade systems.

## Data Model Implications

- Extend versioned game documents with racing/sports mode data while preserving existing append-only version history.
- Add schema concepts for `gameMode`, `rules`, `controllers`, `physicsPreset`, `course`, `sportsField`, `scoreModel`, `progression`, and `botProfiles`.
- Store generated assets as referenced asset records or URLs with provenance, approval state, prompt metadata where consent allows, and the game document version that first used them.
- Track playtest metrics in append-only events: race started, race finished, checkpoint crossed, retry, best time, score achieved, editor applied operation, and asset accepted or rejected.
- Store best times and local progression carefully. For child privacy, leaderboards should be private to the child profile unless a later sharing feature has explicit parent consent and moderation.
- Keep raw prompt text nullable and consent-gated in `ai_interactions`. Store derived structured operations and safety classifications in a way that remains useful without raw text.
- Preserve pseudonymized ownership through child profile and project records. Do not introduce kid login or public identity requirements for racing competition features.
- Support rollback by linking every Chatty edit to a game document version and session event.

## Safety/Privacy/Consent Considerations

- Parent-only auth, child profiles, pseudonymization, append-only consent records, consent-gated raw AI logs, and encrypted safety events remain non-negotiable boundaries.
- Racing should avoid normalizing unsafe real-world driving. The product should default to closed tracks, toy vehicles, cartoon courses, cones, and fantasy settings.
- Collision and contact sports should be framed as safe, non-injurious play. Prompts that mention crashes, damage, dodgeball, derby, or football should become spinouts, out states, funny wobble parts, repair stops, or foam-ball rules.
- Multiplayer requests should not create open chat, public matchmaking, public leaderboards, friend discovery, or direct messaging in this category plan. Use bots, private ghost runs, and local project state until the dedicated sharing architecture exists.
- User-generated text for names, decals, team names, and course labels should pass safety filters and moderation appropriate for child users.
- Image generation for vehicles, teams, mascots, boards, trophies, and sports outfits must keep the existing approve/retry path and avoid applying rejected assets.
- Prompts that request real people, brands, or unsafe stunts should be transformed into original, safe equivalents or rejected with a kid-readable explanation.
- Telemetry should support safety review without weakening COPPA boundaries: derived labels and event counts are acceptable; raw child text depends on active consent.

## UX Requirements

- The starter flow should show a generated "game card" with mode, goal, controls, and first playable action in plain language.
- Younger users need big, obvious actions: Play, Make Faster, Change Color, Add Ramp, Add Trophy, Try Again.
- Core editor affordances should be mode-aware. Racing users expect track, vehicle, boost, obstacles, opponents, and laps; sports users expect ball, goal, teams, timer, and scoring.
- Use visual handles and presets before numeric controls. Older users can reveal advanced sliders for speed, drift, gravity, stamina, tire grip, wave strength, or goalie difficulty.
- Chatty should offer constrained suggestions after generation: "add boost pads," "make it easier," "add a rival bot," "change to trick mode," "make a new track."
- The app should be honest about deferred capability. Instead of silently failing on "online race with cousin," respond with a bot race or ghost race and note that live online play is not available in this version.
- Track and court editing should include validation feedback: disconnected path, missing finish line, unreachable checkpoint, blocked goal, no spawn point, or too many hazards.
- Playtest feedback should be surfaced as creative help, not errors: "The finish line is blocked. I can move it after the tunnel."
- Save and version UI should make recovery clear after experimental physics edits.

## Technical Risks

- Physics scope can expand quickly. Full realistic vehicle, ball, wave, surf, tire, wall, and camera simulation is too broad for early slices.
- Generic top-down movement may not satisfy older users who ask for realistic handling unless the product sets expectations and provides well-tuned arcade presets.
- Course generation can create unwinnable or unfair tracks without validation for path connectivity, checkpoint order, spawn safety, and bot navigation.
- Sports rules are diverse. Soccer, basketball, baseball, tennis, volleyball, golf, swimming, football, and dodgeball should not each become a bespoke engine in the first pass.
- Bot opponents and teammate AI can feel unfair or broken if they ignore the same rules as the player.
- Trick scoring is hard to explain if the runtime cannot reliably detect ramp entry, air time, combo continuation, and landing.
- Brackets, seasons, sponsors, career saves, and upgrades introduce persistence and progression complexity that can distract from starter-game creation.
- Branded inspiration prompts create IP and expectation risks if the system mirrors recognizable characters, names, or exact mechanics too closely.
- Multiplayer-adjacent requests may pressure the app toward unsafe social features before parent consent, moderation, and abuse controls are ready.
- Generated assets can mismatch gameplay constraints, such as a wide vehicle sprite that collides poorly or a track image that is not represented in collision geometry.

## Proposed Implementation Slices

- Slice 1: Racing/sports document schema spike. Define declarative mode, rules, course, controller, scoring, and object-role schema extensions for the existing validated game document path. Validate with fixtures from this category.
- Slice 2: Prompt interpreter fixtures for racing/sports. Add test prompts across age bands and map them to bounded operations without touching runtime behavior.
- Slice 3: Top-down checkpoint race MVP. Support player vehicle movement, checkpoints, finish line, timer, simple obstacles, and one safe track preset.
- Slice 4: Chatty racing edits. Let Chatty apply structured edits for speed, vehicle theme, track style, checkpoint count, boost pads, hazards, and lap count.
- Slice 5: Race editor controls. Add mode-specific controls for course layout, vehicle handling preset, laps, timer, boost, and difficulty, with live preview.
- Slice 6: Bot and ghost substitutes. Add simple rival bots first, then best-time ghost replay if recorded-position storage proves manageable.
- Slice 7: Sports challenge MVP. Add one ball-and-goal rule pack such as penalty shots or mini golf, using shared scoring, target zones, and reset behavior.
- Slice 8: Trick score MVP. Add ramp and rail zones, combo scoring, landing forgiveness, and score attack objectives for skate, bike, scooter, and board prompts.
- Slice 9: Customization and progression. Add garage-style cosmetic choices, capped stat presets, trophies, and local unlocks tied to private child profile state.
- Slice 10: Course validation and repair operations. Add connectivity checks, blocked-goal detection, checkpoint ordering, spawn safety, and Chatty "fix my track" operations.
- Slice 11: Advanced constraints. Gate weather, seasons, tournament brackets, sponsors, career mode, damage, and course editors behind explicit roadmap decisions.

## Validation Strategy

- Build a representative prompt fixture set from this category, preserving age-band metadata and including simple, vague, branded-reference, sports, trick, physics, customization, and overambitious prompts.
- For prompt interpretation, use Zone 1 tests against pure parsing and operation-planning helpers. Assert selected mode, safe fallback, generated bounded operations, and no arbitrary code output.
- For schema validation, use unit tests with valid and invalid racing/sports documents. Include unreachable checkpoints, missing goals, impossible lap setups, invalid stat ranges, and unsupported physics presets.
- For persistence and event logging, use Zone 2 integration tests only when implementation touches Supabase writes, versioning, consent-gated AI logs, sessions, or append-only events.
- For editor and runtime behavior, use Playwright golden paths: create a race from a prompt, play through checkpoints, change speed with Chatty, accept a generated vehicle asset, save, reload, and verify the game still plays.
- Add runtime simulation tests for deterministic rules where feasible: checkpoint order, lap completion, score calculation, timer behavior, trick combo windows, goal scoring, and reset behavior.
- Add safety tests for unsafe or public-social prompts: street racing becomes closed track, crash language becomes cartoon spinout, injury language is rejected or softened, and cousin/live-online requests do not create public multiplayer.
- Add age-band review passes with sample users or adult reviewers using the generated prompts. Measure whether the generated starter game matches the child's likely intent and whether the app explains simplifications clearly.
- Track product quality metrics through existing append-only events: generated mode, first play completion, retries, Chatty edits, save rate, asset accept/retry rate, and places where users ask for unsupported multiplayer or physics features.
