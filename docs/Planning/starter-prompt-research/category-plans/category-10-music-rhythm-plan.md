# Music Rhythm Category Architecture Plan

## Category Name

Music, Rhythm, and Performance.

Category slug: `music-rhythm`.

Input count: 79 prompts.

Age-band distribution:

- 5-7: 16 prompts
- 8-10: 18 prompts
- 11-13: 26 prompts
- 14-17: 19 prompts

This category covers starter prompts where the primary product challenge is timing, beat response, sound patterns, music mood, performance feedback, or audio-reactive game behavior. The prompts range from very simple "tap drums" ideas to more advanced rhythm platformers, beat makers, DJ battles, rhythm combat, adaptive soundtrack requests, and requests to import or create beat patterns.

## Representative Prompt Patterns

- Tap or copy a pattern: "tap drums with a monkey", "make a song with claps and i copy it", "birds sing back", "monsters sing notes and I copy their pattern".
- Falling-note lane games: "notes fall from the top and i press arrow keys", "piano tiles but falling stars", "rainbow strings", "notes come from all four sides".
- Dance and performance games: llama dance, bear bands, marching bands, safe goofy dance battles, dance battles instead of fighting.
- Beat-controlled movement: rhythm runner, Geometry Dash-like games, rhythm platformers, rhythm skate tricks, wave dodging where music controls enemy patterns.
- Music-as-action hybrids: songs as spells, beat pushes enemies back, rhythm combat attacks, boss attacks as note charts, perfect hits charge shields.
- Composition and beat making: drag sounds onto a loop, place loops on a grid, soundboard buttons, collect notes to add song layers, NPCs add instruments.
- Adaptive soundtracks: different areas have different moods, enemies change music, timer music speeds up, victory fanfare, sad trombone, misses change song mood.
- Progression hooks: unlockable songs, hard mode, boss songs, custom sticks, stars, scores, combos, achievements, final boss unlocks.
- User-provided audio desires: "record my own hum", "import or tap out my own beat pattern", "pick music for each level".
- Adjacent timing/progression prompts: ghost replays, harder modes after easy ones, emotes, and performance-like feedback that may need routing to another template if music is not central.

## User Needs By Age Band

Age 5-7 users mostly ask for immediate audiovisual cause and effect. They want to tap colors, drums, bells, piano keys, or animal sounds and see a character dance, win stars, or hear a celebratory sound. They are unlikely to describe lanes, timing windows, or difficulty curves. The app should translate their prompts into a forgiving pattern-copy or tap-to-the-beat game with large targets, simple loops, generous timing, clear win feedback, and no failure spiral.

Age 8-10 users start naming familiar formats such as falling notes, drum-copy games, DJ games, music adventures, and games like popular rhythm titles. They expect unlocks, harder modes, arrow-key controls, conductors, crowd happiness, and beat-matching feedback. They also ask for recording hums or using their own music without understanding copyright, privacy, latency, or moderation limits. The app should offer safe approximations: generated or built-in loop packs, tap-to-create beat patterns, no raw audio upload by default, and clear "we can make a beat like this" transformations.

Age 11-13 users combine rhythm with platforming, combat, story, boss gates, collectibles, adaptive music, achievements, and procedural creation. They care about custom characters, songs that speed up, game mood, boss songs, unlockable sticks, and systems where music changes gameplay. The app should parse the main rhythm mechanic and build a playable template first, then expose optional modules such as beat-gated jump, rhythm attack, music-layer collection, mood zones, and achievement-like goals.

Age 14-17 users ask with more design vocabulary: beat maps, four-sided notes, loop grids, fake music, boss patterns, combo visual effects, shield charging, music-reactive obstacles, chill visual settings, and missed notes changing song mood. They are closer to asking for an authoring tool. The app should give them constrained but expressive editors for beat charts, loop grids, lane mappings, difficulty, visualizers, accessibility settings, and custom pattern authoring, while still blocking arbitrary code and unlicensed audio ingestion.

