# Phase 1.5 Manual Test Runbook: Arcade Hazard Variety

Use this runbook to decide whether Phase 1.5 is ready to unlock Phase 2 S6. The
integration PR must remain open and unmerged while testing. Running these tests
does not authorize Phase 2; Tony's explicit acceptance does.

## Local setup and launch

1.  Open a terminal in the worktree for `feat/ai-first-semantic-starters` and
    confirm the branch:

        git branch --show-current

    Expected: `feat/ai-first-semantic-starters`.

2.  Synchronize without rewriting history, then use the pinned Node runtime and
    install dependencies if needed:

        git pull --ff-only
        nvm use
        npm install

3.  Start local Supabase if it is not already running:

    npx supabase start

4.  Confirm `.env.local` exists at the repository root. It needs the local
    Supabase values documented in `docs/development/env.md`, plus
    `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `FMS_SAFETY_ENCRYPTION_KEY` for
    the live semantic and Chatty paths. Do not enable the `FMS_FAKE_*` variables
    for manual testing. Never paste secret values into screenshots or reports.

5.  Start the app:

    npm run dev

6.  Open `http://localhost:3000`. Sign up with a new local test email, complete
    onboarding with an age of at least 8 for the main matrix, and leave AI
    logging consent enabled. Use a separate age-6 profile for the protected
    profile check near the end.

7.  For a creation prompt, use **My Games** -> **New Game** -> **See plan** ->
    **Make it!**. Inspect the plan before confirming. In the editor select
    **Play**, move the player, collect the positive object, collide with a
    hazard, wait for a retry or timer result, and watch several spawn cycles.

Semantic catalog matching is intentionally approximate. A coherent equivalent
visual is acceptable when it clearly communicates the requested role. A wrong
game family, unrelated setting, duplicate art for distinct requested hazards,
or a hazard appearing inside or below the playfield is not acceptable.

## Creation and customization prompt matrix

Run at least the first twelve prompts. Prompts 1-6 create games; prompts 7-11
edit the game created by prompt 2. Prompt 12 is a separate creation-and-edit
flow that starts from its stated one-type game. Send each Chatty edit separately.

1. **Snowy sled-courier anchor**

   Prompt: `Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps, icicles, and falling branches.`

   Expected document: dodge/collect, three named hazard types, five reusable
   hazard members, and a snowy setting. Expected visuals: sled courier,
   lantern-like collectible, and three visibly distinguishable snow/ice/branch
   hazards. Warnings precede top, left, or right entry; nothing enters from the
   bottom.

2. **Tuned three-hazard bakery**

   Prompt: `Make a very hard bakery game where a mixing bowl catches berry tarts and avoids slow burnt toast, flour puffs, and fast weaving icy gusts, with three hazards at once, frequent spawns, and varied fast movement.`

   Expected document: catch/avoid, Very Hard difficulty, three types, five pool
   members, concurrency 3, frequent spawning, varied global motion, slow Burnt
   Toast, and fast weaving Icy Gust tuning. Expected visuals: one coherent
   bakery family with three distinct hazard appearances. Multiple hazards may
   be visible together and same-type instances need not move at identical
   speeds.

3. **Underwater current run**

   Prompt: `Build an underwater dodge game where a tiny diving craft gathers air bubbles and avoids jellyfish, drifting coral chunks, and spinning seaweed clumps.`

   Expected document: dodge/collect with three types and a five-member pool.
   Expected visuals: underwater environment, diving craft, bubbles, and three
   coherent but distinguishable hazards. Side-entry motion should look natural
   for drifting hazards.

4. **Rooftop recycling catch**

   Prompt: `Create a rooftop recycling game where a sorting cart catches clean cans and avoids sticky puddles, loose paper bundles, and wobbling vents.`

   Expected document: catch/avoid with three named types. Expected visuals:
   rooftop/recycling environment, cart, can-like reward, and three distinct
   rooftop hazards. Catching increases score; each unprotected collision costs
   only one life even when hazards overlap.

5. **Crystal cavern courier**

   Prompt: `In a glowing crystal cavern, make a courier collect moon gems while dodging falling shards, rolling stones, and sparkling dust clouds.`

   Expected document: dodge/collect with three types. Expected visuals: cavern,
   courier, gem reward, and distinct shard/stone/dust hazards. Straight,
   diagonal, or gentle weaving paths are all acceptable; no homing, bouncing,
   or teleporting motion should appear.

6. **Garden harvest at an easier level**

   Prompt: `Make an easy garden game where a flower cart gathers golden acorns and avoids thorn pods and muddy splashes.`

   Expected document: Easy difficulty, two types, five pooled members, and the
   protected low-density baseline of one active-or-warned hazard. Expected
   visuals: coherent garden art with distinguishable thorn and mud hazards.

7. **Independent density edit**

   Prompt in the bakery game's Chatty panel: `Add more hazards`

   Expected: simultaneous hazard concurrency rises by exactly one, within five
   and pool capacity. Difficulty, spawn frequency, speed, motion, type count,
   and type weights do not change. More hazards may be on screen together, but
   their spawn cadence should not suddenly accelerate.

8. **Independent frequency edit**

   Prompt: `Spawn hazards more often`

   Expected: frequency rises by one bounded step. Concurrency and difficulty do
   not change. New warnings occur sooner over time; missed or blocked spawn
   opportunities must not release as a later burst.

