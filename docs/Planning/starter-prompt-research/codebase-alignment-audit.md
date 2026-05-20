# Codebase Alignment Audit For Starter Prompt Architecture

## Purpose

This audit checks the current Future Maker Studio codebase against
`docs/Planning/starter-prompt-research/final-recommended-architecture.md`.
Its goal is to identify what already matches the recommendation, what should be
extended, what conflicts with the recommendation, what can be retired later,
and what should remain deferred.

This is a planning and research document only. The audit should not change
production code.

## Controlling Question

Where does the current codebase match, diverge from, or need to evolve toward
the final starter-prompt architecture?

## Scope Rules

- Do not implement code during the audit.
- Do not remove legacy code during the audit.
- Do not weaken auth, consent, pseudonymization, safety logging, encryption, or
  generated-asset approval boundaries.
- Focus on the current product path from project creation through editor,
  Chatty, document persistence, play mode, asset approval, logging, and admin
  review.
- Treat manual game-content editing controls as a specific review target. The
  final recommendation says game-content changes should go through Chatty, while
  non-Chatty controls should be limited to play, review, approval, restore, and
  repair confirmation flows.

## Finding Statuses

Use exactly one status for each finding.

- `Keep`: current code matches the recommendation.
- `Extend`: current code is the right foundation but lacks a recommended
  capability.
- `Modify`: current behavior or architecture conflicts with the recommendation.
- `Retire later`: legacy code should stay until replacement coverage exists,
  then be removed or isolated.
- `Defer`: valid future capability, but not part of the near-term starter
  prompt strategy.

## Audit Areas

### 1. Product Flow

Review the path from `/my-games` through New Game, editor load, first prompt,
play mode, save/version persistence, and reload.

Questions:

- Does New Game support a starter prompt, or does it only create a default
  document?
- Where should the starter prompt live in the flow?
- Does the first playable draft appear quickly enough?
- Are unsupported or constrained requests explained clearly?

### 2. Chatty And Prompt Pipeline

Review Chatty request handling, deterministic safety checks, model adapters,
structured operation schemas, fake test adapters, and response handling.

Questions:

- Is there a formal prompt interpretation output shape?
- Is there a support-level taxonomy such as supported, constrained, deferred,
  or blocked?
- Does Chatty select templates or only edit the current document?
- Are operations bounded with enums, numeric limits, and server validation?
- Are model calls skipped when deterministic checks block a prompt?

### 3. Manual Game-Content Editing

Identify every current or planned non-Chatty control that changes game content.

Questions:

- Which controls mutate player speed, object placement, colors, scene names,
  entities, assets, dialogue, rules, levels, or objectives?
- Which controls should be removed, hidden, or reclassified as review controls?
- Which non-Chatty controls are still allowed because they support play,
  approve, retry, cancel, restore, or repair confirmation?
- Do tests still expect manual game-content controls that conflict with the
  final recommendation?

### 4. Pixi Document And Runtime

Review `lib/game-engine/**`, `components/game-engine/**`, document validation,
runtime state, renderer behavior, entity/component model, and operation
application.

Questions:

- Does the current document model support starter prompt generation?
- Which recommended capability modules already have primitives?
- Which systems are missing: objectives, score, timers, lives, spawners,
  checkpoints, puzzle rules, creature care, management simulation, racing, or
  rhythm?
- Does runtime state stay separate from authored document state?

### 5. Persistence And Versioning

Review `game_documents`, `game_document_versions`, save/load actions, document
version metadata, restore behavior, and current project routing.

Questions:

- Are accepted Chatty edits saved as immutable document versions?
- Are version labels or child-facing summaries stored or derivable?
- Is there visible undo/restore support?
- Are failed operation batches prevented from mutating saved documents?

### 6. Asset Pipeline

Review generated image preview, approval, rejection, cleanup, public promotion,
document asset references, bundled assets, and any asset catalog shape.

Questions:

- Can saved documents reference only bundled, catalog, or approved generated
  assets?
- Is generated image approval reused for Pixi document assets?
- What metadata is missing for a future `game_assets` table or catalog?
- Are private preview assets impossible to persist into saved documents?

### 7. Safety, Privacy, Consent, And Logging

