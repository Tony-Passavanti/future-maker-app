# Current Game Editor

This document inventories the current game editor and runtime as they exist today. It is descriptive, not a proposal for the next engine.

Owner-confirmed product intent: the Platformer editor/runtime is temporary. On
`feat/new-engine-v1`, New Game now creates V1 top-down projects and `/games/[id]`
renders the V1 editor shell; the Platformer files remain in the repo as legacy
implementation until the replacement path is complete enough to delete or
archive them.

## 1. Current Role

The current branch has two editor tracks in the codebase:

- The active `/my-games` and `/games/[id]` path creates and edits V1 top-down projects backed by
  `game_documents` and `game_document_versions`.
- The V1 editor renders through `components/game-engine/GameEditor.tsx` and
  `components/game-engine/GameCanvas.tsx`.
- Legacy Platformer code remains in the repo as a bridge implementation for the MVP and as reference material
  until it can be safely removed.
- Legacy Platformer state still uses `projects.game_state` and supports narrow manual tuning, bounded Chatty
  edits, and generated character sprite previews.

The V1 path is the production-oriented replacement foundation. It is still intentionally narrow: it has the V1
document model, canvas preview, limited manual properties, and versioned save/load, but not the full visual editor,
AI editing path, or publish/share workflow.

## 2. Entry Points

| Path                                              | Purpose                                   | Notes                                                                                                                            |
| ------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `app/(app)/my-games/page.tsx`                     | Lists the active child's projects.        | Cards link to `/games/[id]`; New Game submits the creation action.                                                               |
| `app/(app)/my-games/actions.ts`                   | Creates V1 projects.                      | Inserts `projects` rows with `genre = "top_down"` and `template_id = "new-engine-v1"`, then seeds the first V1 document version. |
| `app/(app)/games/[id]/page.tsx`                   | Loads one project and renders the editor. | Validates UUID, relies on RLS for ownership, renders 404 for missing/non-owner rows.                                             |
| `app/(app)/games/[id]/actions.ts`                 | Active V1 editor server actions.          | Saves V1 documents, logs V1 editor/play events, renames projects, and manages editor sessions.                                   |
| `app/(app)/games/[id]/legacyPlatformerActions.ts` | Legacy Platformer server actions.         | Preserves Platformer save/play logging and Platformer-specific Chatty text/image actions outside the active V1 action module.    |
| `components/game-engine/GameEditor.tsx`           | Current V1 editor client component.       | Owns local V1 document state, limited property controls, preview, and save state.                                                |
| `components/game-engine/GameCanvas.tsx`           | Current V1 canvas wrapper.                | Mounts the PixiJS-backed game renderer through the thin React wrapper.                                                           |
| `components/platformer/PlatformerEditor.tsx`      | Legacy Platformer editor component.       | Owns React config state and coordinates preview, Chatty, manual controls, and save state for old Platformer paths.               |
| `components/platformer/PlatformerPreview.tsx`     | Legacy Platformer canvas preview.         | Runs input handling, animation loop, sprite loading, and drawing for old Platformer paths.                                       |
| `components/Chatty.tsx`                           | Legacy Chat and image-preview UI.         | Sends Platformer-specific prompts to server actions and applies returned config to editor state.                                 |

## 3. Project Creation Flow

The current creation flow starts from `/my-games`:

1. The parent/child must already pass `proxy.ts` route guards.
2. The user clicks `New Game` on `app/(app)/my-games/page.tsx`.
3. The form calls `createV1Project()` in `app/(app)/my-games/actions.ts`.
4. The action reads the signed-in Supabase user using `lib/supabase/server.ts`.
5. It reads `active_child_profile_id` from `user.app_metadata`.
6. It calls `resolveActivePseudonym()` from `lib/projects/resolveActivePseudonym.ts` to verify child ownership and resolve `pseudonym_id`.
7. It counts existing V1 projects for that pseudonym.
8. It inserts a `projects` row with:
   - `pseudonym_id`
   - `name = "Adventure N"`
   - `genre = "top_down"`
   - `template_id = "new-engine-v1"`
