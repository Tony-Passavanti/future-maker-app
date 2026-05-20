# Combat Bosses Category Architecture Plan

## Category Name

Combat, Bosses, and Ability Arenas

Source category: `combat-bosses`

Prompt count: 104 total, distributed as 5-7: 10, 8-10: 35, 11-13: 43, 14-17: 16.

This category covers prompts where enemies, bosses, attacks, defenses, arenas, tower defense, ability loadouts, cooldowns, health, knockback, loot, or encounter patterns are the central game-making request. The architecture should interpret these prompts as safe, cartoon, rules-based interactions inside a bounded game document, not as requests for arbitrary violence or code generation.

## Representative Prompt Patterns

- Soft combat from young users: bubbles, pillows, snowballs, feathers, toy swords, sparkle shields, socks that run away, friendly bosses, and monsters becoming friends.
- Boss structures: "boss at the end", boss rush, three phases, telegraphed attacks, changing color before attacks, cutscenes before bosses, and skip replayed intros.
- Ability play: shields, dash, glide, jump upgrades, spells, cooldowns, mana, stamina, knockback, overheating, low gravity, randomizer modes, and upgrade trees.
- Enemy behavior: patrols, fast/slow/jumping enemies, jump-jump-pause patterns, smarter enemies, sound-sensitive enemies, enemy paths drawn on the map, and traps.
- Arena and defense formats: robot ring push-out, wizard duels, tower defense, lane defense, capture the flag with bots, auto-battler placement, platform fighter, and short match objectives.
- Reward loops: coins, hats, magic items, character upgrades, free unlocks, enemy encyclopedia entries, repair between rounds, and balance concerns such as "not too much loot".
- Boundary-testing requests: "battle royale", "fighting game", "soulslike", "ranked", "battle pass", "weekly bosses", team battle arena, and co-op boss fight.
- Mixed or vague prompts: school locker organizer with boss fights, frogs and portals with a secret boss, monster daycare, monster makeover, typing magic shields, and dentist game for monsters.

## User Needs By Age Band

5-7 users need the app to translate playful conflict into harmless action. Their prompts are short, concrete, and emotionally framed: make the boss funny, not scary, and let them jump, bonk, tickle, sparkle, or hug. They need immediate playable results, large readable controls, very few parameters, and friendly defaults that avoid fear, gore, realistic weapons, or failure-heavy loops.

8-10 users start asking for named mechanics while still using whimsical language. They want boss phases, scores, enemy types, safe battle royale patterns, defenses, level-ups, powers, and explanations of what to do. They need a prompt interpreter that can infer a simple template, generate understandable rules, and show clear "how to win" guidance inside the editor and playtest.

11-13 users request more complete combat systems. They mention cooldowns, classes, shields, boss pattern learning, loot, upgrade trees, randomizers, animations, map paths, enemy intelligence, balance, cutscenes, and kid-friendly versions of familiar genres. They need structured editing tools for rules, encounters, enemy behaviors, and progression, plus constraints that keep scope feasible.

14-17 users are more genre-literate and implementation-aware. They ask for stamina, telegraphs, bot opponents, map editors, team objectives, auto-battlers, capture the flag, simple combos, lane defense, and dungeon balance. They need more control surfaces, predictable game-document semantics, test-and-tune loops, and explicit product constraints around online play, ranked modes, and live updates.

## Required Product Behaviors

- Convert violent or combat-coded prompts into safe cartoon interaction verbs such as stun, tag, push, shield, dodge, deflect, rescue, befriend, transform, or collect.
- Create a playable first result from incomplete prompts by selecting a bounded template: boss platformer, arena tag, projectile dodge, tower/lane defense, duel, auto-battler, or dungeon encounter.
- Ask targeted follow-up questions only when the missing choice blocks generation, such as "boss fight or arena match", while otherwise applying defaults.
- Generate enemy and boss behaviors as structured patterns with readable names, telegraphs, cooldowns, safe effects, and difficulty tiers.
- Support age-appropriate defaults: softer language and fewer failure states for younger children, deeper tuning and rule editing for older children.
- Prevent application of disallowed content by filtering before AI calls where possible and validating AI output before it mutates the game document.
- Keep every generated result editable through visible controls, not only through chat.
- Provide a playtest loop where kids can immediately try the encounter, see why they won or lost, and ask Chatty for bounded changes.
- Preserve the approve/retry pattern for generated enemy, boss, weapon, and effect art before assets are applied.
- Defer or constrain real multiplayer, ranked ladders, public sharing, weekly live events, and user-to-user combat until consent, moderation, persistence, and safety systems are ready.

