# Story Adventure RPG Category Architecture Plan

## Category Name

Story, Adventure, Quest, and RPG.

This category covers starter prompts where the main request is a narrative or
quest-driven game: exploration, NPCs, dialogue, clues, inventories, story
chapters, branching choices, endings, RPG-lite progression, relationship state,
and authored scenes. The category contains 116 prompts: 7 from ages 5-7, 38
from ages 8-10, 49 from ages 11-13, and 22 from ages 14-17.

## Representative Prompt Patterns

- Gentle rescue stories: lost teddy, lost star, soup delivery, magic stickers,
  village repair, dragon who lost its fire.
- Treasure and exploration loops: caves, pirate islands, treasure maps,
  hidden rooms, floating islands, train stations, space stations, lighthouses.
- Quest structures: collect three feathers, repair playground slides, help
  animals, find map pieces, unlock a bridge, main quests plus side quests.
- NPC dialogue and memory: talking books, quest givers, animal helpers,
  villagers with secrets, relationship bars, NPCs remembering help, promises,
  and prior quests.
- Branching stories: choose your path, funny wrong choices, secret endings,
  dialogue that changes trust, endings that change after a final choice.
- Mystery and clue systems: detective notebooks, clue boards, message clues,
  photos, accusations, spooky but non-graphic mysteries.
- RPG-lite systems: class choices, badges, movement powers, inventory items,
  party members, friendship levels, gear upgrades, ship upgrades.
- Authoring-tool requests: write my own dialogue, quest editor, cutscene
  editor, speech bubbles, dialogue portraits, map markers, quest checkboxes.
- Overambitious requests: huge RPG, every choice changing the story, procedural
  islands, AI NPC memory, no bugs, open "do anything" story worlds.

## User Needs By Age Band

- Ages 5-7 need story play to become concrete immediately. Their prompts are
  short, gentle, object-centered, and often imply one simple quest goal. They
  need the app to turn "save a teddy" or "books talk" into a playable scene
  without asking them to define rules, maps, or state.
- Ages 8-10 start asking for recognizable adventure features: treasure doors,
  maps, backpacks, funny choices, animal quest givers, chapters, safe bosses,
  and simple saves. They need guided templates, visible quest progress, and
  small decisions that make the game feel personalized.
- Ages 11-13 are the densest group and ask for richer systems: dungeons, keys,
  riddles, character classes, relationship meters, dialogue tone, cutscenes,
  daily quests, quest editors, season-gated quests, mystery boards, and NPC
  memory. They need composable authoring controls with enough structure to
  prevent sprawling unfinished games.
- Ages 14-17 ask for more intentional narrative design: moral choices, factions,
  party roles, inventory-gated dialogue, alternate endings, interactive comics,
  message-based storytelling, and state changes across scenes. They need
  transparent constraints, editable story graphs, and tools that support
  polish without promising unconstrained RPG generation.

## Required Product Behaviors

- Convert vague story prompts into a small playable adventure seed with a clear
  player goal, start location, one to three NPCs, one quest, and a win state.
- Ask follow-up questions only when the missing choice would materially change
  the first playable version; otherwise choose a safe default and make it
  editable.
- Maintain a visible quest log that tracks objectives, required items,
  completed tasks, and next hints.
- Support NPC dialogue with bounded choices, safe tone options, and stateful
  responses based on quest progress.
- Support simple inventory: collect, use, trade, unlock, and inspect items.
- Support branching at a limited scope: one or two meaningful choice points,
  unlockable dialogue, or alternate endings, rather than unrestricted story
  trees.
- Support chapters or scenes as a first-class way to break bigger requests into
  playable pieces.
- Support safe mystery and spooky modes that rely on clues, atmosphere, puzzles,
  and surprise without graphic harm.
- Support non-combat resolution paths such as helping, talking, repairing,
  trading, learning, solving riddles, and befriending a boss.
- Save generated story state as validated game document data and version every
  accepted AI change.

## Required System Capabilities

- A story-game template layered on the existing Pixi JSON top-down document,
  with rooms, entrances, NPCs, interactables, items, quests, dialogue nodes,
  and triggers as validated data.