Review auth boundaries, child profile scoping, consent checks, `logEvent`,
`ai_interactions`, `safety_events`, encrypted trigger content, sessions, and
admin review.

Questions:

- Are raw prompt and response text stored only when `ai_logging` consent is
  active?
- Are blocked prompts logged as encrypted safety events?
- Are AI interactions, play events, and asset actions tied to sessions where
  available?
- Does any code path bypass the existing locked safety or privacy boundaries?

### 8. Legacy Platformer

Review remaining Platformer code, routing, actions, tests, docs, and any shared
Chatty/image code still used by the V1 path.

Questions:

- What still depends on legacy Platformer behavior?
- What should remain as compatibility/reference during the transition?
- What are the prerequisites before removal?
- Which tests prove Pixi V1 coverage before legacy retirement?

### 9. Prompt Corpus And Evaluation Fixtures

Review the 1,500-prompt corpus and identify how it should become test coverage.

Questions:

- Which representative prompts should become committed fixtures first?
- What expected outputs should fixtures record: category, support level,
  template, safety disposition, intent frame, or operation envelope?
- How should fixture tests avoid requiring live AI calls?
- Which categories and age bands need first-pass coverage?

## Evidence Format

Use this structure for each finding.

```md
### Finding: <short name>

Status: Keep | Extend | Modify | Retire later | Defer
Recommendation anchor: <section from final-recommended-architecture.md>

Current code evidence:
- <path>: <what exists today>
- <path>: <what exists today>

Gap:
<what does not match, is missing, or should be preserved>

Risk:
<why this matters for product, safety, architecture, or implementation>

Recommended action:
<one focused next slice, a retire-later condition, or a defer rationale>
```

## Suggested Audit Process

1. Read `final-recommended-architecture.md`.
2. Read `docs/product/working-features.md`.
3. Inventory relevant files with `rg --files` before deep-diving.
4. Map the current product path from New Game to editor to Chatty to save to
   play.
5. Review the nine audit areas in order.
6. Record findings using the evidence format above.
7. End with a prioritized backlog and a recommended first implementation
   ExecPlan.

## Prioritized Backlog

| Priority | Finding | Status | Recommended next step |
| --- | --- | --- | --- |
| 1 | Starter prompt interpretation contract is missing | Extend | Create the first ExecPlan for `CapabilityRegistry`, `TemplateCatalog`, support-level taxonomy, intent-frame schema, starter-plan schema, and deterministic fixture tests. |
| 2 | New Game starts from a fixed default document | Extend | After the contract, add a starter prompt intake that produces a bounded starter plan and seeds a playable Pixi V1 document. |
| 3 | Prompt corpus has not become evaluation fixtures | Extend | Promote a small representative fixture set from each category and age band before expanding live model behavior. |
| 4 | Structured operation boundary is aligned but too narrow | Extend | Add capability-backed operation families in priority order: collect/dodge/score, timer/lives, simple enemies/obstacles, dialogue/quests, and safe asset placement. |
| 5 | Safety response language is too narrow for the new strategy | Modify | Replace Platformer-era capability wording with support-level responses that explain safe substitutions and deferred requests. |
| 6 | Versioned persistence is aligned but restore UX is missing | Extend | Add version summaries and restore/retry flows after starter creation and edit summaries exist. |
| 7 | Asset approval is aligned but asset metadata is shallow | Extend | Reuse preview approval, then add source/type/prompt/approval metadata needed for generated and catalog assets. |
| 8 | Manual operation logging is residual architecture | Modify | Reclassify or retire manual-operation logging once there is no planned manual game-content panel. |
| 9 | Legacy Platformer remains as compatibility surface | Retire later | Keep isolated until Pixi V1 prompt-to-play covers starter creation, persistence, play, Chatty edits, and generated assets with equivalent tests. |
| 10 | Specialized engines remain deferred | Defer | Do not build online multiplayer, full physics platforming, rhythm, racing, or tycoon engines until the shared prompt-to-play path is stable. |

## Recommended First ExecPlan

The first implementation plan should be a documentation and test-contract slice,
not a UI or runtime expansion.

Recommended ExecPlan title:
`Starter Prompt Interpretation Contract`.

Recommended scope:

- Define a `CapabilityRegistry` contract that lists supported, constrained,
  deferred, and blocked capabilities.
- Define a `TemplateCatalog` contract for small Pixi V1 starter documents.
- Define the support-level taxonomy:
  `supported_now`, `supported_with_constraints`, `deferred_with_substitute`,
  and `blocked_for_safety`.
- Define an intent-frame schema covering age band, primary category, secondary
  facets, theme, player role, environment, mechanics, objective, asset needs,
  safety disposition, and social/IP constraints.
- Define a starter-plan schema that can create a Pixi V1 document without
  exposing manual game-content controls.
- Promote representative prompts from the 1,500-prompt corpus into deterministic
  fixtures with expected category, support level, template, and safety outcome.
- Keep live AI calls out of the first tests. The first slice should validate the
  contract with deterministic fixtures and fake adapters.

Explicitly out of scope for the first ExecPlan:

- Building new runtime systems.
- Adding the starter prompt UI.
- Removing legacy Platformer code.
- Adding online multiplayer, publishing, public galleries, or open sharing.
- Reintroducing a manual game-content edit panel.

## Audit Findings

### Finding: New Game starts from a fixed default document

Status: Extend
Recommendation anchor: `Recommended Product Strategy`, `Prompt-To-Game Pipeline`

Current code evidence:

- `app/(app)/my-games/page.tsx`: the primary create action is a `New Game`
  button with no starter prompt input.
- `app/(app)/my-games/actions.ts`: `createV1ProjectForUser` inserts a
  `top_down` / `new-engine-v1` project and saves `createDefaultGameDocument()`.
- `docs/product/working-features.md`: documents that new projects are seeded as
  `Adventure N` from the default V1 document.

Gap:
The current first-run path does not accept, store, classify, or explain a kid's
starter prompt. It always begins from the same top-down adventure.

Risk:
The app can feel like a fixed editor with Chatty edits, not a prompt-to-play
creator. It also lacks the early support-level explanation needed when a child
asks for multiplayer, 3D, famous-game clones, or overambitious systems.

Recommended action:
Do not add the UI first. Start with the starter prompt interpretation contract,
then add a New Game prompt intake that creates a bounded Pixi V1 starter plan
and falls back to the default document only when needed.

### Finding: V1 editor is already Chatty-only for game content

Status: Keep
Recommendation anchor: `Recommended UX Strategy`, `Game Editor/Runtime Design`

Current code evidence:

- `components/game-engine/GameEditor.tsx`: labels the editor as
  `Chat-only editing`, exposes play controls, and places `PixiChattyPanel` in
  the authoring pane.
- `components/game-engine/PixiChattyPanel.tsx`: sends text prompts or image
  preview requests through server actions and updates the document only after a
  validated response.
- `tests/e2e/pixi-editor-controls.spec.ts` and
  `tests/e2e/new-engine-editor.spec.ts`: assert that direct Pixi game-editing
  controls such as scene name, world background, player color, speed, jump
  height, and manual Save are absent.
- `components/platformer/PlatformerEditor.tsx`: the legacy Platformer editor
  also no longer exposes direct tuning controls.

Gap:
There is no visible V1 manual game-content panel to remove. The remaining
editable title control is project metadata rather than game-content authoring,
but it should be explicitly classified so future work does not confuse metadata
renaming with manual game editing.

Risk:
Future implementation could accidentally reintroduce manual content controls if
the "no manual panel" rule is not preserved in tests and planning docs.

Recommended action:
Keep the current Chatty-only game-content direction. Preserve tests that assert
manual controls are absent. Allow non-Chatty controls only for play, approval,
retry, cancel, restore, repair confirmation, and clearly scoped metadata.

### Finding: Starter prompt interpretation contract is missing

Status: Extend
Recommendation anchor: `Recommended Technical Architecture`,
`Prompt-To-Game Pipeline`

Current code evidence:

- `lib/chatty/pixiAnthropic.ts`: Chatty maps an edit prompt to a small bounded
  tool schema for the current document.
- `app/(app)/games/[id]/actions.ts`: `sendPixiChattyMessage` receives a prompt
  plus the current document, runs safety/session checks, calls the Pixi Chatty
  model adapter, applies operations, and saves a new document version.