9. It saves the default V1 document through `game_documents` and
   `game_document_versions`.
10. It revalidates `/my-games`.
11. It redirects to `/games/{created.id}`.

New V1 projects do not use `projects.game_state`. The legacy Platformer
`game_state` default remains `{}` for older Platformer-specific code paths.

## 4. Editor Load Flow

`app/(app)/games/[id]/page.tsx` is the only editor route currently present.

Load behavior:

- `params.id` is validated with a UUID regex before querying Postgres.
- Invalid IDs call `notFound()`.
- The page queries `projects` for `id` and `name` using the authenticated Supabase server client.
- Ownership is enforced by the `projects_owner_select` RLS policy.
- Missing or non-owned projects call `notFound()`.
- The page loads the active child's saved V1 document through `loadGameDocumentForUser()`.
- If no saved V1 document exists, the editor initializes from `createDefaultGameDocument()`.
- The page renders the project title, a back link to `/my-games`, an `EditorSessionProvider`, and `GameEditor`.

Legacy Platformer fallback from `projects.game_state` is not used by the current V1 editor route.

## 5. UI Layout

`GameEditor` uses a responsive CSS grid:

- Main pane: `aria-label="V1 game editor"` with V1 engine label, project document title, object counts, and
  `GameCanvas`.
- Properties pane: `aria-label="Game properties"` with save controls and limited document fields.
- Play pane: `aria-label="Play mode"` replaces properties while the V1 editor is in play mode.

The right pane contains:

- Scene name input
- World background color input
- Player name input
- Player color input
- Player speed input
- Save button
- Saved/error status text

The header includes a **Play** / **Edit** toggle. Play mode keeps the same route and canvas surface, hides the
properties form, and shows compact play status plus scene contents. It is not a full-screen mode.

Manual V1 operations log `v1_manual_operation`, saves log `v1_game_saved`, and play-mode enter/exit logs
`v1_play_started` / `v1_play_ended` with the active editor session id.

The default V1 document includes a bundled `hero-sprite` asset pointing at `/game-engine-samples/hero.png`, and the
starter player renders through that asset visual.

The current UI does not include:

- A raw JSON editor.
- Drag/drop level editing.
- Platform/hazard/coin editing controls.
- Template selection.
- Full-screen play mode.
- Share/export/publish controls.

Sections 6 through 18 below inventory legacy Platformer behavior still present in the repository. They are no longer
the current create/load path on `feat/new-engine-v1`, and their server actions
are isolated in `app/(app)/games/[id]/legacyPlatformerActions.ts`.

## 6. Legacy Platformer Editor State Model

The legacy Platformer editor state is local React state in `components/platformer/PlatformerEditor.tsx`.

Important state values:

- `config`: current `PlatformerConfig`.
- `saveStatus`: `"idle"`, `"saved"`, or `"error"`.
- `error`: save error string.
- `hasUnsavedManualChanges`: blocks Chatty until manual edits are saved.
- `isChattyPending`: disables manual editing while Chatty is working.
- `isPending`: React transition state for manual save.

Manual edits update `config` immediately in memory, so the preview updates before persistence.

Manual editable fields today:

- `config.levels[0].name`
- `config.character.color`

When Chatty returns a successful config, `onConfigChange()` replaces the local `config`, marks the state as saved, clears manual unsaved state, and clears errors.

## 7. Legacy Platformer Config Shape

The legacy config type is `PlatformerConfig` in `lib/platformer/types.ts`.

Top-level fields:

- `world`
- `character`
- `levels`

`world` fields:

- `width`
- `height`
- `gravity`
- `backgroundColor`

`character` fields:

- `name`
- `color`
- optional `spriteUrl`
- `width`
- `height`
- `speed`
- `jumpVelocity`

`levels` contain:

- `id`
- `name`
- `start`
- `goal`
- `platforms`
- `hazards`
- `collectibles`

`goal`, `platforms`, and `hazards` use rectangle objects with `id`, `x`, `y`, `width`, and `height`.

`collectibles` use objects with `id`, `x`, `y`, and `radius`.