## Required Product Behaviors

- Convert vague music requests into one of a few starter rhythm templates: pattern copy, falling-note lanes, beat runner/platformer, performance battle, beat maker, adaptive soundtrack scene, or rhythm action hybrid.
- Ask at most one clarifying question only when the template cannot be inferred. For younger users, choose a safe default and let them edit after generation.
- Generate a playable first version quickly using built-in safe sounds, short generated loops, simple sprites, and default beat maps.
- Keep all AI output as bounded structured operations against a validated game document, not arbitrary app code.
- Support age-appropriate timing forgiveness. Younger players need wide timing windows and no harsh failure. Older players may want perfect/good/miss tiers, combos, difficulty ramps, and challenge modes.
- Preserve the existing approve/retry gate for generated visual assets. Apply a similar safe preview gate before user-facing generated music loops or sound packs become part of a saved game.
- Provide safe substitutions for copyrighted or brand-like requests. For example, create "a cute robot arrow rhythm game" rather than cloning a named game or importing a known song.
- Handle "record my hum" and "import music" as constrained future or parent-gated flows. The default implementation should offer tap-to-enter rhythm and built-in/generated loops instead.
- Save rhythm definitions, sound choices, beat maps, score rules, and difficulty settings in versioned game documents so edits can be reviewed, reverted, and replayed.
- Treat sharing, leaderboards, multiplayer dance battles, and online performance as out of scope unless a future slice explicitly adds consent, moderation, and persistence support.

## Required System Capabilities

- Rhythm template selection: classify prompts into pattern-copy, lane chart, beat-gated movement, performance battle, loop maker, adaptive soundtrack, or rhythm action.
- Beat and chart representation: store tempo, beats per measure, chart notes, lanes, pattern sequences, loop cells, timing windows, and difficulty modifiers as validated JSON.
- Audio asset catalog: provide safe built-in percussion, synth, bell, piano, guitar, crowd, animal, and fanfare sounds with license metadata and child-safe names.
- Generated audio or pseudo-audio pipeline: support short, bounded, non-lyrical loops or note sequences with preview and approval before saving.
- Timing engine: schedule beat events, input windows, animations, scoring, and obstacle triggers against a single runtime clock.
- Latency calibration: measure and compensate for device input/audio delay enough for casual play, with a manual "early/late" adjustment for older users.
- Accessibility settings: visual beat cues, reduced flashing, color-blind-safe lane options, no-audio mode, adjustable speed, input remapping, and larger hit targets.
- Progression model: unlock songs, hard mode, stars, scores, trophies, boss chart unlocks, and safe cosmetic rewards.
- Mood and adaptive music model: switch or layer tracks based on zones, enemies, timer urgency, victory, failure, and missed notes.
- Safety and policy filters: detect requests for copyrighted songs, unsafe lyrics, personal voice recordings, chat/social performance, or branded clones and route to safe alternatives.

## Game-Authoring Model Implications

The current Pixi JSON document path should be extended with a rhythm-capability module rather than a separate freeform engine. A starter game can still be represented as a validated game document, with rhythm-specific nodes describing beat timing, sound events, visual cues, and gameplay bindings.

Recommended authoring primitives:

- `musicProject`: global tempo, meter, swing setting, loop length, default sound pack, and accessibility defaults.
- `soundAsset`: catalog references or approved generated sound references, with type, duration, license/source, moderation state, and volume limits.
- `beatChart`: lanes, note events, measures, difficulty label, timing window presets, and chart validation status.
- `patternPrompt`: call-and-response sequences for copy games, including generated animal/instrument cues.
- `loopGrid`: cells for beat-maker games, each referencing safe sound assets and quantized positions.
- `rhythmBinding`: mapping from beat or note outcomes to game actions such as jump, dash, spell cast, obstacle pulse, shield charge, crowd meter, or mood change.
- `adaptiveMusicRule`: conditions that change layers, tempo feel, intensity, or fanfare cues.
- `performanceScoreRule`: score, stars, combo, crowd happiness, boss pushback, or success thresholds.