- Repository search found no production or test contracts named
  `CapabilityRegistry`, `TemplateCatalog`, `PromptInterpreter`, support level,
  or intent frame outside the planning documents.

Gap:
The code has a Chatty edit path, but no first-class starter prompt interpreter.
There is no typed output for category, support level, template choice, intent
frame, safety disposition, constrained substitute, or starter plan.

Risk:
Adding UI before the contract would push too much product judgment into ad hoc
model prompts and make the app overpromise for requests like online play,
large open worlds, famous-game clones, social chat, or combat-heavy games.

Recommended action:
Make this the first ExecPlan. Ship the contract and deterministic fixture tests
before changing the user-facing New Game flow.

### Finding: Structured operation boundary is aligned but too narrow

Status: Extend
Recommendation anchor: `Game Generation/Authoring Architecture`,
`Game Editor/Runtime Design`

Current code evidence:

- `lib/chatty/pixiAnthropic.ts`: the Pixi tool schema allows only
  `make-player-move-faster`, `make-player-jump-higher`,
  `add-treasure-chest-containing-gem`, and `add-night-forest-scene`.
- `lib/game-engine/domainOperations.ts`: converts the same four domain
  operations into document operations.
- `lib/game-engine/operations.ts`: applies operation envelopes through
  validation rather than arbitrary code or JSON patching.
- `lib/game-engine/types.ts`: current systems are `top-down-movement`,
  `collection`, `interaction`, and `goal`.

Gap:
The operation boundary is the right foundation, but it does not yet cover the
highest-frequency starter-prompt needs from the corpus: scoring, timers, lives,
obstacles, enemies, simple hazards, puzzle rules, checkpoints, creature care,
customization, shops, or simple progression.

Risk:
The app will decline too many realistic prompts unless support levels and
substitutions are explicit. Expanding operations without a capability registry
would also make it hard to know what the app promises.

Recommended action:
Expand operations only through capability-backed modules. The likely first
runtime module after the contract is an arcade loop slice: collect/dodge,
score, timer/lives, and simple win/lose conditions.

### Finding: Pixi document model is a solid base but lacks starter metadata

Status: Extend
Recommendation anchor: `Data/Storage Model`, `Prompt-To-Game Pipeline`

Current code evidence:

- `lib/game-engine/types.ts`: `GameDocument` has schema/engine identity, a
  title, assets, scenes, systems, inventory, and metadata for template and
  document version.
- `lib/game-engine/defaultDocument.ts`: creates a playable top-down forest
  adventure with assets, player, crystals, chest, NPC, signpost, exit, and goal.
- `lib/game-engine/document.ts`: normalizes and validates document structure,
  required components, asset references, inventory references, and systems.

Gap:
The document does not record the source starter prompt, interpreted category,
support level, capability IDs, starter template ID beyond the current default,
or child-facing generation summary. Version summaries are also not part of the
document/version surface yet.

Risk:
Without metadata, it will be harder to explain what Chatty built, evaluate
prompt coverage, restore meaningful versions, or debug why a starter prompt was
constrained.

Recommended action:
Add metadata through the starter-plan contract first. Avoid broad schema growth
until the fields are tied to prompt fixtures and product copy.

### Finding: Versioned persistence is aligned but restore UX is missing

Status: Extend
Recommendation anchor: `Data/Storage Model`, `Game Editor/Runtime Design`

Current code evidence:

- `lib/game-engine/saveDocument.ts`: `saveGameDocumentForUser` normalizes the
  document and writes via the `save_game_document_version` RPC.
- `supabase/migrations/20260504000004_game_documents.sql`: creates
  `game_documents`, append-only `game_document_versions`, RLS policies, and the
  server-side save RPC.
- `app/(app)/games/[id]/actions.ts`: accepted V1 Chatty operations are applied
  to the current document and saved as a new game document version.
- `tests/e2e/pixi-editor-save.spec.ts`: verifies a Chatty speed change persists
  after reload.

Gap:
The append-only storage model exists, but the editor does not expose
child-facing version summaries, undo, or restore. There is also no starter-plan
summary associated with version creation.

Risk:
Children need a safe way to try Chatty changes without feeling stuck. Older
kids in the corpus explicitly ask for undo/version history and experiments.

