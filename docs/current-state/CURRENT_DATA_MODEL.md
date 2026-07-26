# Current Data Model

This document inventories the current Supabase data model and the app code paths that use it. It is descriptive, not a migration plan.

## 1. Summary

The current data model is a Supabase/PostgreSQL schema with four major areas:

- Parent account and child profile identity.
- Consent and pseudonymization.
- Creative project state.
- Append-only research/safety event logging.

The app currently uses the model for parent signup, single-child onboarding, active-child project ownership, the temporary Platformer editor, Chatty structured edits, Chatty image preview/accept/reject, and AI/safety logging.

Important current facts:

- Supabase Auth stores authenticated parent users.
- `public.accounts` links app parent accounts to `auth.users`.
- `public.child_profiles` stores child profile rows.
- `public.user_pseudonyms` maps child profiles to permanent pseudonym IDs.
- `public.projects` stores project metadata and legacy Platformer editable game
  state.
- `public.game_documents` and `public.game_document_versions` store canonical
  versioned V1 game documents.
- `public.events` is the canonical append-only event log.
- `public.ai_interactions` and `public.safety_events` are detail tables.
- Supabase Storage buckets store temporary and accepted generated images.

## 2. Schema Files

| File                                                                  | Purpose                                                                                                                            |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `supabase/migrations/20260418000001_identity_and_consent.sql`         | Accounts, child profiles, pseudonyms, consent catalog/records, data access log, data requests, identity enums, updated_at trigger. |
| `supabase/migrations/20260418000002_projects_and_sessions.sql`        | Projects, project components, project snapshots, sessions, project/session enums.                                                  |
| `supabase/migrations/20260418000003_events_and_detail_tables.sql`     | Canonical events table, AI interaction detail table, safety event detail table, logging enums.                                     |
| `supabase/migrations/20260418000004_rls_policies.sql`                 | Enables RLS and defines initial parent-facing policies.                                                                            |
| `supabase/migrations/20260418000005_auth_jwt_hook.sql`                | Defines custom access token hook for active child pseudonym claims.                                                                |
| `supabase/migrations/20260423000001_fix_jwt_hook_ambiguous_ref.sql`   | Fixes JWT hook ambiguity and makes it `SECURITY DEFINER`.                                                                          |
| `supabase/migrations/20260425000001_projects_rls_jwt_claim.sql`       | Replaces project RLS policy with JWT `pseudonym_id` claim lookup.                                                                  |
| `supabase/migrations/20260426000002_add_project_game_state.sql`       | Adds `projects.game_state` for current editable game config.                                                                       |
| `supabase/migrations/20260427000001_log_ai_interaction_event_rpc.sql` | Adds RPC for atomic event plus `ai_interactions` writes.                                                                           |
| `supabase/migrations/20260428000001_save_chatty_edit_event_rpc.sql`   | Adds RPC for atomic Chatty project save plus AI interaction log.                                                                   |
| `supabase/migrations/20260429000001_log_safety_event_rpc.sql`         | Adds RPC for atomic event plus `safety_events` writes.                                                                             |
| `supabase/migrations/20260501000001_game_assets_bucket.sql`           | Creates `game-assets` and `image-previews` storage buckets.                                                                        |
| `supabase/migrations/20260504000004_game_documents.sql`               | Adds V1 `game_documents`, append-only `game_document_versions`, owner read RLS, and the atomic `save_game_document_version` RPC.   |
| `supabase/seed.sql`                                                   | Seeds `consent_scope_catalog`.                                                                                                     |
| `types/database.types.ts`                                             | Generated Supabase TypeScript types.                                                                                               |

## 3. Supabase Client Boundaries

| File                      | Client type                                                     | Current use                                                                                                   |
| ------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `lib/supabase/server.ts`  | Authenticated server client using anon key and request cookies. | Server Components and server actions that need user-scoped access through RLS.                                |
| `lib/supabase/browser.ts` | Browser client using anon key.                                  | Available for client-side Supabase use. No major current editor path depends on it directly.                  |
| `lib/supabase/admin.ts`   | Service-role server client.                                     | Trusted inserts/updates, ownership-verified writes, tests, storage operations, and RPC calls that bypass RLS. |
| `proxy.ts`                | Supabase SSR client in Next proxy.                              | Refreshes sessions and enforces route gates by auth/active-child state.                                       |

