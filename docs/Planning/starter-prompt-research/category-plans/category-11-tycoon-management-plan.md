# Tycoon Management Category Architecture Plan
## Category Name

Tycoon, Management, and Life Simulation.

This category contains 109 starter prompts with this age-band distribution:

- Ages 5-7: 14 prompts
- Ages 8-10: 29 prompts
- Ages 11-13: 41 prompts
- Ages 14-17: 25 prompts

The common thread is not only "tycoon" as a genre label. These prompts ask the app to create games with shops, farms, cafes, zoos, museums, cities, delivery routes, schedules, queues, upgrades, visitors, resources, recipes, money, ratings, and long-running growth. The architecture should treat these as simulation games built from safe, bounded domain primitives rather than arbitrary code generation.

## Representative Prompt Patterns

- Simple shop fantasy: a toy store, pizza shop, donut shop, flower shop, bakery, or farm stand where visitors buy items.
- Care plus business loop: a cat cafe, zoo, mythical animal habitat, or garden where animals, plants, or visitors need food, space, mood, or happiness.
- Production and recipe loop: crops grow, ovens unlock, recipes combine ingredients, smoothies or pizza orders get faster, cakes have ratings, foods merge into stranger desserts.
- Customer flow loop: customers enter, order, wait, show patience, leave ratings, get angry if service is slow, or ask for impossible requests.
- Upgrade loop: coins, gems, locked items, ovens, workers, drills, store levels, research trees, route upgrades, instrument upgrades, setup upgrades, and huge numbers.
- Layout and venue loop: malls, theme parks, museums, libraries, hotels, music festivals, bus routes, train tracks, city services, habitats, reading rooms, stages, shops, and decorations.
- Schedule and time loop: daily NPC schedules, night behavior, seasons, weather, cooking timers, prep time, repair timers, crew schedules, events, festivals, and slow rare-plant growth.
- Resource balancing loop: oxygen, power, ice, plants, pollution, energy budgets, traffic, route optimization, repairs, bugs, customer mood, and ecosystem balance.
- Management theme embedded inside another genre: a platformer with a bakery delivery goal, a board game with shops, a runner through a museum, tower defense with plant production, or an adventure with shops and crafting.
- Anti-monetization expectation: prompts explicitly ask for rewards with no ads, no real-money purchases, and locked items that are earned in-game.

## User Needs By Age Band

Ages 5-7 need immediate, concrete cause and effect. Their prompts usually name one place and one action: grow strawberries, sell apples, give cats milk, put toys on shelves, unlock cakes. They need a first playable loop with very few meters, large visual feedback, no dense dashboards, and simple success language such as "served," "sold," "grew," or "unlocked." The app should infer missing rules automatically and avoid asking them to define economy details.

Ages 8-10 start to use tycoon language and expect recognizable systems such as customers, patience bars, ticket booths, shops, locked items, weather, habitats, and offline earning. They can handle two or three linked systems if the UI is visual and goal-led. They need starter templates that make "pizza shop tycoon" or "zoo builder" feel real quickly, plus guardrails around overbroad asks like a full space station or game studio.

Ages 11-13 ask for multi-system simulations: cities with citizens, train networks, band management, theme parks that break, repair shops with parts, festivals, town ratings, NPC schedules, ecology balance, recipes, quests, and dynamic prices. They need editable rules, not just a themed reskin. They can understand structured panels for resources, upgrades, customers, and objectives if those panels are tied to the live game preview.

Ages 14-17 ask for systems design: rent, customer reviews, research trees, route optimization, fake shop pages, crew schedules, random events, budget allocation, strategy, and "keep it simple" constraints. They need the app to expose design levers, constraints, and tradeoffs while still keeping generated games inside a bounded runtime. They are also more likely to notice shallow simulations, broken balance, or fake complexity.

Across all bands, many users will not know current app limits. They expect the app to translate an idea into a playable approximation, explain any constrained interpretation in kid-friendly terms, and keep them moving instead of rejecting broad prompts outright.

