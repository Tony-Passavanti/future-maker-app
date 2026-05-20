# Sandbox Building Category Architecture Plan

## Category Name

Sandbox, Building, Crafting, and World Simulation.

This category contains 74 prompts centered on open-ended world creation, base building, mining, crafting, terrain editing, ecosystems, physics-like toy systems, survival-lite loops, and world simulation. The age-band distribution is 5-7: 9, 8-10: 22, 11-13: 27, and 14-17: 16.

## Representative Prompt Patterns

- Build a themed world: candy world, pillow world, playground, beach, castle, ocean, dragon island, galaxy, underwater base.
- Place and arrange objects: trees, ponds, roads, houses, farms, toys, rooms, slides, lights, traps, paths.
- Edit terrain or world structure: dig holes, paint biomes, mine caves, terraform mountains and rivers, dig tunnels, build secret bases.
- Craft and combine resources: sticks plus string makes a kite, tools from shells, crafting table recipes, better tools for deeper rocks.
- Simulate a living space: tiny people ask for services, NPCs walk around, dragons fly by themselves, settlers build paths, animals spawn in matching biomes.
- Add survival-lite pressure: food, warmth, storms, night monsters, damaged bases, water bottles, fuel, hazards.
- Ask for impossible scale: whole world made by AI, never ending, no lag, giant world with all drawings, forever in every direction.
- Mix genres into sandbox creation: platformer worlds, castle defense, wave survival, mining arcade, boat racing through terraformed rivers, Mario Maker-like level building.

The strongest pattern is not just "make a game with blocks." New users expect the app to understand a desired play space, create a first version, let them change it directly, and let the world feel alive after they press play.

## User Needs By Age Band

For ages 5-7, prompts are concrete, whimsical, and object-first. These users need instant visible results, simple placement controls, friendly themes, and safe defaults. They ask for candy, blankets, slides, ponds, pretend cooking, digging, and "no bad guys" or "no ouch" play. The product should avoid complex resource systems at this age and translate requests into small toy worlds with obvious drag, paint, and play affordances.

For ages 8-10, prompts expand into recognizable game forms. Users ask for city builders, castle builders, theme parks, cave mining, dollhouses, spaceship bases, toy boxes, day/night, crafting, robots, fossils, and AI-made endless worlds. They need bounded templates that feel flexible: a world canvas, object palette, simple recipes, a few autonomous actors, and clear limits explained as part of the build result.

For ages 11-13, prompts become systems-heavy. Users ask for Minecraft-like 2D games, biomes, animals, survival needs, water flow, inventories, discoverable crafting, better tools, seasons, storms, villagers, and bases that can be damaged or upgraded. They need layered game rules, readable simulation state, and editing tools that show cause and effect without requiring them to write code.

For ages 14-17, prompts show more design awareness and scope control. Users ask for bounded inspirations, tiny Terraria-like games, Stardew-like mining and friendship, NPC memory, gravity, drones, map markers, fast travel, markets, boss gates, and "not huge" open worlds. They need stronger authoring precision, constraints surfaced honestly, and implementation paths that support systems composition without promising arbitrary engine behavior.

## Required Product Behaviors

- Classify sandbox-building prompts and choose a supported starter template: toy world, builder canvas, mining/crafting, survival-lite, level-maker, or simulation town.
- Produce a playable first draft from one messy prompt without requiring the kid to specify a schema.
- Convert overbroad requests into a bounded version, such as one island, one biome, one cave, one town block, or a fixed map with generated edges.
- Preserve explicit safety and tone constraints, especially "no bad guys," "no ouch," friendly enemies, pretend cooking, and non-violent effects.
- Let the child directly modify the world after generation with paint, place, erase, move, duplicate, and test controls.
- Support save, restore, and versioned iteration so large worlds are not lost.
- Use image generation only behind the existing approve/retry gate before new sprites, tiles, or decorations enter the game.
- Explain unsupported requests in kid-friendly terms while offering a close supported alternative.
- Keep AI edits as bounded domain operations against a validated game document, never arbitrary application code.

## Required System Capabilities

