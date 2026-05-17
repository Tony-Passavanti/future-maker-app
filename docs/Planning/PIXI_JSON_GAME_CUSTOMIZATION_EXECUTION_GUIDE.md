# Pixi JSON Game Customization Execution Guide

This guide turns the Pixi starter review into an executable Future Maker Studio
implementation plan.

It assumes the strategic direction in `docs/Planning/NEW_ENGINE_V1_BUILD_PLAN.md`
is still correct: the replacement engine is document-driven, Pixi renders the
game scene, React owns editor chrome, and AI produces structured operations
instead of code.

## Recommendation

Use `feat/new-engine-v1` as the main feature integration branch.

Reasons:

- The existing new-engine planning docs already name `feat/new-engine-v1` as the
  long-running integration branch.
- Reusing it avoids competing branch strategies for the same replacement engine.
- The Pixi JSON work is not a separate product direction; it is the concrete
  top-down implementation of the replacement engine.
- Slice branches can still be narrow and reviewable while targeting that branch.

Use this docs branch, `docs/pixi-json-game-guide`, only for the planning docs in
this change. Open the docs PR against `feat/new-engine-v1` so the implementation
branch contains the guide before Slice 1 starts. If `feat/new-engine-v1` does
not exist yet, create it from `main` first.

## Source References

Required repository docs before implementation:

- `AGENTS.md`
- `CLAUDE.md`
- `Todo.md`
- `docs/development/tdd-rules.md`
- `docs/development/workflow.md`
- `.github/pull_request_template.md`
- `docs/Planning/NEW_ENGINE_V1_BUILD_PLAN.md`
- `docs/Planning/PIXI_JSON_GAME_DOCUMENT_CONTRACT.md`

Pixi starter reference:

```text
C:\Users\Tony Passavanti\code\pixijs\first-pixi
```

Important starter files:

- `src/config/gameConfig.ts`
- `src/map/forestSliceMap.ts`
- `src/map/GameMap.ts`
- `src/map/mapTypes.ts`
- `src/map/terrain.ts`
- `src/map/collision.ts`
- `src/entities/Player.ts`
- `src/scenes/GameScene.ts`
- `src/assets/assetUrls.ts`
- `src/assets/loadGameAssets.ts`
- `src/ui/GameMessagePanel.ts`
- `docs/first-playable-slice-guide.md`
- `docs/treasure-chest-interaction-plan.md`

The starter is a reference implementation, not a source-copy requirement. Port
ideas and assets intentionally.

## Target Architecture

The core loop is:

```text
JSON game document
  -> validation and normalization
  -> runtime state
  -> simulation systems
  -> Pixi renderer
```

Editor and AI edits use:

```text
manual UI or Chatty prompt
  -> structured domain operation
  -> operation validation
  -> immutable document update
  -> document validation
  -> save new document version
  -> preview rerender
```

AI must never patch game code. Pixi code should be stable runtime
infrastructure. The game changes because the document changes.

## Branch And PR Flow

### Autonomous Authorization

Tony has approved an autonomous execution model for the Pixi JSON/new-engine
work described in this guide.

This approval is scoped to:

- Branches rooted at `feat/new-engine-v1`.
- Slice branches that target `feat/new-engine-v1`.
- Documentation branches for this planning work.
- Local development commands needed by the listed slices.
- GitHub PR creation, updates, reviewer polling, comment response, and
  squash-merge into `feat/new-engine-v1`.

Within that scope, agents may perform these actions without asking Tony for
separate confirmation:

- Create `feat/new-engine-v1` from `main` if it does not exist.
- Create slice branches from `feat/new-engine-v1`.
- Start and stop local dev servers needed for Playwright.
- Start, reset, and stop the local Supabase stack for Zone 2/4 tests.
- Install `pixi.js` in the approved dependency slice.
- Push docs and slice branches to GitHub.
- Open pull requests.
- Update pull request descriptions.
- Wait for CI and code-review automation.
- Read and respond to pull request comments.
- Push follow-up commits that address review comments.
- Squash-merge slice PRs into `feat/new-engine-v1` after all gates pass.
- Update the local checkout from `feat/new-engine-v1`.
- Start the next slice automatically.

This approval does not allow agents to:

- Merge `feat/new-engine-v1` into `main`.
- Push directly to `main`.
- Force-push shared branches.
- Delete remote branches unless the branch was created by the active slice run
  and the PR has already merged.
- Touch production Vercel, production Supabase, external account settings, or
  production secrets.
- Weaken consent, pseudonymization, safety logging, or encryption boundaries.
- Run destructive git operations such as `git reset --hard` unless Tony gives a
  fresh explicit instruction.

The agent owns command execution. Tony should not need to provide scripts,
commands, or manual GitHub steps during the autonomous run.

### Docs Branch

The planning branch for this guide is:

```text
docs/pixi-json-game-guide
```

Target:

```text
feat/new-engine-v1
```

Reason:

- It is documentation only.
- The repo workflow defines `docs/<short-slug>` for docs-only branches.
- Merging this guide to `feat/new-engine-v1` makes it available before
  implementation starts.
- `main` remains protected until the full new-engine branch is ready for Tony's
  explicit final cutover approval.

### Implementation Integration Branch

The recommended implementation integration branch is:

```text
feat/new-engine-v1
```

Create it from `main` before opening the Slice 0 docs PR if it does not already
exist.

Rules:

- Do not merge `feat/new-engine-v1` into `main` without Tony's explicit approval.
- Do not target `main` from implementation slice PRs.
- Do not mix Platformer cleanup into early Pixi slices unless the slice says so.
- Keep the current Platformer editor working until the Pixi JSON editor can
  create, load, preview, save, and play a project.

### Slice Branches

Each implementation slice should use a short branch from `feat/new-engine-v1`.

Examples:

```text
feat/pixi-doc-contract
feat/pixi-doc-operations
feat/pixi-runtime-state
feat/pixi-renderer
feat/pixi-chatty-ops
```

Each slice PR targets:

```text
feat/new-engine-v1
```

Each slice PR uses the repository PR template and includes:

- Behavior.
- Zone.
- Test file and test name.
- Red output.
- Green output.
- Verification.
- Codex review result.
- Out of scope.
- Notes.

### GitHub Execution

The autonomous agent should use whichever GitHub capability is available in the
active environment:

- GitHub MCP/plugin tools, when available.
- GitHub CLI, when authenticated.
- Native `git` commands for branch, commit, push, fetch, and merge state.

The user should not need to provide a script for normal branch, PR, reviewer,
comment, or merge handling. If GitHub access is unavailable, the agent should
first try the available connector/tool discovery path. Stop only if no usable
GitHub capability exists or authentication is missing.

## Development Process Requirements

Follow `CLAUDE.md` exactly.

For every non-exempt implementation slice:

1. State the plan before code changes:
   - Behavior.
   - Zone.
   - Test level.
   - First failing test.
   - Why it fails now.
   - Out of scope.
   - Files likely to change.
2. Write the failing test first.
3. Run the targeted test and paste the red output.
4. Implement the minimum code needed to pass.
5. Run the targeted test and paste the green output.
6. Refactor only if needed.
7. Run required verification.
8. Update `docs/product/working-features.md` if the slice adds or changes
   user-visible behavior.
9. Run the local Codex review loop before committing non-documentation changes.
10. Triage review findings.
11. Commit with a Conventional Commit message.
12. Push the slice branch.
13. Open a PR targeting `feat/new-engine-v1`.
14. Wait for CI and PR code-review automation.
15. Read all review comments and check results.
16. Address actionable comments with follow-up commits.
17. Re-run verification after every code change.
18. Repeat review/comment handling until there are no unresolved blocking
    comments or failing required checks.
19. Squash-merge the PR into `feat/new-engine-v1`.
20. Update the local checkout from `feat/new-engine-v1`.
21. Start the next slice automatically.

Documentation-only changes can use self-review, as defined in
`docs/development/workflow.md`.

## Final Verification For Implementation PRs

Targeted test commands listed in each slice provide the required red/green
evidence for that behavior. Before opening any non-documentation PR, also run
the repository verification commands expected by the PR template:

```powershell
npm test
npm run lint
npx tsc --noEmit
```

If a slice includes Playwright coverage, run the named Playwright spec in that
slice as well. For the autonomous Pixi JSON run, Tony pre-authorizes starting
the local dev server needed for Playwright. The agent should start it, use it,
and leave the workspace in a sensible state when the slice is complete.

## Review Feedback Loop

Every non-documentation implementation slice has two review layers:

1. Local pre-commit Codex review, required by the current repo workflow.
2. GitHub pull request review after the branch is pushed and the PR is opened.

### Local Pre-Commit Review

Before any commit with non-documentation changes:

1. Prepare the local review diff:

```powershell
git diff HEAD --stat
git diff HEAD --check
git diff HEAD
```

2. If the branch already has commits not on `feat/new-engine-v1`, include:

```powershell
git diff feat/new-engine-v1...HEAD --stat
git diff feat/new-engine-v1...HEAD
```

3. Run the local Codex review loop described in
   `docs/development/workflow.md`.
4. Paste the review result or a faithful summary into the PR description.
5. For every finding, record one response:
   - Agree, with the fix and whether it is this PR or a follow-up.
   - Disagree, with a repo-grounded reason.
   - Decide, when Tony needs to choose.
6. Fix agreed findings before staging.
7. If code changes after review, repeat the review loop.

### GitHub PR Review

After the slice branch is pushed and a PR is opened:

1. Wait for required CI checks and reviewer automation to finish.
   - The GitHub PR code reviewer runs after every push.
   - It may take up to 10 minutes to post comments.
   - Poll for PR review comments, inline comments, requested changes, and check
     output.
   - Poll PR reactions too. A thumbs-up (`+1`) reaction from the configured
     reviewer bot, currently `chatgpt-codex-connector[bot]`, after the latest
     push means the reviewer completed with no findings for that push.
   - Wait at least 15 minutes after the latest push before merging if no
     reviewer comments appear.
2. Read PR review comments, inline comments, requested changes, and failing
   check output.
3. Classify every item:
   - Blocking and correct: fix in the same PR.
   - Blocking but incorrect: respond with a repo-grounded reason.
   - Non-blocking suggestion: fix if it is cheap and in scope; otherwise
     respond with a follow-up note.
   - Requires Tony: stop only if it changes product scope, weakens safety or
     privacy boundaries, requires production access, or would merge
     `feat/new-engine-v1` to `main`.
4. Push follow-up commits for fixes.
5. Re-run the affected targeted test, then `npm test`, `npm run lint`, and
   `npx tsc --noEmit`.
6. Wait for updated PR checks and reviewer automation again. Every follow-up
   push restarts the 15-minute reviewer wait window.
7. Continue until required checks pass and no blocking review items remain.
8. If the reviewer bot gives a thumbs-up, or if 15 minutes pass after the
   latest push with no reviewer comments, required checks are green or not
   configured, and branch protection allows the merge, squash-merge into
   `feat/new-engine-v1`.