## Required Product Behaviors

- Generate a playable first draft from a broad management prompt without requiring the child to specify data tables, formulas, or rules.
- Select a constrained management template based on the prompt: shop/service, farm/garden, habitat/venue, transit/delivery, resource/base, creator/career, or hybrid action-plus-shop.
- Convert themed nouns into safe game entities: products, visitors, resources, facilities, recipes, upgrades, objectives, and decoration assets.
- Keep the first generated version small: one map or room, one main resource, one visitor type, one production rule, one upgrade path, and one win or milestone condition unless the user asks for more after the first draft.
- Support iterative Chatty edits as structured operations against a validated game document, such as "add customer patience," "rename coins to moon gems," "add a new recipe," "make crops grow faster," or "add a second upgrade."
- Distinguish game design state from player progress. Editing the game should change the authored rules and defaults; playing the game should update temporary or persisted play-session state depending on the product decision.
- Provide safe defaults for missing economy values. Prices, timers, rewards, patience, and upgrade costs should be generated from bounded tables, not free-form model arithmetic.
- Refuse or constrain requests for real-money mechanics, ads, gambling-like purchases, exploitative monetization, unsafe chat, or open online trading. The app can offer earned in-game rewards, fixed unlocks, or parent-approved sharing alternatives.
- Treat branded or familiar genre references as inspiration for mechanics, not as copied names, art, maps, or exact rules.
- Preserve the current consent and logging model: raw prompts and responses are only stored when consent allows, safety triggers are encrypted at rest, and append-only events remain the research log.

## Required System Capabilities

- A management-game document schema that can represent resources, currencies, inventories, products, recipes, facilities, visitors, needs, queues, timers, ratings, upgrades, objectives, and simple random events.
- A deterministic simulation engine that runs bounded ticks and can be paused, reset, sped up in limited ways, and replayed consistently for tests.
- A small set of reusable simulation primitives:
  - Resource ledger: add, spend, cap, unlock, and display resources.
  - Production rule: input resources plus time produce output resources or products.
  - Visitor flow: spawn visitors, choose an order or need, wait, receive service, rate, leave.
  - Facility rule: a station, shelf, habitat, route, ride, room, or machine with capacity and optional maintenance.
  - Upgrade rule: spend resources to change a bounded numeric property or unlock content.
  - Objective rule: complete a goal, tutorial step, milestone, quest, rating target, or timed challenge.
  - Event rule: weather, rush hour, broken ride, festival, rare customer, crop season, or repair need.
- A theme-to-system planner that maps prompt language into a template and a short list of entities while keeping all values inside schema constraints.
- An asset pipeline that can create or select sprites and icons for shops, products, visitors, animals, plants, machines, routes, and decorative items with approve/retry before generated assets are applied.
- A compact management UI layer in the runtime for resource counters, queue status, objective progress, upgrade buttons, timers, and alerts.
- Editor controls for both visual layout and rules. Kids should be able to move stations or habitats on the map and also edit prices, names, recipes, and upgrade choices through safe controls.
- Simulation event logging for research and debugging, including template selected, operations applied, generated system counts, play starts, objective completions, safety blocks, and validation failures.

## Game-Authoring Model Implications

The current direction, where AI produces bounded domain operations against a validated Pixi JSON game document, is the right foundation. Tycoon prompts require the document model to separate four layers:

- Theme layer: title, setting, tone, object names, art prompts, color palette, and approved assets.
- Layout layer: tile map, rooms, stations, shelves, paths, habitats, routes, entrances, exits, and interactable positions.
- Simulation definition layer: resources, production rules, visitors, recipes, queues, schedules, upgrades, objectives, and event tables.
- Runtime state layer: current money, inventory counts, active timers, visitor instances, ratings, unlocked upgrades, completed objectives, and play-session progress.

The game document should store the authored definition and default starting state. It should not store arbitrary generated code. It should version changes through existing game_document_versions so children can safely iterate. Runtime progress should either be session-only for early slices or stored in a separate play-state table later, because simulation progress can change frequently and should not create a new document version on every coin or timer tick.

