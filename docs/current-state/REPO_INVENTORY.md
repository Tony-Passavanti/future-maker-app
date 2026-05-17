# Repo Inventory

## 1. Summary

This repository appears to be the Future Maker Studio application: a Next.js web app where a parent signs up,
creates one child profile, creates V1 top-down game projects, edits a bounded V1 game document, previews the game in
a PixiJS-backed canvas runtime, and retains legacy Platformer/Chatty code for the previous MVP path.

- App purpose, based on repo evidence: a kids' AI-assisted game builder with parent-owned accounts, child profiles, consent tracking, a project dashboard, a V1 top-down editor foundation, legacy Platformer AI chat/image flows, and research/safety event logging.
- Primary framework/runtime: Next.js 16.2.4 App Router with React 19.2.4, TypeScript, Server Components, server actions, and Supabase.
- Package manager: npm, confirmed by `package-lock.json` and scripts in `package.json`.
- Major directories: `app/`, `components/`, `lib/`, `supabase/`, `tests/`, `types/`, `docs/`, `public/`, `.github/`, `.agents/`, `.claude/`, `scripts/`.
- Current maturity level of game-building functionality: early V1 foundation. The repo creates one V1 top-down template, normalizes a generic game document model, previews it through PixiJS, supports limited manual document edits, and saves versioned documents. Legacy Platformer code still contains the previous bounded Chatty edits, image generation for character sprites, and `projects.game_state` persistence.

## 2. Repository Structure

