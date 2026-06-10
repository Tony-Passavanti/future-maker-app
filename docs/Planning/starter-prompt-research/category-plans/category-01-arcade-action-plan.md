# Arcade Action Category Architecture Plan

## Category Name

Arcade Action and Reflex Loops.

This category contains 389 prompts: 84 from ages 5-7, 150 from ages 8-10, 132 from ages 11-13, and 23 from ages 14-17. The common thread is a short-session play loop based on catching, dodging, collecting, clicking, aiming, bouncing, surviving, scoring, lives, timers, simple power-ups, escalating speed, and fast feedback.

## Representative Prompt Patterns

- Catch falling things, avoid bad things: stars in a bucket, eggs but not rocks, tacos but not peppers, popcorn but not burnt popcorn.
- Dodge and survive: birds dodging clouds, rockets dodging asteroids, ships avoiding laser walls, cubes dodging gates, characters avoiding falling objects.
- Collect and grow: fish eating dots, noodle snake eating meatballs, rockets collecting space gems, pancakes stacking higher, stars unlocking powers.
- Simple arcade remixes: Flappy Bird variants, Snake variants, breakout or paddle games, claw machines, clickers, Angry Birds-like slingshots, endless runners.
- Soft shooters and target games: bubbles, snowballs, paint blobs, honey blobs, frosting, cartoon lasers, target throwing.
- Difficulty and scoring: points, hearts, lives, combos, high score, medals, trick score, star ratings, harder every 20 seconds, easy mode.
- Physics and motion toys: gravity, bouncing, magnet push/pull, polarity switching, tipping stacks, swinging or sliding objects, claw wobble.
- Theme-first prompts: moon cheese rockets, pancake flyers, sleepy cats, tiny chefs, delivery drones, neon ships, cyber runners.
- Authoring expectations embedded in play requests: explain controls, show what changed, remember my ideas, undo/redo, save versions, ask questions when confused, make a smaller demo first.
- Boundary-stretching prompts: play with a sibling, grandma on phone, real voice chat, VR on laptop, infinite/new levels forever, "all my favorite games combined but not laggy."

## User Needs By Age Band

Ages 5-7 need the app to turn a tiny theme plus one verb into a playable game immediately. Their prompts are short, concrete, and often whimsical. They expect kind framing, soft conflict, obvious goals, big targets, forgiving timing, simple audio/visual rewards, and no harsh failure state. They also ask for naming, family sharing, saving forever, and contradictions such as making the floor bouncy and not bouncy.

Ages 8-10 are the heaviest arcade cohort and are likely the main target for this category. They provide more mechanics: hearts, checkpoints, timers, power-ups, moving enemies, levels, combos, daily challenges, pause/resume, device compatibility, read-aloud, sound controls, and color comfort. They still need the app to infer missing rules and explain them in kid language.

Ages 11-13 often ask for more formal game-maker behavior. They want high scores, difficulty settings, procedural levels, game feel, controller support, custom scripts like "when player touches coin then score plus one," version history, undo/redo, before/after comparisons, bug fixes, stable character identity, and AI clarification when the idea is too large or incoherent.

Ages 14-17 provide fewer prompts in this category but push complexity. They ask for neon dodge games, delivery drones, polarity switching, physics-rich claw machines, accessibility options, trick controls, challenge lanes, cosmetic rewards, tactical grids, and safe top-down variants of more complex multiplayer/action games. They will notice shallow mechanics and need clear constraints rather than babyish simplification.

## Arcade-First Priority Update

The 2026-06-09 corpus audit confirms that arcade action should be the first
fully fleshed starter-game family. Arcade action is 389 of 1500 prompts, or
25.9 percent, and leads the 5-7, 8-10, and 11-13 age bands.

The implementation priority should be:

1. Catch/avoid hardening. This starts from the existing
   `pixi-catch-avoid-arcade` template and `arcade-catch-avoid-loop`
   capability.
2. Dodge/collect survival. This reuses movement, collision, score, lives,
   hazards, spawners, and difficulty without requiring projectiles or maze AI.
3. Safe soft-shooter waves. This is the best Galaga-like fit, but it needs
   projectile rules, waves, cooldowns, and safe combat framing.
4. Snake/maze/dot collector. This is the Pac-Man-like path, but should wait
   for grid validation and simple hazard routines.
5. Flappy/runner, brick-breaker, and physics/carnival toys. These are valuable
   later slices because they need side-view feel, paddle physics, or more
   specialized motion tuning.