Environment variables:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Service-role usage is intentionally server-only through `lib/supabase/admin.ts`.

## 4. Identity Tables

### `accounts`

Defined in `supabase/migrations/20260418000001_identity_and_consent.sql`.

Purpose:

- Parent/guardian account row.
- One-to-one with `auth.users`.

Columns:

- `id`
- `auth_user_id`
- `email`
- `timezone`
- `created_at`
- `updated_at`

Current writes:

- `app/signup/actions.ts` inserts an `accounts` row after `supabase.auth.signUp()`.

Current reads:

- `app/onboarding/actions.ts` looks up `accounts.id` by `auth_user_id`.
- RLS policies use `accounts.auth_user_id = auth.uid()` for ownership checks.

RLS:

- `accounts_self_select`
- `accounts_self_update`

### `child_profiles`

Purpose:

- One row per child profile under a parent account.

Columns:

- `id`
- `account_id`
- `display_name`
- `age_bracket`
- `birth_year`
- `prior_experience`
- `skill_level_entry`
- `learning_environment`
- `cohort_id`
- `platform_version_at_join`
- `created_at`
- `updated_at`
- `deleted_at`

Current writes:

- `lib/onboarding/createChild.ts` inserts a child profile during onboarding.

Current reads:

- `app/(app)/my-account/page.tsx` lists non-deleted child profiles.
- `lib/onboarding/createChild.ts` checks for an existing non-deleted child.
- `lib/chatty/safetyEvent.ts` reads `age_bracket`.
- `lib/projects/resolveActivePseudonym.ts` verifies active child ownership.
- JWT hook reads through `child_profiles` to resolve pseudonym ownership.

RLS:

- `child_profiles_owner_select`
- `child_profiles_owner_write`

Current product behavior:

- UI supports one child profile.
- Schema supports multiple child profiles under one account, but onboarding currently blocks creating a second non-deleted child.

### `user_pseudonyms`

Purpose:

- Permanent bridge from operational child profile ID to research-side pseudonym ID.

Columns:

- `pseudonym_id`
- `child_profile_id`
- `created_at`

Current writes:

- `lib/onboarding/createChild.ts` inserts one pseudonym row after child creation.

Current reads:

- `lib/projects/resolveActivePseudonym.ts` resolves pseudonym after verifying ownership.
- `lib/logEvent.ts` resolves `pseudonym_id` and age bracket from `child_profile_id`.
- JWT hook resolves `pseudonym_id` for the active child.

RLS:

- RLS is enabled.
- No anon/authenticated policy is created.
- Service role and the `SECURITY DEFINER` JWT hook handle trusted access.

Boundary:

- Client/user-facing code can know `child_profile_id`.
- Research-side tables reference `pseudonym_id`.

## 5. Consent Tables

### `consent_scope_catalog`

Purpose:

- Catalog of consent scopes and policy text metadata.

Columns:

- `scope_key`
- `display_name`
- `description`
- `required_for`
- `policy_version`
- `created_at`

Seeded rows from `supabase/seed.sql`:

- `basic_analytics`
- `ai_logging`
- `research_use`
- `anonymized_sharing`

Current app constants:

- `lib/consent/scopes.ts` defines matching keys for onboarding UI.

RLS:

- `consent_scope_catalog_public_read`

### `consent_records`

Purpose:

- Append-only consent grants and revocations.

Columns:

- `id`
- `account_id`
- `child_profile_id`
- `scopes`
- `policy_version`
- `mechanism`
- `granted_at`
- `revoked_at`
- `ip_address_hash`
- `user_agent`
- `notes`
- `created_at`

Current writes:

- `lib/onboarding/createChild.ts` inserts one consent row during onboarding.

Current reads:

- `lib/consent/activeScopes.ts` reads records for one child profile.
- `lib/logEvent.ts`, `lib/chatty/sendMessage.ts`, and `lib/chatty/imagePreview.ts` rely on active scopes.

Active-scope semantics:

- Consent records are append-only.
- A revocation is represented by a new row with `revoked_at` set.
- `activeScopesForChild()` sorts by `created_at` ascending and treats the latest row mentioning each scope as authoritative.
- A scope is active if the latest row mentioning it has `revoked_at IS NULL`.

RLS:

- `consent_records_owner_select`
- Writes use trusted server code/service role.

