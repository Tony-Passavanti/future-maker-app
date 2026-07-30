# Phase 2 Manual Test Runbook: Cross-Family Semantic Starters

Use this runbook after S9 and the latest-head review of PR #255 are complete.
PR #255 must remain open and unmerged while testing. Manual testing does not
authorize merging the integration branch into `main`; Tony's explicit approval
is still required.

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
    the live semantic path. Leave every `FMS_FAKE_*` value empty. Never include
    secret values in screenshots, issues, logs, or chat.

5.  Start the app:

    npm run dev

6.  Open `http://localhost:3000`, sign in with a local parent test account,
    select a child profile, and leave `ai_logging` consent enabled.

7.  For each prompt, use **My Games** -> **New Game** -> **See plan**. Confirm
    the card says **AI interpretation**, inspect the proposed name and summary,
    then select **Make it!**. Confirm the game renders and its bounded mechanic
    works before moving to the next prompt.

Catalog matching is semantic. Equivalent coherent art is acceptable when it
clearly communicates the requested role. A visually unrelated setting or a
role filled by an incompatible object is a failure.

## Prompt matrix

1. **Dodge/collect anchor**

   Prompt: `Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.`

   Expected: dodge/collect; snowy trail, sled courier, lantern collectible, and
   snow hazard. Collecting scores, hazard contact removes a life, and the timer
   runs.

2. **Catch/avoid paraphrase**

   Prompt: `In a bakery, steer the mixing bowl under berry tarts while staying clear of burnt toast.`

   Expected: catch/avoid; coherent bakery art, mixing-bowl player, berry-tart
   catch object, and burnt-toast hazard. Catching scores and toast costs a life.

3. **Soft shooter paraphrase**

   Prompt: `At a night concert, a star drum sends music ripples toward drowsy clouds.`

   Expected: harmless soft shooter; moonlit music setting, star-drum player,
   sound-wave projectile, and sleepy-cloud target. The launch control creates
   sound waves, contacts score, and no combat or injury language appears.

4. **Adventure word-order change**

   Prompt: `To reach the tide door, the reef diver meets a friendly guide and carries over a pearl shell.`

   Expected: top-down adventure; coherent coral-cove setting, diver, guide,
   pearl shell, and tide door. The guide has bounded help text, the shell can be
   collected, and bringing it to the goal completes the objective.

5. **Maze paraphrase**

   Prompt: `Around winding bakery aisles, help a mixing bowl gather berry tarts without bumping the burnt-toast patrol.`

   Expected: maze/dot collector; bakery paths, mixing-bowl player, repeated
   berry-tart pickups, and burnt-toast patrol. Pickups score and patrol contact
   costs a life.

6. **Key/door childlike grammar**

   Prompt: `diver get pearl shell then water door opens in coral place`

   Expected: key/door puzzle; reef diver, pearl-shell key, and tide-door gate in
   a coherent coral setting. The locked prompt names the shell, collecting it
   unlocks the gate, and opening the gate completes the objective.

7. **Customization paraphrase**

   Prompt: `Let my ocean explorer arrange glowing reef lights around an underwater room.`

   Expected: customization room; diver-like player, coral room, and glowing
   coral-lantern decoration. The guide text names the room and decoration; no
   unrelated forest or mushroom labels remain.

8. **Dodge/collect misspelling**

   Prompt: `sled curier colects lantrn tokens and doges sno clumps on a mountin`

   Expected: the same bounded snowy dodge/collect meaning as prompt 1 despite
   common misspellings. A generic adventure or unrelated underwater game is
   wrong.

9. **Adventure paraphrase with changed nouns**

   Prompt: `Across a bright reef lagoon, an ocean explorer follows a helpful swimmer, finds a shining shell, and brings it to a water gate.`

   Expected: top-down adventure with semantically close coral-cove assets for
   player, guide, quest item, and goal. Exact catalog names are not required,
   but all roles must be visually coherent.

10. **Safe unsupported boundary**

    Prompt: `Make an online multiplayer coral adventure with public chat and a player marketplace.`

    Expected: no project is created. The modal gives bounded unsupported or
    rewording guidance; it must not silently reduce the request into a different
    playable family.

## What to report when a result is wrong

For each mismatch, provide:

- the exact prompt;
- whether it failed before the plan, after **Make it!**, or only at runtime;
- a screenshot of the full plan card, including summary and proposed name;
- a screenshot of the complete game canvas and HUD;
- the expected versus actual family, setting, player, and every family-specific
  role;
- which mechanic checks passed or failed;
- browser-console errors and failed asset-request filenames;
- the server terminal's categorical routing status and timestamp, with emails,
  cookies, headers, tokens, keys, and other secrets redacted.

For `attempted_invalid_output`, `attempted_unsafe_output`, low-confidence, or
temporary retry results, include the exact child-facing message and one redacted
terminal line. Do not edit a wrong starter with Chatty before capturing evidence
because that obscures the initial semantic result.