Top-down adventure remains a follow-on family on the same Pixi V1 foundation,
not the first fully fleshed game type.

## Required Product Behaviors

- Convert a vague starter prompt into a playable arcade draft without asking for details unless the request is unsafe, impossible, or internally blocking.
- Preserve the child's theme while mapping it to a small set of supported arcade loop templates.
- Choose an initial game type, control scheme, objective, failure condition, scoring rule, and difficulty curve.
- Generate or select kid-safe art concepts for the player, collectibles, hazards, background, UI icons, and optional effects.
- Provide immediate preview and play mode with the ability to return to editing.
- Explain what was created and what changed after each Chatty edit in simple terms.
- Support small iterative edits such as "make it slower," "add 3 lives," "make level two harder," "change the hero to a pancake," or "add checkpoints."
- Ask a clarification question only when the prompt cannot be safely reduced to one playable behavior.
- Offer a scoped alternative for requests outside the current engine, such as real-time multiplayer, voice chat, 3D, VR, infinite worlds, or arbitrary code.
- Preserve existing game identity across edits so a small change does not replace the whole game.
- Save versions and support recovery from unwanted AI changes.

## Required System Capabilities

- A bounded arcade template catalog covering catch/avoid, dodge survival, endless runner, flappy flight, snake growth, breakout/paddle, top-down shooter, simple slingshot, tap/clicker, and stack/balance loops.
- A validated game document schema with explicit entities, controls, rules, scoring, lives, timers, levels, difficulty curves, spawn patterns, collision groups, win/loss states, effects, and accessibility settings.
- A structured operation layer for Chatty that can create arcade games and patch existing games through domain operations, not generated app code.
- Prompt interpretation that extracts theme, player, hazards, collectibles, verbs, game references, tone, desired difficulty, platform/device needs, and safety constraints.
- Asset generation with approve/retry before applying images, plus fallback generated shapes or curated assets when image generation fails.
- Event logging for prompt interpretation, structured edits, asset approvals, play starts/ends, safety blocks, and version saves under pseudonymized child identity.
- Consent-aware storage of raw prompt and response text, with prompt/response text omitted when AI logging consent is absent.
- Encrypted safety-event capture for blocked or concerning prompt content.
- Deterministic validation and normalization for every generated or edited game document.

## Game-Authoring Model Implications

Arcade action should be represented as configurable mechanics, not bespoke code. The authoring model needs first-class concepts for loops, entities, collisions, scoring, spawning, progression, feedback, and constraints.

Recommended document additions or capabilities:

- `gameTemplate`: one of `catcher`, `dodgeSurvival`, `flappy`, `snake`, `breakout`, `topDownShooter`, `runner`, `slingshot`, `stacker`, or `tapTarget`.
- `entities`: player, collectibles, hazards, projectiles, targets, obstacles, helpers, and decorative actors.
- `rules`: collision outcomes, score deltas, life loss, combo windows, power-up effects, timers, level completion, and retry behavior.
- `spawners`: rate, pattern, lane, randomness, maximum active objects, difficulty scaling, and theme-specific object selection.
- `controls`: keyboard, touch, pointer, gamepad-ready intent, simple remapping metadata, and accessibility variants.
- `levels`: named levels or rounds with difficulty budgets instead of arbitrary world scripts.
- `feedback`: sounds, particles, text callouts, screen shake limits, reduced-motion mode, color contrast flags, and success/failure copy.
- `authoringMemory`: stable names, selected theme, locked character identity, rejected ideas, and child-preferred difficulty.

The schema should favor reusable verbs such as `move`, `jump`, `collect`, `avoid`, `shootSoftProjectile`, `bounce`, `split`, `grow`, `pull`, `push`, `switchPolarity`, and `spawnWave`. More advanced verbs can be introduced as optional engine capabilities with capability flags.

## AI Prompt Interpretation Requirements