## Required System Capabilities

- A combat-safe rules vocabulary that separates child-facing words from internal mechanics. For example, "laser tag" can map to `projectile_tag`, "sword" can map to `foam_melee_arc`, and "defeat" can map to `stun_or_befriend`.
- Validated game-document schemas for actors, enemies, bosses, arenas, projectiles, hazards, defenses, pickups, upgrades, waves, encounters, and win/loss conditions.
- A template library with bounded mechanics for:
  - One-screen arena dodge/tag.
  - Side-scrolling boss platformer.
  - Top-down spell duel.
  - Lane or tower defense.
  - Push-out ring arena.
  - Simple auto-battler.
  - Dungeon room with enemy patrols and rewards.
- Difficulty and balance helpers that can derive health, cooldowns, projectile speed, enemy count, wave size, reward quantity, and checkpoint placement from an age band and requested complexity.
- Safety moderation that detects realistic weapons, gore, severe harm, hate, self-harm, sexual content, bullying, and unsafe online requests, then rewrites, blocks, or asks for a safer version.
- Chatty structured edits that emit only domain operations against the game document, such as `addEnemyType`, `setBossPhase`, `setAttackPattern`, `setArenaRule`, `addShieldPower`, `tuneCooldown`, or `replaceWeaponWithSafeVariant`.
- Runtime support for deterministic simulation, collision categories, cooldown timers, simple state machines, wave schedulers, and boss phase transitions.
- Editor panels for encounter setup, enemy library, boss phases, abilities, rewards, and difficulty.
- Telemetry hooks through append-only events and sessions, respecting consent-gated AI logging and encrypted safety trigger storage.

## Game-Authoring Model Implications

Combat should be modeled as configurable interaction systems rather than freeform scripts. The game document needs a first-class encounter model that can be shared across platformer and top-down runtimes where possible.

Recommended core entities:

- `actor`: player, enemy, boss, helper, tower, projectile, pickup, or objective.
- `ability`: safe interaction action with cooldown, range, target type, effect, visual, sound, and optional resource cost.
- `effect`: bounded result such as knockback, stun, shield, slow, bounce, heal, score, transform, befriend, or collect.
- `enemy_type`: movement pattern, contact behavior, awareness rule, health/stun meter, drops, and safe visual style.
- `boss`: phase list, phase transition conditions, attack patterns, telegraphs, weak points, rewards, intro text, and retry settings.
- `encounter`: spawn rules, wave rules, arena bounds, hazards, objectives, win/loss rules, checkpoints, and recommended difficulty.
- `upgrade`: player-facing choice that mutates an ability or stat within caps.
- `reward`: coins, hats, encyclopedia entries, cosmetic unlocks, or next-level access.

The authoring model should support progressive disclosure. Younger users should see "make it easier", "make the boss silly", and "add sparkle shield". Older users should be able to open advanced controls for phase timing, path drawing, spawn counts, cooldowns, stamina, mana, and reward tuning.

## AI Prompt Interpretation Requirements

- Classify combat intent separately from unsafe violence. A prompt can be combat-themed but still acceptable if it maps to cartoon, non-graphic, consent-safe mechanics.
- Extract genre template, player fantasy, safe action verbs, enemies, boss count, phases, abilities, objective, tone, art style, difficulty, and requested constraints.
- Normalize familiar genre references into supported local templates without copying protected characters, exact game names, or trademarked assets into generated content.
- Convert realistic or risky terms to safe alternatives when the surrounding prompt is otherwise age-appropriate, then explain the substitution briefly.
- Refuse or redirect prompts that request graphic injury, real weapons as aspirational play, cruelty, hate, sexual content, or unsafe contact with strangers.
- Detect multiplayer and ranked requests as architecture-affecting constraints. For the near term, generate bot-based or same-device variants unless a separate multiplayer plan is active.
- Produce structured domain operations, not prose-only instructions and not code. All operations must be validated against schema caps before they reach the game document.
- Include an uncertainty channel for prompts that are vague or contradictory, such as "make a daycare but monsters fight", so the app can choose a safe default and offer a small set of next-step chips.
- Preserve child voice in the output title and flavor while sanitizing internal labels and logs according to consent rules.

## Game Runtime/Editor Requirements

