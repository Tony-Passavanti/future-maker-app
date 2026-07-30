# Phase 1 Manual Test Runbook: Semantic Dodge/Collect

Use this runbook to decide whether the Phase 1 dodge/collect result is ready to
unlock S6. PR #255 must remain open and unmerged during this test. Testing this
runbook does not authorize Phase 2; Tony's explicit acceptance does.

## Local setup and launch

1.  Open a terminal in the worktree for `feat/ai-first-semantic-starters` and
    confirm the branch:

        git branch --show-current

    Expected: `feat/ai-first-semantic-starters`.

2.  Use the pinned runtime and install dependencies if needed:

    nvm use
    npm install

3.  Start local Supabase if it is not already running:

    npx supabase start

4.  Confirm `.env.local` exists at the repository root. It needs the local
    Supabase values documented in `docs/development/env.md`, plus
    `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `FMS_SAFETY_ENCRYPTION_KEY` for
    the live semantic path. Do not paste secret values into screenshots, issue
    comments, logs, or chat.

5.  Start the app:

    npm run dev

6.  Open `http://localhost:3000`, sign up with a new local test email, complete
    onboarding, and leave the default `ai_logging` consent checked. Existing
    local accounts are also fine if that consent remains active.

7.  For every prompt below, open **My Games** -> **New Game**, paste the prompt,
    select **See plan**, inspect the AI interpretation and suggested name, then
    select **Make it!**. In the editor, confirm that the player moves, the
    positive object scores, the hazard removes a life, the timer runs, and the
    four visuals form the expected theme.

The catalog match is semantic, so an equivalent coherent visual is acceptable
when it communicates the requested role. The expected pack descriptions below
are test oracles, not vocabulary the child must type.

## Prompt matrix

1. **Anchor — snowy courier**

   Prompt: `Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.`

   Expected: a dodge/collect plan; snowy mountain trail; sled courier player;
   lantern/light collectible; snow-clump or icy hazard. The prior green
   underwater scene, submarine, and shrub-like objects are wrong.

2. **Underwater breathing run**

   Prompt: `In a bright coral canyon, let a tiny diving craft gather pockets of breathing air while weaving around drifting sea stingers.`

   Expected: underwater reef setting; small submarine/diving craft; air-bubble
   collectible; jellyfish-like hazard.

3. **Kitchen pastry catch**

   Prompt: `Build a cozy kitchen challenge where a batter basin scoops fruity pastries and stays away from charred bread slices.`

   Expected: warm bakery setting; mixing-bowl catcher; berry-tart or fruit
   collectible; burnt-toast hazard.

4. **Picnic garden harvest**

   Prompt: `A flower cart rolls along picnic paths gathering shiny tree nuts while avoiding prickly seed pods.`

   Expected: garden-lane setting; petal/cart player; golden-acorn or berry-bloom
   collectible; thorn-pod or muddy-splash hazard.

5. **Rooftop recycling patrol**

   Prompt: `On top of the city, a little recycling robot picks up usable metal tins and steers clear of patches of sticky mess.`

   Expected: rooftop sorting setting; recycler rover; clean-can recyclable;
   sticky-goop hazard.

6. **Cloud glider harvest**

   Prompt: `Across high breezy lanes, a sunshine glider gathers misty sky jewels and slips past little thunder sprouts.`

   Expected: sky-lane setting; sun-sail style player; cloud-pearl or sun-drop
   collectible; lightning-seed or storm-puff hazard.

7. **Glowing cavern run**

   Prompt: `Inside a luminous cavern, guide a crystal chalice to gather moonlit stones without bumping into shaky boulders.`

   Expected: crystal-cave setting; crystal-cup player; glow-gem or moon-token
   collectible; wobble-boulder or crystal-shard hazard.

8. **Oasis supply dash**

   Prompt: `Send a sand skimming delivery craft through palm-lined dunes to gather sweet oasis fruit and avoid swirling dust.`

   Expected: desert-oasis setting; sand-skimmer player; date-fruit or water-drop
   collectible; dust-puff or soft tumbling hazard.

9. **Magical library light chase**

   Prompt: `In a quiet enchanted reading hall, a glowing desk light catches constellation page markers and avoids spilled dark ink.`

   Expected: magical-library setting; reading-lamp glider; star-page or
   moon-bookmark collectible; ink-blob or sleepy-dust hazard.

10. **Friendly fossil cleanup**

    Prompt: `A museum cleaning helper gathers ancient bone pieces in a gallery while steering around clouds of exhibit dust.`

    Expected: friendly museum setting; fossil-cleaning robot; fossil fragment
    or gem sample collectible; dust-cloud or wobble-block hazard.

## What to report when a result is wrong

For each mismatch, provide all of the following:

- the exact prompt pasted into the modal;
- whether failure happened before the plan, after **Make it!**, or only in the
  rendered game;
- a screenshot of the complete plan card, including its summary and suggested
  game name;
- a screenshot of the complete editor/game canvas with score, lives, and timer
  visible;
- a short four-line comparison: requested setting, player, collectible, and
  hazard versus what appeared;
- whether movement, collection/score, hazard/life loss, retry, and timer worked;
- browser-console errors and failed asset-request filenames, if any;
- the server terminal's categorical routing/resolution message and timestamp,
  with cookies, authorization headers, tokens, email addresses, local service
  keys, and all other secrets redacted.

If the app returns the low-confidence rewording message, report that exact
message and the prompt. Do not repeatedly submit the same prompt more than
twice; reword one role at a time so the failing semantic slot is easier to
identify. If the wrong game is created, do not edit it with Chatty before taking
the screenshots because that obscures the starter result under review.
