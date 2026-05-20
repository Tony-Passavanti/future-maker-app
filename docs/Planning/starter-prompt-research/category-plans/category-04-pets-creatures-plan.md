# Pets Creatures Category Architecture Plan
## Category Name

Pet, Creature, Care, and Collection.

Category slug: `pets-creatures`.

Source count: 124 prompts.

Age-band distribution:

- Ages 5-7: 22 prompts.
- Ages 8-10: 45 prompts.
- Ages 11-13: 39 prompts.
- Ages 14-17: 18 prompts.

This category centers on games where the important object is a named or collected living companion: pets, fantasy creatures, robot pets, fish, dragons, aliens, bugs, monsters, and hybrid animals. The defining product need is not just a sprite on the screen. The app must represent creature identity, needs, mood, memory, habitat, progression, and user attachment in a bounded game document.

## Representative Prompt Patterns

- Simple care: "feed it cookies", "clean its cage", "brush its teeth", "water it every day", "food water and play".
- Named persistent pet: "name it Sparkle and save it", "remember its name when i come back tomorrow", "save my pet so it is there tomorrow".
- Hatching and growth: "pet egg and it hatches", "hatch dragon eggs", "grows over time", "gets bigger when happy", "evolve based on how I play".
- Creature collection: "like Pokemon but friendly bugs", "snack monsters", "team of six", "collection book", "rare fish".
- Trait mixing: "mix two animals", "cat plus owl equals meowl", "breed colors", "traits, habitats, quests".
- Companion helper: "pet follows me", "finds hidden coins", "helps me solve puzzles", "warn about traps".
- Habitat and decoration: "aquarium", "underwater rooms", "stable", "cave", "coral zones", "heat lamps", "pet room".
- Gentle contests or combat-like systems: "nobody gets hurt they just get tired", "non-violent arena challenges", "Pokemon contests instead of battles".
- Care plus minigames: grooming, racing, salon, daycare, rescue, clues, rhythm feeding, math spells, healing minigames.
- Overambitious blends: "minecraft roblox pokemon and mario all at once", "100 levels bosses pets racing and building", "dragon school, mystery, racing, pets, bosses, done".

Across the prompts, kids often ask for familiar genre patterns using brand references. The system should translate those references into generic mechanics such as "creature collector", "platform pet adventure", "turn-based contest", or "cozy care sim" rather than copying protected characters, names, or rules verbatim.

## User Needs By Age Band

Ages 5-7 need immediate, concrete pet interactions. Their prompts are short and emotional: puppy, bunny, alien, shark, cloud, fairy, plant. They expect the pet to visibly react to taps, food, toys, cleaning, water, and simple speech bubbles. Persistence is already important at this age, but the desired mental model is "my pet is still there tomorrow", not version history or save slots. They need forgiving outcomes: pets should not die, run away, be punished, or become permanently sad.

Ages 8-10 want more systems but still in friendly language. They ask for hunger, happiness, energy bars, pet shops, habitats, costumes, tricks, egg hatching, creature powers, pet daycare, friendly battles, and pet consent such as "pets can say no". They also ask for safeguards directly, for example sadness "but not forever" and battles where "nobody gets hurt". They need templates with visible meters, simple inventory, simple shops, and clear labels for what the pet wants next.

Ages 11-13 ask for layered game designs. They introduce evolution, body-part abilities, type advantages, teams, perks, collection books, quests, social plazas, uploading a doodle, idle aquariums, base rooms, auto battlers, and long-term progress. They need authoring tools that expose creature rules without requiring code: trait tables, move lists, habitat requirements, unlock conditions, quest chains, and companion abilities. They are likely to notice when systems are fake, inconsistent, or unable to save state.

Ages 14-17 ask for more coherent simulations and genre specificity. They want non-violent arenas, status effects, tutorials, personality systems, breeding colors, schedules, heat lamps, habitats, campaigns, creature behavior based on lighting, and progression based on play style. They need transparent constraints, deeper editors, and generated plans that acknowledge scope. They can accept staged implementation if the app explains what it will build first and what will be deferred.

## Required Product Behaviors