AI edits should produce operations such as `setTempo`, `addLane`, `addChartNote`, `setTimingWindowPreset`, `addSoundFromCatalog`, `createPatternSequence`, `bindBeatToJump`, `setAdaptiveMusicRule`, and `setScoreRule`. The validator should reject operations that reference unsupported audio formats, excessive note density, unsafe text, unapproved assets, or mechanics outside the selected template.

## AI Prompt Interpretation Requirements

- Identify the central play loop before embellishments. "Dance battle with cute robots" should become a rhythm performance battle before adding custom robot art.
- Map familiar-game requests to genre mechanics without copying copyrighted characters, songs, art, charts, or exact rule sets.
- Extract concrete rhythm parameters when present: note direction, number of lanes, instrument lanes, tempo changes, boss songs, speed-up behavior, fake music, beat import, and visual effects.
- Infer defaults from age band. For ages 5-7, use slow tempo, two to three inputs, broad timing windows, visual cues, and forgiving scoring. For ages 14-17, allow denser charts and more editable parameters.
- Separate music content from gameplay logic. A request for "my own soundtrack" should become mood zones or generated loop selection unless parent-gated audio upload is available.
- Detect overambitious prompts such as "make music, art, code, cutscenes, and a trailer automatically" and return a bounded first slice: playable rhythm scene plus one previewable asset.
- Preserve safety boundaries around user recordings. Voice or hum capture may contain personal data and should not be enabled without explicit consent, retention rules, and moderation.
- Normalize contradictory requests. If a user asks for a rhythm game where misses do not matter and also wants hard mode, create separate forgiving and challenge modes.
- Produce explainable structured edits that Chatty can summarize in kid-friendly language: "I made a robot drum game with three buttons and a star score."

## Game Runtime/Editor Requirements

Runtime requirements:

- A deterministic rhythm clock that drives note spawning, hit windows, scoring, animation pulses, and adaptive audio changes.
- A chart player for falling notes from top, sides, or custom lanes, with configurable speed and lane count.
- A pattern-copy mode for younger users, where the game plays a short sequence and waits for the player to repeat it.
- A loop-grid mode for beat maker prompts, with quantized playback and safe sound triggering.
- Rhythm bindings for movement and actions: jump on beat, dash on beat, spell cast on hit, attack strength by timing, shield charge by perfect hits, and obstacles pulsing to music.
- Visual-only beat cues so the game remains playable muted and accessible to players with hearing differences.
- Miss handling that can vary by template: lose combo, weaken move, change mood, reduce crowd meter, or offer retry without hard failure.
- Performance protections for browser playback: audio preloading, capped concurrent sounds, volume normalization, and graceful fallback when audio context startup is blocked by browser policy.

Editor requirements:

- Template picker or Chatty-generated mode badge showing "Pattern Copy", "Falling Notes", "Beat Runner", "DJ Loop Grid", or "Rhythm Battle".
- Beat chart editor with lanes, measures, note blocks, playhead, preview button, and snap-to-beat editing.
- Simple controls for younger users: speed, number of buttons, sound pack, character, win stars, and background.
- Advanced controls for older users: tempo, timing windows, lane layout, chart density, difficulty, action bindings, visualizer intensity, and accessibility toggles.
- Sound palette with safe built-in assets first. Generated sounds require preview and approval. Raw import should be absent or clearly unavailable until a future parent-gated slice.
- Playtest mode with immediate feedback on early/good/perfect/miss counts and a "make easier" or "make harder" Chatty action.
- Reduced-flash visualizer controls, including low-motion and low-contrast-safe modes.

## Data Model Implications

The existing `game_documents` and `game_document_versions` model should store rhythm data as part of the versioned game document. The database should not need separate rhythm tables for MVP unless analytics or collaborative chart editing later require queryable chart internals.

Document-level additions should include:

- Template type and rhythm module version.
- Global tempo and meter settings.
- Safe sound asset references, including catalog id or approved generated asset id.
- Beat chart arrays with bounded length and note density limits.
- Loop grid data with quantized cell references.
- Pattern-copy sequences.
- Gameplay bindings from timing results to game actions.
- Score, combo, star, unlock, and difficulty rules.
- Adaptive music rules for zones, enemies, timers, victory, and failure.
- Accessibility defaults and visualizer intensity settings.

Persistent event logging should capture high-level interactions without unnecessary raw child text when consent is off:

- Prompt submitted and structured operation summary through existing consent-gated AI interaction logging.
- Template selected.
- Sound preview generated, accepted, retried, or rejected.
- Beat chart edited.
- Playtest started and ended.
- Difficulty adjusted.
- Safety block triggered, with encrypted trigger content where required.

Asset records should track sound provenance, approval state, retention policy, and whether the sound is catalog, generated, or parent-approved upload. If audio upload ships later, raw audio should be private by default, retention-limited, and never exposed publicly without parent approval.

## Safety/Privacy/Consent Considerations

- Do not allow children to upload commercial songs or recordings as an initial default. Prompts asking to pick music, import beats, or record hums should route to built-in loops, generated safe loops, or tap-to-create patterns.
- Treat voice and hum recording as potentially personal data. It should require explicit parent consent, short retention, clear deletion, and no use for model training unless separately consented.
- Avoid lyrics generation for the first implementation. Lyrics introduce moderation, personal data, and copyright risk. Use instrumental loops, nonsense-safe syllables, or visual beat cues.
- Filter and transform named-game requests into generic mechanics. Do not clone protected art, songs, charts, characters, or branding.
- Enforce reduced flashing and visual intensity limits. Music-reactive games often produce pulsing backgrounds; the editor must provide safe defaults and reduced-motion settings.
- Preserve parent-only auth, child pseudonymization, consent-gated raw AI logs, append-only events, and encrypted safety trigger content.
- Keep social performance, online battles, shared leaderboards, and public publishing out of this category's first implementation unless a separate multiplayer/sharing safety model is active.
- Keep generated sound previews in private storage until accepted. Rejected sound or image assets should be cleaned up according to retention policy.
- Log safety blocks and suspicious upload/import requests without exposing raw child content when consent does not permit it.

## UX Requirements

- Start from a playable preview, not an empty sequencer. A child should see the game react to sound within seconds.
- Use child-friendly template names: "Tap the Pattern", "Falling Notes", "Jump on the Beat", "DJ Loops", and "Music Battle".
- For ages 5-7, keep the UI to big buttons, animals/instruments, speed choices, stars, and a play button.
- For ages 8-10, expose unlocks, hard mode, arrow keys, sound packs, and simple chart changes.
- For ages 11-13, expose hybrid mechanic options such as rhythm spells, rhythm combat, beat gates, adaptive music, and collectibles that add song layers.
- For ages 14-17, expose chart editing, loop-grid editing, lane layouts, timing windows, and visualizer settings without turning the app into a professional digital audio workstation.
- Make "unsupported" feel like a creative redirection: "I cannot use that exact song, but I can make a fast robot beat with the same energy."
- Show timing feedback visually and gently: perfect/good/miss for older users, sparkles/stars for younger users.
- Provide one-click Chatty edits: "make easier", "make faster", "add a boss song", "change to piano sounds", "make the background calmer".
- Include no-audio playability and clear controls for keyboards, touch, and simple mouse input.

## Technical Risks