9. Update the local integration branch.
10. Start the next slice branch.

If reviewer automation appears unavailable, still wait 15 minutes after the
latest push before merging. The absence of comments or reviewer-bot reaction
after that window is treated as no reviewer findings for that push.

## Slice Order

The slices below are ordered so each one leaves the branch in a useful,
reviewable state. Do not skip ahead unless the earlier slice has already landed
in `feat/new-engine-v1`.

### Existing Feature Branch Adaptation Rule

As of May 9, 2026, `feat/new-engine-v1` already contains a first replacement
engine implementation under:

- `lib/game-engine/`
- `components/game-engine/`
- `tests/e2e/new-engine-*.spec.ts`

Agents must not create a duplicate `lib/pixi-game` or `components/pixi-game`
tree. The slice descriptions below are behavioral targets. If the named module
or behavior already exists, the slice becomes an audit/backfill slice:

1. Inspect the existing implementation.
2. Compare it against `PIXI_JSON_GAME_DOCUMENT_CONTRACT.md`.
3. Identify the smallest missing behavior.
4. Write the first failing test for that missing behavior.
5. Patch the existing `lib/game-engine` or `components/game-engine` code.
6. Keep file names and route names consistent with the existing branch unless a
   dedicated rename slice is explicitly planned.

Do not satisfy a slice by adding parallel types, validators, runtime state, or
renderers with a new namespace.

### Slice 0: Land This Guide

Behavior:

- Add the Pixi JSON game customization execution guide.

Zone:

- Documentation-only.

Test level:

- Self-review plus markdown diff check.

First failing test:

- Not required because `*.md` docs are exempt under
  `docs/development/tdd-rules.md`.

Why it fails now:

- The execution guide and Pixi JSON document contract do not exist.

Files likely to change:

- `docs/Planning/PIXI_JSON_GAME_CUSTOMIZATION_EXECUTION_GUIDE.md`
- `docs/Planning/PIXI_JSON_GAME_DOCUMENT_CONTRACT.md`
- Optional index/planning docs if discoverability needs a link.

Out of scope:

- Production code.
- Tests.
- Dependency installs.
- PRs targeting `feat/new-engine-v1`.

PR target:

- `feat/new-engine-v1`

Merge gate:

- Documentation self-review complete.
- `git diff --check` passes.
- Docs PR review comments resolved, if any.
- Docs PR merged into `feat/new-engine-v1`.

### Slice 1: Create The Integration Branch

Behavior:

- Verify `feat/new-engine-v1` is ready as the Pixi JSON integration branch.

Zone:

- Documentation/scaffolding.

Test level:

- No runtime test.

First failing test:

- Not required.

Why it fails now:

- Implementation work needs an integration target separate from `main`.

Files likely to change:

- None, unless a branch note is added to planning docs.

Out of scope:

- Code changes.
- Dependency installs.
- Any merge into `main`.

PR target:

- None if this is branch creation only.

Merge gate:

- Branch exists from current `main`.
- Branch protection expectations are understood by the active agent.
- Slice 0 docs are present on `feat/new-engine-v1`.

### Slice 2: Define The Pixi Game Document Types

Behavior:

- Define the TypeScript types for the Pixi top-down game document.

Zone:

- Zone 1, pure logic/type shape.

Test level:

- Unit test against type-adjacent helpers once they exist.

First failing test:

- `lib/game-engine/document.test.ts`
- `accepts the default Pixi game document shape`

Why it fails now:

- The existing `lib/game-engine` document model does not yet prove the full
  Pixi top-down document contract in
  `PIXI_JSON_GAME_DOCUMENT_CONTRACT.md`.

Files likely to change:

- `lib/game-engine/types.ts`
- `lib/game-engine/defaultDocument.ts`
- `lib/game-engine/document.test.ts`

Out of scope:

- Renderer.
- Runtime stepping.
- Persistence.
- Chatty.

Implementation notes:

- Use the contract in `PIXI_JSON_GAME_DOCUMENT_CONTRACT.md`.
- Keep Pixi types out of document types.
- Keep React, Supabase, and AI provider types out of document types.

Verification:

```powershell
npm test -- lib/game-engine/document.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 3: Validate And Normalize Documents

Behavior:

- Validate a Pixi game document without silently falling back to defaults.

Zone:

- Zone 1, pure logic.

Test level:

- Unit.

First failing test:

- `lib/game-engine/document.test.ts`
- `returns validation issues for duplicate entity ids`

Why it fails now:

- The existing document validator does not yet prove every Pixi top-down
  contract rule required by this guide.

Files likely to change:

- `lib/game-engine/document.ts`
- `lib/game-engine/document.test.ts`
- `lib/game-engine/types.ts`

Out of scope:

- Runtime state.
- Rendering.
- Persistence.

Validation requirements:

- Valid schema and engine.
- Unique scene, entity, asset, item, spawn, exit, and interaction IDs.
- Existing `startSceneId`.
- Terrain row dimensions match scene dimensions.
- World size matches tile size and tile counts.
- Camera bounds fit in world.
- Asset references resolve.
- Player settings stay in product bounds.
- Container rewards reference known items.

Verification:

```powershell
npm test -- lib/game-engine/document.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 4: Add The Starter Forest Document

Behavior:

- Provide a default forest-crossing document based on the Pixi starter.

Zone:

- Zone 1, pure logic/data.

Test level:

- Unit.

First failing test:

- `lib/game-engine/defaultDocument.test.ts`
- `creates a valid forest crossing starter document`

Why it fails now:

- The existing default document is a primitive starter room, not the forest
  crossing Pixi starter document described by this guide.

Files likely to change:

- `lib/game-engine/defaultDocument.ts`
- `lib/game-engine/defaultDocument.test.ts`
- `lib/game-engine/document.ts`

Out of scope:

- Importing image assets.
- Rendering the map.
- Saving projects.

Starter requirements:

- One scene: `forest-crossing`.
- Tile grid equivalent to the Pixi starter.
- Player spawn near the southwest path.
- Water and blocked boundaries are non-walkable.
- Bridge is walkable.
- Trees, rocks, bushes, mushrooms, signpost, and one chest are represented as
  entities.
- The chest references a gem item.
- One exit is present even if scene transition targets are not wired yet.

Verification:

```powershell
npm test -- lib/game-engine/defaultDocument.test.ts lib/game-engine/document.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 5: Apply Low-Level Document Operations

Behavior:

- Apply validated document operations immutably.

Zone:

- Zone 1, pure logic.

Test level:

- Unit.

First failing test:

- `lib/game-engine/operations.test.ts`
- `updates player move speed without mutating the original document`

Why it fails now:

- The existing operation layer does not yet cover the Pixi JSON operations
  required for player feel, containers, rewards, scenes, and themes.

Files likely to change:

- `lib/game-engine/operations.ts`
- `lib/game-engine/operations.test.ts`
- `lib/game-engine/types.ts`

Out of scope:

- AI model calls.
- UI controls.
- Persistence.

Initial operations:

- Set player move speed.
- Set player jump visual height.
- Add inventory item.
- Add container entity.
- Add scene from template.
- Connect scenes.
- Set scene theme.
- Move entity.

Verification:

```powershell
npm test -- lib/game-engine/operations.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 6: Add Domain Operation Helpers

Behavior:

- Convert kid-friendly domain operations into validated document operations.

Zone:

- Zone 1, pure logic.

Test level:

- Unit.

First failing test:

- `lib/game-engine/domainOperations.test.ts`
- `adds a treasure chest containing a gem`

Why it fails now:

- The existing Chatty operation helper does not yet cover the Pixi JSON domain
  operations required by the four minimum acceptance examples.

Files likely to change:

- `lib/game-engine/domainOperations.ts`
- `lib/game-engine/domainOperations.test.ts`
- `lib/game-engine/operations.ts`

Out of scope:

- Anthropic/OpenAI calls.
- Server actions.
- UI.

Required examples:

- "Make the character move faster."
- "Make the character jump higher."
- "Add a treasure chest to the game that has a gem inside."
- "Add a new level that looks like a night time forest."

Verification:

```powershell
npm test -- lib/game-engine/domainOperations.test.ts lib/game-engine/operations.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 7: Initialize Runtime State

Behavior:

- Create runtime state from a normalized Pixi game document.

Zone:

- Zone 1, pure logic.

Test level:

- Unit.

First failing test:

- `lib/game-engine/runtime.test.ts`
- `starts the player at the scene spawn`

Why it fails now:

- The existing runtime does not yet prove the Pixi top-down runtime state
  described by this guide.

Files likely to change:

- `lib/game-engine/runtime.ts`
- `lib/game-engine/runtime.test.ts`
- `lib/game-engine/types.ts`

Out of scope:

- Rendering.
- Keyboard input.
- Persistence.

Runtime state requirements:

- Active scene ID.
- Player position.
- Player facing.
- Animation state.
- Opened interaction IDs.
- Collected item IDs.
- Active prompt.

Verification:

```powershell
npm test -- lib/game-engine/runtime.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 8: Step Movement And Collision

Behavior:

- Move the player through walkable terrain while blocking solid collision.

Zone:

- Zone 1, pure logic.

Test level:

- Unit.

First failing test:

- `lib/game-engine/runtime.test.ts`
- `blocks movement into water`

Why it fails now:

- Runtime stepping and collision checks do not exist.

Files likely to change:

- `lib/game-engine/runtime.ts`
- `lib/game-engine/collision.ts`
- `lib/game-engine/runtime.test.ts`

Out of scope:

- Pixi rendering.
- Visual animation frames.
- Scene transitions.

Runtime requirements:

- Normalize diagonal movement.
- Resolve X and Y separately.
- Use player foot ellipse.
- Block water and blocked terrain.
- Block solid prop colliders.
- Preserve movement speed and jump height from document values.

Verification:

```powershell
npm test -- lib/game-engine/runtime.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 9: Step Interactions And Containers

Behavior:

- Open a nearby chest and add its reward to runtime inventory.

Zone:

- Zone 1, pure logic.

Test level:

- Unit.

First failing test:

- `lib/game-engine/runtime.test.ts`
- `opens a chest once and collects its reward`

Why it fails now:

- Runtime state does not process interaction actions.

Files likely to change:

- `lib/game-engine/runtime.ts`
- `lib/game-engine/runtime.test.ts`
- `lib/game-engine/types.ts`

Out of scope:

- Rendering the open chest image.
- Save-game progress persistence.
- Dialogue UI.

Runtime requirements:

- Detect nearest active interaction.
- Show prompt while inside radius.
- Open container on action input.
- Record opened interaction ID.
- Add reward item IDs to runtime state.
- Prevent repeated reward grants.

Verification:

```powershell
npm test -- lib/game-engine/runtime.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 10: Install Pixi And Record Dependency Decision

Behavior:

- Install PixiJS for the new renderer.