## 6. Data Governance Tables

### `data_access_log`

Purpose:

- Audit trail for data access.

Columns:

- `id`
- `actor_type`
- `actor_id`
- `action`
- `target_table`
- `target_pseudonym_id`
- `records_touched`
- `reason`
- `at`

Current app usage:

- No current application caller found in inspected files.

RLS:

- Enabled.
- No anon/authenticated policy is defined.

### `data_requests`

Purpose:

- COPPA-style export/delete/rectify request tracking.

Columns:

- `id`
- `account_id`
- `child_profile_id`
- `request_type`
- `status`
- `requested_at`
- `completed_at`
- `notes`

Current app usage:

- No current UI or server action found for filing or managing requests.

RLS:

- `data_requests_owner_select`
- `data_requests_owner_insert`

## 7. Project Tables

### `projects`

Purpose:

- Project metadata and legacy Platformer editable game state.

Columns from initial migration:

- `id`
- `pseudonym_id`
- `name`
- `genre`
- `template_id`
- `status`
- `completion_status`
- `total_active_build_ms`
- `iteration_count`
- `created_at`
- `last_edited_at`
- `completed_at`

Added later:

- `game_state`

Current writes:

- `app/(app)/my-games/actions.ts` inserts new V1 top-down projects.
- `lib/platformer/saveConfig.ts` updates `game_state` and `last_edited_at`.
- `public.save_chatty_edit_event` updates `game_state` and `last_edited_at`.
- `lib/chatty/imagePreview.ts` accepts images by saving a config with `character.spriteUrl`.

Current reads:

- `app/(app)/my-games/page.tsx` reads `id`, `name`, and `last_edited_at`.
- `app/(app)/games/[id]/page.tsx` reads `id` and `name`; V1 document state
  loads through `game_documents` / `game_document_versions`.
- `lib/chatty/sendMessage.ts` reads `id` and `game_state`.
- `lib/chatty/imagePreview.ts` reads `id` or `id, game_state`.

Current project values:

- New projects use `genre = "top_down"`.
- New projects use `template_id = "new-engine-v1"`.
- New project names are auto-numbered as `Adventure N`.

RLS:

- `projects_owner_select` currently uses `pseudonym_id = (auth.jwt() ->> 'pseudonym_id')::uuid`.
- There is no anon/authenticated insert/update policy for projects.
- Project writes go through service-role code after ownership verification.

Current state behavior:

- `game_state` defaults to `{}`.
- Empty/invalid `game_state` falls back to `DEFAULT_PLATFORMER_CONFIG` in app code.
- Manual saves store normalized Platformer config JSON.
- Chatty text edits update the row through an atomic RPC with logging.

### `game_documents`

Purpose:

- One V1 game document root per project.

Columns:

- `id`
- `project_id`
- `schema_version`
- `current_version_id`
- `created_at`
- `updated_at`

Constraints/indexes:

- Unique `project_id`.
- Foreign key to `projects(id)` with cascade delete.
- `current_version_id` references `game_document_versions(id)`.
- Index on `project_id`.

Current writes:

- `lib/game-engine/saveDocument.ts` calls `save_game_document_version` through
  service-role code after resolving active child ownership.

Current reads:

- `app/(app)/games/[id]/page.tsx` loads the current V1 document for owned
  projects and falls back to the default V1 document only when no saved V1
  document exists.

RLS:

- Enabled.
- `game_documents_owner_select` allows authenticated parent reads scoped through
  project ownership.
- No anon/authenticated write policy is defined.

### `game_document_versions`

Purpose:

- Append-only normalized V1 game document versions.

Columns:

- `id`
- `game_document_id`
- `version`
- `document`
- `saved_by_pseudonym_id`
- `created_at`

Constraints/indexes:

- Unique `(game_document_id, version)`.
- `version > 0`.
- Index on `(game_document_id, version desc)`.
- Index on `saved_by_pseudonym_id`.

Current writes:

- `public.save_game_document_version` inserts versions atomically, updates the
  `game_documents.current_version_id` pointer, and updates
  `projects.last_edited_at`.

Current reads:

- `lib/game-engine/saveDocument.ts` reads the current version and validates it
  with `normalizeGameDocument()` before returning it to the route. Invalid saved
  V1 documents are errors and do not silently fall back to defaults.

RLS:

- Enabled.
- `game_document_versions_owner_select` allows authenticated parent reads scoped
  through the owning project.
- No anon/authenticated write policy is defined.

### `project_components`

Purpose:

- Component-level project metadata, with `component_type` and `ai_attribution`.

Current app usage:

- No current application caller found in inspected files.

RLS:

- Enabled.
- No anon/authenticated policy is defined.

### `project_snapshots`

Purpose:

- Append-only project version history.

Columns:

- `id`
- `project_id`
- `version`
- `game_state`
- `triggered_by`
- `created_at`

Constraints/indexes:

- Unique `(project_id, version)`.
- Index on `(project_id, version desc)`.

Current app usage:

- No current save path inserts snapshots.
- `supabase/migrations/20260426000002_add_project_game_state.sql` explicitly notes that `project_snapshots` remains for later versioning while current editable state is on `projects.game_state`.

RLS:

- Enabled.
- No anon/authenticated policy is defined.

## 8. Session Table

### `sessions`

Purpose:

- Session tracking for engagement/research events.

Columns:

- `id`
- `pseudonym_id`
- `started_at`
- `ended_at`
- `active_duration_ms`
- `idle_duration_ms`
- `device_context`
- `platform_version`
- `re_engagement_trigger`
- `drop_off_action`

Current app usage:

- No current application caller found that creates session rows.
- `events.session_id`, `ai_interactions.session_id`, and `safety_events.session_id` can reference sessions.
- Current event writes pass `session_id = null` unless explicitly supplied.

RLS:

- Enabled.
- No anon/authenticated policy is defined.

## 9. Event Tables

### `events`

Purpose:

- Canonical append-only research log.

Columns:

- `event_id`
- `event_type`
- `schema_version`
- `occurred_at`
- `ingested_at`
- `session_id`
- `pseudonym_id`
- `user_age_bracket`
- `platform_version`
- `device_context`
- `consent_scope`
- `payload`
- `ref_table`
- `ref_id`

Current writes:

- `lib/logEvent.ts` inserts generic events directly.
- `public.log_ai_interaction_event` inserts event rows linked to `ai_interactions`.
- `public.save_chatty_edit_event` updates a project and calls `log_ai_interaction_event`.
- `public.log_safety_event` inserts event rows linked to `safety_events`.

Current reads:

- Tests inspect event rows.
- No current product UI reads events.

RLS:

- Enabled.
- No anon/authenticated policy is defined.
- Service role writes event data.

### `ai_interactions`

Purpose:

- Detail table for AI prompt/response interaction records.

Columns:

- `id`
- `pseudonym_id`
- `session_id`
- `project_id`
- `prompt_text`
- `prompt_origin`
- `prompt_complexity_score`
- `response_text`
- `model`
- `latency_ms`
- `input_tokens`
- `output_tokens`
- `response_disposition`
- `edit_delta`
- `iteration_chain_id`
- `iteration_index`
- `time_to_prompt_ms`
- `game_context`
- `safety_flags`
- `created_at`

Current writes:

- `lib/logEvent.ts` calls `log_ai_interaction_event` for `eventType === "ai_interaction"`.
- `lib/chatty/sendMessage.ts` calls `save_chatty_edit_event`.
- `lib/chatty/imagePreview.ts` logs accepted and rejected image attempts through `logEvent()`.

COPPA/text gate:

- `prompt_text` and `response_text` are nullable.
- `lib/logEvent.ts` strips `prompt_text` and `response_text` when `ai_logging` is not active.
- `lib/chatty/sendMessage.ts` requires `ai_logging` before model calls, but still filters payload defensively before RPC logging.

Current models recorded:

- `claude-sonnet-4-6` for Chatty text edits.
- `gpt-image-1` for image preview accept/reject logging.

RLS:

- Enabled.
- No anon/authenticated policy is defined.

### `safety_events`

Purpose:

- Detail table for safety guardrail events.

Columns:

- `id`
- `pseudonym_id`
- `session_id`
- `ai_interaction_id`
- `guardrail_type`
- `layer`
- `severity`
- `trigger_content_encrypted`
- `trigger_content_hash`
- `system_response`
- `child_next_action`
- `false_positive_flag`
- `created_at`

Current writes:

- `lib/chatty/safetyEvent.ts` writes prompt-filter blocks through `log_safety_event`.

