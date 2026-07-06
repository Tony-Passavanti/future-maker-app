# Audio Foundation: Library-First Sound for Pixi Games

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. It must be maintained in accordance with
`docs/development/PLANS.md`. Each slice below still requires its own
`AGENTS.md` TDD slice plan before any code is written.

## Purpose / Big Picture

Every game in the app is currently silent — there is no audio anywhere in the
runtime, the document schema, or the asset pipeline. Sound is a
disproportionate charm-per-effort win for kids: a coin "bling", a game-over
sting, and a mood-matched music loop make a template game feel alive and
personal.

After this plan, Pixi V1 games play sounds from a **curated, license-cleared,
bundled audio library**: starter templates ship with a music loop and sound
effects bound to runtime events (collect, hazard hit, goal reached, arcade
catch/miss, game-over), a mute control exists in play mode, and a child can
change sounds through bounded Chatty edits ("make the coins sound like
bells"). Generative audio (text-to-music/SFX models) is explicitly **out of
scope**: a curated library has zero licensing risk in a children's product,
generated SFX quality is inconsistent, and children do not experience library
audio as less "theirs" — the same reasoning the app already applied by
choosing curated asset-factory art batches over live generation.

Observable outcome: create a catch/avoid arcade game, press Play, and hear a
music loop start after the first input plus a catch sound on every caught
object; toggle mute and hear nothing; ask Chatty for a different coin sound
and hear the new one after the accepted edit.

## Progress

- [x] (2026-07-05) Plan authored.
- [ ] S0: Select and vendor the CC0 audio set (assets-only slice).
- [ ] S1: Document schema — audio assets and sound bindings + normalization.
- [ ] S2: AudioPlayer wrapper + runtime sound-event emission + first SFX.
- [ ] S3: Starter template bindings, music loops, mute control.
- [ ] S4: Bounded Chatty sound operations.
- [ ] S5: Docs and `working-features.md`.

## Parallelization Plan

S0 and S1 are parallel-eligible (assets vs. types). S2 depends on both. S3 and
S4 both depend on S2 and are parallel-eligible with each other (templates vs.
Chatty schema). S5 is serial last.

- Slice S0: Curated audio set
  Status: parallel-eligible
  Depends on: none
  Parallel with: S1
  Target base / PR base: `main` (branch `feat/audio-library-assets`)
  Owns: `public/game-engine-assets/audio/**` (new), a license manifest file
    `public/game-engine-assets/audio/LICENSES.md`
  Shared-risk locks: none
  Validation: `npm run verify` (no code changes; lint/docs checks)
  Working features update: deferred to S5

- Slice S1: Schema + normalization
  Status: parallel-eligible
  Depends on: none
  Parallel with: S0
  Target base / PR base: `main` (branch `feat/audio-document-schema`)
  Owns: `lib/game-engine/types.ts` audio additions,
    `lib/game-engine/document.ts` normalization, their tests
  Shared-risk locks: `lib/game-engine/types.ts` (many modules import it;
    additive changes only)
  Validation: `npm run verify`
  Working features update: deferred to S5

- Slice S2: Playback plumbing
  Status: serial
  Depends on: S0, S1
  Target base / PR base: `main` (branch `feat/audio-player-runtime-events`)
  Owns: `lib/game-engine/AudioPlayer.ts` (new), sound-event emission in
    `lib/game-engine/runtime.ts`, playback wiring in
    `components/game-engine/GameCanvas.tsx` / `lib/game-engine/GameRenderer.ts`,
    `package.json` (howler dependency)
  Shared-risk locks: `package.json` / `package-lock.json` (dependency files
    are serialized by default per PLANS.md)
  Validation: `npm run verify`, `npx playwright test tests/e2e/pixi-starter-assets.spec.ts`
  Working features update: deferred to S5

- Slice S3: Template bindings + mute
  Status: parallel-eligible after S2
  Depends on: S2
  Parallel with: S4
  Target base / PR base: `main` (branch `feat/audio-starter-bindings`)
  Owns: `lib/game-engine/defaultDocument.ts`,
    `lib/starter-prompts/starterGeneration.ts` template audio,
    mute control in the play HUD (`components/game-engine/GameCanvas.tsx`
    HUD area), their tests
  Avoids: `lib/chatty/**`
  Dev server port 3000
  Validation: `npm run verify`, `npx playwright test tests/e2e/new-game.spec.ts`
  Working features update: deferred to S5

- Slice S4: Bounded Chatty sound edits
  Status: parallel-eligible after S2
  Depends on: S2
  Parallel with: S3
  Target base / PR base: `main` (branch `feat/audio-chatty-ops`)
  Owns: sound operations in `lib/game-engine/domainOperations.ts`,
    `lib/game-engine/operations.ts`, tool schema entries in
    `lib/chatty/pixiAnthropic.ts`, their tests, E2E addition
  Avoids: `lib/starter-prompts/**`
  Validation: `npm run verify`, `npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts`
  Working features update: deferred to S5

- Slice S5: Docs
  Status: serial
  Depends on: S3, S4
  Owns: `docs/product/working-features.md`, `docs/development/brand.md` note
    if audio becomes a brand surface
  Shared-risk locks: working-features.md
  Working features update: owns it

Merge policy: one slice per PR, squash-merge to `main` after local
`code-reviewer` review and the GitHub PR reviewer cycle.

## Surprises & Discoveries

(Record browser autoplay quirks and any Howler/Pixi interaction issues here.)

## Decision Log

- Decision: Library-first; no generative audio anywhere in this plan.
  Rationale: zero licensing risk (critical in a kids' product), consistent
  quality, and no marginal cost per game. Children do not perceive SFX as
  "generated for me" the way they perceive art; the personalization lever is
  *selection* (Chatty picking the bell sound), which this plan provides.
  Revisit generative music only after the library ceiling is actually felt.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Source audio from CC0 (public domain dedication) collections,
  primarily Kenney.nl audio packs, vendored into
  `public/game-engine-assets/audio/` with a `LICENSES.md` manifest recording
  origin and license per file.
  Rationale: CC0 requires no attribution and permits redistribution; Kenney
  packs are the established, high-quality, kid-friendly standard for game
  jams and match the app's bright art direction. The manifest makes license
  provenance auditable, mirroring how asset-factory batches document art
  provenance.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: The pure runtime (`lib/game-engine/runtime.ts`) never touches an
  audio API. It emits **sound events** (plain data: `{ soundId, kind }`) in
  its step output; the browser layer plays them.
  Rationale: the runtime's purity is what makes it deterministic and testable
  in Node without a browser — a property the whole test strategy depends on.
  Audio playback is I/O and belongs at the same layer as Pixi rendering.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Playback via Howler.js wrapped in `lib/game-engine/AudioPlayer.ts`.
  Rationale: Howler is small (~10 KB gzipped), battle-tested, and handles the
  genuinely annoying parts — browser autoplay-unlock rules, mobile Safari
  quirks, pooled playback of rapid repeated SFX. Raw WebAudio was considered
  and rejected as re-implementing exactly those parts. The wrapper keeps
  Howler behind one interface so tests mock the wrapper, not Howler.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Audio schema additions are additive and optional;
  `schemaVersion` stays `game-document-v1`. Normalization
  (`lib/game-engine/document.ts`) fills defaults (no sounds) for existing
  documents, so every saved document remains valid unchanged.
  Rationale: append-only `game_document_versions` history must keep loading;
  an optional-field extension with normalization defaults is the established
  pattern (arcade systems were added the same way).
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Music starts only after the first user input in a play session,
  and the mute state is transient per session (not persisted in the
  document).
  Rationale: browsers block autoplay with sound before a user gesture, so
  first-input start is both compliant and natural for games; mute is a player
  preference, not game content, so it does not belong in the versioned
  document.
  Date/Author: 2026-07-05 / Claude with Tony.

## Outcomes & Retrospective

(To be written as milestones complete.)

## Context and Orientation

This is a Next.js 16 App Router app (React 19, TypeScript, npm, Node 25) with
Supabase. Games are `GameDocument` JSON defined in
`lib/game-engine/types.ts`; today `GameAsset.kind` is `"image"` only, and the
manifest drives all visuals. The engine is split deliberately:
`lib/game-engine/runtime.ts` is a pure state-step function
(document + state + input + dt → state) with no browser APIs;
`lib/game-engine/render.ts` derives a render frame;
`lib/game-engine/GameRenderer.ts` owns Pixi objects; and
`components/game-engine/GameCanvas.tsx` is the React wrapper that mounts the
renderer, runs the animation loop, exposes arcade score/lives/timer/status as
data attributes, and renders the play HUD. Runtime behaviors that need sounds
already exist as detectable state transitions: collectible pickup, hazard
hit / life lost, goal completion, arcade catch/miss, game-over, retry.
Documents persist through `game_documents` + append-only
`game_document_versions`; changing document shape means updating
normalization in `lib/game-engine/document.ts` so old versions still load.

Chatty edits are bounded domain operations: the model
(`lib/chatty/pixiAnthropic.ts`) returns a forced tool call against a closed
JSON Schema; operations convert through
`lib/game-engine/domainOperations.ts` → `lib/game-engine/operations.ts` and
are validated before an append-only save. Adding a new edit capability means
adding a schema entry, a domain operation, a document operation, and tests —
the pattern to copy is any existing arcade operation (e.g.
`set-arcade-lives`).

Terms. A "sound event" is a plain data record the runtime includes in its step
result when something audible happened (e.g. `{ soundId: "sfx-coin-01" }`);
it is consumed by the browser layer the same frame and never stored. A "sound
binding" is document data mapping a named runtime moment (`collect`,
`hazardHit`, `goal`, `arcadeCatch`, `arcadeMiss`, `gameOver`) to an audio
asset id. "Autoplay unlock" refers to the browser rule that audio contexts
start suspended until a user gesture; Howler handles resuming on first
interaction. "CC0" is the Creative Commons public-domain dedication: free use,
no attribution required (we attribute anyway in `LICENSES.md`).

## Plan of Work

S0 vendors the audio files: one music loop per starter mood (forest/story,
night, arcade-upbeat, underwater to match coral-cove) and a small SFX set
(coin/collect, pop, thud/hit, success fanfare, game-over sting, click) under
`public/game-engine-assets/audio/{music,sfx}/`, each file listed in
`LICENSES.md` with source URL and license. Keep files small (OGG preferred
with MP3 fallback only if needed — check Howler format handling during S2 and
record the decision).

S1 extends the schema additively: `GameAsset.kind` becomes
`"image" | "audio"`; audio assets carry `src` and no animations; add optional
`GameScene.musicAssetId` and optional `soundBindings` (either per-scene or on
the arcade system config — decide during the slice by where the runtime
transitions live; record in the Decision Log). `normalizeGameDocument`
defaults both to absent; `lib/game-engine/document.test.ts` gains cases
proving old documents normalize unchanged and audio references to missing
assets are reported as issues (mirroring image asset validation).

S2 adds the plumbing. `lib/game-engine/runtime.ts`: the step result type
gains `soundEvents: SoundEvent[]`, populated at the existing transition
points, guarded so it is always present (empty array) — unit tests assert
exact events for collect/hazard/goal/arcade transitions.
`lib/game-engine/AudioPlayer.ts`: wraps Howler with
`load(assets)`, `playSfx(soundId)`, `playMusic(assetId)`, `stopMusic()`,
`setMuted(muted)`; unit-tested with a mocked `howler` module.
`components/game-engine/GameCanvas.tsx`: after each step, forwards
`soundEvents` to the player; starts music on first input; disposes on
unmount. Install `howler` + `@types/howler` (dependency slice lock). For
tests and E2E, the player exposes the last-played sound id as a `data-` 
attribute in the same pattern as the arcade HUD data attributes, so Playwright
can assert audio behavior without actual sound.

S3 binds audio in content: `createDefaultGameDocument` and the starter
templates in `lib/starter-prompts/starterGeneration.ts` reference the vendored
assets (collect sound + mood-matched music per template family; arcade
families get catch/miss/game-over). The play HUD gets a mute toggle button
(accessible name "Mute sounds" / "Unmute sounds") wired to
`AudioPlayer.setMuted`; E2E toggles it and asserts the data attribute stops
updating... more precisely, asserts the player reports muted state — keep the
assertion on observable DOM state.

S4 adds bounded Chatty edits: domain operations `set-collect-sound` and
`set-music-mood`, each taking an enum of curated options (sound ids / mood
ids baked into the closed tool schema — the model can only select, never
reference arbitrary files). Conversion, validation, save, logging, and
validation-feedback behavior all follow the existing arcade-operation
pattern, including sanitized `edit_delta` logging via
`lib/game-engine/chattyLogging.ts`. The fake Chatty client gains marker
phrases ("make the coins sound like bells" → `set-collect-sound: bell`) for
deterministic E2E.

S5 updates `docs/product/working-features.md` (new "Audio" bullets under the
editor section, how-to-test commands) and notes the audio license manifest in
the repo docs.

## Concrete Steps

From the repository root:

    nvm use && npm install && supabase start
    npm run verify
    npm run dev     # manual: create arcade game, Play, listen; toggle mute
    npx playwright test tests/e2e/pixi-starter-assets.spec.ts
    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts

## Validation and Acceptance

After S2: unit tests prove the runtime emits collect/hazard/goal/arcade sound
events (these tests fail before the implementation — paste red output);
component tests prove `GameCanvas` forwards events to the player and starts
music only after first input. After S3: manually, a new catch/avoid game plays
music after first input and a catch sound per catch; the mute button silences
and restores; E2E asserts the sound data attribute updates on catch and the
mute button toggles its accessible name. After S4: with the fake client, the
bells request saves a new append-only document version whose collect binding
changed, survives reload, and logs a sanitized `ai_interaction`; an
out-of-enum request gets the existing safe validation feedback and no save.
`npm run verify` green throughout; audio never breaks headless tests (the
player is mocked in unit tests and inert without user gesture in E2E).

## Idempotence and Recovery

All schema changes are additive with normalization defaults, so existing saved
documents and their full version history load unchanged; reverting any slice
leaves prior documents valid (audio references are optional and
missing-asset-tolerant by S1's validation rules). Vendored audio files are
static assets; removing them degrades to silence, never to errors — S2 must
test the missing-file path (player logs a breadcrumb and skips). The `howler`
dependency is removable by deleting `AudioPlayer.ts` and its call sites.

## Interfaces and Dependencies

New npm dependencies: `howler`, `@types/howler` (dev). In
`lib/game-engine/types.ts` (additive):

    export type GameAssetKind = "image" | "audio";

    export type SoundBindingEvent =
      | "collect" | "hazardHit" | "goal"
      | "arcadeCatch" | "arcadeMiss" | "gameOver";

In the runtime step result (exact host type per current `runtime.ts`
structure):

    export type SoundEvent = { soundId: string; event: SoundBindingEvent };

In `lib/game-engine/AudioPlayer.ts`:

    export type AudioPlayer = {
      load(assets: { id: string; src: string; kind: "music" | "sfx" }[]): void;
      playSfx(soundId: string): void;
      playMusic(assetId: string): void;
      stopMusic(): void;
      setMuted(muted: boolean): void;
      dispose(): void;
    };

## Artifacts and Notes

Provenance: from the 2026-07-05 architecture comparison. The external proposal
recommended starting audio with a tagged, pre-cleared library selected by the
LLM ("zero licensing risk in a kids' product, and kids don't clock music as
generated"); this plan is that recommendation adapted to the repo's
document/runtime split, with Chatty selection arriving in S4.