Zone:

- Dependency/config exemption.

Test level:

- No failing test required by TDD rules for dependency additions.

First failing test:

- Not required.

Why it fails now:

- `pixi.js` is not installed in the Future Maker app.

Files likely to change:

- `package.json`
- `package-lock.json`
- `docs/Planning/NEW_ENGINE_DEPENDENCY_DECISIONS.md`

Out of scope:

- Rendering.
- Runtime changes.
- Editor UI.

Requirements:

- Install only `pixi.js` unless the slice proves another package is required.
- Record exact installed version in the dependency decision doc.
- Do not add React-Pixi.

Verification:

```powershell
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 11: Render A Pixi Preview From The Document

Behavior:

- Render the starter Pixi game document in a canvas preview.

Zone:

- Zone 3, UI/rendering integration.

Test level:

- Playwright for golden path, narrow component test only if needed.

First failing test:

- `tests/e2e/pixi-preview.spec.ts`
- `renders the Pixi starter preview`

Why it fails now:

- The existing game-engine preview does not yet prove document-driven Pixi
  rendering for the forest starter.

Files likely to change:

- `components/game-engine/GameCanvas.tsx`
- `lib/game-engine/GameRenderer.ts`
- `lib/game-engine/assets.ts`
- `tests/e2e/pixi-preview.spec.ts`

Out of scope:

- Chatty.
- Persistence.
- Full editor shell.

Renderer requirements:

- React wrapper only mounts and disposes renderer.
- Pixi renderer owns game-scene rendering.
- Core runtime remains independent from Pixi.
- Render terrain, props, player, interaction prompt, and camera.
- Use primitive fallback where asset loading is not ready.

Next.js note:

- Before editing App Router files for this slice, read relevant docs under
  `node_modules/next/dist/docs/`.

Verification:

```powershell
npx playwright test tests/e2e/pixi-preview.spec.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 12: Add Bundled Starter Assets

Behavior:

- Render the starter forest with bundled Pixi game assets.

Zone:

- Zone 3, UI/rendering integration.

Test level:

- Playwright smoke plus asset manifest unit test.

First failing test:

- `lib/game-engine/assets.test.ts`
- `resolves bundled starter assets from the manifest`

Why it fails now:

- The existing asset path does not yet prove the Pixi starter asset manifest
  and bundled forest asset references.

Files likely to change:

- `lib/game-engine/assets.ts`
- `lib/game-engine/assets.test.ts`
- `public` or `assets` paths selected for bundled game assets
- `components/game-engine/GameCanvas.tsx`

Out of scope:

- Generated asset approval.
- Storage-backed assets.
- Spritesheets.

Requirements:

- Runtime imports/references must not point to source art.
- Asset IDs in the document resolve through the manifest.
- Primitive fallback remains available.
- Player, map tiles, chest, gem, and message panel have stable asset IDs.

Verification:

```powershell
npm test -- lib/game-engine/assets.test.ts
npx playwright test tests/e2e/pixi-preview.spec.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 13: Add The Pixi Editor Shell

Behavior:

- Open a Pixi JSON game in an editor shell with preview and inspector space.

Zone:

- Zone 3, UI.

Test level:

- Playwright.

First failing test:

- `tests/e2e/pixi-editor-shell.spec.ts`
- `opens a Pixi game editor shell`

Why it fails now:

- The app has only the current Platformer editor route.

Files likely to change:

- App route files for Pixi/new-engine projects.
- `components/game-engine/GameEditor.tsx`
- `components/game-engine/GameCanvas.tsx`

Out of scope:

- Save/load persistence.
- Chatty edits.
- Full manual editor.

Requirements:

- Keep the current Platformer editor working.
- Route by project/engine kind once project creation supports it.
- Preview renders from an in-memory Pixi document.
- Inspector can be placeholder if no manual edits are in this slice.

Verification:

```powershell
npx playwright test tests/e2e/pixi-editor-shell.spec.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 14: Add Manual Player Feel Controls

Behavior:

- Manually change player speed and jump height in the Pixi editor.

Zone:

- Zone 3, UI plus Zone 1 operation reuse.

Test level:

- Playwright for visible editor behavior.

First failing test:

- `tests/e2e/pixi-editor-controls.spec.ts`
- `updates player speed in the live Pixi preview`

Why it fails now:

- The Pixi editor has no manual controls wired to document operations.

Files likely to change:

- `components/game-engine/GameEditor.tsx`
- `components/game-engine/GameInspector.tsx`
- `tests/e2e/pixi-editor-controls.spec.ts`

Out of scope:

- Saving controls.
- Chatty.
- Adding new entities manually.

Requirements:

- Controls dispatch document operations.
- Preview updates from the resulting document.
- Manual controls are intentionally narrow.
- UI copy stays concise and kid-friendly.

Verification:

```powershell
npx playwright test tests/e2e/pixi-editor-controls.spec.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 15: Persist Versioned Pixi Game Documents

Behavior:

- Save and reload a Pixi game document through versioned persistence.

Zone:

- Zone 2, database/persistence.

Test level:

- Integration against local Supabase.

First failing test:

- `lib/game-engine/persistence.test.ts`
- `saves a new Pixi game document version for the active child`

Why it fails now:

- No versioned game document tables or persistence adapter exist.

Files likely to change:

- Supabase migration files.
- `types/database.types.ts`
- `lib/game-engine/persistence.ts`
- `lib/game-engine/persistence.test.ts`
- `.env.example` only if a new env key is required.

Out of scope:

- Migrating existing Platformer projects.
- Sharing.
- Runtime progress saves.

Requirements:

- Do not store the new Pixi document in `projects.game_state`.
- Keep `projects` as the project root.
- Enforce ownership through the active child pseudonym boundary.
- Store immutable or append-friendly document versions.
- Load only the latest valid version for the editor.
- Invalid saved documents surface an error; they do not silently fall back.

Verification:

```powershell
supabase db reset
npm test -- lib/game-engine/persistence.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 16: Create Pixi Projects