Encryption/hash behavior:

- `trigger_content_encrypted` stores AES-GCM encrypted content from `lib/encryption.ts`.
- `trigger_content_hash` stores a SHA-256 hash for dedupe/search without decrypting content.
- The encryption key comes from `FMS_SAFETY_ENCRYPTION_KEY`.

Current guardrail values:

- `guardrail_type = "input_filter"`
- `layer = "chatty_prompt"`
- `severity = "block"`
- `child_next_action = "unknown"`

RLS:

- Enabled.
- No anon/authenticated policy is defined.

## 10. Storage Buckets

Defined in `supabase/migrations/20260501000001_game_assets_bucket.sql`.

### `image-previews`

Purpose:

- Private temporary storage for generated image previews before acceptance.

Properties:

- `public = false`
- `file_size_limit = 10000000`
- Allowed MIME types:
  - `image/png`
  - `image/jpeg`
  - `image/webp`
  - `image/svg+xml`

Current writes:

- `lib/imageGeneration/storeGeneratedImage.ts` uploads previews under `previews/{projectId}/{uuid}.{ext}`.

Current reads:

- Server creates signed URLs with a 600-second expiration for preview display.
- Accept flow downloads the object before promotion.

Current deletes:

- Accept flow removes the staged preview after successful promotion.
- Reject/cancel flow removes the staged preview.

### `game-assets`

Purpose:

- Public accepted generated assets.

Properties:

- `public = true`
- `file_size_limit = 10000000`
- Same allowed image MIME types as `image-previews`.

Current writes:

- `promoteGeneratedImagePreview()` uploads accepted images under `projects/{projectId}/{uuid}.{ext}`.

Current reads:

- `getPublicUrl()` returns the public URL.
- `PlatformerConfig.character.spriteUrl` stores that public URL.
- `components/platformer/PlatformerPreview.tsx` loads and draws that URL as the character sprite.

No asset database table currently tracks storage objects.

## 11. RLS Model

RLS is enabled on:

- `accounts`
- `child_profiles`
- `user_pseudonyms`
- `consent_scope_catalog`
- `consent_records`
- `data_access_log`
- `data_requests`
- `projects`
- `game_documents`
- `game_document_versions`
- `project_components`
- `project_snapshots`
- `sessions`
- `events`
- `ai_interactions`
- `safety_events`

Parent-facing policies:

- `accounts_self_select`
- `accounts_self_update`
- `child_profiles_owner_select`
- `child_profiles_owner_write`
- `consent_records_owner_select`
- `consent_scope_catalog_public_read`
- `data_requests_owner_select`
- `data_requests_owner_insert`
- `projects_owner_select`
- `game_documents_owner_select`
- `game_document_versions_owner_select`

No anon/authenticated policies are defined for:

- `user_pseudonyms`
- `data_access_log`
- `project_components`
- `project_snapshots`
- `sessions`
- `events`
- `ai_interactions`
- `safety_events`

Project read policy:

- The active policy compares `projects.pseudonym_id` with the JWT `pseudonym_id` claim.
- This avoids joining through `user_pseudonyms`, which has RLS enabled and no client SELECT policy.

Write posture:

- Client/authenticated users read selected tables through RLS.
- Most writes go through server actions using the service-role client after explicit ownership checks.

## 12. JWT Pseudonym Claim

The custom access token hook is defined in `public.custom_access_token_hook`.

Current behavior:

- Reads `active_child_profile_id` from `auth.users.raw_app_meta_data`.
- Verifies the active child belongs to the auth user.
- Resolves the child's `pseudonym_id`.
- Adds `pseudonym_id` and `active_child_profile_id` to JWT claims.

Important fix:

- `20260423000001_fix_jwt_hook_ambiguous_ref.sql` changes the hook to `SECURITY DEFINER` because RLS blocked the hook's lookup path under invoker mode.

Current app usage:

- `proxy.ts` checks `active_child_profile_id` in app metadata to decide route access.
- `projects_owner_select` reads the `pseudonym_id` JWT claim for project selection.
- Server actions still often resolve pseudonym through `resolveActivePseudonym()` for service-role writes because service-role writes bypass RLS.

## 13. Current Persistence Flows

### Signup

1. `app/signup/actions.ts` calls Supabase Auth signup.
2. It inserts `accounts.auth_user_id` and `accounts.email` with service role.
3. Redirects to `/onboarding`.