The authoring model should support "simple first, expandable later." For example, a bakery game can begin with one counter, one product, one customer type, one timer, one currency, and one oven upgrade. Later Chatty edits can add recipes, custom cakes, ratings, workers, or rush hours as additional structured operations.

## AI Prompt Interpretation Requirements

The prompt interpreter should produce a structured plan before operations are applied. For tycoon prompts, that plan should include:

- Primary template: shop/service, farm/garden, habitat/venue, transit/delivery, resource/base, creator/career, sports/team manager, or hybrid.
- Theme nouns: setting, player role, visitors, products, resources, facilities, hazards or problems, and decorative motifs.
- Core loop: gather, produce, serve, earn, upgrade, expand, and repeat.
- Scope level: tiny, starter, advanced, or unsupported-for-now.
- Age-fit simplification: inferred from child age band and prompt complexity.
- Safety checks: real-money mechanics, gambling-like rewards, unsafe chat, personal data, violence, branded copying, or inappropriate visitor content.
- Required operations: create or update entities in the game document using bounded operations only.
- Clarification need: ask only when the prompt cannot be safely or coherently reduced to a playable starter version.

The AI should be allowed to say, in product voice, "I can make the starter version with one shop, three items, and upgrades first." It should not promise online co-op, true offline earning, arbitrary AI NPC chat, or complex autonomous economies before those capabilities exist.

For overambitious prompts, the interpreter should collapse complexity into a teachable starter loop:

- "Space station with oxygen, power, and alien visitors" becomes oxygen and power counters, one repair station, one visitor request type, and one upgrade.
- "Theme park with guests, rides, money, and breakdowns" becomes one path, two rides, guest happiness, ticket coins, and occasional maintenance.
- "Ecology sim with predators, plants, weather, and pollution" becomes three meters and simple cause-effect rules rather than an open-ended ecosystem.

## Game Runtime/Editor Requirements

Runtime should support a top-down Pixi-rendered play area plus a lightweight HUD. The play area can show visitors entering, walking to stations, waiting, receiving service, leaving ratings, or interacting with habitats and routes. The HUD should show only the core resources and current goals by default, with deeper details available in editor mode.

Minimum runtime capabilities for a first tycoon slice:

- Deterministic tick loop with fixed simulation step.
- Spawn points and paths for visitors or orders.
- Interactable stations with capacity one or more.
- Timers for growth, cooking, service, repair, or travel.
- Resource counters and capped inventories.
- Upgrade buttons that spend in-game resources and modify approved properties.
- Objective completion state and end-of-run milestone state.
- Reset or replay support for testing generated documents.

Editor requirements:

- Visual placement tools for stations, shelves, habitats, paths, entrances, and decorative items.
- Rule panels for resources, recipes, customer types, timers, prices, ratings, and upgrades.
- Template presets so children can switch between "bakery," "zoo," "farm," "museum," "space station," or "bus route" without editing raw JSON.
- Chatty-generated changes previewed as readable diffs before applying when they affect economy values, many entities, or generated assets.
- Validation warnings that are understandable to children, such as "This recipe needs flour, but the game has no way to get flour yet."
- A playtest mode that starts from a clean default state so the child can test balance after edits.

## Data Model Implications

The existing game_documents and game_document_versions model should remain the authoritative design history. A future management schema can be added inside the versioned document rather than creating separate product tables for every game object at first.

Recommended document additions:

- `simulation.kind`: management template identifier.
- `simulation.resources`: bounded resource definitions with display names, icons, starting amounts, caps, and visibility.
- `simulation.inventory`: product or item counts that may be generated, sold, consumed, or unlocked.
- `simulation.facilities`: stations, habitats, machines, rooms, shelves, routes, rides, or counters with placement and capacity.
- `simulation.recipes`: input, output, duration, station requirement, and optional skill or upgrade requirement.
- `simulation.visitors`: visitor types, spawn rules, orders, patience, needs, ratings, and reward behavior.
- `simulation.upgrades`: cost, prerequisite, effect, max level, and display copy.
- `simulation.objectives`: tutorial steps, milestones, win conditions, or recurring quests.
- `simulation.events`: bounded random or scheduled events with safe effects.
- `simulation.balanceProfile`: generated difficulty and economy constants selected from versioned presets.
- `simulation.startState`: resettable starting runtime state.

If persistent play progress is later required, add a separate play-state record keyed by child profile, project, and document version. That record should contain derived runtime progress, not authored game rules. This avoids version-history noise and makes rollback clearer.

Events should continue to be append-only. New event payloads should avoid raw child text unless ai_logging consent permits it, and should log structured metadata such as template type, count of resources, count of visitors, validation outcome, and safety classification.

## Safety/Privacy/Consent Considerations

- Parent-only auth, child profiles, pseudonymization, append-only events, and consent-gated AI logging remain non-negotiable.
- Raw prompts and AI responses for tycoon generation should only enter ai_interactions when the relevant consent scope is active. Otherwise, store only structured non-identifying metadata.
- Safety-triggering prompt text must remain encrypted at rest in safety_events.
- Real-money mechanics should be blocked. The app should not generate ads, paid loot boxes, purchases, subscriptions, cash-out mechanics, real brand storefronts, or prompts that teach monetization dark patterns to children.
- "Mystery boxes" and "gems" can exist only as earned, fictional, non-purchasable in-game rewards, and the UI should avoid casino-like presentation.
- Offline earning is high risk for expectation management and engagement design. Early versions should avoid real offline accrual and instead support "welcome back bonus" from a bounded, non-time-exploitative rule if the product chooses to support it later.
- Visitor names, NPC dialogue, reviews, and generated book/game/song titles should avoid personal data and unsafe text. Use curated templates or moderated model output.
- Management prompts about schools, clubs, streamers, social ratings, or customer reviews should avoid bullying, appearance scoring, body shaming, or popularity pressure.
- Economy and ratings systems should be framed as game feedback, not child evaluation.
- If sharing or leaderboards are later combined with tycoon games, that belongs to the multiplayer/sharing architecture and should not be smuggled into this category's first implementation.

## UX Requirements

- Start with a playable scene, not a blank planning form. A child who types "make a pizza shop tycoon" should quickly see a counter, customers, orders, coins, and one upgrade.
- Use progressive disclosure. Show the main resource, current task, and one upgrade first; hide advanced values in editor panels.
- Favor visual controls over raw numbers for younger users: sliders for speed, steppers for prices, toggles for weather or rush hour, swatches for themes, and icon buttons for adding stations.
- For older users, expose compact rule panels with tables or rows for recipes, visitor types, upgrades, and events.
- Explain constraints as choices: "Starter version" with a few selected systems, plus suggested next edits such as "add workers," "add recipes," or "add customer reviews."
- Use safe economy language: coins, tickets, stars, points, ratings, and unlocks. Avoid "buy with real money" language.
- Make balance visible. If an edit makes service impossible, show a validation message and an automatic fix option.
- Support undo/version history because generated economy edits can make a game unfun.
- Keep generated asset approval in the loop. If the AI proposes shop icons, products, visitors, or animals, generated images should require approve/retry before entering the public game.
- Provide age-fit defaults. Younger users get simple labels and big buttons; older users get more control over route timing, ratings, upgrade effects, and resource budgets.

## Technical Risks