- Normalize misspellings, short kid phrasing, and game-reference shorthand into supported templates without copying protected characters or brands.
- Separate theme from mechanic. "Flappy Bird but a pancake" becomes a flappy-style timing loop with original pancake/fork art, not a clone.
- Detect the primary loop when prompts contain several genres. For this category, choose the shortest playable reflex loop unless a higher-impact architecture need is explicit.
- Infer safe defaults: three hearts, gentle retry, visible controls, low initial speed, capped difficulty, and non-graphic conflict.
- Preserve softening language such as "nice bees," "not too scary," "no mean stuff," and "no permanent death."
- Identify scope overflow and respond with a constrained playable draft: "I can start with one arcade level now, then add more worlds later."
- Turn contradictions into choices or defaults. If a prompt asks for both bouncy and not bouncy, create separate floor zones or ask one short question.
- Return structured operations with a user-facing explanation of the change.
- Track references to existing document entities, such as "level two," "Zig," "my hero," and "the bad guy."
- Route multiplayer, voice chat, online sharing, VR, 3D conversion, and unrestricted scripting to constrained alternatives or deferred capability responses.

## Game Runtime/Editor Requirements

- Runtime must support fast 2D action at stable frame rates on laptop, tablet, and phone-sized screens.
- Input handling should cover keyboard, touch/pointer, and a future gamepad abstraction without requiring per-template rewrites.
- Collision should support simple shapes first: rectangles, circles, sensor zones, and collision groups.
- Spawners and difficulty curves should be deterministic enough for replay/debugging but varied enough for kid-visible freshness.
- The editor should keep preview and editable controls side by side where space allows, with full-screen play available.
- Play mode should expose pause, retry, level restart, and return-to-editor controls.
- The editor needs compact controls for lives, score rule, speed, spawn rate, hazard count, player art, background, sounds, and difficulty.
- Changes from Chatty should apply as patches with visible before/after summaries and undo.
- Generated image previews should remain gated by approve/retry before they affect the document.
- Accessibility options should include easy mode, reduced motion, sound off, readable colors, read-aloud for instructions, larger hitboxes, and slower timing.

## Data Model Implications

- Store the arcade game as a versioned validated game document, with each accepted Chatty edit producing a new version.
- Keep the canonical playable state in the game document, not in unstructured prompt text.
- Track template type, engine capability version, document schema version, and validation status for migration safety.
- Store generated asset metadata separately from document references: prompt hash or consent-filtered prompt text, preview object, accepted public asset, rejection state, and cleanup status.
- Persist authoring session events append-only: prompt submitted, interpretation result, operations proposed, operations applied, validation errors, asset accepted/rejected, play started, play ended, save/version created, safety block.
- Retain raw prompt and response text only when parent consent allows AI logging; otherwise store structured, non-identifying operation metadata.
- Support project-level preferences such as reduced motion, sound off, chosen difficulty, and stable character names.
- Add playtest telemetry fields that are useful without identifying the child: deaths by level, average survival time, retries, completion, and abandoned starts.

## Safety/Privacy/Consent Considerations

- Maintain parent-only auth and child-profile pseudonymization throughout prompt interpretation, asset generation, play logging, and saved versions.
- Treat raw child prompt text as consent-gated data. When AI logging consent is off, preserve enough structured metadata for product quality without storing the raw text.
- Encrypt safety-trigger content at rest, including concerning combat, self-harm, bullying, sexual, personal-data, or chat-related prompts.
- Keep arcade combat non-graphic and cartoon-safe by default: bubbles, paint, snowballs, shields, tagging, rescue, or avoidance.
- Avoid reproducing branded games or protected characters directly. Convert "like Roblox," "like Sonic," or "like Fortnite" into original mechanics and themes.
- Do not enable real-time chat, voice chat, free-text multiplayer messages, public sharing, or trading from arcade prompts without separate consent, moderation, and parent controls.
- For "play with my sister" or "grandma can play," default to local co-play, parent-approved sharing, or private family preview, not public online play.
- Reject or constrain prompts that ask for scary, violent, or socially harmful behavior, while preserving a safe alternative when possible.
- Ensure generated images and names pass age-appropriate moderation before preview and again before acceptance.

## UX Requirements

- Start with a playable draft, not a blank editor or a long questionnaire.
- Show the child a short "I made..." summary with the game goal, controls, and how to win or retry.
- Use kid-readable controls: icon buttons, sliders, toggles, and simple labels for speed, lives, difficulty, sounds, colors, and player.
- Provide one-click "make easier," "make harder," "change character," "add level," "change art," "undo," and "play" actions.
- Let younger children succeed quickly with generous hitboxes, slower starts, and positive retry copy.
- Give older children more precise controls for difficulty, rules, keybind intent, physics knobs, and level-specific edits.
- Keep the visible editor bounded so children do not see unsupported code or schema details.
- Use scoped suggestions when prompts are vague: three starter options such as "catch stars," "dodge asteroids," or "collect gems."
- Show safe constraint messages plainly: "I cannot make voice chat here, but I can add preset stickers or local two-player controls."
- Make persistence visible through saved status, version history, and "restore previous version."