Tables:

- Supabase `auth.users`
- `accounts`

### Onboarding

1. `app/onboarding/actions.ts` reads current auth user.
2. It finds the parent `accounts.id`.
3. `createChildWithConsent()` checks for existing non-deleted child.
4. It inserts `child_profiles`.
5. It inserts `user_pseudonyms`.
6. It inserts `consent_records`.
7. `setActiveChild()` writes `active_child_profile_id` to auth metadata.
8. The action refreshes the Supabase session so the JWT hook runs.

Tables:

- `accounts`
- `child_profiles`
- `user_pseudonyms`
- `consent_records`
- Supabase `auth.users.raw_app_meta_data`

### Project list

1. `app/(app)/my-games/page.tsx` uses authenticated server client.
2. It selects `id`, `name`, and `last_edited_at` from `projects`.
3. RLS limits rows to the active child's pseudonym claim.

Tables:

- `projects`

### Project creation

1. `createV1Project()` reads auth user and active child ID.
2. It resolves active pseudonym with service role and ownership verification.
3. It counts existing V1 projects for the pseudonym.
4. It inserts a new `projects` row.
5. It writes the default V1 document to `game_documents` /
   `game_document_versions`.

Tables:

- `user_pseudonyms`
- `child_profiles`
- `accounts`
- `projects`
- `game_documents`
- `game_document_versions`

### Editor load

1. `app/(app)/games/[id]/page.tsx` validates UUID.
2. It selects `id` and `name` from `projects`.
3. RLS hides non-owned rows.
4. It loads the current V1 document version from
   `game_documents.current_version_id`.
5. If no V1 document exists, it uses the default V1 top-down document.
6. Invalid saved V1 documents throw instead of falling back.

Tables:

- `projects`
- `game_documents`
- `game_document_versions`

### V1 game document save

1. `saveGameDocument()` reads auth user and active child ID.
2. It requires an active editor session for the project.
3. The editor supplies the opaque current `game_document_versions.id` returned
   by its load or previous successful save. Only an explicit first save uses
   `null`, and only while no `game_documents` root exists.
4. `saveGameDocumentForUser()` validates and normalizes the V1 document.
5. It resolves active pseudonym with ownership verification.
6. It calls `save_game_document_version` with the expected version ID.
7. The RPC locks the document root, compares the current version atomically,
   and only then inserts a new append-only version, advances
   `game_documents.current_version_id`, and updates `projects.last_edited_at`.
8. A stale precondition inserts nothing and returns bounded reload guidance.
9. The server action logs `project_saved` only after a successful save.

Tables:

- `user_pseudonyms`
- `child_profiles`
- `accounts`
- `projects`
- `game_documents`
- `game_document_versions`
- `sessions`
- `events`

### Manual game save

1. `savePlatformerConfig()` reads auth user and active child ID.
2. `savePlatformerConfigForUser()` validates config.
3. It resolves active pseudonym with ownership verification.
4. It updates `projects.game_state` and `last_edited_at`.

Tables:

- `user_pseudonyms`
- `child_profiles`
- `accounts`
- `projects`

### Chatty text edit

1. `sendChattyMessageForUser()` reads current auth user and active child.
2. It reads active consent scopes from `consent_records`.
3. It reads project `id` and `game_state` through RLS.
4. It applies a validated edit to the config.
5. It resolves pseudonym and child age bracket.
6. It calls `save_chatty_edit_event`.
7. The RPC updates `projects.game_state`.
8. The RPC inserts `events` and `ai_interactions`.

Tables:

- `consent_records`
- `projects`
- `user_pseudonyms`
- `child_profiles`
- `accounts`
- `events`
- `ai_interactions`

### Chatty blocked prompt

1. Prompt filter blocks the prompt.
2. `writePromptSafetyEvent()` resolves pseudonym and age bracket.
3. It encrypts and hashes prompt content.
4. It calls `log_safety_event`.
5. The RPC inserts `events` and `safety_events`.

Tables:

- `user_pseudonyms`
- `child_profiles`
- `accounts`
- `events`
- `safety_events`

### Chatty image preview

1. `generateChattyImagePreviewForUser()` verifies auth, active child, active `ai_logging`, and project visibility.
2. It stores generated image bytes in `image-previews`.
3. It returns a signed preview URL and signed preview token.