- Browser audio latency can make rhythm games feel unfair, especially on mobile or low-power devices.
- Pixi rendering, React editor state, and Web Audio scheduling need a clear ownership boundary so play mode remains deterministic.
- User audio import creates copyright, privacy, moderation, storage, and consent risk.
- AI-generated charts may be unplayable if note density, lane count, speed, or timing windows are not validated.
- Audio-reactive visuals can create accessibility issues through flashing, motion, or contrast.
- Existing top-down/editor runtime assumptions may not fit lane-based rhythm games without a reusable rhythm module.
- Generated music can become expensive or slow if every prompt requests new audio. A catalog-first approach is safer and cheaper.
- Named inspirations can push the product toward clones. Interpretation must preserve genre mechanics while avoiding protected content.
- Adaptive music and beat-synced gameplay can create complex state bugs if audio, physics, and scoring clocks drift.
- Saving large beat maps or many generated assets could bloat versioned documents unless limits and asset references are enforced.

## Proposed Implementation Slices

1. Rhythm document schema and validators.
   - Add a versioned rhythm module to the game document type with tempo, sound catalog references, simple chart data, pattern sequences, timing windows, and score rules.
   - Validation should reject excessive chart size, unsupported sound references, unsafe visualizer intensity, and unknown operations.

2. Built-in safe sound catalog.
   - Add a small licensed or app-owned catalog of drums, bells, piano notes, synth blips, animal-safe sounds, crowd cheers, fanfares, and failure stingers.
   - Store metadata for category, duration, volume normalization, and suitability.

3. Pattern-copy starter template.
   - Support the most accessible 5-7 and 8-10 prompts: play a short sound/color sequence, wait for repeat input, score stars, and show character dance feedback.

4. Falling-note lane template.
   - Add lane notes, chart playback, arrow-key/touch input, timing windows, combo scoring, speed settings, and simple chart generation.

5. Chatty rhythm operations.
   - Add bounded operations for tempo, sound pack, lane count, chart notes, pattern length, difficulty, scoring, and visual cues.
   - Update prompt interpretation to choose a rhythm template and explain safe substitutions.

6. Rhythm playtest and editor controls.
   - Add playtest metrics, "make easier", "make harder", "change sounds", and "add a boss pattern" controls.
   - Add simple and advanced editor surfaces based on template and age-appropriate complexity.

7. Beat-gated action bindings.
   - Add reusable rhythm bindings for jump, dash, spell, shield, boss pushback, platform appearance, obstacle pulse, and mood shift.
   - Keep bindings constrained to existing runtime actions.

8. Adaptive soundtrack and music-layer rules.
   - Allow zones, timers, enemies, collectibles, victory, and misses to change loop layers or sound cues using catalog assets.

9. Generated sound preview gate.
   - Add short generated loop or sound-effect previews with approve/retry/cancel before writing asset references into a game document.
   - Keep raw generation artifacts private until accepted.

10. Parent-gated audio capture/import exploration.
   - Future slice only after product approval. Define consent, moderation, retention, copyright messaging, deletion, and storage rules before implementation.

## Validation Strategy

- Schema validation tests for rhythm documents: valid starter charts pass; overlarge charts, unknown operations, unsupported sound refs, unsafe visualizer settings, and invalid timing windows fail.
- Prompt interpretation fixture tests using representative prompts from every age band in this category. Assert selected template, key extracted parameters, safe substitutions, and bounded operations.
- Runtime timing tests for chart scheduling, hit window classification, combo scoring, and beat-bound action triggers.
- Browser playtests for audio startup, keyboard/touch input, pause/resume, full-screen play, and visible beat cues.
- Accessibility checks for reduced motion, reduced flashing, no-audio mode, color distinction, large touch targets, and remappable controls.
- Safety tests for copyrighted-song requests, named-game clone requests, lyrics requests, hum/voice capture requests, and online battle requests. Assert safe refusal or redirection without document mutation.
- Consent/logging tests to verify raw prompt and response text respect `ai_logging` consent, while safety trigger content remains encrypted at rest.
- Asset lifecycle tests for generated sound previews: private preview created, accepted asset promoted, rejected asset cleaned up, and document updated only after approval.
- Manual age-band review with sample generated games: 5-7 should be playable without reading; 8-10 should support unlocks and hard mode; 11-13 should support hybrid rhythm mechanics; 14-17 should expose meaningful chart and timing control without arbitrary code.
