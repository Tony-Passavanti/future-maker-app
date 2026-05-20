# Puzzle Logic Category Architecture Plan
## Category Name
Puzzle, Logic, and Programming Challenges.

This category covers starter prompts where the primary need is solving, planning, matching, sorting, navigating rules, manipulating switches, or programming simple behavior. The category contains 127 prompts with this age-band distribution: 5-7 = 20, 8-10 = 42, 11-13 = 38, 14-17 = 27.

## Representative Prompt Patterns
- Matching and sorting: color fish, gems, potions, books, recycling, animal homes, item bins, match-3 boards, and hidden-object scenes.
- Maze and navigation logic: cheese mazes, moving walls, teleporters, secret shortcuts, rooms that rotate, gravity-changing mazes, and grid tactics.
- Keys, doors, switches, and buttons: key-door matching, button bridges, cats on buttons, boss doors needing multiple keys, riddle doors, and yes/no doors.
- Physics and environmental puzzles: pipes, water, ice sliding, magnets, mirrors, lasers as light beams, wind, gravity, black holes, power grids, circuits, and conveyors.
- Puzzle-platformers: gravity flip rooms, limited ink platforms, form-changing characters, time rewind, shadows copying moves, color-switched platforms, and Zelda-like small dungeons.
- Programming and rule-making: robots following arrows, drag-command mazes, if-this-then-that rules, bot battle rules, rule swapping, logic machines, and timers/gates.
- Editor requests: maze makers, drag-and-drop block editors, test buttons, creative mode, big iPad controls, and common action buttons such as add level or make harder.
- Overlapping or risky requests: co-op puzzle play, safe chat buttons, voice commands, kid-safe horror, hacking-themed puzzles, and prompts that ask for adaptive difficulty but contradict themselves.

## User Needs By Age Band
- Ages 5-7 need concrete visual puzzles with one clear goal. They ask for familiar objects, colors, homes, cheese, keys, doors, socks, cookies, and castles. The app should avoid abstract rule text, keep interaction to tap, drag, match, and move, and make success obvious with animation and sound.
- Ages 8-10 start combining themes with mechanics. They ask for keys plus shortcuts, buttons opening bridges, lasers as non-dangerous light beams, color mixing, hidden items, simple level makers, big iPad buttons, and immediate testing. They need templates that feel magical or silly while still enforcing a small solvable rule set.
- Ages 11-13 ask for deeper systems: gravity flips, board-changing match-3, robot command programming, power grids, rule makers, grid tactics, tutorials, common edit buttons, and difficulty changes. They need an editor that exposes rules without requiring code, plus AI help that turns vague or contradictory asks into bounded options.
- Ages 14-17 ask for compact versions of advanced genres: puzzle rooms, circuits, timers, rule swapping, daily challenge seeds, roguelike energy costs, shadow copies, tiny metroidvania locks, bot battle programming, and creative-mode testing. They need deterministic systems, expressive constraints, version history, and clear limits around what the current engine can support.

## Required Product Behaviors
- Convert a kid's starter prompt into a playable puzzle starter, not an arbitrary code project.
- Choose an appropriate puzzle template when the prompt is broad, such as maze, matching, sorting, switch-door, puzzle-platformer room, conveyor sorter, or robot-programming puzzle.
- Preserve the kid's theme in safe art, labels, goals, and feedback while mapping mechanics to supported domain operations.
- Generate an initial level that is small, readable, and winnable.
- Provide a visible goal state: reach exit, collect key, match all items, power the door, route objects to bins, solve the riddle, or complete the board.
- Validate that required objects exist, rules reference valid objects, and the level has at least one completion path when solvability checking is available.
- Offer age-appropriate hints and tutorials generated from the game document, not from hidden app state.
- Let users test immediately after AI generation and after each edit.
- Keep AI edits reversible through document versions.
- Keep online co-op, free chat, real hacking, and arbitrary scripting out of the first puzzle implementation unless separately approved by product, safety, and privacy planning.

## Required System Capabilities
- A puzzle-capable game document schema with typed entities, tiles, goals, triggers, conditions, effects, inventories, timers, board state, and win/loss rules.
- A bounded operation set for AI edits, such as addLevel, addEntity, setGoal, addTrigger, connectSwitchToDoor, addKeyDoorPair, addConveyorPath, addMatchingRule, addRobotCommandPuzzle, setHint, and setDifficulty.
- A deterministic runtime for grid, tile, and top-down puzzle rooms, with controlled physics only where the schema supports it.
- Template generators for common puzzle forms: maze, key-door, switch-door, matching, sorting, sliding ice, mirror-light, conveyor routing, simple circuit, and robot commands.
- Validation passes for schema validity, object references, reachable goals, blocked exits, impossible inventories, invalid timers, and excessive entity counts.
- Solvability tools for constrained templates. Full general puzzle solving can be deferred, but generated starter puzzles should use templates with known-valid construction.
- A hint generator that can create progressive hints from the goal graph and recent failed attempts.
- Asset and theme mapping for child-friendly objects. Image generation should remain approve/retry before assets are applied.
- Consent-aware logging of prompts, AI responses, generated operations, safety blocks, validation failures, and play/test outcomes.