Recommended action:
Keep the current persistence model. Add version summaries and restore controls
after starter prompt creation and Chatty edit summaries are formalized.

### Finding: Asset approval is aligned but asset metadata is shallow

Status: Extend
Recommendation anchor: `Asset/Content Pipeline`,
`Safety/Privacy/Consent Requirements`

Current code evidence:

- `components/game-engine/PixiChattyPanel.tsx`: image-style prompts open an
  approval dialog with Use this, Try again, and Cancel.
- `lib/chatty/imagePreview.ts`: requires `ai_logging` consent, filters prompts,
  rate-limits image generation, stores private previews, verifies signed
  preview tokens, promotes accepted assets, and saves the Pixi document.
- `lib/imageGeneration/storeGeneratedImage.ts`: separates private
  `image-previews` storage from public `game-assets` storage.
- `lib/game-engine/assets.ts`: provides a bundled asset catalog with roles,
  tags, aliases, default sizes, and animation contracts.

Gap:
The approval flow is strong, but generated Pixi assets are currently represented
mostly as document asset entries and storage URLs. There is no durable asset
metadata model for source prompt, approval status, asset role, moderation
status, reuse, or provenance.

Risk:
Starter generation will need to choose safe bundled assets first, then attach
approved generated assets without confusing private previews with public game
assets. Lack of metadata will make moderation and reuse harder.

Recommended action:
Reuse the existing approval pipeline. Add asset metadata only when starter
plans or generated assets need it; do not bypass approval for starter prompts.

### Finding: Safety and privacy foundations match the locked decisions

Status: Keep
Recommendation anchor: `Safety/Privacy/Consent Requirements`

Current code evidence:

- `app/(app)/games/[id]/actions.ts`: `sendPixiChattyMessage` requires an active
  child profile, an active editor session, and `ai_logging` consent before the
  Pixi model call.
- `lib/chatty/promptFilter.ts`: deterministic filters block clearly unsafe
  terms before model calls.
- `lib/game-engine/chattyLogging.ts`: blocked V1 prompts are written through
  `writeSafetyEvent`, while accepted/unsupported operations are logged as
  `ai_interaction` events with summarized operations.
- `docs/product/working-features.md`: documents pseudonymization, COPPA-gated
  raw text, append-only events/consent records, encrypted safety trigger
  content, and generated asset approval.

Gap:
No code path reviewed needs to weaken these boundaries for starter prompt work.

Risk:
Starter prompts will increase the amount of raw child text entering the system.
The locked boundaries are a product requirement, not an implementation detail.

Recommended action:
Preserve the existing auth, consent, pseudonymization, session, safety event,
and generated asset approval boundaries. Treat any starter-prompt slice that
changes them as high risk.

### Finding: Safety response language is too narrow for the new strategy

Status: Modify
Recommendation anchor: `Prompt-To-Game Pipeline`,
`Safety/Privacy/Consent Requirements`

Current code evidence:

- `lib/chatty/promptFilter.ts`: the refusal says Chatty can help with colors,
  names, speed, jumps, level names, coins, platforms, doors, and levels.
- `lib/chatty/pixiAnthropic.ts`: unsupported Pixi requests receive a short
  friendly decline from the model adapter, but there is no support-level
  taxonomy or substitute explanation.

Gap:
The wording reflects older Platformer capabilities and does not match the new
starter-prompt plan. It also treats unsupported and unsafe prompts too similarly
from the kid's point of view.

Risk:
Kids will ask for ambitious ideas. The app needs to distinguish "unsafe",
"not yet", and "I can make a smaller version" without overpromising or
encouraging unsafe content.

Recommended action:
After the support-level taxonomy is defined, update refusal and constrained
response language to match the new strategy.

### Finding: Manual operation logging is residual architecture

Status: Modify
Recommendation anchor: `Recommended UX Strategy`

Current code evidence:

- `app/(app)/games/[id]/actions.ts`: exports `logV1ManualOperationEvent`.
- `lib/game-engine/logging.ts`: defines `logV1ManualOperation` and event type
  `v1_manual_operation`.
- `lib/game-engine/logging.test.ts`: still tests manual operation logging.
- `docs/Planning/PIXI_JSON_GAME_DOCUMENT_CONTRACT.md`: older contract language
  says Chatty and manual editor controls produce structured operations.