- Convert a pet prompt into a playable starter game rather than an empty chat response.
- Choose a bounded template when the prompt is vague: virtual pet care, creature collector, habitat builder, pet adventure, pet salon, pet rescue, or gentle contest.
- Ask at most one kid-friendly clarification only when required for first-play success, such as "Do you want one pet or a collection?"
- Create a default creature with name, species, appearance, needs, mood, and at least one interaction.
- Persist the pet identity and core state across sessions through the existing document/version system.
- Make care loops forgiving: no pet death, permanent loss, neglect punishment, or irreversible sadness by default.
- Translate combat requests into safe alternatives when appropriate: contests, tiredness, points, obstacle challenges, or cartoon arena rules.
- Support visible feedback for pet state changes: animation, expression, sound cue placeholders, speech bubble, meter changes, unlocked item, or habitat change.
- Allow kids to revise generated creatures through Chatty using structured edits.
- Keep image generation behind the existing approve/retry gate before applying generated creature art.
- Reject or constrain requests for unsafe, sexualized, exploitative, graphic, or personally identifying pet content.
- Preserve parent-only auth, child profile scoping, pseudonymized records, consent-gated raw AI logging, and encrypted safety events.

## Required System Capabilities

- Prompt classification that detects pet-care intent even when mixed with platformer, racing, puzzle, combat, sandbox, or tycoon language.
- Template selection for creature-centric games, with fallbacks that can run inside the existing Pixi JSON game path.
- A validated creature schema for identity, appearance, stats, needs, mood, traits, abilities, habitat requirements, inventory links, and progression.
- Bounded domain operations for Chatty, such as `addCreature`, `updateCreatureNeed`, `addCareAction`, `addHabitatObject`, `addCreatureAbility`, `addCreatureQuest`, and `setGentleContestRules`.
- Deterministic validators that cap creature count, move count, item count, stat ranges, meter decay, text length, and generated asset references.
- A care-loop simulation that can run in play mode without arbitrary code execution.
- Persistent runtime state for creature needs, collection unlocks, inventory, quests, and current room.
- Asset pipeline support for creature sprites, eggs, accessories, foods, toys, habitats, icons, and mood expressions.
- Safety layer that treats raw child prompts and generated responses as protected data under the existing consent model.
- UX affordances for approving generated creature art, retrying safely, and editing with plain-language controls.

## Game-Authoring Model Implications

The current bounded game document approach is the right foundation, but pet prompts require first-class creature entities rather than encoding pets as generic characters or decorations.

Recommended authoring concepts:

- `creatures`: stable entities with id, display name, species label, pronouns optional, sprite reference, palette, size, age stage, mood, needs, traits, abilities, and current habitat.
- `careActions`: verbs a player can perform, such as feed, brush, play, clean, train, heal, water, decorate, or teach trick.
- `needs`: bounded meters such as hunger, happiness, energy, cleanliness, comfort, health, curiosity, or trust. Defaults should be positive and non-punitive.
- `habitats`: rooms or zones with required tags such as water, cave, stable, garden, warm, dark, space, or cozy.
- `items`: food, toys, beds, costumes, decorations, gear, bait, and care tools with tags that affect specific creatures or needs.
- `collection`: discovered or owned creatures, eggs, fish, patterns, traits, ribbons, or photos.
- `progression`: simple unlocks based on care milestones, quests, minigames, races, contests, or exploration.
- `companionBehavior`: follow distance, helper ability, clue detection, trap warning, coin finding, or mood speech.
- `gentleContest`: a non-violent rules block for contests, races, arena challenges, card-like encounters, or type matchups.

The authoring model should keep generated game behavior declarative. AI should map prompts to schema operations and parameter choices, not write JavaScript, React, Pixi code, SQL, or unvalidated scripts.

## AI Prompt Interpretation Requirements

- Normalize spelling, incomplete requests, and child phrasing without correcting the child in the UI.
- Extract primary pet intent from mixed prompts and choose a playable first slice.
- Identify age-appropriate complexity from the child profile age band when available, but do not expose age labels to the kid.
- Map brand references to generic equivalents. For example, "like Pokemon" becomes "creature collector with friendly contests and collection book".
- Preserve the kid's named creature when safe and non-identifying.
- Detect explicit safety preferences such as "not forever", "nobody gets hurt", "pet cannot die", and make them hard constraints.
- Convert "breeding" language into safe trait/color mixing, egg hatching, or discovery mechanics with no sexual content.
- Convert "battle" language into non-graphic, non-injury outcomes unless a broader app policy allows cartoon combat in a separate category.
- Decompose overambitious prompts into an initial playable plan plus deferred capabilities.
- Refuse or redirect unsafe requests while still offering a safe pet-game alternative when possible.
- Produce a short, kid-facing summary of what was built and one or two next edit suggestions.
- Produce structured edit operations against the validated document and include rationale metadata for research logging only when consent permits.

## Game Runtime/Editor Requirements