- Scope explosion: management prompts naturally pull in many interconnected systems. The product needs explicit template limits and operation budgets.
- Balance failure: generated prices, timers, rewards, and upgrade costs can make games too slow, too fast, impossible, or trivial. Use preset balance profiles and deterministic validation simulations.
- Runtime complexity: many visitors, timers, routes, and resources can affect performance. Cap entity counts and simulation tick work.
- Document schema drift: adding tycoon-specific fields ad hoc could fragment the game document model. Add versioned simulation modules with validators and migrations.
- UI density: tycoon editing can become a spreadsheet. Keep the first editor visual and template-driven, with advanced panels only where useful.
- Unsafe monetization patterns: coins, gems, mystery boxes, and offline earning can look like real app monetization. Product copy and generation rules must make them fictional, earned, and bounded.
- Persistence ambiguity: children may expect their shop to keep earning while away. Decide early whether play progress persists, resets per playtest, or grants a capped welcome-back bonus.
- Asset volume: shops, products, customers, animals, and decorations can require many assets. Start with reusable icon/sprite packs and generate only a few high-impact custom assets.
- IP copying: prompts may reference familiar games or tycoon brands. The AI should extract generic mechanics and themes rather than copying names, art, or exact layouts.
- Testing generated content: simulation games require validation beyond schema shape. Automated playthroughs and invariant checks are needed.

## Proposed Implementation Slices

Because this is multi-slice architecture work, create or update an ExecPlan before implementation. Suggested slices:

1. Management prompt interpretation contract
   - Define template taxonomy, structured planner output, safety classifications, and operation budgets.
   - Add pure validation tests for prompt-to-plan examples from this category.

2. Management document schema module
   - Add versioned schema support for resources, facilities, visitors, recipes, upgrades, objectives, and start state.
   - Add validators that reject impossible references, unsafe value ranges, and unsupported fields.

3. Deterministic simulation core
   - Implement a pure simulation reducer for resources, timers, visitor queues, service completion, upgrades, and objectives.
   - Test with fixed seeds and invariant checks.

4. First playable shop/service template
   - Generate a bakery, pizza shop, or cafe starter game with one room, one customer type, one product, one timer, one currency, and one upgrade.
   - Render with the existing Pixi JSON runtime path plus a small HUD.

5. Editor controls for management rules
   - Add visual placement for stations and safe rule panels for product name, price, timer, reward, and upgrade cost.
   - Keep raw JSON hidden.

6. Chatty structured edits for management games
   - Support bounded operations such as addResource, addRecipe, updateTimer, addUpgrade, addVisitorType, renameProduct, and addObjective.
   - Show readable previews for higher-impact edits.

7. Safety and economy guardrails
   - Block real-money, ads, casino-like random purchases, unsafe reviews, and unsupported online features.
   - Add child-friendly constrained alternatives.

8. Additional templates
   - Add farm/garden, zoo/habitat, venue/museum, route/delivery, and resource/base templates only after the shop/service loop is validated.

9. Optional persistent play state
   - If product strategy requires progress across sessions, add play-state persistence separate from game document versions.
   - Keep offline accrual capped or defer it.

## Validation Strategy

- Schema validation: every generated management document must pass strict validators before it can be saved or played.
- Prompt fixture tests: use representative prompts from each age band to verify template selection, scope reduction, safety classification, and structured operations.
- Simulation invariant tests: run deterministic ticks to ensure resources never go below zero, timers complete, visitors leave, objectives can complete, upgrades respect caps, and invalid references are rejected.
- Balance smoke tests: simulate short play sessions for generated games and assert that the first reward, first upgrade, and first objective are reachable within target time ranges.
- UI E2E tests: create a starter management game, edit a product or timer, save, enter play mode, serve visitors, buy an upgrade, and confirm the preview reflects the change.
- Safety tests: verify prompts requesting ads, real-money purchases, paid loot boxes, open chat, or unsafe reviews are blocked or converted to safe alternatives without mutating the game document.
- Consent tests: verify AI interaction logging strips raw prompt/response fields when ai_logging consent is off and preserves append-only encrypted safety logging for blocked prompts.
- Regression corpus: keep a small curated set of category prompts by age band as fixtures so future model or schema changes do not silently change template selection or generated capabilities.
- Manual review: periodically play generated games from this category to assess whether they feel understandable to younger kids and satisfy older users' desire for meaningful systems without overpromising.