Behavior:

- Create a new Pixi JSON game project from the games list.

Zone:

- Zone 3 UI plus Zone 2 persistence.

Test level:

- Playwright for creation flow, integration coverage for server action if needed.

First failing test:

- `tests/e2e/pixi-project-create.spec.ts`
- `creates and opens a Pixi starter game`

Why it fails now:

- New Game currently creates the existing Platformer project type.

Files likely to change:

- `/my-games` action files.
- Project creation UI.
- Pixi persistence adapter.
- E2E tests.

Out of scope:

- Removing Platformer.
- Multiple templates.
- Chatty.

Requirements:

- Existing Platformer flow remains available or intentionally isolated.
- New Pixi projects get the starter forest document.
- Created Pixi projects open in the Pixi editor shell.
- Project ownership remains RLS-scoped.

Verification:

```powershell
npx playwright test tests/e2e/pixi-project-create.spec.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 17: Save Pixi Editor Changes

Behavior:

- Save Pixi editor document changes and restore them after reload.

Zone:

- Zone 3 UI plus Zone 2 persistence.

Test level:

- Playwright.

First failing test:

- `tests/e2e/pixi-editor-save.spec.ts`
- `persists player speed after reload`

Why it fails now:

- The Pixi editor state is in memory only.

Files likely to change:

- Pixi editor component.
- Save action.
- Persistence adapter.
- E2E tests.
- `docs/product/working-features.md`

Out of scope:

- Chatty.
- Runtime progress saves.
- Multiplayer/sharing.

Requirements:

- Save button writes a new valid document version.
- Reload restores the latest saved document.
- Save failures do not corrupt local editor state.
- User-visible behavior is documented in `docs/product/working-features.md`.

Verification:

```powershell
npx playwright test tests/e2e/pixi-editor-save.spec.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 18: Add Chatty Tool Schema For Pixi Operations

Behavior:

- Convert a Pixi Chatty prompt into structured Pixi domain operations.

Zone:

- Zone 1, pure logic/model parsing.

Test level:

- Unit.

First failing test:

- `lib/chatty/pixiAnthropic.test.ts`
- `maps a jump-height request to a Pixi domain operation`

Why it fails now:

- Chatty only understands the Platformer edit schema.

Files likely to change:

- `lib/chatty/pixiAnthropic.ts`
- `lib/chatty/pixiAnthropic.test.ts`
- `lib/game-engine/domainOperations.ts`

Out of scope:

- Server action persistence.
- UI transcript changes.
- Image generation.

Requirements:

- Use a bounded tool schema with `additionalProperties: false`.
- Cap operations per response.
- Include fake model behavior for deterministic tests.
- Support the four minimum acceptance examples.
- Return a friendly unsupported response for unsupported requests.

Verification:

```powershell
npm test -- lib/chatty/pixiAnthropic.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 19: Wire Chatty To Pixi Editor Documents

Behavior:

- Apply a supported Chatty request to the live Pixi editor document.

Zone:

- Zone 3 UI plus Zone 2 logging/persistence boundary as needed.

Test level:

- Playwright plus existing Chatty unit/integration tests.

First failing test:

- `tests/e2e/pixi-chatty-structured-edit.spec.ts`
- `Chatty makes the Pixi character move faster`

Why it fails now:

- The editor Chatty path applies Platformer edits only.

Files likely to change:

- Chatty server action routing.
- Pixi editor component.
- Pixi save/persistence adapter if edits persist immediately.
- E2E tests.
- `docs/product/working-features.md`

Out of scope:

- Image generation.
- Arbitrary code generation.
- Full dialogue authoring.

Requirements:

- Reuse existing consent and safety gates.
- Use Pixi tool schema for Pixi projects.
- Apply validated operations only.
- Validate the resulting document before updating state.
- Log accepted, unsupported, and blocked outcomes consistently with existing
  Chatty logging rules.
- Manual controls are disabled while Chatty is pending if returned edits could
  overwrite local changes.

Verification:

```powershell
npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts
npm test -- lib/chatty/pixiAnthropic.test.ts lib/game-engine/domainOperations.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 20: Add Chest And Gem Chatty Acceptance

Behavior:

- Chatty adds a treasure chest containing a gem to a Pixi game.

Zone:

- Zone 3 UI plus Zone 1 operation behavior.

Test level:

- Playwright plus unit tests.

First failing test:

- `tests/e2e/pixi-chatty-chest.spec.ts`
- `adds and opens a Chatty-created treasure chest`

Why it fails now:

- The Pixi Chatty path does not yet add containers and rewards end to end.

Files likely to change:

- Pixi Chatty operation handling.
- Pixi runtime/rendering if needed for open container visuals.
- E2E tests.
- `docs/product/working-features.md`

Out of scope:

- Inventory UI beyond minimal verification.
- Save-game progress.
- Chest-opening animation and sound.

Requirements:

- Chatty chooses a safe placement when the user does not name one.
- The new chest renders closed.
- The interaction prompt appears nearby.
- Enter opens the chest.
- The chest switches to open.
- The gem reward is added to runtime inventory state.
- Reopening does not duplicate reward.

