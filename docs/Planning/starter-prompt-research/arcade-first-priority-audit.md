# Arcade-First Priority Audit

Audit date: 2026-06-09

Source files:

- `docs/Planning/starter-prompt-research/prompts/all-prompts.md`
- `docs/Planning/starter-prompt-research/categories/index.md`
- `docs/Planning/starter-prompt-research/categories/category-01-arcade-action.md`
- `lib/starter-prompts/templateCatalog.ts`
- `lib/starter-prompts/capabilityRegistry.ts`

## Decision Summary

The prompt corpus supports making arcade-style starter games the first fully
fleshed game family. Arcade action is the largest primary category by a wide
margin: 389 of 1500 prompts, or 25.9 percent. The next largest category is
racing/sports at 140 prompts, or 9.3 percent.

This should not become a separate engine. The right product move is to keep the
Pixi JSON document/runtime foundation and make arcade starter kits the first
polished prompt-to-play surface on that foundation.

The current code has already started in this direction:

- `pixi-catch-avoid-arcade` is available in the starter template catalog.
- `arcade-catch-avoid-loop` is marked `supported_now`.
- `arcade-score-timer-loop` remains deferred for broader arcade loops.

So the near-term focus is not "start arcade from zero." It is "deepen the
arcade family from the narrow catch/avoid starter into a small set of reliable,
high-frequency arcade kits."

## Category Demand

| Rank | Category | Prompts | Share | 5-7 | 8-10 | 11-13 | 14-17 |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Arcade Action and Reflex Loops | 389 | 25.9% | 84 | 150 | 132 | 23 |
| 2 | Racing, Driving, and Sports | 140 | 9.3% | 34 | 44 | 35 | 27 |
| 3 | Puzzle, Logic, and Programming Challenges | 127 | 8.5% | 20 | 42 | 38 | 27 |
| 4 | Pet, Creature, Care, and Collection | 124 | 8.3% | 22 | 45 | 39 | 18 |
| 5 | Story, Adventure, Quest, and RPG | 116 | 7.7% | 7 | 38 | 49 | 22 |
| 6 | Tycoon, Management, and Life Simulation | 109 | 7.3% | 14 | 29 | 41 | 25 |
| 7 | Combat, Bosses, and Ability Arenas | 104 | 6.9% | 10 | 35 | 43 | 16 |
| 8 | Avatar, Dress-Up, Decoration, and Customization | 84 | 5.6% | 14 | 20 | 24 | 26 |
| 9 | Platformers and Obstacle Traversal | 84 | 5.6% | 16 | 39 | 17 | 12 |
| 10 | Music, Rhythm, and Performance | 79 | 5.3% | 16 | 18 | 26 | 19 |
| 11 | Sandbox, Building, Crafting, and World Simulation | 74 | 4.9% | 9 | 22 | 27 | 16 |
| 12 | Multiplayer, Sharing, Publishing, and Persistence | 70 | 4.7% | 4 | 18 | 29 | 19 |

Age-band leaders:

- Ages 5-7: arcade leads with 84 prompts, then racing/sports with 34.
- Ages 8-10: arcade leads with 150 prompts, then pets/creatures with 45.
- Ages 11-13: arcade leads with 132 prompts, then story/adventure with 49.
- Ages 14-17: demand spreads out; racing/sports and puzzle/logic lead with 27
  each, customization has 26, and arcade has 23.

Interpretation: arcade is the strongest demand signal for ages 5-13, which is
also where immediate playability and low-friction feedback matter most. Older
teens ask for more systems depth, so arcade can still be useful there, but it
needs honest constraints and deeper tuning controls.

## Arcade Starter-Kit Archetypes

These archetypes are not a replacement taxonomy. They are implementation
targets inside the arcade category, chosen by prompt frequency, runtime reuse,
and UX simplicity.