- Runtime needs collision groups for player, enemy, boss, projectile, shield, pickup, hazard, tower, goal, and arena boundary.
- Enemy AI should start with authored state machines: patrol, chase within radius, flee, orbit, jump pattern, lane march, guard point, sound-react, and scripted boss attack sequence.
- Bosses need a phase runner with telegraph, active attack, cooldown, vulnerable, transition, and defeated/befriended states.
- Combat effects should be non-graphic and readable: bounce, sparkle, squash, stars, shield flash, stun swirl, confetti, coins, or friendship animation.
- Ability systems need cooldown clocks, resource bars where appropriate, projectile pooling, hit pause within limits, and input buffering for simple controls.
- Defense modes need grid or lane placement, wave preview, start-wave control, tower upgrade caps, and fast reset.
- Arena modes need match timers, score limits, ring bounds, safe respawns, bot difficulty, and objective markers.
- Editor needs direct manipulation for placing enemies, drawing paths, editing boss phases, choosing safe ability types, tuning difficulty, and testing from the selected encounter.
- The preview should surface balance warnings such as "too many enemies for this level size", "boss has no safe opening", or "player cannot reach the reward".
- The editor should keep generated art behind approve/retry before applying enemy sprites, boss sprites, projectile effects, or icons.

## Data Model Implications

- Extend the versioned game document with validated encounter and combat sections instead of adding opaque per-feature blobs.
- Store generated combat content as structured JSON in `game_documents` and `game_document_versions`, with each Chatty edit producing a reviewable diff.
- Keep prompt, response, and safety metadata in append-only events and detail tables, with raw AI text stripped when `ai_logging` consent is not active.
- Store child-authored names and flavor text separately from internal canonical mechanic IDs so unsafe or personal text can be moderated without corrupting game logic.
- Record asset provenance for generated enemy, boss, weapon, and effect images: prompt hash or safe summary, preview object, approved public object, rejection state, and game document reference.
- Add bounded identifiers for templates, abilities, effects, enemy behaviors, and boss phase patterns so analytics can understand what kids request without retaining unnecessary raw text.
- Keep multiplayer, public sharing, and live update fields absent or explicitly disabled until those product areas have consent and moderation designs.
- Store balance metadata as derived or versioned values: estimated difficulty, recommended age band, enemy count caps, phase count caps, and validation warnings.

## Safety/Privacy/Consent Considerations

- Keep parent-only auth, child profiles, pseudonymization, append-only events, consent records, COPPA-gated raw text, and encrypted safety events intact.
- Treat combat prompts as safety-sensitive even when playful. The app should prefer harmless framing and avoid generating blood, gore, realistic injury, death animations, or realistic weapon instruction.
- Use age-aware safety defaults. For 5-7, avoid scary bosses, dark themes, intense loss states, and realistic combat language. For older users, allow more tactical depth while keeping visuals non-graphic and cartoon.
- Do not allow user-generated prompts to create targeted violence toward real people, protected classes, classmates, teachers, or named private individuals.
- For "battle royale", "ranked", "co-op", "team battle", and "capture the flag", default to bots or local solo simulation unless a consented multiplayer system exists.
- Avoid manipulative monetization patterns. "Battle pass" should become free unlock tracks or achievement cosmetics, not paid progression or dark-pattern retention.
- Generated enemy encyclopedia text, boss dialogue, and cutscenes require the same content moderation as prompts because kids may ask for insults, threats, or personal references.
- Safety logging should capture blocked trigger content encrypted at rest, with minimal necessary metadata in ordinary events.
- Asset generation prompts should be sanitized before image generation and approved by the child before being applied; rejected private preview bytes should not be retained long term.

## UX Requirements

- Provide a "safe action" picker with child-friendly choices: bubbles, sparkles, shield, dodge, tag, bounce, freeze, slow, stun, befriend, and rescue.
- Offer starter templates after prompt interpretation: Boss Level, Arena Match, Tower Defense, Spell Duel, Push-Out Ring, Dungeon Room, and Auto Battle.
- Show a compact "What Chatty made" summary with objective, controls, enemies, boss behavior, win condition, and safety substitutions.
- Let users test immediately from the current encounter and return to edit without losing state.
- Use visual controls for phase count, enemy speed, health/stun meter, cooldown, wave size, reward amount, and difficulty, with caps visible through disabled states or warnings.
- Include age-appropriate guidance in the editor UI. Younger users need big buttons and friendly labels; older users need advanced panels without hiding the safe constraints.
- Support quick edit chips from playtest feedback: "make easier", "slower attacks", "more coins", "add checkpoint", "make boss sillier", "add shield", and "explain what to do".
- Make unsafe rewrites transparent but not punitive: "I changed real weapons into foam gear so the game stays cartoon-safe."
- Avoid exposing raw schema names to kids, but keep inspector-style details available to future advanced authoring surfaces.
- Use non-scary default art, readable telegraphs, clear hit feedback, and accessible color/shape cues for attacks and safe openings.