## 8. Legacy Platformer Default Config

`lib/platformer/defaultConfig.ts` defines `DEFAULT_PLATFORMER_CONFIG`.

Confirmed defaults:

- World size: `960 x 540`.
- Gravity: `1650`.
- Background color: `#dff7ff`.
- Character name: `Nova`.
- Character color: `#f97316`.
- Character size: `34 x 42`.
- Character speed: `260`.
- Character jump velocity: `690`.
- Levels: three fixed levels.
- Hazards: static spike rectangles in each level.
- Collectibles: coin circles.
- Goals: fixed rectangles.

The default config is the fallback for invalid or empty persisted state.

## 9. Legacy Platformer Config Validation

`lib/platformer/config.ts` validates and normalizes persisted or submitted config.

Validation is manual TypeScript code, not a schema library.

Important behavior:

- Invalid config returns `null` from `normalizePlatformerConfig()`.
- `resolvePlatformerConfig()` returns the default config if normalization fails.
- Unknown keys are stripped because normalization builds a new object with known fields only.
- `character.spriteUrl`, when present, must be a URL from the configured Supabase origin and include `/storage/v1/object/public/game-assets/`.

Selected bounds:

| Field                    | Bounds                                  |
| ------------------------ | --------------------------------------- |
| `world.width`            | integer 320 to 1920                     |
| `world.height`           | integer 240 to 1080                     |
| `world.gravity`          | 100 to 4000                             |
| `character.name`         | 1 to 40 chars                           |
| `character.spriteUrl`    | 1 to 2048 chars, public game-assets URL |
| `character.width`        | 8 to 128                                |
| `character.height`       | 8 to 160                                |
| `character.speed`        | 50 to 1000                              |
| `character.jumpVelocity` | 100 to 2000                             |
| `levels`                 | 1 to 50                                 |
| `platforms` per level    | max 40                                  |
| `hazards` per level      | max 40                                  |
| `collectibles` per level | max 80                                  |

## 10. Legacy Platformer Manual Save Flow

Legacy Platformer manual save starts in `PlatformerEditor.handleSave()`.

Flow:

1. User changes Level 1 name or character color.
2. Editor marks `hasUnsavedManualChanges = true`.
3. User clicks `Save`.
4. `savePlatformerConfig(projectId, config)` server action runs from
   `app/(app)/games/[id]/legacyPlatformerActions.ts`.
5. Server action gets current user from Supabase auth.
6. Server action reads `active_child_profile_id`.
7. Server action calls `savePlatformerConfigForUser()`.
8. `savePlatformerConfigForUser()` normalizes config.
9. It resolves the active child's pseudonym and verifies ownership.
10. It updates `projects.game_state` and `projects.last_edited_at` where both project id and pseudonym match.
11. Server action revalidates `/games/{projectId}` and `/my-games`.
12. Client sets save status to `saved` or displays error text.

Manual save does not write `project_snapshots`.

## 11. Legacy Platformer Runtime Architecture

The runtime is split between pure logic and React/browser integration:

| File                                          | Responsibility                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------- |
| `lib/platformer/engine.ts`                    | Pure state transitions, collision checks, level start/death/complete/win logic. |
| `lib/platformer/types.ts`                     | Runtime/config/input/state types.                                               |
| `components/platformer/PlatformerPreview.tsx` | Canvas rendering, animation loop, keyboard input, sprite image loading.         |

No external game engine library is used.

The runtime state is `PlatformerState`:

- `levelIndex`
- `status`
- `player`
- `collectedIds`
- `levelCompleteElapsedMs`

Statuses:

- `ready`
- `playing`
- `dead`
- `levelComplete`
- `gameComplete`

## 12. Legacy Platformer Rendering

Rendering is done with Canvas 2D APIs in `drawPlatformer()`.

Legacy drawing behavior:

- Clears the canvas.
- Fills world background with `config.world.backgroundColor`.
- Draws platforms as slate rectangles.
- Draws hazards as red triangles, even though they are stored as rectangles.
- Draws goal as a green rectangle with a small white mark.
- Draws uncollected coins as yellow circles.
- Draws the player as either:
  - `character.spriteUrl` image if loaded.
  - `character.color` rectangle otherwise.