| Priority | Starter kit | Representative prompts | Why it comes here |
|---:|---|---|---|
| 1 | Catch/avoid | "catch eggs but not rocks", "stars fall and i catch them in a bucket" | Already represented by the available `pixi-catch-avoid-arcade` template; low complexity; great first-play clarity. |
| 2 | Dodge/collect survival | "rocket dodge asteroids and get space gems", "fast neon dodge game" | Reuses movement, collision, score, lives, hazards, and difficulty scaling without adding projectiles or maze AI. |
| 3 | Soft shooter/wave arcade | "space ship game where i shoot bubbles at asteroids", "retro arcade shooter" | Best fit for Galaga-like requests; adds projectiles, waves, safe combat transformations, and enemy routines. |
| 4 | Snake/maze/dot collector | "fish swims and eats tiny dots", "snake game but the snake is a noodle", maze chase prompts | Best fit for Pac-Man-like requests, but grid rules, path validation, and chase behavior make it a later arcade kit. |
| 5 | Flappy/runner/lane | "Flappy Bird but with a cupcake", "subway run but with a duck" | High-recognition patterns, but side-view scrolling and jump feel can pull toward platformer work. |
| 6 | Brick-breaker/paddle | "move a paddle like brick breaker", breakout prompts | Small surface area, but less central to the existing top-down Pixi work and prompt volume. |
| 7 | Physics/carnival toys | claw machine, slingshot, orbit, magnet, stacking, balance | Delightful, but physics feel and fairness are higher risk. Keep as later specialized slices. |

## Recommended First Three Kits

1. Catch/avoid hardening

   Start from the existing `pixi-catch-avoid-arcade` path. Broaden prompt
   interpretation beyond exact examples, polish first-play feedback, make
   touch and keyboard controls feel fair, expose retry and difficulty defaults,
   and add fixture coverage across age bands.

2. Dodge/collect survival

   Add a starter where the player moves through a bounded field, avoids moving
   hazards, collects optional rewards, and survives until a goal is reached.
   This shares most catch/avoid systems but changes hazard motion from falling
   objects to field movement. It is a good bridge toward racing hazards,
   combat avoidance, and maze-chase games.

3. Soft shooter/wave arcade

   Add a safe Galaga-like starter after the core arcade loop feels reliable.
   This needs projectile rules, wave spawning, hit outcomes, cooldowns, and
   non-graphic framing such as bubbles, paint, stars, snowballs, or shields.
   It should not ship before the product can explain and enforce safe combat
   transformations.

## Pac-Man-Like Scope Note

Pac-Man-style requests should be treated as important but not first. A full
Pac-Man-like starter implies grid maps, pellet collection, maze validation,
enemy pathing, chase/scatter states, power states, and level layout tools. A
smaller "dot collector maze with simple patrol hazards" can come before a full
chase game, but the first arcade family should avoid making maze AI the core
runtime blocker.

## Top-Down Adventure Scope Note

Top-down adventure should remain on the roadmap, but not as the first fully
fleshed game type. It is still valuable because story, puzzle, creature,
customization, and exploration prompts need scenes, items, dialogue, quests,
and inventory. Those systems are more content-graph-heavy than arcade loops.

The practical sequence is:

1. Keep the Pixi V1 document/runtime foundation.
2. Deepen arcade starter kits first.
3. Use the same validated document and operation layer for top-down adventure
   once arcade first-play trust is stronger.

## Next Implementation Slices

Future code slices should follow the repository TDD workflow. Suggested order:

1. Broaden catch/avoid prompt fixtures and starter interpretation.
2. Harden catch/avoid runtime UX: controls, retry, difficulty, summary, and
   play telemetry.
3. Add a dodge/collect survival template, capability, fixtures, generation,
   validation, and runtime behavior.
4. Add a soft shooter/wave template only after safe projectile and encounter
   rules are validated.
5. Add a snake/maze/dot-collector template after grid/path validation and
   simple hazard routines exist.

The living implementation roadmap for these slices is
`docs/Planning/starter-prompt-research/arcade-game-creation-execplan.md`.

## Validation Gates For Future Code

- Fixture tests for template selection across the arcade prompt examples.
- Unit tests for operation reducers, score/life changes, timers, spawners,
  collision outcomes, retry state, and difficulty caps.
- Renderer or browser smoke tests proving generated arcade documents render
  nonblank and are playable.
- Playwright coverage for create, play, retry, Chatty edit, save, reload, and
  restore.
- Consent and safety tests proving raw prompt storage remains gated, blocked
  prompts do not mutate documents, and safety events remain encrypted.