9. **Independent named speed edit**

   Prompt: `Make the burnt toast slower`

   Expected: only Burnt Toast future activations slow by one bounded step.
   Flour Puffs and Icy Gusts retain their prior type speeds, and hazards already
   active do not change velocity mid-path.

10. **Independent named motion edit**

    Prompt: `Make the flour puffs zigzag`

    Expected: only Flour Puff future activations gain the closed gentle-weave
    option. No random teleporting, sharp homing, or arbitrary curves appear;
    other hazard tuning remains unchanged.

11. **Independent abundance edit**

    Prompt: `Add more burnt toast`

    Expected: Burnt Toast receives a higher relative selection weight without
    adding a fourth type, expanding the five-member pool, or changing global
    concurrency/frequency. Over several cycles it should appear more often,
    not necessarily twice in every short sample.

12. **Atomic distinct-type edit**

    First create a one-type game with `Catch stars and avoid rocks`, then send:
    `Add falling branches as another hazard.`

    Expected: one compatible server-owned Falling Branches type and member are
    added together, with coherent visible art. The game remains playable after
    reload. Repeating distinct additions stops with friendly guidance once the
    game has three types; a failed addition leaves the document unchanged.

13. **Global motion edit**

    Prompt: `Make movement less predictable`

    Expected: global motion advances only one closed step from straight-only
    to mixed or mixed to varied. Motion remains deterministic and bounded.

14. **Global speed edit**

    Prompt: `Make hazards faster`

    Expected: future hazard activations speed up by one bounded step without
    changing frequency, concurrency, difficulty, types, or motion.

## Five-level comparison

Create a fresh three-type game with no explicit concurrency, frequency, speed,
or motion wording: `Make a mountain game where a courier collects lanterns and
avoids snow clumps, icicles, and branches.` Do not reuse the tuned bakery game;
its explicit concurrency override is intentionally independent of difficulty.
Set one difficulty at a time through Chatty: `Set difficulty to very easy`,
`Set difficulty to easy`, `Set difficulty to normal`, `Set difficulty to hard`,
and `Set difficulty to very hard`. Reload after each accepted edit and watch at
least three spawn cycles.

| Level     | Maximum active + warned hazards | What should feel different                               |
| --------- | ------------------------------: | -------------------------------------------------------- |
| Very Easy |                               1 | Slowest speed and sparsest baseline cadence              |
| Easy      |                               1 | Slightly faster and more frequent than Very Easy         |
| Normal    |                               2 | Two simultaneous active-or-warned hazards are possible   |
| Hard      |                               3 | Three simultaneous active-or-warned hazards are possible |
| Very Hard |                               5 | Up to all five pool members may be active or warned      |

At every level, warnings last at least 300 ms, entry begins completely outside
the top/left/right edge, no bottom spawn occurs, warnings do not cover one
another, and an accepted entry preserves visible reaction room. Effective
motion stays bounded; a path eventually exits instead of trapping a hazard on
screen permanently. Difficulty changes speed and cadence together, while the
independent Chatty edits above change only their named axis.

## Protected age-6 check

With a separate age-6 profile, create `Catch falling stars and avoid rocks`,
then send these canonical edits one at a time: `Make the game harder`, `Add more
hazards`, `Spawn hazards more often`, `Make hazards faster`, `Make the rocks
slower`, `Make movement less predictable`, `Make the rocks zigzag`, `Add more
rocks`, and `Add falling branches as another hazard.` The named edits use the
configured `rocks` label so they reach the young-player policy rather than
being declined as unknown targets. The game must retain Easy difficulty,
concurrency 1, straight-only motion, player speed 220, aligned
player/catch/hazard colliders, and no explicit global, named-speed, or frequency
override. Friendly unchanged guidance is expected for unsafe tuning. A
compatible distinct hazard type may be added only through the server-owned
atomic path; adding it must not weaken the protected profile.

## What to report when a result is wrong

For each mismatch, provide:

- the exact creation prompt and every Chatty edit already applied, in order;
- the profile age used and whether AI logging consent was enabled;
- whether the mismatch appeared in the plan, after **Make it!**, after a Chatty
  edit, after reload, or only during **Play**;
- a screenshot of the complete plan card and suggested game name;
- a screenshot of the full game canvas with score, lives, timer, and warning
  visible; for density or speed issues, provide two screenshots a few seconds
  apart or a short screen recording;
- the expected versus observed setting, player, positive object, hazard labels,
  number of distinct hazard appearances, and maximum simultaneous hazards;
- whether score, life loss, hit protection, timer completion, game over, retry,
  and reload persistence worked;
- for entry/motion issues, the edge, hazard label, approximate path, whether it
  began fully offscreen, and whether another warning overlapped it;
- browser-console errors and failed asset filenames;
- the server terminal's categorical routing status, timestamp, and validation
  issue paths, with cookies, authorization headers, tokens, emails, service
  keys, raw safety content, and every secret redacted.

If the app returns rewording or bounded unchanged guidance, include the exact
message. Do not repeatedly submit the same prompt more than twice. Take
screenshots before applying a corrective Chatty edit so the original mismatch
remains diagnosable.