- A bounded operation vocabulary for Chatty edits, such as add scene, add NPC,
  add quest, add item, add dialogue choice, connect scene, set objective,
  attach clue, set ending, and add cutscene beat.
- A narrative constraint checker that enforces document limits: maximum scenes,
  NPCs, dialogue nodes, inventory items, quest steps, endings, and branches per
  generated slice.
- Quest validation that detects impossible quests, missing target items,
  unreachable scenes, orphaned dialogue nodes, duplicate rewards, circular
  requirements, and missing win states.
- Dialogue safety filtering before persistence and before runtime display,
  including checks for personal information requests, bullying, romance/sexual
  content, graphic violence, self-harm, and adult themes.
- Age-aware generation defaults that change complexity without exposing age as
  a raw prompt variable to the child UI.
- A first-playable generator that produces small, complete games before adding
  optional polish.
- Asset pipeline integration for character portraits, item icons, backgrounds,
  and NPC sprites with the existing approve/retry gate before assets apply.
- Observability through append-only events and consent-gated AI interaction
  detail rows, preserving pseudonymization and encrypted safety events.

## Game-Authoring Model Implications

Story Adventure RPG should not be modeled as arbitrary script generation. It
should be modeled as a constrained content graph inside a validated game
document.

Recommended document concepts:

- Scenes: named locations with tilemap or background, spawn point, exits,
  ambient description, and optional scene state.
- Actors: player, NPCs, companions, and optional safe enemies, each with role,
  sprite, portrait, dialogue entry point, movement behavior, and state flags.
- Interactables: doors, books, chests, clue objects, switches, repair targets,
  and readable signs.
- Items: inventory objects with icon, description, tags, ownership, and allowed
  use targets.
- Quests: objective graph with active, complete, blocked, and failed states;
  scoped to a scene or chapter.
- Dialogue: small choice graph with child-safe text, responses, conditions,
  effects, and fallback lines.
- Triggers: enter scene, talk to NPC, collect item, use item, complete quest,
  make choice, timer tick, or inspect clue.
- Endings: named completion states with conditions, summary text, and replay
  hooks.

The authoring model should favor reusable primitives over genre-specific one
offs. "Detective notebook," "quest log," "relationship meter," and "faction
trust" can all be represented as tracked facts and UI projections, with strict
limits on how many facts a first version may create.

## AI Prompt Interpretation Requirements

- Classify each prompt into intent facets: story seed, setting, protagonist,
  main goal, quest verbs, NPC roles, items, scenes, tone, conflict level,
  branching request, persistence request, and explicit safety constraints.
- Preserve kid phrasing where useful for names and flavor, but normalize into
  safe, clear document fields.
- Treat branded or familiar genre references as design shorthand, not as
  license to clone protected content or characters. Convert to generic
  mechanics such as top-down dungeon, key puzzle, badge unlock, or dialogue
  choice.
- Resolve contradictions by prioritizing safety and the smallest playable
  version. For example, "pirate but only treasure not fighting" becomes
  exploration, riddles, maps, and non-combat obstacles.
- Convert overambitious requests into a staged plan surfaced to the child:
  playable intro now, optional later additions for more scenes, quests, or
  endings.
- Generate structured operations only. AI output should never include arbitrary
  application code, unvalidated scripts, database writes, or direct asset
  mutations.
- Include repair metadata when AI proposes a graph edit: affected nodes,
  required validation checks, rollback target, and child-facing summary.
- Use age band to tune output length, number of choices, reading level, and
  editor affordances. Younger users get one clear choice at a time; older users
  can handle visible graphs and advanced toggles.

## Game Runtime/Editor Requirements

- Top-down exploration runtime with keyboard and touch movement, interaction
  prompts, camera follow, collision, scene transitions, and pause-safe state.
- Dialogue UI with readable text, two to four bounded choices, portrait slots,
  skip/advance controls, and a clear indication when a choice changes a quest
  or relationship state.
- Quest log UI with current objective, optional hint, completed steps, and
  map marker support.
- Inventory UI with item icons, descriptions, use/drop rules, and simple drag
  or select-to-use interaction.
- Clue notebook UI for mystery prompts, backed by the same tracked fact system
  as quests and inventory.