## Game-Authoring Model Implications
- Puzzle prompts push the product toward a document-first authoring model with explicit mechanics instead of freeform game code.
- The existing Pixi JSON top-down path is a strong base for grid and room puzzles, but it needs first-class puzzle components rather than encoding rules as ad hoc object properties.
- The authoring model should separate theme from mechanics. For example, "cats sit on buttons" and "stones hold pressure plates" can share the same pressure-switch rule.
- Each puzzle entity should have stable IDs so switches, doors, keys, conveyors, mirrors, command blocks, hints, and goals can reference each other safely.
- Rules should be represented as validated condition/effect structures, not JavaScript snippets. Example: condition = playerHasItem(red_key), effect = openDoor(red_door).
- Older-user programming prompts should map to constrained visual rule blocks or command sequences. The system should not expose arbitrary code execution.
- AI should produce small batches of domain operations against a validated game document, with post-apply normalization and version creation.
- Templates should carry generation constraints, allowed edits, validation checks, tutorial text patterns, and known deferred capabilities.

## AI Prompt Interpretation Requirements
- Detect primary puzzle intent even when the prompt uses genre words like platformer, factory, battle, horror, or Zelda.
- Extract theme, mechanic, goal, control style, difficulty signal, desired editor features, and safety-sensitive concepts.
- Infer a starter template when the prompt is vague. "Make a maze and a mouse finds cheese" should become a small maze with a mouse player, cheese goal, walls, and optional hint.
- Preserve explicit kid constraints, such as "lasers but they are light beams not dangerous" or "not real hacking."
- Resolve contradictions by choosing the safer and simpler version, then make the choice visible in the generated plan or Chatty response. Example: "harder but easier actually" should become adaptive hints before stronger enemies.
- Translate complex teen requests into a minimum viable version. Example: a tiny metroidvania should start as one locked-room puzzle with dash or wall-jump represented as a supported movement ability, not a full genre framework.
- Reject or constrain requests that imply unsafe communication, real cyber activity, realistic harm, or unsupervised online play.
- Produce structured operations only. The model should never emit executable app code, raw Pixi code, SQL, or arbitrary scripts.

## Game Runtime/Editor Requirements
- Grid and room layout editing with drag-and-drop tiles, entities, goals, and connectors.
- Live test mode with reset, undo, and a clear "you solved it" state.
- Visual rule wiring for common mechanics, such as button to door, key to lock, mirror to beam, conveyor to bin, and trigger to timer.
- Object palettes grouped by child-friendly purpose: walls, paths, doors, keys, buttons, movers, match items, bins, hazards-as-obstacles, helpers, and decorations.
- Template-specific inspectors that expose only valid controls for the selected mechanic.
- Progressive hint UI that can show "try the red key," "move the mirror," or "route the blue box" without revealing all steps first.
- Age-scaled editor complexity: younger users get large touch targets and simple presets; older users can open rule details, timers, seeds, and command sequences.
- Built-in validation warnings before save or publish, such as "the red door has no key" or "the exit cannot be reached."
- Performance limits on board size, entity count, timers, simultaneous moving pieces, and generated assets.

## Data Model Implications
- Add puzzle mechanics as versioned document schema capabilities, not separate one-off tables unless analytics require summaries.
- Store game documents and document versions as the canonical source for level layout, entity IDs, goals, rules, hints, and template metadata.
- Store generated operations and validation outcomes in consent-aware AI interaction details when permitted, with raw prompt and response text nullable under the existing consent model.
- Keep safety events append-only and encrypted for trigger content, including hacking-themed, chat, or unsafe online-play prompts.
- Store play/test events with session_id so the team can analyze where generated puzzles are unsolvable, confusing, or abandoned.
- Represent puzzle rules with stable IDs and schema versions so old puzzle documents remain playable after new mechanics ship.
- Store generated assets through the existing private-preview then approved-public promotion path.
- Avoid storing child-authored freeform code. If visual command blocks ship, store them as bounded command enums and arguments.