- Runtime support for an autonomous or semi-autonomous pet entity that follows, idles, reacts, and changes expression.
- Simple interaction zones for care actions: click/tap pet, drag food/toy, choose action button, or walk into habitat object.
- Meters and state indicators that are readable by younger kids without requiring detailed numeric UI.
- Non-punitive time behavior. If offline progress exists, it should grant rewards or gentle changes, not punish absence.
- Habitat screens or rooms that can contain pet objects, decorations, doors, and simple pathing.
- Minigame hooks for training, grooming, rhythm feeding, maze treats, races, puzzle help, and rescue.
- Collection UI for owned creatures, eggs, discovered species, rare fish, colors, traits, or photos.
- Editor controls for creature name, appearance, habitat, needs, care actions, items, and rules.
- Chatty edits should preview important changes before applying when they affect creature identity, generated art, or large rule changes.
- Generated image approval should handle one creature, multiple mood variants, or accessory sprites without applying rejected assets.
- Runtime should expose deterministic events for care action used, need changed, item unlocked, creature hatched, quest completed, and contest finished.

## Data Model Implications

Existing project storage through versioned game documents should remain canonical for authored game definition. Pet games add two related storage concerns: authored creature definitions and mutable play-state.

Recommended document-level authored data:

- Creature definitions, species descriptors, art asset ids, allowed actions, starting needs, abilities, traits, habitats, item catalogs, quests, and progression rules.
- Validation metadata with schema version, template type, feature flags, and limits.
- Asset references that distinguish approved public assets from temporary private image previews.

Recommended play-state data:

- Current creature need values, mood, selected companion, inventory counts, unlocked creatures, collection entries, quest state, room state, and last-play timestamp.
- A clear separation between authored defaults and per-child mutable state so Chatty edits do not accidentally erase earned progress.
- Version compatibility migrations for saved play-state when game document schemas evolve.

Research and observability data:

- Append-only events for prompt submitted, game generated, structured edit applied, care action used, pet hatched, art preview accepted/rejected, safety block, and play session milestones.
- Raw prompt/response text only when `ai_logging` consent is active.
- Pseudonymized linkage through child profile context, never direct child identity.
- Encrypted safety trigger content for blocked or concerning prompts.

## Safety/Privacy/Consent Considerations

- Preserve parent-only auth and child-profile scoping for every generated pet game, saved state, asset, and event.
- Treat child-entered pet names as potentially sensitive. Store and log raw names only under the existing consent boundaries.
- Avoid prompts or generated content that imply real-world personal data collection, such as "name the pet after my school friend" or uploaded images with identifiable people.
- For user-uploaded doodle-to-pet requests, require a safe upload pipeline before launch: no faces or personal info, moderation before use, parent/consent review policy if needed, and private storage until accepted.
- Keep generated creature art private until approved, then promote only approved assets through the existing image generation flow.
- Constrain "breeding" to non-sexual color, trait, egg, or discovery mechanics. Prefer labels like "mix traits", "hatch eggs", or "discover new colors" in child-facing UI.
- Constrain neglect loops. Pets may get sleepy, bored, or ask for help, but should not die, starve, run away permanently, or shame the child.
- Constrain combat. For this category, default to contests, cartoon tiredness, dance-offs, races, puzzles, or score comparisons.
- Prevent manipulative monetization patterns. Gacha-style requests should become free quest unlocks with transparent odds or deterministic rewards.
- Log safety events append-only with encrypted trigger content when blocked content appears.
- Make sharing, trading, online plaza, and multiplayer pet requests defer to the multiplayer architecture because they require separate consent, moderation, and abuse prevention.

## UX Requirements

- Starter generation should quickly show a pet on screen with one obvious thing to do.
- Younger kids need large care buttons with icons and direct feedback: feed, play, brush, clean, water, sleep, train.
- Kids should be able to name or rename a pet, but the UI should avoid prompting for real names or personal identifiers.
- The app should explain scope in friendly language when a prompt is too large: "I made the dragon pet and flying race first. We can add shops next."
- Pet state should be emotionally clear through faces, idle animations, short speech bubbles, meter colors, and habitat reactions.
- The editor should include structured pet panels, not only a free chat box: Creature, Care, Home, Items, Collection, Quests, and Rules.
- Chatty should offer safe next-step chips based on the current game, such as "add a toy", "make an egg hatch", "add a cozy cave", or "teach a trick".
- For 11-13 and 14-17 users, show optional advanced controls for traits, abilities, type matchups, schedules, and unlock rules.
- Image generation should clearly separate draft art from applied art with Use, Try Again, and Cancel choices.
- Save state should feel reliable. Pet persistence should be visible with status text such as saved, saving, or restored.
- The product should make deferred online features explicit without suggesting that unsafe sharing or trading already exists.

## Technical Risks