Hardcoded visual choices include platform color, hazard color, collectible color, goal style, overlay style, and fallback player shape.

## 13. Legacy Platformer Input and Game Loop

`PlatformerPreview` handles keyboard input with browser event listeners.

Controls:

- `ArrowLeft`: move left.
- `ArrowRight`: move right.
- `Space`: jump/start/restart.
- `ArrowUp`: jump/start/restart.

Input guard:

- Keyboard controls are ignored when the event target is an interactive element such as `button`, `input`, `textarea`, `select`, link, menu item, or contenteditable area.

Game loop:

- `requestAnimationFrame` drives updates.
- Each frame calls `stepPlatformer(config, state, inputRef.current, dtMs)`.
- `dtMs` is capped to 50 ms inside movement logic.
- The canvas redraws when config, state, or loaded sprite changes.

## 14. Legacy Platformer Gameplay Behavior

Confirmed behavior from `lib/platformer/engine.ts`:

- New state starts at level 0 with status `ready`.
- Space or ArrowUp starts the current level from `ready` or restarts from `dead`.
- Moving uses `character.speed`.
- Jumping uses `character.jumpVelocity`.
- Gravity uses `world.gravity`.
- Player X is clamped within the world width.
- Landing checks whether the player crossed a platform top while falling.
- Falling below the world sets status to `dead`.
- Intersecting a hazard sets status to `dead`.
- Intersecting a goal sets status to `levelComplete`.
- Level completion waits 1200 ms before advancing.
- After the final level, status becomes `gameComplete`.
- If status is `gameComplete`, starting again resets to level 0.
- Collecting a coin records its id once in `collectedIds`.

There are no enemies, projectiles, moving platforms, timers, health, scoring beyond collected coin count, or authored win conditions beyond reaching goals.

## 15. Legacy Platformer Chatty Text Edits

Text prompt UI lives in `components/Chatty.tsx`.

Text edit backend files:

- `lib/chatty/sendMessage.ts`
- `lib/chatty/anthropic.ts`
- `lib/chatty/applyEdits.ts`
- `lib/chatty/promptFilter.ts`

Flow:

1. User enters a prompt in Chatty.
2. `isChattyImageRequest()` decides whether the prompt is image-oriented.
3. Non-image prompts call `sendChattyMessage(projectId, prompt)` from
   `app/(app)/games/[id]/legacyPlatformerActions.ts`.
4. Server verifies authentication and active child.
5. Server requires active `ai_logging` consent before model calls.
6. Server loads the project through the authenticated client, relying on RLS.
7. Server resolves current config with `resolvePlatformerConfig(project.game_state)`.
8. Server runs `filterChattyPrompt()`.
9. Blocked prompts write a safety event and do not call Anthropic.
10. Allowed prompts call Anthropic unless `FMS_FAKE_CHATTY=1`.
11. Anthropic is asked for exactly one tool call named `apply_platformer_edits`.
12. `applyChattyEdits()` applies the edit payload and validates the resulting config.
13. Server resolves pseudonym and age bracket.
14. Server calls `save_chatty_edit_event` RPC to atomically persist `projects.game_state` and write `ai_interaction`.
15. Server action revalidates editor and `/my-games`.
16. Client appends transcript messages and replaces local config.

Supported edit commands:

- `set_character_color`
- `set_character_name`
- `set_character_speed`
- `set_character_jump_velocity`
- `set_world_background_color`
- `set_level_name`

Chatty text edits do not generate game code.

## 16. Legacy Platformer Chatty Image Flow

Image intent detection lives in `lib/chatty/imageIntent.ts`.

Image request patterns include:

- `draw`
- `image`
- `picture`
- `sprite`
- `character art`
- `background art`

Important caveat: although the detector includes `background art`, the current accept path always writes the accepted image URL to `config.character.spriteUrl`. There is no background-image config field in `PlatformerConfig`.