## Safety/Privacy/Consent Considerations
- Maintain parent-only auth, child profiles, pseudonymization, append-only events, consent-gated raw AI logging, and encrypted safety events.
- Treat puzzle prompts about hacking as fictional-only. The app can support node-connection or alarm-avoidance themes while blocking instructions that resemble real intrusion or credential misuse.
- Treat lasers, traps, shadows, horror, enemies, and battles as stylized obstacles. Keep visual language non-graphic and age appropriate.
- Do not enable free chat, voice sharing, online co-op, friend codes, or public publishing as part of the puzzle category without separate consent, moderation, and parent controls.
- Voice-command prompts should be deferred or limited to local, non-recorded command buttons unless a dedicated consent and retention model exists.
- Hint and tutorial systems should avoid collecting unnecessary raw child text. Derive hints from gameplay state where possible.
- Generated images must remain gated by approve/retry before applying to the game document.
- Research analytics should use pseudonymous prompt IDs, category, template choice, validation outcomes, and play outcomes rather than unnecessary personal detail.

## UX Requirements
- Start with a playable result fast, then offer simple edit buttons tied to the chosen puzzle template.
- Show the interpreted plan in kid-friendly language, such as "I made a key-door maze with 1 cheese goal and 2 secret paths."
- Use large touch targets for younger and tablet users, especially because one prompt explicitly asks for iPad-sized buttons.
- Provide "Test," "Reset," "Undo," and "Hint" as first-class controls.
- Make rules visible through connectors, color matching, icons, and short labels instead of long text.
- Offer common Chatty buttons for this category: add key, add door, add button, make easier, make harder, add hint, add level, decorate, and test puzzle.
- Warn gently when a requested feature is not supported, then create a bounded alternative.
- Keep editor controls calm and structured for puzzle work; avoid hiding core state behind decorative UI.
- Support both relaxed and timed modes, but default to untimed for younger users and first puzzles.
- Provide a "why this is blocked" message for safety constraints without exposing moderation internals.

## Technical Risks
- General puzzle solvability is hard. The first implementation should rely on constrained templates with known-valid generation rather than attempting universal solving.
- Rule interactions can explode in complexity if every mechanic can connect to every other mechanic.
- Physics-heavy prompts may exceed deterministic runtime goals if they require continuous simulation instead of grid or tile rules.
- Programming puzzle features can drift toward arbitrary code execution unless command vocabularies and arguments stay bounded.
- AI-generated rule graphs can produce invalid references, unreachable goals, circular dependencies, or confusing puzzles without strong validation.
- Older teen requests may create expectation gaps around metroidvania scale, roguelikes, daily challenges, and creative mode.
- Co-op and safe chat prompts imply consent, moderation, synchronization, and persistence architecture outside the puzzle starter scope.
- Voice commands and generated riddles add accessibility, privacy, and content moderation complexity.
- If template support is too narrow, Chatty may overpromise. If it is too broad, validation and runtime stability suffer.

## Proposed Implementation Slices
- Slice 1: Define a puzzle document extension for grid rooms, entities, goals, rules, and template metadata, with Zone 1 schema validation tests.
- Slice 2: Add starter templates for maze, key-door, switch-door, matching, and sorting puzzles, with deterministic valid document generation tests.
- Slice 3: Extend the Pixi JSON runtime to play the first grid puzzle templates, with focused Playwright coverage for solving a generated puzzle.
- Slice 4: Add editor controls for placing tiles, keys, doors, buttons, goals, and matching objects, with live test and reset.
- Slice 5: Add AI prompt interpretation for puzzle starters that emits bounded document operations, with fixtures covering all age bands and contradictory prompts.
- Slice 6: Add validation warnings and solvability checks for supported templates, including unreachable exit and missing key cases.
- Slice 7: Add hint generation from the puzzle goal graph and recent attempts, with consent-aware event logging.
- Slice 8: Add advanced optional templates one at a time, such as conveyors, mirrors/light beams, circuits, robot commands, or sliding ice, each with its own runtime, editor, validation, and test coverage.
- Slice 9: Add age-scaled editor affordances and common Chatty action buttons for puzzle work.
- Slice 10: Revisit deferred capabilities only after core puzzle templates are stable: online co-op, safe chat, voice input, daily challenge seeds, and richer programming battles.

## Validation Strategy
- Validate generated puzzle documents with pure schema and invariant tests before they reach the runtime.
- Maintain fixture prompts from each age band in this category and assert that interpretation selects an allowed template, produces bounded operations, and preserves safety constraints.
- Use deterministic seeds for template generators so failing puzzles can be reproduced.
- Add template-specific solvability tests for generated starter levels, beginning with maze, key-door, switch-door, matching, and sorting.
- Use Playwright to verify kid-observable golden paths: create starter puzzle, test it, solve it, request an edit, undo, save, reload, and play again.
- Add negative tests for unsafe or deferred prompts: real hacking, free chat, online co-op, voice recording, and arbitrary code requests.
- Track research metrics through append-only events: template chosen, validation errors, solve rate, hint usage, resets, abandons, saves, and follow-up edit requests.
- Run the standard slice verification required by the repository for implementation work when these plans become code: targeted tests first, then lint and typecheck.