- A validated sandbox game-document schema with terrain layers, object layers, actor definitions, simple rules, inventory items, recipes, resource nodes, spawn rules, environmental cycles, and win or play goals.
- Structured AI operations for creating maps, placing objects, painting terrain, adding recipes, defining actors, tuning simulation rules, adding hazards, and changing theme.
- A generation budget system for world size, object count, actor count, recipe count, simulation tick cost, image-generation count, and version size.
- A deterministic map generator that can use a seed, theme, biome palette, and requested landmarks to create small repeatable worlds.
- Tile and object validation that prevents broken maps, unreachable play areas when relevant, invalid recipe references, missing sprites, and runaway entity spawning.
- Runtime support for simple top-down movement, collision, collection, placement, crafting, inventory, resource gathering, day/night visual state, weather effects, and lightweight NPC routines.
- Editor support for visual world editing, rule inspection, recipe editing, and playtesting without leaving the page.
- Safety checks before AI calls, before document mutation, and before asset promotion.
- Append-only event logging for generation, edits, saves, play sessions, safety blocks, and accepted or rejected assets, using existing pseudonymized child/session context and consent-gated raw text.

## Game-Authoring Model Implications

Sandbox prompts require Future Maker Studio to treat the game document as an authored world, not only a sequence of levels. The existing Pixi JSON path should grow through a constrained sandbox template rather than a general-purpose scripting system.

Recommended model additions:

- `world`: fixed dimensions, tile size, seed, camera mode, background, lighting preset, and supported template type.
- `terrainLayers`: named layers for ground, water, walls, caves, roads, and decorative overlays.
- `objectPalette`: approved placeable objects with sprite, footprint, collision, tags, and optional interactions.
- `placedObjects`: map instances with position, rotation if supported, state, durability if supported, and owner/source metadata.
- `actors`: player, NPCs, creatures, enemies if allowed, helper guards, drones, or visitors with bounded behaviors.
- `resources`: mineable or collectible nodes with yields, respawn behavior, and required tool level.
- `inventory`: item definitions, stack limits, tool definitions, durability if in scope, and starter items.
- `recipes`: inputs, output, crafting station if any, discovery state, and age-appropriate display text.
- `simulationRules`: day/night, weather, spawning, NPC pathing, base damage, hunger/energy, and friendly difficulty settings.
- `goals`: optional objectives such as build three houses, find five fossils, survive three nights, repair the base, or test the level.

The authoring model should prioritize composable presets over open-ended scripting. Each new capability should enter as a typed operation plus document validation, then become visible through the editor.

## AI Prompt Interpretation Requirements

The prompt interpreter should extract:

- World theme, including candy, beach, castle, cave, island, ocean, galaxy, underwater, town, or craft style.
- Primary sandbox mode: build-only, mine-and-craft, survival-lite, town simulation, physics toy, or level-maker.
- Tone constraints: no bad guys, no violence, friendly monsters, cute survival, silly threats, pretend play.
- Requested systems: crafting, inventory, NPCs, biomes, physics, weather, day/night, seasons, recipes, base damage, markets, map markers, fast travel.
- Scope signals: endless, giant, no lag, all drawings, forever, tiny, one biome, not huge.
- Age-appropriate defaults from child profile context, without storing unnecessary raw personal details.
- Copyright-adjacent inspiration language. Phrases like Minecraft-like, Terraria-inspired, Stardew-like, and Mario Maker-like should become generic design traits, not copied brands, characters, art, or exact mechanics.

The interpreter should return a normalized build plan before mutating the document. For simple requests, it can immediately apply a safe starter plan. For large or contradictory requests, it should choose a bounded default and optionally ask one clarifying question only when the missing decision blocks a useful first draft.

Examples of bounded interpretation:

- "AI and never end" becomes a fixed starting world with seeded expansion previews, not infinite storage or unbounded generation.
- "blocks that have physics and fall" becomes a small stackable-block toy area with capped active physics bodies.
- "Minecraft-ish 2D builder" becomes a side or top-down tile sandbox with mining, crafting, and one biome, not a full clone.
- "water flows like real physics" becomes simple directional water tiles with capped spread, not fluid simulation.

## Game Runtime/Editor Requirements

The runtime should support a small, reliable sandbox loop first:

- Top-down or side-view tile map rendering in Pixi from JSON.
- Camera panning within bounded world dimensions.
- Player movement, collision, interact, collect, place, and craft actions.
- Object interactions such as open, harvest, mine, cook, scan, build, repair, or trigger.
- Lightweight pathfinding for a small number of NPCs.
- Capped physics-like behaviors for falling blocks, floating items, simple water spread, or earthquakes.
- Difficulty presets that keep survival pressure optional and age-appropriate.

The editor should make sandbox creation tactile:

- Palette for terrain, objects, actors, resources, and decorations.
- Paint, place, erase, move, duplicate, and fill tools.
- Layer visibility toggles for ground, objects, actors, paths, and rules.
- A recipe panel with simple input-output rows and validation feedback.
- An inventory and item panel for tools, stack sizes, and starter items.
- Simulation controls: play, pause, reset simulation, step day/night, test storm, test visitor path.
- Chatty edits that preview or summarize affected world changes before applying when the blast radius is large.
- Fast restore from previous game document versions when a broad edit ruins the world.

For younger users, the default editor should hide advanced rule panels behind simple presets. Older users should be able to open more detailed panels for rules, recipes, and simulation tuning.

## Data Model Implications

The current versioned `game_documents` and `game_document_versions` model fits sandbox work if document size and validation are controlled.

Recommended data implications:

- Store sandbox worlds as versioned JSON documents with schema version, template type, world dimensions, layers, entities, and rule sets.
- Track generated assets separately from the document, referenced by stable asset IDs or URLs only after approval.
- Store AI build plans and structured operations as append-only events tied to session and game document version.
- Keep raw prompt and response text nullable and consent-gated under the existing AI logging consent model.
- Store safety triggers encrypted at rest through the existing safety event path.
- Add document-level budgets that are persisted and validated: max tiles, objects, actors, recipes, resource nodes, simulation rules, and generated asset references.
- Consider compact version diffs for large sandbox maps once map sizes grow, but start with bounded full-document versions until size proves painful.
- Represent "discovered recipes," "current inventory," and "simulation progress" separately from the authored base document if play progress should persist independently from editor design state.

The key design split is authored world versus runtime save state. A child editing a map should not accidentally bake one playtest's temporary inventory, storm damage, or NPC positions into the canonical design unless they explicitly choose to save that state.

## Safety/Privacy/Consent Considerations

- Keep parent-only auth, child profiles, pseudonymization, append-only events, consent-gated AI text logging, and encrypted safety events unchanged.
- Treat sandbox prompts as potential UGC creation. Moderate text prompts, generated object names, NPC dialogue, recipe names, uploaded or drawn assets if added later, and AI-generated image prompts.
- Preserve non-violent constraints when kids ask for them. A "no bad guys" world should not get surprise enemies from a default template.
- Constrain survival systems so hunger, storms, enemies, or base damage stay playful and reversible, especially for younger users.
- Avoid open chat between users. This category does not require multiplayer even when prompts ask for living worlds; NPCs and local simulation cover many needs without social risk.
- Avoid storing unnecessary personal details in prompts or world names. If a child asks to add real addresses, schools, or identifiable people, the system should redirect to fictionalized content.
- Use safe defaults for "NPCs remember if I helped them": store fictional relationship flags, not real personal memory about the child.
- Ensure generated worlds do not expose private child data when shared later. Sharing should remain deferred or use a separate consent and moderation plan.

## UX Requirements

- Start from a generated first world quickly, then invite editing. Sandbox users are often asking for a space, not a form.
- Show the boundary of the possible world visually so "not infinite" feels intentional rather than broken.
- Use child-friendly capability language: "I made a small first island you can grow" instead of technical limits.
- Provide template cards or quick chips after generation: add cave, add town, add crafting, add weather, add friendly creatures, make it easier.
- Make saving visible and reassuring, especially because prompts directly ask not to lose worlds.
- Use immediate playtest loops. Build, press play, watch NPCs or physics, return to edit.
- Add undo and version restore before allowing broad AI edits such as repaint world, add storms, or fill with houses.
- Give older users more control without cluttering younger flows: collapsible advanced recipe, rules, and simulation panels.
- Make object limits understandable through soft feedback: "This world already has lots of moving characters. Remove some or make this one decoration-only."
- Use approve/retry for generated assets and show where accepted art will be applied before mutating the document.

## Technical Risks