- Cutscene-lite system using scripted beats: move actor, show speech bubble,
  wait, emote, give item, unlock exit, change scene.
- Editor panels for story map, NPCs, quests, dialogue, inventory, and playtest
  state. Younger modes should hide graph complexity behind cards and previews.
- Inline validation warnings that explain broken story logic in kid-friendly
  language, such as "The key is not placed anywhere yet."
- Playtest reset controls for testing different branches without corrupting
  the authored document.
- Runtime limits for text volume, active entities, simultaneous triggers, and
  graph traversal to keep games responsive and debuggable.

## Data Model Implications

- Continue storing the canonical game as a versioned game document, with story
  content represented as validated JSON inside game_documents and
  game_document_versions.
- Separate authored state from play-session state. The document defines quests,
  items, dialogue, and scenes; a session stores which facts, inventory items,
  quest steps, and endings the player reached.
- Represent narrative progress as typed facts rather than arbitrary key-value
  strings. Example fact types: talked_to_npc, has_item, used_item_on_target,
  completed_objective, relationship_delta, unlocked_scene, chose_dialogue,
  discovered_clue.
- Store AI edit proposals as structured operations with before/after version
  references, validation status, child-facing explanation, and safety outcome.
- Keep raw prompts and responses subject to the existing consent gate. If
  AI logging consent is off, persist only permitted operational metadata.
- Store safety events append-only with encrypted trigger content when blocked
  or escalated content appears in prompts, generated dialogue, or user-authored
  story text.
- Asset records should retain approval status, source prompt metadata allowed
  by consent, storage location, and document references after promotion.
- Future collaboration or sharing should not be required for this category's
  first implementation. If added later, shareable story text requires separate
  review, moderation, and parent consent flows.

## Safety/Privacy/Consent Considerations

- Keep parent-only auth, child profiles, pseudonymization, append-only events,
  and consent-gated AI logs as fixed constraints.
- Treat story text as high-risk user-generated content because children may
  enter names, school details, friend conflicts, fears, or sensitive personal
  stories.
- Run safety checks on three surfaces: the child prompt, AI-generated story
  content, and any child-authored dialogue edits.
- Avoid soliciting personal information. NPC memory should remember in-game
  facts, not real names, locations, contact details, school names, or private
  identity data.
- Bound relationship systems to friendship, trust, teamwork, kindness, and
  rivalry. Do not support romance, sexual content, coercion, grooming-like
  dynamics, or private chat simulation.
- Convert combat-heavy or scary prompts into kid-safe alternatives unless the
  prompt already does so. Use safe scares, non-graphic danger, problem solving,
  and non-combat endings.
- For mystery and accusation mechanics, avoid real-world crime detail, weapons,
  graphic harm, or punitive framing. Prefer missing objects, pranks, puzzles,
  mistaken identity, and repair/restoration.
- NPC AI memory must be constrained to the game document and session facts.
  It should not be open-ended conversational memory.
- Admin review surfaces must respect consent: raw AI text only when allowed,
  encrypted safety triggers only server-side for authorized admin views.
- Any future sharing or publishing of narrative games requires parent consent,
  moderation, reporting, takedown, and limits on externally visible text.

## UX Requirements

- The first response to a story prompt should produce a playable "chapter 1"
  quickly, not a blank planning form.
- Use a "story recipe" preview before applying large edits: hero, place, goal,
  helper, obstacle, item, ending.
- Offer kid-friendly scope controls: "Make it playable," "Add another quest,"
  "Add a character," "Add a clue," "Make a second ending."
- Show story structure visually as a map of places and quest cards, not as a
  raw graph by default.
- Provide direct edit cards for NPC dialogue, quest steps, items, and endings.
- For ages 5-7, prefer icon-led choices, read-aloud friendly text, and one
  objective at a time.
- For ages 8-10, expose backpack, quest log, maps, simple dialogue choices,
  and chapter saves.
- For ages 11-13, expose quest editor, clue board, relationship meters,
  cutscene beats, and branching preview.
- For ages 14-17, expose advanced story graph views, conditions, faction/trust
  state, alternate endings, and polish controls while keeping validation
  visible.