Tables/storage:

- `consent_records`
- `projects`
- Storage bucket `image-previews`

### Chatty image accept

1. Server verifies preview token.
2. Server promotes object from `image-previews` to `game-assets`.
3. Server writes `character.spriteUrl` into `projects.game_state`.
4. Server logs accepted `ai_interaction` via `logEvent()`.

Tables/storage:

- `projects`
- `user_pseudonyms`
- `child_profiles`
- `consent_records`
- `events`
- `ai_interactions`
- Storage buckets `image-previews` and `game-assets`

### Chatty image reject

1. Server verifies preview token.
2. Server removes preview object from `image-previews`.
3. Server logs rejected `ai_interaction` via `logEvent()`.

Tables/storage:

- `user_pseudonyms`
- `child_profiles`
- `consent_records`
- `events`
- `ai_interactions`
- Storage bucket `image-previews`

## 14. Currently Used vs Present But Unused

Currently used by app flows:

- `accounts`
- `child_profiles`
- `user_pseudonyms`
- `consent_records`
- `projects`
- `events`
- `ai_interactions`
- `safety_events`
- Storage bucket `image-previews`
- Storage bucket `game-assets`

Seeded/read by app or docs:

- `consent_scope_catalog`

Present but no current app caller found:

- `data_access_log`
- `data_requests`
- `project_components`
- `project_snapshots`
- `sessions`

## 15. Current Data Model Constraints

Confirmed constraints:

- Parent auth is owned by Supabase Auth.
- Parent account rows are separate from `auth.users`.
- Child profiles are operational rows tied to accounts.
- Pseudonyms are permanent and unique per child profile.
- Research/event tables reference pseudonyms, not account IDs or child profile IDs.
- Consent records are append-only.
- Project reads are RLS-scoped by JWT pseudonym claim.
- Project writes use service-role code with explicit ownership checks.
- Legacy Platformer editable game state is in `projects.game_state`.
- V1 editable game state is in `game_documents` and `game_document_versions`.
- AI/safety text logs are gated by `ai_logging` consent.
- Safety trigger content is encrypted before writing.

## 16. Gaps and Risks

Current-state gaps:

- No app flow writes `project_snapshots`; V1 document versioning uses
  `game_document_versions`.
- No app flow writes `project_components`.
- No app flow creates `sessions`.
- No asset registry table exists for accepted generated assets.
- `projects.game_state` has no explicit schema version field and remains
  Platformer-specific.
- `data_requests` exists but no UI/action uses it.
- `data_access_log` exists but no app caller writes audit entries.
- Storage buckets are created, but there are no explicit storage RLS policies in the inspected migration; current access goes through service-role operations and public bucket URLs.
- Image accept currently writes a URL directly into `character.spriteUrl`.

Operational risks to preserve while future work proceeds:

- Service-role writes must continue to verify ownership before writing rows.
- The JWT hook must continue to inject `pseudonym_id` for project RLS reads.
- Event/detail writes should stay atomic when user-visible state changes depend on logging.
- Existing `projects.game_state` rows contain temporary Platformer config and will need explicit compatibility planning if the replacement editor no longer reads that shape.

## 17. Current Integration Surfaces

Current integration surfaces:

- Identity flows currently center on `accounts`, `child_profiles`, and `user_pseudonyms`.
- Project listing, editor loading, and current save flows currently center on `projects`.
- Project reads currently depend on the active-child JWT hook and project RLS policy.
- Event logging currently uses `events` plus detail tables for AI and safety records.
- Consent checks currently use append-only `consent_records` and helper functions.
- Supabase access currently goes through the server, browser, and admin client boundary files.
- Generated image preview and acceptance currently use storage buckets plus a promote-from-preview flow.

Current friction points:

- `projects.game_state` contents are Platformer-specific.
- Game state has no explicit schema versioning.
- `project_snapshots` exists but no current app flow writes to it.
- Accepted generated assets have no first-class asset registry table.
- New projects currently use `template_id = "new-engine-v1"`.
- Accepted image URLs are stored directly inside Platformer config.

## 18. Forward-Looking Decisions

Forward-looking questions and architecture decisions have moved to `docs/Planning/DATA_MODEL_DECISIONS.md`.

This document intentionally stays limited to the current implemented data model and app usage.