Verification:

```powershell
npx playwright test tests/e2e/pixi-chatty-chest.spec.ts
npm test -- lib/game-engine/domainOperations.test.ts lib/game-engine/runtime.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 21: Add Night Forest Scene Chatty Acceptance

Behavior:

- Chatty adds a connected night forest scene to a Pixi game.

Zone:

- Zone 3 UI plus Zone 1 operation behavior.

Test level:

- Playwright plus unit tests.

First failing test:

- `tests/e2e/pixi-chatty-night-forest.spec.ts`
- `adds a night forest scene and transitions into it`

Why it fails now:

- The Pixi game does not yet create or transition to Chatty-created scenes.

Files likely to change:

- Pixi domain operations.
- Runtime scene transition.
- Renderer scene switching.
- E2E tests.
- `docs/product/working-features.md`

Out of scope:

- Procedural map generation beyond a safe template.
- Arbitrary theme creation.
- Asset generation for every night variant.

Requirements:

- Add a new scene with `themeId: "night-forest"`.
- Use a safe template derived from the starter scene.
- Connect an exit from the current scene.
- Transition to the new scene through runtime exit handling.
- Apply a visible night palette, tint, or asset set.

Verification:

```powershell
npx playwright test tests/e2e/pixi-chatty-night-forest.spec.ts
npm test -- lib/game-engine/domainOperations.test.ts lib/game-engine/runtime.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 22: Add Approved Generated Asset References

Behavior:

- Apply an approved generated asset to a Pixi document by asset ID.

Zone:

- Zone 3 UI plus existing storage/image-generation flow.

Test level:

- Existing image-preview E2E pattern plus Pixi-specific acceptance.

First failing test:

- `tests/e2e/pixi-chatty-image-accept.spec.ts`
- `accepts a generated Pixi prop asset and applies it to the document`

Why it fails now:

- Current image generation writes Platformer `character.spriteUrl`, not Pixi
  asset manifest entries.

Files likely to change:

- Image preview accept path.
- Pixi asset manifest helpers.
- Chatty image intent handling.
- E2E tests.
- `docs/product/working-features.md`

Out of scope:

- Bulk asset library management.
- Spritesheet generation.
- Generated code.

Requirements:

- Keep approve/retry/cancel gate.
- Private previews are not stored in final documents.
- Accepted image promotes to public storage.
- Document references the accepted asset by manifest ID.
- Rejected bytes are cleaned up as before.

Verification:

```powershell
npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts
npm test -- lib/chatty/imagePreview.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 23: Log Pixi Editor Events

Behavior:

- Log Pixi manual edits, saves, play starts, and Chatty edits with session IDs.

Zone:

- Zone 2 logging integration plus Zone 3 caller wiring.

Test level:

- Integration/unit coverage matching existing `logEvent` patterns.

First failing test:

- `lib/game-engine/events.test.ts`
- `logs a Pixi document operation event with the active session id`

Why it fails now:

- Event payloads do not yet include Pixi document operation semantics.

Files likely to change:

- Pixi editor action callers.
- Event helper or event payload helpers.
- Tests.
- `docs/product/working-features.md`

Out of scope:

- Analytics dashboards.
- Data warehouse export.

Requirements:

- Preserve COPPA-gated prompt/response text behavior.
- Preserve encrypted safety trigger content.
- Log proposed and applied operations where useful.
- Include active session ID when available.
- Logging failure must not corrupt user-visible saves or accepted image assets.

Verification:

```powershell
npm test -- lib/game-engine/events.test.ts lib/logEvent.test.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 24: Add Full-Screen Play Mode For Pixi

Behavior:

- Play a Pixi JSON game full screen and return to the editor.

Zone:

- Zone 3 UI.

Test level:

- Playwright.

First failing test:

- `tests/e2e/pixi-full-screen-play-mode.spec.ts`
- `enters and exits Pixi play mode`

Why it fails now:

- Full-screen play mode exists for the current editor path, not the Pixi JSON
  editor.

Files likely to change:

- Pixi editor shell.
- Pixi preview wrapper.
- Play mode controls.
- E2E tests.
- `docs/product/working-features.md`

Out of scope:

- Sharing.
- Mobile controls.
- Published play-only pages.

Requirements:

- Hide editor chrome in play mode.
- Escape returns to editor.
- Do not lose unsaved editor document state.
- Log play start/end with session ID.

Verification:

```powershell
npx playwright test tests/e2e/pixi-full-screen-play-mode.spec.ts
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

### Slice 25: Coexistence And Cutover Cleanup

Behavior:

- Route Pixi and Platformer projects through explicit engine-kind handling.

Zone:

- Zone 3 UI plus persistence boundaries.

Test level:

- Playwright for both project kinds.

First failing test:

- `tests/e2e/project-engine-routing.spec.ts`
- `opens Pixi and Platformer projects in their matching editors`

Why it fails now:

- Project routing is currently Platformer-first.

Files likely to change:

- Project creation/list routing.
- Editor route loading.
- Tests.
- `docs/product/working-features.md`

Out of scope:

- Deleting Platformer files unless Tony explicitly approves cutover.
- Migrating local Platformer projects.

Requirements:

- Do not break existing Platformer tests until cutover is explicit.
- Pixi projects open Pixi editor.
- Platformer projects open existing editor or are intentionally hidden after an
  approved cutover.
- `docs/product/working-features.md` accurately describes the post-merge state.

Verification:

```powershell
npx playwright test tests/e2e/project-engine-routing.spec.ts
npm test
npm run lint
npx tsc --noEmit
```

PR target:

- `feat/new-engine-v1`

## Milestone Gates

### Gate A: Document Core

Required slices:

- Slice 2
- Slice 3
- Slice 4
- Slice 5
- Slice 6

Required proof:

- Default forest document validates.
- Operations apply immutably.
- The four acceptance prompt intents compile into safe operations.
- No Pixi, React, Supabase, or AI provider types leak into document logic.

### Gate B: Playable Runtime

Required slices:

- Slice 7
- Slice 8
- Slice 9

Required proof:

- Player spawns.
- Movement and collision work in pure runtime tests.
- Chest interaction works in pure runtime tests.
- Runtime state remains separate from static document data.

### Gate C: Pixi Preview

Required slices:

- Slice 10
- Slice 11
- Slice 12

Required proof:

- Pixi renders from a document.
- React only mounts/disposes the renderer.
- Starter map is visible with bundled or fallback assets.
- Preview does not require AI or persistence.

### Gate D: Editor And Persistence

Required slices:

- Slice 13
- Slice 14
- Slice 15
- Slice 16
- Slice 17

Required proof:

- A Pixi project can be created.
- A Pixi project opens in the editor.
- Manual edits update the preview.
- Saves produce versioned persisted documents.
- Reload restores saved changes.

### Gate E: AI Customization

Required slices:

- Slice 18
- Slice 19
- Slice 20
- Slice 21
- Slice 22

Required proof:

- Chatty edits Pixi documents through structured operations.
- Minimum acceptance requests work end to end.
- Image generation approval writes document asset references, not code.
- Unsupported requests decline safely.

### Gate F: Production Readiness

Required slices:

- Slice 23
- Slice 24
- Slice 25

Required proof:

- Event logging captures Pixi creation behavior.
- Play mode works.
- Engine-kind routing is explicit.
- Platformer coexistence or cutover state is documented.

## PR Checklist For Every Implementation Slice

Before opening the PR:

- [ ] Started from current `feat/new-engine-v1`.
- [ ] Used a slice branch.
- [ ] Stated behavior, zone, test level, first failing test, why it fails, out
      of scope, and likely files.
- [ ] Wrote failing test first, unless exempt.
- [ ] Captured red output.
- [ ] Implemented minimum green behavior.
- [ ] Captured green output.
- [ ] Ran `npm test`.
- [ ] Ran required lint and typecheck.
- [ ] Ran broader tests required by the slice.
- [ ] Updated `docs/product/working-features.md` for user-visible behavior or
      documented why no update is required.
- [ ] Updated dependency decisions if a package was installed.
- [ ] Ran local Codex review for non-documentation changes.
- [ ] Triage response exists for every review finding.
- [ ] PR targets `feat/new-engine-v1`, not `main`.
- [ ] PR description uses `.github/pull_request_template.md`.

After opening the PR:

- [ ] PR URL is captured in the session notes.
- [ ] Required CI checks complete.
- [ ] Waited at least 15 minutes after the latest push for PR code-review
      comments, unless comments or a reviewer thumbs-up arrived earlier.
- [ ] Every PR comment and review finding is read.
- [ ] Every blocking finding is fixed or answered with a repo-grounded reason.
- [ ] Verification is rerun after every code change.
- [ ] Follow-up commits are pushed to the same slice branch.
- [ ] The 15-minute reviewer wait window is repeated after every follow-up
      push.
- [ ] No unresolved blocking comments remain.
- [ ] PR is squash-merged into `feat/new-engine-v1`.
- [ ] Local `feat/new-engine-v1` is updated from the remote branch.
- [ ] The next slice branch is created automatically unless a stop condition is
      hit.

## Stop Conditions

Stop and ask Tony before continuing if:

- A slice would require merging `feat/new-engine-v1` into `main`.
- The current worktree has unrelated dirty files that overlap the slice files or
  make branch/PR operations unsafe. Preserve unrelated user changes and continue
  when they do not affect the slice.
- A test fails for a reason outside the current slice after one rerun and a
  brief investigation cannot isolate it from the slice.
- A proposed operation requires AI to write code.
- A model output cannot be represented as a validated document operation.
- A dependency besides `pixi.js` seems necessary but lacks a clear decision log.
- A safety, consent, pseudonymization, or logging boundary would be weakened.
- The current Platformer path would be broken before Pixi creation, edit, save,
  and play are working.

Do not stop to ask Tony to run commands or scripts. If a stop condition is hit,
report the exact blocker, the branch and PR state, the last command or review
status observed, and the safest next decision needed.

## Definition Of Done

The Pixi JSON customization path is done when:

- A parent can create a Pixi JSON game project.
- The project opens in a Pixi editor shell.
- The starter forest game renders from a validated JSON document.
- The player can move, jump visually, collide, interact, and open chests.
- Manual controls can change player speed and jump height.
- Chatty can satisfy these requests:
  - "Make the character jump higher."
  - "Make the character move faster."
  - "Add a treasure chest to the game that has a gem inside."
  - "Add a new level that looks like a night time forest."
- Chatty uses structured operations only.
- Generated assets use the approve/retry/cancel gate before entering the saved
  document.
- Saves create versioned Pixi game documents.
- Reload restores the saved document.
- Full-screen play mode works.
- Creation, save, play, manual edits, Chatty edits, unsupported prompts, and
  safety blocks are logged with the existing consent and session boundaries.
- The current Platformer path is either still working or explicitly cut over
  with Tony's approval.