| Path                                 | Purpose                                                            | Notes                                                                                                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`                               | Next.js App Router routes and server actions.                      | Actively used. Contains public auth routes, protected app routes, editor route, global layout, and `proxy.ts` route guard.                                                          |
| `components/`                        | React components and shadcn/Base UI components.                    | Actively used. Contains app header, account menu, V1 game-engine editor/canvas, legacy Chatty and Platformer editor/preview, and `components/ui/*`.                                 |
| `lib/`                               | Server/client utilities, feature logic, tests, and domain modules. | Actively used. Contains Supabase clients, onboarding helpers, consent helpers, event logging, V1 game engine, legacy platformer engine/config, Chatty, image generation, and tests. |
| `supabase/`                          | Local Supabase config, migrations, and seed data.                  | Actively used. Defines auth hook, RLS, tables, RPCs, and storage buckets.                                                                                                           |
| `tests/e2e/`                         | Playwright E2E specs.                                              | Actively used. Covers signup, login, onboarding, route guards, project list, editor, Platformer, Chatty, and image flows.                                                           |
| `types/database.types.ts`            | Generated Supabase TypeScript database types.                      | Actively used by `lib/platformer/saveConfig.ts` and other server code for `Json` typing.                                                                                            |
| `docs/`                              | Product, planning, development, and brand documentation.           | Actively used by agent workflow and product status. Some planning files are historical or binary.                                                                                   |
| `public/`                            | Static assets.                                                     | Actively used. Contains `LOGO_ANIMATED_ROCKET.svg`.                                                                                                                                 |
| `.github/`                           | GitHub pull request template.                                      | No workflows present.                                                                                                                                                               |
| `.agents/`                           | Local Codex skills, including code-review skill.                   | Active for local workflow, not application runtime.                                                                                                                                 |
| `.claude/`                           | Claude commands, hooks, and settings.                              | Active for agent workflow, not application runtime. `.claude/settings.local.json` is currently untracked.                                                                           |
| `scripts/`                           | Local helper scripts.                                              | Contains legacy Codex PR comment scripts and smoke test script.                                                                                                                     |
| `.env.example`                       | Environment variable template.                                     | Actively maintained with Supabase, Anthropic, OpenAI, fake E2E, and encryption vars.                                                                                                |
| `package.json` / `package-lock.json` | npm package and lock files.                                        | Active.                                                                                                                                                                             |
| `next.config.ts`                     | Next config.                                                       | Active but currently empty beyond typed defaults.                                                                                                                                   |
| `eslint.config.mjs`                  | ESLint 9 flat config.                                              | Active. Enforces Next and import-order rules.                                                                                                                                       |
| `postcss.config.mjs`                 | PostCSS config for Tailwind v4.                                    | Active.                                                                                                                                                                             |
| `vitest.config.ts`                   | Vitest config.                                                     | Active. Loads `.env.local` through `lib/test/env.ts`.                                                                                                                               |
| `playwright.config.ts`               | Playwright config.                                                 | Active. Auto-starts `npm run dev` and sets fake AI/image env vars for E2E.                                                                                                          |
| `Todo.md`                            | Current sprint/status planning.                                    | Active planning/status source.                                                                                                                                                      |
| `README.md`                          | Default create-next-app README.                                    | Appears stale relative to the current app.                                                                                                                                          |

## 3. App Framework and Runtime

- Frontend framework: Next.js 16.2.4 with React 19.2.4, confirmed in `package.json`.
- Backend/runtime model: Next.js App Router, React Server Components, server actions, and Supabase. No standalone custom backend server is present.
- Routing approach: file-system App Router under `app/`. Protected routes live in `app/(app)/`; public auth/onboarding routes live under `app/signup`, `app/login`, and `app/onboarding`.
- Rendering model: server-rendered route pages by default, with client islands for interactive components. `components/game-engine/GameEditor.tsx`, `components/game-engine/GameCanvas.tsx`, legacy `components/platformer/PlatformerEditor.tsx`, legacy `components/platformer/PlatformerPreview.tsx`, `components/Chatty.tsx`, and `components/UserMenu.tsx` are `"use client"` components.
- TypeScript usage: TypeScript/TSX throughout app and lib code. `tsconfig.json` has `strict: true`, `noEmit: true`, `moduleResolution: "bundler"`, and `@/*` path alias.
- Package manager: npm.
- Key dependencies: `next`, `react`, `react-dom`, `pixi.js`, `@supabase/ssr`, `@supabase/supabase-js`, `@base-ui/react`, `shadcn`, `lucide-react`, `tailwindcss`, `tw-animate-css`, `class-variance-authority`, `clsx`, `tailwind-merge`.
- Build/dev/start commands from `package.json`: `npm run dev`, `npm run build`, `npm run start`.
- Lint/test commands from `package.json`: `npm run lint`, `npm test`, `npm run test:watch`, `npm run test:ui`, `npm run test:e2e`, `npm run verify`, `npm run format`, `npm run format:check`.
- Relevant config files: `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `components.json`.
- Node version: `.nvmrc` pins `25.0.0`.
- Styling: Tailwind v4, shadcn `base-nova` style, CSS variables in `app/globals.css`, Base UI/shadcn components in `components/ui/*`.

## 4. Existing Documentation

| Path                                                          | Covers                                                                                         | Currency / Notes                                                                                                                                                                                           |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`                                                   | Generic create-next-app getting started/deploy text.                                           | Appears stale; does not describe current Supabase, auth, game editor, or Chatty implementation.                                                                                                            |
| `AGENTS.md`                                                   | Agent rule to read Next docs before code and read `CLAUDE.md`.                                 | Current workflow rule.                                                                                                                                                                                     |
| `CLAUDE.md`                                                   | Agent operating rules: plan, TDD, review, required docs.                                       | Current. Requires reading `Todo.md`, TDD rules, workflow, and brand docs where relevant.                                                                                                                   |
| `Todo.md`                                                     | Sprint status, shipped slices, locked decisions, next steps.                                   | Current planning/status document. Mentions Day 8 image-preview work and Day 9 play/polish as next.                                                                                                         |
| `docs/development/tdd-rules.md`                               | TDD zones and exemptions.                                                                      | Current. `*.md` docs are exempt from failing-test-first.                                                                                                                                                   |
| `docs/development/workflow.md`                                | Git, PR, review, env, file naming, comments, Node, tooling.                                    | Current. Defines documentation-only self-review exception.                                                                                                                                                 |
| `docs/development/env.md`                                     | Canonical environment variable list and secret rules.                                          | Current and matches `.env.example`.                                                                                                                                                                        |
| `docs/development/brand.md`                                   | Logo asset and usage rules.                                                                    | Current for logo usage, though it lists signup/onboarding/header and does not mention `app/login/page.tsx`, where the logo is also used.                                                                   |
| `docs/product/mvp-plan.md`                                    | Locked MVP scope for May 3 demo.                                                               | Planning/current product scope. Some details are broader than current code; for example it mentions sound bindings and background images as in-scope concepts, but code currently supports a narrower set. |
| `docs/product/working-features.md`                            | Single source of truth for currently working features and how to test them.                    | Current and detailed. Reflects main through Day 8 accept slice.                                                                                                                                            |
| `docs/Planning/FMS Project Planning Hub.md`                   | Product planning hub, roadmap, architecture decisions, safety/data planning.                   | Planning document with historical and future-looking content. Some items differ from current MVP scope.                                                                                                    |
| `docs/Planning/FMS_Data_Architecture_Research_Framework.docx` | Data architecture and research framework.                                                      | Binary Word document. Text extraction confirms it covers eight data domains, unified event schema, data infrastructure, and research value.                                                                |
| `docs/Planning/CHATTY FOUNDER BRIEF.pdf`                      | Founder/Chatty brief, by filename.                                                             | Binary PDF. I did not find a local PDF text extractor installed, so exact contents are not confirmed in this inventory.                                                                                    |
| `.github/pull_request_template.md`                            | PR template requiring behavior, zone, red/green output, verification, Codex review, and scope. | Current.                                                                                                                                                                                                   |

## 5. Authentication and User Accounts

- Auth provider/library: Supabase Auth through `@supabase/ssr` and `@supabase/supabase-js`.
- Signup flow: `app/signup/page.tsx` renders an email/password form; `app/signup/actions.ts` calls `supabase.auth.signUp`, creates a `public.accounts` row through `createAdminClient()`, and redirects to `/onboarding`.
- Login flow: `app/login/page.tsx` renders an email/password form; `app/login/actions.ts` calls `supabase.auth.signInWithPassword` and redirects to `/my-account`.
- Sign-out flow: `components/UserMenu.tsx` submits `app/(app)/actions.ts` `signOut()`, which calls `supabase.auth.signOut()` and redirects to `/login`.
- Session handling: `proxy.ts` and `lib/supabase/server.ts` create Supabase SSR clients and strip `maxAge`/`expires` from auth cookies to make browser-session-only cookies.
- Protected route behavior: `proxy.ts` is the default-deny gate. Public paths are `/signup`, `/login`, and `/auth/*`. `/onboarding` is open to authenticated parents without an active child. Other routes require an authenticated parent and `active_child_profile_id` in `user.app_metadata`.
- Account model: `supabase/migrations/20260418000001_identity_and_consent.sql` creates `public.accounts` with `auth_user_id`, `email`, `timezone`, timestamps, and RLS policies. `types/database.types.ts` includes generated `accounts` types.
- JWT hook: `supabase/migrations/20260418000005_auth_jwt_hook.sql` and `20260423000001_fix_jwt_hook_ambiguous_ref.sql` define `public.custom_access_token_hook`, which injects `pseudonym_id` and `active_child_profile_id` into JWT claims when metadata is set.
- Supabase clients: `lib/supabase/server.ts` for server auth client, `lib/supabase/browser.ts` for browser client, and `lib/supabase/admin.ts` for service-role trusted work.
- Auth-related environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- OAuth: `proxy.ts` reserves `/auth/*`, and `Todo.md` mentions Google OAuth as a locked parent-only auth direction, but no Google OAuth UI or callback route is present in the current app files.

## 6. Child Profile Functionality

- Pages/routes: `app/onboarding/page.tsx` collects child display name, birth year, and consent scopes. `app/(app)/my-account/page.tsx` lists non-deleted child profiles and links each to `/my-games`.
- Server actions: `app/onboarding/actions.ts` handles onboarding; it resolves the parent account, calls `createChildWithConsent`, calls `setActiveChild`, refreshes the session, and redirects to `/my-account`.
- Child creation helper: `lib/onboarding/createChild.ts` inserts one `child_profiles` row, one `user_pseudonyms` row, and one `consent_records` row.
- Active child helper: `lib/onboarding/setActiveChild.ts` writes `active_child_profile_id` into `auth.users.raw_app_meta_data` through the service role.
- Age bracket: `lib/onboarding/ageBracket.ts` maps birth year to `"7-9"`, `"10-12"`, or `"13+"`.
- Consent scopes: `lib/consent/scopes.ts` defines `basic_analytics`, `ai_logging`, `research_use`, and `anonymized_sharing`; `supabase/seed.sql` seeds matching catalog rows.
- Database tables: `child_profiles`, `user_pseudonyms`, and `consent_records` are defined in `supabase/migrations/20260418000001_identity_and_consent.sql`.
- Relationship to parent/user accounts: `child_profiles.account_id` references `accounts.id`; `accounts.auth_user_id` references `auth.users(id)`.
- Validation rules present in UI/code: display name required and `maxLength={50}` in `app/onboarding/page.tsx`; birth year selected from a generated 13-year range; action validates non-empty display name and integer birth year; `createChildWithConsent` prevents a second active child for the same account by throwing `ExistingChildError`.
- CRUD behavior: current UI supports create during onboarding and read in `/my-account`. No update/delete child profile UI is present. Schema has `deleted_at` and no unique account constraint, but helper currently enforces one non-deleted child for MVP.
- Notable uncertainty: multi-child support is schema-compatible in parts, but the product/UI is currently single-active-child and onboarding prevents creating a second child.

## 7. Current Game Editor

- Route: `app/(app)/games/[id]/page.tsx`.
- Ownership/load behavior: the page validates the `id` as a UUID, reads `projects.id` and `projects.name` via the authenticated Supabase server client, relies on RLS for ownership, and calls `notFound()` when the row is missing or the id is malformed.
- Document load behavior: the page loads the saved V1 game document with `loadGameDocumentForUser()` and falls back to `createDefaultGameDocument()` only when the project has no saved V1 document yet.
- Editor component: `components/game-engine/GameEditor.tsx`.
- Preview component: `components/game-engine/GameCanvas.tsx`, which mounts the PixiJS renderer wrapper.
- Legacy chat component: `components/Chatty.tsx` remains Platformer-specific and is not wired into the V1 editor.
- Active editor actions: `app/(app)/games/[id]/actions.ts` contains V1 document save/logging plus shared rename/session actions; legacy Platformer/Chatty actions live in `app/(app)/games/[id]/legacyPlatformerActions.ts`.
- Project creation: `app/(app)/my-games/actions.ts` `createV1Project()` resolves active-child ownership, counts existing V1 projects for the pseudonym, inserts a `projects` row with `genre = "top_down"` and `template_id = "new-engine-v1"`, seeds the first V1 document version, and redirects to `/games/{id}`.
- Editor state representation: `GameEditor` keeps a V1 `GameDocument` object in React state initialized from the saved document or the default starter document.
- Editing model: currently limited manual form controls for scene name, world background color, player name, player color, and player speed. Legacy Platformer Chatty can apply bounded structured edits for character color/name/speed/jump velocity, world background color, and level name, but that path is not part of V1 editor editing yet.
- Visual editing: there is no drag-and-drop level editor or direct manipulation UI in the current repo.
- JSON editing: there is no raw JSON editor UI. The V1 JSON shape is represented by TypeScript document types and persisted through `game_documents` / `game_document_versions`.
- Preview/play mode: `GameCanvas` renders the current V1 document preview. The V1 editor has a **Play** / **Edit** toggle that swaps the properties pane for a play-mode status pane and logs `v1_play_started` / `v1_play_ended`; there is no full-screen play mode implemented in files listed here.
- Save behavior: manual save calls `app/(app)/games/[id]/actions.ts` `saveGameDocument`, which calls `lib/game-engine/saveDocument.ts`, writes a new versioned document when the active child owns the project and the editor session is valid, and logs `v1_game_saved`.
- Manual operation logging: successful V1 editor property changes call `logV1ManualOperationEvent` and write `v1_manual_operation` with project/session context.
- Legacy Chatty/image behavior: `lib/chatty/sendMessage.ts` and `lib/chatty/imagePreview.ts` still operate on Platformer config and `projects.game_state` for the legacy path.
- Limitations visible in implementation: one V1 template, narrow form editor, no raw JSON editor, no visual level editor, no sharing flow, no full-screen play polish, and Platformer-specific Chatty/image code has not been replaced for the V1 document model.

## 8. Current V1 Game Template and Runtime

- Relevant files: `lib/game-engine/types.ts`, `lib/game-engine/defaultDocument.ts`, `lib/game-engine/document.ts`, `lib/game-engine/runtime.ts`, `lib/game-engine/renderer.ts`, `components/game-engine/GameCanvas.tsx`, and `components/game-engine/GameEditor.tsx`.
- Engine/library used: custom TypeScript document/runtime logic with PixiJS owning game-scene rendering.
- Rendering approach: `GameCanvas` mounts the pure renderer wrapper and renders the current `GameDocument` scene.
- Game loop approach: the V1 runtime steps document-driven state through built-in systems and the input action abstraction.
- Template behavior: new projects start from the default top-down adventure document with one player using bundled `hero-sprite` art, room bounds, collectibles, a goal/exit, decorations, one interactable item, and one NPC with dialogue.
- Persistence: V1 documents are saved through `game_documents` and append-only `game_document_versions`.
- Configurable behavior: scene name, world background, player name, player color, and player speed are currently exposed through manual editor controls.
- Legacy note: Platformer-specific runtime/config details remain below as retained MVP inventory and migration reference.

## 9. Legacy Platformer Template and Runtime

- Relevant files: `lib/platformer/types.ts`, `lib/platformer/defaultConfig.ts`, `lib/platformer/config.ts`, `lib/platformer/engine.ts`, `components/platformer/PlatformerPreview.tsx`, `components/platformer/PlatformerEditor.tsx`.
- Engine/library used: no external game engine library is used for the legacy Platformer runtime. The runtime is custom TypeScript logic plus HTML canvas drawing.
- Rendering approach: legacy `PlatformerPreview` draws into a `<canvas>` with Canvas 2D APIs. It draws background, platforms, hazards, goal, collectibles, and either an image sprite or colored rectangle player.
- Game loop approach: legacy `PlatformerPreview` uses `window.requestAnimationFrame`, computes `dtMs`, and calls `stepPlatformer(config, state, input, dtMs)`.
- Input approach: global `keydown`/`keyup` listeners update a `PlatformerInput` ref. The code ignores keyboard input when the event target is an interactive element such as button, input, textarea, select, link, menu item, or contenteditable.
- Player behavior: player has `x`, `y`, `vx`, `vy`, and `onGround`. Horizontal velocity is set from left/right input and `character.speed`; jump sets negative `vy` using `character.jumpVelocity` when grounded; gravity comes from `world.gravity`.
- Enemy behavior: no enemy actor behavior is present. The legacy Platformer runtime has static hazards only.
- Hazard behavior: hazards are rectangles in config but drawn as red triangles. Intersecting a hazard sets status to `"dead"`.
- Collectible behavior: collectibles are circles in config. Intersecting a coin adds its id to `state.collectedIds`; collected coins are skipped during rendering.
- Goal behavior: goal is a rectangle in config, drawn as a green flag-like block. Intersecting it sets `"levelComplete"`, then after `LEVEL_COMPLETE_HOLD_MS` the engine advances to the next level or `"gameComplete"`.
- Level/layout behavior: levels are arrays of platforms, hazards, collectibles, start position, and goal. Default config has three fixed levels.
- Collision/physics approach: simple AABB rectangle intersection. Platform landing checks whether the player crossed a platform top while falling. X position is clamped to world bounds. Falling below the world marks the player dead.
- Asset usage: built-in shapes are hardcoded colors. `character.spriteUrl`, when present and successfully loaded, is drawn as an image. Accepted generated sprites are public Supabase Storage URLs.
- Hardcoded behavior: platform color, hazard color, goal rendering, collectible color, overlay text, level-complete hold duration, canvas drawing primitives, and single-player mechanics.
- Configurable behavior: world width/height/gravity/background color, character name/color/spriteUrl/width/height/speed/jumpVelocity, levels, starts, goals, platforms, hazards, and collectibles.

## 10. Current V1 Game Document Shape

- Type definition: `lib/game-engine/types.ts` defines `GameDocument`, scene, entity, asset, and component types.
- Default example: `lib/game-engine/defaultDocument.ts` exports `createDefaultGameDocument()`.
- Validation/normalization: `lib/game-engine/document.ts` exports document normalization and issue reporting.
- Persistence: `game_documents` tracks the current document per project and `game_document_versions` stores append-only versions.
- Save path: `lib/game-engine/saveDocument.ts` validates and saves a normalized V1 document for the owning active child.
- Load path: `app/(app)/games/[id]/page.tsx` calls `loadGameDocumentForUser()` and uses `createDefaultGameDocument()` only for projects without a saved document.
- Current document fields include a schema version, document id, title, asset manifest, scenes, scene world metadata, entities, transforms, visuals, colliders, controls, interactions, dialogue, and top-down components.

## 11. Legacy Platformer Configuration Shape

- Type definition: `lib/platformer/types.ts` defines `PlatformerConfig`.
- Default example: `lib/platformer/defaultConfig.ts` exports `DEFAULT_PLATFORMER_CONFIG`.
- Validation/normalization: `lib/platformer/config.ts` exports `normalizePlatformerConfig`, `isPlatformerConfig`, and `resolvePlatformerConfig`.
- Persistence: `projects.game_state` JSONB column added by `supabase/migrations/20260426000002_add_project_game_state.sql`.
- Save path: `lib/platformer/saveConfig.ts` validates and normalizes config, serializes it as JSON, and updates `projects.game_state`.
- Load path: `app/(app)/games/[id]/page.tsx` calls `resolvePlatformerConfig(project.game_state)`; invalid or empty state falls back to `DEFAULT_PLATFORMER_CONFIG`.
- Legacy config fields:
  - `world.width`: integer 320 to 1920.
  - `world.height`: integer 240 to 1080.
  - `world.gravity`: number 100 to 4000.
  - `world.backgroundColor`: hex color string.
  - `character.name`: string 1 to 40 chars.
  - `character.color`: hex color string.
  - `character.spriteUrl`: optional Supabase public `game-assets` URL.
  - `character.width`: number 8 to 128.
  - `character.height`: number 8 to 160.
  - `character.speed`: number 50 to 1000.
  - `character.jumpVelocity`: number 100 to 2000.
  - `levels`: array length 1 to 50.
  - `levels[].id`: string 1 to 64 chars.
  - `levels[].name`: string 1 to 60 chars.
  - `levels[].start.x/y`: number -2000 to 4000.
  - `levels[].goal`: rectangle with id/x/y/width/height.
  - `levels[].platforms`: up to 40 rectangles.
  - `levels[].hazards`: up to 40 rectangles.
  - `levels[].collectibles`: up to 80 collectibles with id/x/y/radius.
- Unknown keys: normalization returns a new object with only known fields, so unknown client keys are stripped before persistence.
- Multiple config shapes: Chatty has a separate edit payload shape in `lib/chatty/applyEdits.ts` and `lib/chatty/anthropic.ts`: `{ schema_version: 1, edits: [...] }`. This is not the game-state schema; it is a bounded command envelope that mutates `PlatformerConfig`.

## 12. Database, Persistence, and Data Model

- Database provider: Supabase local stack, PostgreSQL.
- ORM/query tool: no ORM is present. The app uses Supabase JS clients and generated database types.
- Schema files: `supabase/migrations/*.sql`.
- Generated types: `types/database.types.ts`.
- Seed data: `supabase/seed.sql` inserts consent scope catalog rows.
- Core identity tables: `accounts`, `child_profiles`, `user_pseudonyms`, `consent_scope_catalog`, `consent_records`, `data_access_log`, `data_requests`.
- Project/session tables: `projects`, `game_documents`, `game_document_versions`, `project_components`,
  `project_snapshots`, `sessions`.
- Research/event tables: `events`, `ai_interactions`, `safety_events`.
- Storage buckets: `supabase/migrations/20260501000001_game_assets_bucket.sql` creates public `game-assets` and private `image-previews`.
- Game persistence: current V1 editor state is stored in `game_documents` and append-only
  `game_document_versions`. Legacy Platformer state remains in `projects.game_state`.
- User persistence: Supabase Auth stores auth users; `accounts` stores parent account rows linked by `auth_user_id`.
- Child-profile persistence: `child_profiles` stores display name, age bracket, birth year, learning fields, timestamps, and `deleted_at`. `user_pseudonyms` maps each child profile to a permanent pseudonym.
- Versioning: V1 game documents use `game_document_versions.version` and `schema_version`. Legacy
  `project_snapshots` has `version` and `game_state`, but legacy save/chat paths inspected here do not insert
  snapshots.
- RLS: `supabase/migrations/20260418000004_rls_policies.sql` enables RLS broadly. Parent-facing policies exist for accounts, child_profiles, consent_records, consent_scope_catalog, data_requests, and projects. Research-side tables intentionally have no anon/authenticated policies.
- Project RLS: `supabase/migrations/20260425000001_projects_rls_jwt_claim.sql` changes `projects_owner_select` to compare `projects.pseudonym_id` against `auth.jwt() ->> 'pseudonym_id'`.
- RPCs: `log_ai_interaction_event`, `save_chatty_edit_event`, and `log_safety_event` are defined for atomic event/detail writes and Chatty save+log.
- Environment variables for Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

## 13. API Routes, Server Actions, and Backend Logic

No `app/api/**/route.ts` API routes are present in the tracked file list. Backend-facing code is implemented through server actions, Supabase RPCs, and server-only library modules.

| File                                              | Purpose                                                                                 | Input / Output                                                                              | Related persistence/services                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `app/signup/actions.ts`                           | Creates Supabase Auth user and account row.                                             | FormData email/password; redirects or throws.                                               | Supabase Auth, `accounts`.                                                         |
| `app/login/actions.ts`                            | Signs in parent.                                                                        | FormData email/password; redirects or throws.                                               | Supabase Auth.                                                                     |
| `app/onboarding/actions.ts`                       | Completes child onboarding and consent.                                                 | FormData displayName/birthYear/scopes; redirects or throws.                                 | `accounts`, `child_profiles`, `user_pseudonyms`, `consent_records`, Auth metadata. |
| `app/(app)/actions.ts`                            | Signs out parent.                                                                       | No explicit input; redirects.                                                               | Supabase Auth.                                                                     |
| `app/(app)/my-games/actions.ts`                   | Creates a V1 top-down project.                                                          | No explicit input; redirects to editor.                                                     | `projects`, `game_documents`, `game_document_versions`, active child pseudonym.    |
| `app/(app)/games/[id]/actions.ts`                 | Saves V1 documents, logs V1 editor/play events, renames projects, and manages sessions. | Project id plus document/operation/event inputs; returns typed result objects.              | `game_documents`, `game_document_versions`, `projects`, events.                    |
| `app/(app)/games/[id]/legacyPlatformerActions.ts` | Preserves legacy Platformer save/play and Chatty/image server actions.                  | Project id plus Platformer config/prompt/token; returns typed result objects.               | `projects.game_state`, storage buckets, events/detail tables, Anthropic, OpenAI.   |
| `lib/game-engine/logging.ts`                      | Writes V1 engine events for saves, manual operations, and play mode.                    | Child profile id, project id, session id, operation/save/play details.                      | `events`, active consent scopes.                                                   |
| `lib/game-engine/chattyLogging.ts`                | Writes V1 Chatty safety and operation log events.                                       | Child/session/project ids, prompt text, proposed/applied operations.                        | `events`, `ai_interactions`, `safety_events`, encryption.                          |
| `lib/platformer/saveConfig.ts`                    | Validates and persists Platformer config for an owning child.                           | Auth user id, active child id, project id, config; returns ok/error.                        | `projects.game_state`.                                                             |
| `lib/chatty/sendMessage.ts`                       | Applies structured Chatty text edits.                                                   | Supabase clients, project id, prompt, optional model client; returns reply/config or error. | Anthropic, `save_chatty_edit_event`, events, `projects.game_state`.                |
| `lib/chatty/imagePreview.ts`                      | Image preview/accept/reject workflow.                                                   | Supabase clients, project id, prompt/token; returns preview/config/ok/error.                | OpenAI, Supabase Storage, `projects.game_state`, `logEvent`.                       |
| `lib/logEvent.ts`                                 | Generic event logging and `ai_interaction` detail write path.                           | childProfileId/eventType/payload/session/occurredAt.                                        | `events`, `ai_interactions`, active consent scopes.                                |
| `lib/chatty/safetyEvent.ts`                       | Writes encrypted prompt safety events.                                                  | Prompt safety decision, prompt, child/project context.                                      | `log_safety_event`, `safety_events`, encryption.                                   |
| `lib/onboarding/createChild.ts`                   | Creates child, pseudonym, consent record.                                               | Account id, display name, age bracket, birth year, scopes.                                  | `child_profiles`, `user_pseudonyms`, `consent_records`.                            |
| `lib/onboarding/setActiveChild.ts`                | Sets active child in auth metadata.                                                     | Auth user id, child profile id.                                                             | Supabase Auth admin metadata.                                                      |
| `lib/projects/resolveActivePseudonym.ts`          | Verifies child ownership and returns pseudonym.                                         | Auth user id and active child id.                                                           | `user_pseudonyms`, `child_profiles`, `accounts`.                                   |

Validation libraries: no external schema validation library such as Zod is present. Validation is implemented manually in TypeScript helpers such as `lib/platformer/config.ts` and `lib/chatty/applyEdits.ts`.

## 14. Existing AI or Chat Functionality

- Chat UI: `components/Chatty.tsx` renders local transcript state, message textarea, send button, error display, and image preview dialog.
- Text model provider: `lib/chatty/anthropic.ts` calls Anthropic `/v1/messages` with model string `claude-sonnet-4-6`, a system prompt, and a tool named `apply_platformer_edits`.
- Fake model: `FMS_FAKE_CHATTY=1` switches to `fakeChattyModelClient`, used by Playwright.
- Structured output: the Anthropic request uses an `input_schema` with bounded edit commands. `lib/chatty/applyEdits.ts` parses and applies the payload, then validates the resulting `PlatformerConfig`.
- Supported text edits: character color, character name, character speed, character jump velocity, world background color, and level name.
- Image provider: `lib/imageGeneration/generateImagePreview.ts` calls OpenAI image generations endpoint with model `gpt-image-1`, `1024x1024`, low quality, transparent background, and PNG output.
- Fake image generation: `FMS_FAKE_IMAGE_GENERATION=1` returns a deterministic large data URL for E2E tests.
- Image approval flow: `components/Chatty.tsx` displays a dialog with Use this/Try again/Cancel. Server code stores private previews, signs preview tokens, promotes accepted previews to public storage, and rejects/cancels staged previews.
- Prompt files: no separate prompt files were found. Prompts are inline in `lib/chatty/anthropic.ts` and `lib/imageGeneration/generateImagePreview.ts`.
- Moderation/safety handling: `lib/chatty/promptFilter.ts` blocks a hardcoded set of disallowed patterns before text or image model calls. Blocked prompts write encrypted `safety_event` detail rows through `lib/chatty/safetyEvent.ts`.
- Storage of chat messages: UI transcript is local React state only in `components/Chatty.tsx`. Persisted AI records are event/detail rows (`events`, `ai_interactions`, `safety_events`), not a user-visible chat history table.
- Relation to game editor: Chatty is embedded in `PlatformerEditor` and changes the active project's `PlatformerConfig`.
- Consent gate: `lib/chatty/sendMessage.ts` and `lib/chatty/imagePreview.ts` require active `ai_logging` before model calls.

## 15. Assets and Media

- Static asset folder: `public/`.
- Bundled asset: `public/LOGO_ANIMATED_ROCKET.svg`.
- Logo usage: `app/signup/page.tsx`, `app/login/page.tsx`, `app/onboarding/page.tsx`, and `components/AppShellHeader.tsx`.
- Game runtime art: default Platformer rendering uses hardcoded canvas shapes and colors, not bundled sprites/audio.
- Generated/user asset storage: accepted generated images are stored in public Supabase Storage bucket `game-assets` and referenced by `PlatformerConfig.character.spriteUrl`.
- Temporary generated previews: private Supabase Storage bucket `image-previews` stores staged image bytes behind signed URLs before acceptance.
- Asset manifest/registry: none found. `lib/imageGeneration/storeGeneratedImage.ts` hardcodes bucket names and storage path patterns.
- Audio files: none found in tracked files.
- Naming conventions: generated preview paths are `previews/{projectId}/{uuid}.{ext}`; accepted asset paths are `projects/{projectId}/{uuid}.{ext}`.

## 16. Tests and Quality Tooling

- Unit/integration test framework: Vitest 4.1.5, configured in `vitest.config.ts`.
- E2E framework: Playwright 1.59.1, configured in `playwright.config.ts`.
- Component test support: `@testing-library/react` and `jsdom` are installed; some TSX tests use component-style testing.
- Linting: ESLint 9 flat config in `eslint.config.mjs`, with Next rules and import ordering.
- Formatting: Prettier with `prettier-plugin-tailwindcss`, configured in `.prettierrc`.
- Type checking: `npx tsc --noEmit` via `tsconfig.json`.
- Main verification command: `npm run verify` runs `npm test && npm run lint && npx tsc --noEmit`.
- Platformer tests: `lib/platformer/engine.test.ts`, `lib/platformer/config.test.ts`, `lib/platformer/saveConfig.test.ts`, `components/platformer/PlatformerPreview.test.tsx`, `components/platformer/PlatformerEditor.test.tsx`, `tests/e2e/platformer-engine.spec.ts`, `tests/e2e/editor-config.spec.ts`, `tests/e2e/editor-shell.spec.ts`.
- Auth/onboarding/project tests: `lib/onboarding/*.test.ts`, `lib/projects/*.test.ts`, `tests/e2e/signup.spec.ts`, `login.spec.ts`, `onboarding.spec.ts`, `route-guards.spec.ts`, `my-account.spec.ts`, `my-games.spec.ts`, `new-game.spec.ts`, `signout.spec.ts`, `root-route.spec.ts`.
- Chatty/image tests: `lib/chatty/*.test.ts`, `lib/imageGeneration/*.test.ts`, `tests/e2e/chatty-*.spec.ts`.
- Event/encryption tests: `lib/logEvent.test.ts`, `lib/encryption.test.ts`.
- Test setup helpers: `lib/test/env.ts`, `lib/test/seed.ts`, `lib/test/supabaseAdmin.ts`.
- Coverage: no explicit coverage command is present in `package.json`.
- Current worktree note: at inventory time, `lib/imageGeneration/generateImagePreview.test.ts` and `lib/imageGeneration/generateImagePreview.ts` had unrelated local modifications, so their exact contents may differ from committed `main`.

## 17. Deployment, Hosting, and CI/CD

- Hosting platform clues: `docs/development/workflow.md`, `docs/product/working-features.md`, `docs/Planning/FMS Project Planning Hub.md`, and `next.config.ts` comments mention Vercel as the intended production host.
- Deployment config files: no `vercel.json`, Netlify config, Dockerfile, or standalone output config found.
- CI/CD workflows: `.github/workflows` is not present; `.github/` only contains `pull_request_template.md`.
- Docker files: none found.
- Build output assumptions: Next.js defaults via `next.config.ts`; no `output: "standalone"` configured.
- Local development: `npm run dev` starts Next. Playwright can auto-start it for E2E tests. Supabase local config is under `supabase/config.toml`.
- Supabase config: `supabase/config.toml` shifts local ports, enables auth/storage/realtime/studio/analytics, configures custom access token hook, and uses `OPENAI_API_KEY` for Supabase Studio AI.

## 18. Environment Variables

Do not expose secret values. This section lists variable names only.

| Variable                                                 | Referenced in                                                                                | Purpose                                                                      | Example exists                                                                 | Required for local development                                                       |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`                               | `.env.example`, `docs/development/env.md`, Supabase clients, tests, config validation        | Supabase project/API URL.                                                    | Yes, blank in `.env.example`.                                                  | Yes for auth, DB, storage, tests.                                                    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`                          | `.env.example`, Supabase clients, tests, `proxy.ts`                                          | Browser/server anon key with RLS.                                            | Yes, blank.                                                                    | Yes for auth and RLS reads.                                                          |
| `SUPABASE_SERVICE_ROLE_KEY`                              | `.env.example`, `lib/supabase/admin.ts`, E2E tests                                           | Trusted server key that bypasses RLS.                                        | Yes, blank.                                                                    | Yes for server actions that create accounts/projects/children and tests.             |
| `ANTHROPIC_API_KEY`                                      | `.env.example`, `lib/chatty/anthropic.ts`                                                    | Claude/Anthropic key for real Chatty structured edits.                       | Yes, blank.                                                                    | Required only for real Chatty calls when `FMS_FAKE_CHATTY` is not `1`.               |
| `OPENAI_API_KEY`                                         | `.env.example`, `lib/imageGeneration/generateImagePreview.ts`, `supabase/config.toml`, tests | OpenAI key for real image generation and Supabase Studio AI config.          | Yes, blank.                                                                    | Required only for real image generation when `FMS_FAKE_IMAGE_GENERATION` is not `1`. |
| `FMS_FAKE_CHATTY`                                        | `.env.example`, `lib/chatty/anthropic.ts`, `playwright.config.ts`                            | Enables deterministic fake Chatty model.                                     | Yes, blank.                                                                    | No for normal local use; Playwright sets it for E2E.                                 |
| `FMS_FAKE_IMAGE_GENERATION`                              | `.env.example`, `lib/imageGeneration/generateImagePreview.ts`, `playwright.config.ts`        | Enables deterministic fake image previews.                                   | Yes, blank.                                                                    | No for normal local use; Playwright sets it for E2E.                                 |
| `FMS_SAFETY_ENCRYPTION_KEY`                              | `.env.example`, `lib/encryption.ts`, `lib/chatty/imagePreview.ts`, tests                     | AES-GCM key for safety content and HKDF source for image preview token HMAC. | Yes, blank.                                                                    | Yes for safety-event writes and image preview tokens.                                |
| `CI`                                                     | `playwright.config.ts`                                                                       | Controls Playwright `reuseExistingServer`.                                   | No.                                                                            | No.                                                                                  |
| `NODE_ENV`                                               | `lib/chatty/imagePreview.ts`                                                                 | Suppresses debug errors in production.                                       | No.                                                                            | No.                                                                                  |
| `OPENAI_API_KEY` in `supabase/config.toml`               | `supabase/config.toml`                                                                       | Supabase Studio AI key.                                                      | Not in `.env.example` as Supabase Studio-specific, but same app key is listed. | No for app runtime unless using real image generation.                               |
| `SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN`                    | `supabase/config.toml` disabled Twilio config                                                | Placeholder for disabled SMS provider.                                       | No.                                                                            | No.                                                                                  |
| `SUPABASE_AUTH_EXTERNAL_APPLE_SECRET`                    | `supabase/config.toml` disabled Apple OAuth config                                           | Placeholder for disabled Apple OAuth provider.                               | No.                                                                            | No.                                                                                  |
| `S3_HOST`, `S3_REGION`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | `supabase/config.toml` experimental section                                                  | Supabase experimental storage config placeholders.                           | No.                                                                            | No.                                                                                  |

## 19. Current Architectural Boundaries

- App shell vs public auth: public routes live outside `app/(app)`, while protected app pages share `app/(app)/layout.tsx` and `components/AppShellHeader.tsx`.
- Route guard boundary: `proxy.ts` centralizes auth and active-child route gating.
- Supabase client boundary: `lib/supabase/server.ts`, `lib/supabase/browser.ts`, and `lib/supabase/admin.ts` separate server auth, browser auth, and service-role operations.
- Auth/account boundary: signup/login/signout actions live under `app/*/actions.ts`; child creation logic lives in `lib/onboarding/*`.
- Pseudonymization boundary: application code receives/uses child profile ids for operational actions, while research tables use pseudonym ids. `lib/projects/resolveActivePseudonym.ts` and the Supabase JWT hook enforce the bridge.
- Consent boundary: `lib/consent/scopes.ts` defines UI/catalog keys; `lib/consent/activeScopes.ts` computes active scopes; Chatty and logging code gate AI text/model usage on `ai_logging`.
- V1 game runtime boundary: `lib/game-engine/runtime.ts` is pure runtime state logic; `lib/game-engine/renderer.ts` owns PixiJS scene rendering; `components/game-engine/GameCanvas.tsx` is the thin React mounting wrapper; `components/game-engine/GameEditor.tsx` handles editor state/UI.
- V1 game document boundary: `lib/game-engine/types.ts` defines shape; `lib/game-engine/document.ts` validates/normalizes; `lib/game-engine/saveDocument.ts` persists versioned documents.
- V1 event boundary: `lib/game-engine/logging.ts` wraps `logEvent` for engine-specific save, manual operation, and play events.
- Legacy Platformer boundary: `lib/platformer/*`, `components/platformer/*`, and `app/(app)/games/[id]/legacyPlatformerActions.ts` still contain the previous config/runtime/editor path.
- Chatty boundary: `components/Chatty.tsx` is legacy Platformer UI; `lib/chatty/sendMessage.ts`, `anthropic.ts`, and `applyEdits.ts` handle AI calls and structured edit application; `lib/chatty/imagePreview.ts` handles image preview lifecycle.
- Event logging boundary: `lib/logEvent.ts` and Supabase RPCs handle canonical events/detail tables.
- Unclear/tightly coupled areas: Chatty UI/server actions still directly target legacy `PlatformerConfig`; image generation only applies to `character.spriteUrl`; the V1 editor does not yet have wired AI document operations or asset approval flows.

## 20. Reuse Candidates

- Auth shell: signup/login/signout pages and `proxy.ts` route guards.
- Parent/child data model: `accounts`, `child_profiles`, `user_pseudonyms`, active-child JWT hook, and `resolveActivePseudonym`.
- Consent model: `consent_scope_catalog`, `consent_records`, `CONSENT_SCOPES`, and `activeScopesForChild`.
- Project/dashboard structure: `/my-account`, `/my-games`, `projects` table, and `createV1Project` ownership pattern.
- Editor shell: `/games/[id]` layout, back link, project title editing, session provider, and save server action pattern.
- Preview container: `components/game-engine/GameCanvas.tsx` is the current V1 renderer mount pattern; `components/platformer/PlatformerPreview.tsx` can still inform legacy migration analysis.
- Platformer config examples: `DEFAULT_PLATFORMER_CONFIG` provides concrete test data for migration/gap analysis.
- Persistence validation pattern: `normalizeGameDocument` and `saveGameDocumentForUser` are the current V1 pattern; `normalizePlatformerConfig` and `savePlatformerConfigForUser` remain legacy examples.
- Event logging foundation: `events`, `ai_interactions`, `safety_events`, `logEvent`, and RPCs.
- Safety/encryption utilities: `filterChattyPrompt`, `encryptSafetyContent`, `hashSafetyContent`, and safety-event RPC path.
- Image approval storage flow: private preview bucket, signed preview token, promote-on-accept, reject cleanup.
- Test harness: Vitest integration helpers and Playwright E2E signup/onboarding helpers.

## 21. Replacement or Refactor Candidates

These are candidates based on current code shape, not implemented changes.

- Legacy Platformer runtime: `lib/platformer/engine.ts` and `PlatformerPreview` are specific to one template and shape-based rendering.
- Legacy Platformer config schema: `PlatformerConfig` is useful for migration/reference but is no longer the V1 create/load schema.
- V1 AI editing gap: `lib/game-engine/chattyOperations.ts` can convert the first bounded V1 player-color payload into a document operation, and `lib/game-engine/chattyLogging.ts` can log blocked prompts plus sanitized proposed/applied operation deltas, but `Chatty` is still wired to Platformer-specific state and actions.
- Limited V1 manual editor: only scene name, world background, player name, player color, and player speed are editable through form controls.
- No visual level editor: entities and components are configurable in the V1 document schema but not directly editable in UI.
- Legacy snapshots unused: `project_snapshots` exists but legacy save/chat/image paths update `projects.game_state` directly; V1 uses `game_document_versions`.
- Asset registry follow-up: V1 has a document asset manifest with the bundled `hero-sprite` sample asset, while accepted generated sprites are still stored and referenced by URL in the legacy Platformer path.
- Safety filter is basic: deterministic regex list only; no output moderation pipeline is visible beyond bounded schema validation.
- Chat transcript not persisted for user replay: only event logs/details persist AI interaction data.
- Missing CI workflow: no GitHub Actions workflow is present.
- Documentation drift: `README.md` is generic; `docs/development/brand.md` does not list the login page logo usage; some planning docs describe broader/future architecture than current code.

## 22. Open Questions and Uncertainties

- When is it safe to delete the legacy Platformer editor/runtime after the V1 create/load/preview/save path is complete?
- What migration or archival strategy is needed for existing local Platformer projects using `projects.game_state`?
- Should old `project_snapshots` remain supported, or can V1 `game_document_versions` replace that concept fully?
- Are child profiles required for all future project creation, or will there be parent/admin project contexts?
- Should generated assets get a database registry beyond Supabase Storage paths?
- Are the current prompt filter patterns sufficient for the demo only, or intended as the long-term safety baseline?
- Is `ai_logging` intentionally required before any Chatty model call, or should AI features work without storing text?
- Is `docs/Planning/CHATTY FOUNDER BRIEF.pdf` still current? Its contents were not text-extracted in this pass.
- Is Vercel configured outside the repository, since no `vercel.json` or GitHub Actions workflow exists here?
- Which V1 asset manifest entries should graduate from primitive visuals to bundled sprites first?
- Should `README.md` be replaced with project-specific setup and architecture notes?
- Should `docs/development/brand.md` be updated to mention logo usage on `app/login/page.tsx`?

## 23. Suggested Follow-Up Documents

- `docs/current-state/CURRENT_GAME_EDITOR.md`: a focused walkthrough of `/games/[id]`, `GameEditor`, `GameCanvas`, versioned V1 save paths, legacy Platformer code, and limitations.
- `docs/current-state/CURRENT_DATA_MODEL.md`: a focused database/RLS/RPC/storage inventory with table relationships and current persistence flows.
- `docs/current-state/CURRENT_AI_AND_SAFETY.md`: a focused inventory of Chatty, Anthropic/OpenAI calls, prompt filtering, consent gates, logging, and encryption.
- `docs/planning/ENGINE_GAP_ANALYSIS.md`: a future planning document comparing the current V1 foundation to the intended broader Game IR/runtime architecture.
- `docs/current-state/CURRENT_TEST_COVERAGE.md`: a coverage-oriented map of unit/integration/E2E tests to current behaviors.