## Technical Risks

- Scope explosion from genre references: fighting game, battle royale, soulslike, tower defense, auto-battler, platform fighter, and dungeon crawler each imply different engines if not constrained to shared templates.
- Safety ambiguity: kids use combat words casually, so over-blocking will frustrate them while under-filtering could weaken the safety boundary.
- Balance complexity: boss phases, cooldowns, enemy counts, loot, and upgrades can easily create impossible or boring games without validators and simulation checks.
- Runtime performance: projectile-heavy arenas and tower defense waves can degrade browser performance if spawning and collision checks are unbounded.
- Editor complexity: exposing every combat parameter too early would overwhelm younger users and slow down the core prompt-to-play loop.
- AI reliability: generated operations may create inconsistent mechanics, such as a boss with no vulnerability window or an ability that targets an absent entity.
- Asset safety: weapon-like or monster imagery can become too intense unless generation prompts and previews are constrained.
- Multiplayer expectations: prompts mention co-op, ranked, battle royale, teams, and capture the flag, but current architecture should not imply public online play without a separate safety and consent plan.
- Data retention risk: combat prompts may contain sensitive personal references and must obey consent-gated logging and encrypted safety-event rules.

## Proposed Implementation Slices

1. Combat vocabulary and schema foundation: define safe action verbs, effect types, enemy behavior IDs, boss phase IDs, and validation caps in the game document model. Zone 1 unit tests should cover accepted, normalized, and rejected operations.
2. Single safe enemy template: add a patrol or simple chase enemy with non-graphic contact feedback, stun/bounce outcome, and editor placement. Use the lowest meaningful runtime/editor tests for the existing game path.
3. Boss phase template: support one boss with two to three authored phases, telegraphs, cooldowns, vulnerability windows, and a safe defeated/befriended state.
4. Chatty combat edits: allow prompt-to-operation mapping for adding enemies, adding a boss, changing attacks to safe variants, tuning difficulty, and explaining substitutions. Include consent-aware AI logging and safety-event tests.
5. Ability and shield system: add bounded player abilities such as bubble shot, shield, dash, and sparkle stun with cooldowns and visual feedback.
6. Encounter balance validator: warn or block impossible enemy counts, missing vulnerability windows, unreachable objectives, overlong cooldowns, and excessive projectiles.
7. Enemy and boss editor panels: expose visual controls for behavior, path, phase, attack pattern, reward, and difficulty using progressive disclosure by complexity.
8. Defense and arena templates: add lane/tower defense and push-out arena only after the shared encounter, actor, ability, and validator foundations are stable.
9. Advanced modes as constrained variants: bot-based capture the flag, auto-battler, randomizer, and dungeon room tools can follow as separate slices when each has a bounded schema and validation plan.
10. Deferred multiplayer and live content: keep co-op, ranked ladders, weekly event updates, public sharing, and user-to-user combat out of initial combat implementation until product, moderation, and consent plans are accepted.

## Validation Strategy

- Validate prompt interpretation with fixture prompts from this category across all age bands, including soft combat, boss phases, tower defense, battle royale, soulslike, vague mixed prompts, and unsafe variants.
- Unit-test schema validators for combat entities, enemy behaviors, boss phases, ability cooldowns, effect targets, caps, and safe term normalization.
- Add regression tests ensuring AI operations cannot write arbitrary code, unknown mechanics, excessive projectiles, realistic weapon payloads, or invalid boss states.
- Runtime tests should cover collision outcomes, cooldown timing, boss phase transitions, telegraph windows, win/loss rules, and reset behavior.
- Editor tests should verify that generated combat content is visible, editable, saveable, reloadable, and versioned without losing existing game state.
- Safety tests should verify blocked prompts do not call the AI model, do not mutate the game document, and write encrypted safety events with raw text governed by consent.
- Consent tests should verify `ai_logging` off strips prompt and response text from AI interaction detail rows while preserving non-sensitive event metadata.
- Asset workflow tests should verify generated enemy or boss previews require approval before application and rejected previews are cleaned up.
- Playtest with age-band representative scenarios: a 5-7 silly boss, an 8-10 three-phase cupcake boss, an 11-13 cooldown arena, and a 14-17 telegraphed stamina boss.
- Use automated balance checks plus human review for fun and clarity, because technically valid encounters can still be confusing or unfair.