Image backend files:

- `lib/chatty/imagePreview.ts`
- `lib/imageGeneration/generateImagePreview.ts`
- `lib/imageGeneration/storeGeneratedImage.ts`

Preview generation flow:

1. User enters an image-like prompt.
2. Client calls `generateChattyImagePreview(projectId, prompt)` from
   `app/(app)/games/[id]/legacyPlatformerActions.ts`.
3. Server verifies auth, active child, active `ai_logging`, and project visibility.
4. Server runs the same deterministic prompt safety filter.
5. Server calls OpenAI image generation unless `FMS_FAKE_IMAGE_GENERATION=1`.
6. Server stores returned image bytes in private Supabase Storage bucket `image-previews`.
7. Server returns a signed preview URL plus a server-signed preview token.
8. Client opens a modal dialog with generated image preview.

Accept flow:

1. User clicks `Use this`.
2. Server verifies preview token, project id, active child id, and token expiry.
3. Server promotes the stored image into public bucket `game-assets`.
4. Server writes the public URL to `config.character.spriteUrl`.
5. Server saves the config through `savePlatformerConfigForUser()`.
6. Server logs an `ai_interaction` with `response_disposition = "accepted"`.
7. Client appends Chatty reply, updates local config, and closes dialog.

Retry/cancel flow:

1. Client calls reject action for the current preview token.
2. Server verifies token.
3. Server removes the staged preview from `image-previews`.
4. Server logs an `ai_interaction` with `response_disposition = "rejected"`.
5. Retry then generates a new preview for the same prompt.

Invalid reject tokens are treated as idempotent success and do not surface an error to the child.

## 17. Legacy Platformer Persistence and Storage

Database persistence:

- Legacy Platformer project state lives in `projects.game_state`.
- Manual and image saves update `projects.game_state` through `savePlatformerConfigForUser()`.
- Chatty text edits update `projects.game_state` through `save_chatty_edit_event`.
- `last_edited_at` is updated on save.

Versioning:

- `project_snapshots` exists in the database schema.
- Current inspected editor save paths do not insert snapshots.

Storage:

- Private previews use Supabase Storage bucket `image-previews`.
- Accepted assets use public bucket `game-assets`.
- Accepted image URLs are stored directly in `PlatformerConfig.character.spriteUrl`.
- No asset registry table or manifest is present.

## 18. Legacy Platformer Safety and Consent Behavior

Consent:

- Chatty text and image model calls require active `ai_logging`.
- If `ai_logging` is missing, Chatty returns a disabled message and does not call the model.

Prompt filter:

- `lib/chatty/promptFilter.ts` blocks obvious unsafe terms related to weapons, killing, gore, self-harm, nudity, and sexual content.
- Blocked prompts return a kid-facing refusal string.
- Blocked prompts write encrypted safety events through `lib/chatty/safetyEvent.ts`.

Logging:

- Text edits write `ai_interaction` rows through `save_chatty_edit_event`.
- Accepted/rejected image attempts call `logEvent()` as `ai_interaction`.
- Safety events are persisted separately with encrypted trigger content.

Known limitation:

- The safety filter is deterministic and basic. There is no broad output moderation pipeline in the legacy
  Platformer editor path beyond bounded structured edit validation and image-provider safety responses.

## 19. Current Tests

Relevant unit and component tests:

- `lib/platformer/engine.test.ts`: runtime state transitions.
- `lib/platformer/config.test.ts`: config validation and normalization.
- `lib/platformer/saveConfig.test.ts`: save persistence and ownership checks.
- `components/platformer/PlatformerEditor.test.tsx`: save-pending UI behavior.
- `components/platformer/PlatformerPreview.test.tsx`: preview reset behavior on config change.
- `lib/chatty/applyEdits.test.ts`: bounded edit payload validation.
- `lib/chatty/sendMessage.test.ts`: Chatty consent, ownership, persistence, safety, and logging behavior.
- `lib/chatty/imagePreview.test.ts`: image preview, accept, reject, token, safety, and logging behavior.
- `lib/imageGeneration/generateImagePreview.test.ts`: OpenAI request/error/fake behavior.
- `lib/imageGeneration/storeGeneratedImage.test.ts`: image storage cleanup behavior.