- Scope explosion: sandbox prompts naturally imply Minecraft, Terraria, Stardew, city builders, physics sandboxes, survival games, and level editors. A strict template roadmap is required.
- Performance: tile maps, many objects, NPC pathfinding, physics, lighting, weather, and generated art can exceed browser budgets quickly.
- Document size: full JSON versions of large maps may become expensive without budgets or later diffing.
- Validation complexity: terrain, collisions, recipes, inventory, actors, spawn rules, and simulation rules cross-reference each other.
- AI overreach: the model may promise unsupported infinite worlds, real physics, multiplayer, or arbitrary mechanics unless prompts and tools are tightly bounded.
- Editor complexity: world editing plus game rule editing can become overwhelming, especially for ages 5-10.
- Runtime/editor state drift: playtest state can accidentally leak into authoring state if not separated.
- Safety drift: survival, enemies, base attacks, and "inspired by" requests can cross into violence, fear, or IP-copying if defaults are not carefully constrained.
- Asset pipeline cost: sandbox worlds need many tiles and object variants; image generation must stay budgeted and approval-gated.

## Proposed Implementation Slices

1. Sandbox template schema and validator.
   Define a minimal top-down sandbox document extension with world size, terrain layer, object palette, placed objects, player spawn, and validation budgets. Zone 1 unit tests should cover valid worlds, over-budget worlds, invalid references, and schema migration defaults.

2. Static sandbox runtime.
   Render a bounded top-down tile world with collision, player movement, object interaction, and simple collection from the new document shape. Zone 3 Playwright should verify a generated sandbox loads and can be played.

3. Basic world editor tools.
   Add paint, place, erase, move, and save for terrain and objects. Include undo for local edits and persist through versioned game documents. Zone 3 Playwright should verify edit, save, reload, and playtest.

4. Chatty sandbox build operations.
   Add structured AI operations for create world, paint terrain, place objects, add object, change theme, and resize within budget. Tests should verify malformed or over-budget operations are rejected before document mutation.

5. Crafting and inventory starter loop.
   Add item definitions, resource nodes, collection, inventory display, and simple recipes. Start with visible recipes before discoverable recipes. Test validation of recipe references and a play path that gathers and crafts one item.

6. Lightweight simulation actors.
   Add capped NPC or creature routines, spawn rules, and simple pathfinding. Focus on "tiny people walk around" and "dragons fly around" before memory or villages. Validate actor count and pathing fallbacks.

7. Survival-lite and environment presets.
   Add optional day/night, weather visuals, friendly night threats, base repair, warmth, or hunger as preset modules. Keep each rule toggled and capped. Test that age-safe and "no bad guys" constraints suppress hostile presets.

8. Advanced authoring panels.
   Add recipe, item, actor, and simulation inspectors for older users. Keep younger defaults simple. Use usability tests with representative prompts from each age band.

9. Version restore and large-edit preview.
   Add explicit restore UI and AI edit previews for broad operations. Validate that a broad Chatty edit creates a recoverable version and logs the structured operation.

## Validation Strategy

- Prompt interpretation validation: run the 74 sandbox prompts through an offline classifier/planner and verify each maps to a supported template, bounded scope, and safe default without promising unsupported features.
- Schema validation: unit-test the sandbox document validator for budgets, missing references, invalid recipes, actor limits, terrain bounds, and migration behavior.
- Runtime validation: use Playwright to load a sandbox document, move the player, collide with blocked tiles, collect a resource, interact with an object, and return to edit mode.
- Editor validation: use Playwright to paint terrain, place an object, erase it, save, reload, and confirm the versioned document persists.
- AI operation validation: test that Chatty structured edits apply only allowed operations and that invalid or over-budget operations fail closed with no document mutation.
- Safety validation: test that blocked prompts create encrypted safety events, that raw AI text is omitted when consent is off, and that non-violent constraints prevent hostile defaults.
- Performance validation: benchmark representative worlds at target budgets for tile count, object count, actor count, and simulation tick cost on modest devices.
- UX validation: conduct age-band walkthroughs using representative prompts. Measure whether kids can generate a world, make one edit, press play, save, and recover from an unwanted change.
- Product validation: compare implemented slices against sandbox prompt coverage. The first milestone should satisfy toy worlds, small builders, mining/crafting basics, and simple living worlds while explicitly deferring infinite worlds, multiplayer, full fluid simulation, and unrestricted physics.