- When the app defers a request, it should offer a bounded substitute. Example:
  "I can make the first island with one crew member and one upgrade now."
- Make validation errors actionable and playable: highlight the broken story
  element and offer a one-click repair operation.

## Technical Risks

- Narrative graph complexity can grow faster than the current editor/runtime
  can validate, test, or explain.
- AI-generated branches can create impossible quests, dead ends, unreachable
  scenes, inconsistent NPC memory, or endings without required conditions.
- Raw story text increases privacy and safety exposure, especially around
  personal information, bullying, scary content, and relationship dynamics.
- Runtime text-heavy UI may be hard to use on mobile or for younger readers.
- Procedural or "AI NPC memory" requests could be mistaken for open-ended
  chatbots unless tightly constrained to document facts.
- Asset generation for many NPC portraits, icons, and backgrounds can become
  expensive and slow without batching, placeholders, and approval gates.
- Existing top-down Pixi JSON paths may need new interaction and UI layers
  before they can support dialogue, inventory, cutscenes, and quest state.
- Testing combinatorial story branches is harder than testing simple arcade
  loops; validation tools must become part of the authoring pipeline.
- Older users may notice constraints and ask for freeform scripting; the app
  needs transparent limits without exposing unsafe implementation escape hatches.

## Proposed Implementation Slices

1. Story document schema extension: add scenes, NPCs, dialogue nodes,
   interactables, inventory items, quests, triggers, and endings to the
   validated Pixi JSON document model.
2. Story validation engine: detect missing links, unreachable scenes, broken
   quest objectives, orphaned items, invalid dialogue effects, and absent win
   states.
3. Minimal top-down story runtime: render one scene with movement, collision,
   NPC interaction, dialogue, item pickup, and quest completion.
4. First-playable story generator: turn a starter prompt into one scene, one
   NPC, one quest, one item or clue, and one ending through structured Chatty
   operations.
5. Quest log and inventory UI: add runtime and editor surfaces for current
   objective, collected items, item use, and completion feedback.
6. Dialogue editor and safe text pipeline: support bounded dialogue choices,
   child-authored lines, validation, consent-aware logging, and safety checks.
7. Multi-scene and chapter support: add scene transitions, chapter saves,
   map markers, and small branching paths.
8. Mystery and clue-board layer: add clue facts, notebook UI, accusation or
   solution ending, and safe mystery constraints.
9. Relationship and faction-lite state: add trust/friendship meters, party
   member abilities, and dialogue conditions without open-ended NPC memory.
10. Cutscene-lite editor: add speech bubbles, actor movement beats, emotes,
   item rewards, and scene-change beats.
11. Asset approval integration: generate and approve portraits, item icons,
   backgrounds, and NPC sprites before applying them to the document.
12. Advanced authoring controls: story map graph, branch preview, repair
   suggestions, and playtest branch reset for older users.

## Validation Strategy

- Unit-test story document normalization, operation application, and graph
  validation as pure logic.
- Integration-test document versioning so accepted story edits create new
  versions and rejected or invalid edits leave the prior version intact.
- Integration-test consent behavior for AI interaction logging with raw text
  allowed and disallowed.
- Integration-test safety event writes for blocked story prompts and unsafe
  generated dialogue, including encrypted trigger content.
- Playwright-test the first-playable flow: child enters a story prompt, Chatty
  proposes a bounded edit, the document updates, and the runtime can complete
  the quest.
- Playwright-test the editor flow for adding an NPC dialogue choice, collecting
  an item, and completing a quest.
- Add property-style validation cases for generated graphs: no unreachable
  required objectives, no missing item locations, no dialogue effects pointing
  at absent facts, and at least one reachable ending.
- Build prompt fixture tests from this category across all age bands, including
  gentle 5-7 rescue prompts, 8-10 inventory quests, 11-13 branching mysteries,
  and 14-17 faction or alternate-ending prompts.
- Run performance checks on worst-case document limits for dialogue nodes,
  quest steps, active facts, and rendered interactables.
- Include self-review for documentation-only slices and full repo review for
  any later implementation slices that touch runtime, editor, auth, consent,
  safety, or persistence boundaries.