Relevant E2E tests:

- `tests/e2e/editor-shell.spec.ts`
- `tests/e2e/editor-config.spec.ts`
- `tests/e2e/platformer-engine.spec.ts`
- `tests/e2e/editor-back-link.spec.ts`
- `tests/e2e/chatty-scaffold.spec.ts`
- `tests/e2e/chatty-structured-edit.spec.ts`
- `tests/e2e/chatty-pending-state.spec.ts`
- `tests/e2e/chatty-dirty-state.spec.ts`
- `tests/e2e/chatty-image-preview.spec.ts`
- `tests/e2e/chatty-image-accept.spec.ts`
- `tests/e2e/chatty-image-reject.spec.ts`

## 20. Current Limitations

Confirmed limitations:

- New projects created from `/my-games` are V1 top-down projects; legacy Platformer creation is retired on
  `feat/new-engine-v1`.
- Legacy Platformer editor code is still present in `components/platformer/*` and `lib/platformer/*`.
- The legacy Platformer runtime is custom 2D canvas logic, not the reusable V1 PixiJS engine.
- Legacy manual controls edit only Level 1 name and character color.
- The V1 editor has limited in-memory manual controls and does not yet provide full visual level editing.
- There is no raw JSON editing UI.
- Generated images still only apply to the legacy Platformer character sprite flow.
- There is no audio behavior in the runtime.
- There is no full-screen play mode in the inspected files.
- There is no shareable/public game page.
- Chat transcript is local UI state, not a persistent user-visible chat history.

Owner-confirmed future direction:

- This Platformer/editor should be completely replaced by the newer engine/editor once that version is ready.
- Until replacement, this editor should remain functional as the current working game-building path.

## 21. Compatibility Contract Until Replacement

Because legacy Platformer code is temporary but still present, future work should preserve these behaviors unless
intentionally replacing that path:

- `/my-games` can create a V1 top-down project.
- `/games/[id]` loads owned projects and 404s malformed/non-owned projects.
- Empty or invalid legacy `projects.game_state` falls back to `DEFAULT_PLATFORMER_CONFIG` only in preserved
  Platformer code paths.
- V1 project creation seeds a versioned game document before redirecting to the editor.
- Manual V1 edits update the preview immediately.
- Save persists valid V1 documents to `game_documents` and `game_document_versions`.
- Reload restores the saved V1 document.
- V1 preview input operates through the game-engine action abstraction.
- Legacy Chatty and image preview behavior remains Platformer-specific until replaced.

## 22. Replacement Notes

Likely replacement or follow-up seams are:

- `app/(app)/games/[id]/page.tsx`: route now loads V1 documents but still carries compatibility decisions for
  legacy Platformer projects.
- `app/(app)/games/[id]/actions.ts`: now saves V1 documents and owns only V1/shared editor actions; Chatty/image actions remain future work for V1.
- `app/(app)/games/[id]/legacyPlatformerActions.ts`: preserves old Platformer save/play and Chatty/image actions without coupling them to the V1 action module.
- `components/platformer/*`: editor and preview UI are Platformer-specific.
- `lib/platformer/*`: config/runtime/save logic is Platformer-specific.
- `lib/chatty/applyEdits.ts`: edit commands mutate `PlatformerConfig` directly.
- `lib/chatty/anthropic.ts`: tool schema is Platformer-specific.
- `lib/chatty/imagePreview.ts`: accepted images write `character.spriteUrl`.
- `app/(app)/my-games/actions.ts`: project creation now hardcodes the V1 starter metadata and seeds the
  versioned default game document.

Reusable pieces around the replacement are likely outside the Platformer-specific code:

- Auth and route guards.
- Parent/child/pseudonym ownership model.
- Project list shell.
- Supabase client utilities.
- Consent gates.
- Event logging tables/RPC patterns.
- Image preview approve/retry/cancel storage pattern, if future asset handling still needs staged approval.