Gap:
The UI no longer exposes manual game-content controls, and the updated product
strategy explicitly removes the manual edit panel. Manual operation logging may
remain harmless dead code today, but the naming conflicts with the intended
architecture.

Risk:
Keeping "manual operation" as an active concept can invite future manual panels
or parallel game-content editing paths that undercut the AI-first learning goal.

Recommended action:
Do not remove it during this audit. In a later cleanup slice, either retire the
manual logging path if unused or rename/reclassify it for allowed non-Chatty
system actions such as restore or repair confirmation.

### Finding: Legacy Platformer remains as compatibility surface

Status: Retire later
Recommendation anchor: `Phased Implementation Roadmap`,
`Open Questions And Decisions Needed`

Current code evidence:

- `app/(app)/games/[id]/page.tsx`: routes `platformer-v1`, `platformer`, and
  untagged legacy `freeform` projects to `PlatformerEditor`; routes
  `new-engine-v1` / `top_down` projects to `GameEditor`.
- `app/(app)/games/[id]/legacyPlatformerActions.ts`: keeps legacy Platformer
  Chatty, image, save, and play actions isolated from the V1 actions file.
- `tests/e2e/project-engine-routing.spec.ts`: verifies Pixi and legacy
  Platformer projects open their matching editors and do not expose manual
  tuning controls.
- `docs/product/working-features.md`: documents the legacy Platformer editor as
  compatibility/reference while the V1 path remains isolated.

Gap:
Legacy code still exists, but it is isolated and no longer the new-project
path. There is not yet enough Pixi V1 starter-prompt coverage to remove it.

Risk:
Premature removal could break existing projects or delete useful reference
behavior before the Pixi prompt-to-play flow is ready.

Recommended action:
Keep it for now. Retire only after Pixi V1 covers starter creation, Chatty
edits, generated assets, play mode, persistence, reload, and restore with
tests.

### Finding: Prompt corpus has not become evaluation fixtures

Status: Extend
Recommendation anchor: `Testing And Validation Strategy`,
`Phased Implementation Roadmap`

Current code evidence:

- `docs/Planning/starter-prompt-research/prompts/all-prompts.md`: stores the
  full 1,500-prompt corpus with age-band metadata.
- `docs/Planning/starter-prompt-research/categories/index.md`: stores the
  category taxonomy and age-band distribution.
- `docs/Planning/starter-prompt-research/category-plans/*.md`: describe
  category-specific architecture implications.
- Repository search found no production/test fixture contract for starter prompt
  category, support level, template, safety disposition, or intent frame.

Gap:
The research corpus is still documentation, not executable evaluation coverage.

Risk:
Without fixtures, prompt interpretation changes can drift silently and live AI
behavior can become the only source of truth.

Recommended action:
Create a small fixture set first: all 12 categories, all 4 age bands where
available, and negative fixtures for unsafe, online-social, famous-IP, and
overambitious prompts. Expand from there.

### Finding: Specialized engines should remain deferred

Status: Defer
Recommendation anchor: `Areas Of Disagreement And Resolution`,
`Phased Implementation Roadmap`

Current code evidence:

- `lib/game-engine/types.ts`: the current runtime model is a top-down Pixi V1
  document with movement, collection, interaction, and goal systems.
- `docs/Planning/starter-prompt-research/categories/*.md`: categories include
  platformers, racing/sports, music/rhythm, tycoon/management, sandbox,
  combat/bosses, and multiplayer/sharing.
- `docs/Planning/starter-prompt-research/final-recommended-architecture.md`:
  resolves to a broad top-down starter framework first, with specialized
  engines deferred until core risks are designed.

Gap:
The prompt corpus shows real demand for specialized games, but the current
runtime is not designed for full online multiplayer, 3D worlds, platform
physics, rhythm timing, racing, or tycoon simulation.

Risk:
Trying to satisfy these requests directly would expand runtime, safety, content,
and moderation scope before the core prompt-to-play path is proven.

Recommended action:
Use support-level responses and safe substitutes in the starter prompt
interpreter. Build shared primitives first; defer specialized engines until
they have dedicated plans.