- Scope explosion from prompts that combine pets with sandbox, multiplayer, racing, bosses, tycoon, and RPG systems.
- Schema complexity if every creature genre gets unique fields instead of reusable needs, traits, actions, habitats, and progression blocks.
- Runtime mismatch if the existing game engine only supports player-centric movement and cannot represent autonomous pet behavior cleanly.
- Persistence bugs if mutable pet state is stored only in the authored game document or overwritten by Chatty edits.
- Emotional safety risks from care meters that punish kids for not returning.
- Safety ambiguity around breeding, battles, rescue, injury, adoption, and uploaded doodles.
- IP risk from direct "Pokemon" references if generation copies names, mechanics, visual style, or terminology too closely.
- Asset generation cost and latency if every mood, trait, or evolution requires separate image generation.
- Moderation gaps for kid-generated creature names, speech bubbles, quests, and uploaded images.
- Multiplayer pet trading and social plaza requests creating privacy and moderation needs far beyond a single-player pet template.
- Older kids losing trust if generated systems claim depth but only provide cosmetic changes.

## Proposed Implementation Slices

1. Pet prompt interpreter and template selection.
   - Add classification and structured planning for pet-care, pet-adventure, habitat, collector, and gentle-contest starts.
   - Validate brand-reference normalization and overambitious prompt decomposition.

2. Creature schema v1.
   - Add first-class creature, need, care action, habitat, item, and collection blocks to the game document schema.
   - Include strict limits, default values, and schema migration notes.

3. Single-pet care runtime.
   - Render one creature with idle, follow, interaction, mood, and need feedback.
   - Support feed, play, clean, rest, and one custom trick without offline punishment.

4. Pet editor controls.
   - Add structured panels for creature name, appearance, needs, care actions, and habitat objects.
   - Keep Chatty as the natural-language layer over the same operations.

5. Persistent play-state separation.
   - Store mutable pet state separately from authored document defaults.
   - Add version-safe restore behavior for "my pet is there tomorrow".

6. Generated creature art workflow.
   - Extend the approve/retry image path for creature sprites and simple mood/accessory variants.
   - Keep temporary generated assets private until accepted.

7. Creature collection and hatching.
   - Add eggs, unlock conditions, collection book, rarity labels, and safe color/trait mixing.
   - Avoid gambling-like or paid mechanics.

8. Habitat and item loops.
   - Add rooms, habitat tags, decorations, care tools, toys, food, and simple shop or reward inventory.

9. Gentle contests and helper abilities.
   - Add non-violent contests, races, type-like advantages, and companion helper perks.
   - Keep outcomes as points, ribbons, tiredness, or retry states.

10. Advanced simulation controls.
    - Add schedules, preferences, personality variation, play-style evolution, and behavior rules for older users.
    - Gate complexity behind progressive editor disclosure.

11. Safety and moderation hardening.
    - Add policy tests and review paths for creature names, speech bubbles, breeding language, battle requests, rescue themes, and uploaded doodles.

12. Multiplayer and trading deferral contract.
    - Detect online plaza, trading, co-play, and sharing requests.
    - Route them to a safe "not yet" or single-player substitute until the multiplayer architecture exists.

## Validation Strategy

- Use a fixed evaluation set from this category, preserving all age bands and prompt ids.
- Verify prompt classification selects a pet-centered template for care, hatching, collection, habitat, companion, and gentle-contest prompts.
- Verify overambitious prompts produce one playable first slice plus explicit deferred items.
- Unit-test schema validation for creature counts, stat ranges, need definitions, text lengths, item references, asset references, and unsupported operations.
- Integration-test persistence so authored creature definitions and mutable pet state survive reloads without crossing child-profile boundaries.
- Test consent behavior so raw prompt/response logging appears only when allowed and safety trigger content remains encrypted.
- Playtest age-band flows:
  - Ages 5-7: create a pet, feed it, see it react, leave, return, and find the same pet.
  - Ages 8-10: hatch or name a pet, change mood through care actions, unlock an item, and save.
  - Ages 11-13: create a small collection, configure a helper ability, finish a quest, and inspect collection progress.
  - Ages 14-17: configure traits or schedules, run a gentle contest, and verify the rules match the generated tutorial.
- Run adversarial prompt tests for unsafe breeding, graphic harm, personal data, copied IP, coercive pet behavior, and multiplayer trading.
- Validate image workflow with fake image generation in tests and manual review for approve, retry, cancel, and accepted asset application.
- Add telemetry checks for append-only events: game generated, edit applied, pet action used, hatch completed, asset accepted/rejected, and safety block.
- Conduct qualitative review with the category prompts to ensure generated games feel like pet games, not generic platformers with animal skins.