## Technical Risks

- Scope creep from arcade prompts into platformer, puzzle, management, multiplayer, or sandbox features can blur template boundaries.
- Unbounded AI edits can corrupt documents or replace a child's existing game identity unless operations are validated, atomic, and reversible.
- Physics-heavy requests can become inconsistent across devices if the engine lacks deterministic constraints.
- Difficulty scaling can become unfair quickly for younger children unless spawn rates, speed, and hitboxes are capped by age-appropriate defaults.
- Asset generation may create visual mismatch, unsafe imagery, or inconsistent sprite sizes unless approved assets are normalized before use.
- Touch controls and keyboard controls may produce different game feel unless designed together.
- High-frequency play telemetry can over-collect child data unless events are intentionally minimal and pseudonymized.
- Brand-reference prompts can create IP risk if the interpreter follows names too literally.
- Accessibility requests can be bolted on too late; they need document-level settings from the beginning.
- Real-time online requests are tempting but materially change moderation, consent, storage, and safety architecture.

## Proposed Implementation Slices

1. Catch/avoid prompt coverage: broaden fixtures and interpretation for falling collectibles and hazards beyond the current narrow examples.
2. Catch/avoid UX hardening: polish score, lives, retry, touch/keyboard feel, difficulty defaults, child-facing summaries, and play telemetry.
3. Arcade create operation hardening: ensure Chatty creates arcade documents through structured operations with safe defaults and concise explanation.
4. Arcade patch operations: support small edits for speed, lives, player theme, collectibles, hazards, score rule, and level difficulty without replacing the game.
5. Dodge/collect survival template: add moving hazards, optional rewards, survival goals, and bounded difficulty scaling.
6. Runtime input and collision foundation: keep reusable keyboard/touch input, collision groups, pause/retry, deterministic spawners, and simple motion shared across arcade kits.
7. Asset pipeline integration: generate player, collectible, hazard, and background image previews with approve/retry and document-safe asset normalization.
8. Difficulty and accessibility controls: add easy mode, reduced motion, sound toggle, readable color choices, large hitbox option, and instruction read-aloud hooks.
9. Safe soft-shooter waves: add non-graphic projectiles, waves, cooldowns, hit outcomes, and safe encounter framing for Galaga-like requests.
10. Snake/maze/dot collector: add grid or maze validation, pickups, simple patrol hazards, and clear fallback language for full Pac-Man-like requests.
11. Additional arcade templates: add flappy/runner, brick-breaker, tap target, stacker, slingshot, and physics toys as separate small slices.
12. Scope constraint responses: add safe fallback handling for multiplayer, voice chat, VR, 3D, infinite generation, and brand-clone requests.
13. Playtest telemetry: log minimal pseudonymized play outcomes tied to sessions so difficulty and completion can be evaluated without raw text.
14. Parent-approved sharing preview: only after the core arcade loop is stable, add a constrained private share path if aligned with broader product plans.

## Validation Strategy

- Use fixture prompts from this category across all four age bands to validate prompt interpretation into bounded arcade document operations.
- Unit-test pure schema validators, operation reducers, difficulty budget calculators, collision outcome reducers, and prompt classification helpers.
- Integration-test versioned game document writes, consent-gated AI logging, append-only event records, and encrypted safety-event writes.
- Playwright-test the golden path: child creates an arcade game from a vague prompt, plays it, asks Chatty to make one safe edit, reviews the change summary, saves, and restores a prior version.
- Device-test keyboard, touch, small phone viewport, tablet viewport, and laptop viewport for at least the catch/avoid and dodge survival loops.
- Run safety fixtures for scary, violent, branded, voice-chat, public-sharing, and impossible requests to verify constrained alternatives and safety logging.
- Validate generated assets through approve/retry, rejection cleanup, accepted-asset persistence, and visual fit in the runtime.
- Track playtest metrics for fairness: time to first success, retry count, deaths caused by unclear rules, completion rate, and whether children use "make easier."
- Review age-band outcomes separately so improvements for older children do not make the default experience too hard for ages 5-10.
- Treat this plan as documentation-only research output; future implementation slices should follow the repository TDD workflow before code changes.
