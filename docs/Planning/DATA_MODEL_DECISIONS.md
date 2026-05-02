# Data Model Decisions

This document records forward-looking data model decisions for the next game engine and editor. It is not a current-state inventory, and it does not describe implemented behavior unless explicitly noted.

## Scope

- Applies to the future replacement editor and runtime data model.
- Keeps current-state docs factual and separate from product decisions.
- Treats the current `projects.game_state` field as temporary Platformer editor state until the replacement is ready.

## Decision 1: Keep `projects` as the project root

Status: Decided

Keep `projects` as the stable root table for ownership, listing, basic project metadata, and lifecycle status.

Reasoning:

- Existing project ownership and row-level security already center on `projects`.
- The current app already uses `projects` for project lists and project-level identity.
- Replacing the root project table would add migration and regression risk without giving the new editor meaningful flexibility.

## Decision 2: Do not force the next editor into `projects.game_state`

Status: Decided

Do not expand `projects.game_state` into the universal storage model for the next editor. Treat it as the current Platformer editor bridge state.

Reasoning:

- `projects.game_state` was shaped around the current Platformer implementation.
- The next editor is expected to support richer functionality than the current Platformer schema was designed for.
- Keeping the new model separate avoids contaminating the long-term architecture with temporary implementation details.
- The current editor must remain functional until the replacement is ready.

## Decision 3: Use a hybrid model for the next engine

Status: Decided

Use a hybrid model:

- Store the canonical game intermediate representation as JSON in new, versioned game document tables.
- Store queryable operational data in relational columns and related tables.
- Keep assets, version metadata, ownership, status, and analytics discoverable without parsing the full game document.

Reasoning:

- JSON gives the editor and AI workflows flexibility while the game format evolves.
- Relational metadata keeps common app operations efficient and enforceable.
- Versioned documents make experimentation, rollback, and future migrations easier.

Conceptual shape, not a committed schema:

- `game_documents`: `project_id`, `schema_version`, `engine_kind`, `current_version_id`, timestamps.
- `game_document_versions`: `game_document_id`, `version_number`, `game_intermediate_representation_json`, `created_by`, `source`, `parent_version_id`, timestamps.
- `game_assets`: `project_id`, storage location, `asset_type`, `mime_type`, metadata, timestamps.

## Decision 4: Preserve the current Platformer editor until replacement

Status: Decided

The current Platformer editor and runtime should continue to exist until the replacement editor is ready. The path is replacement, not incremental evolution into the long-term architecture.

Reasoning:

- The current editor provides the working MVP path.
- Removing it early would create unnecessary product risk.
- The new data model should be designed around the future editor rather than around preserving the current Platformer shape.

## Decision 5: Use explicit schema and version metadata from day one

Status: Decided in principle

Future game documents and versions should include explicit schema version metadata from the start.

Reasoning:

- The editor and runtime format will evolve.
- AI-generated content may need compatibility checks and migrations.
- Explicit versioning makes future format changes operationally manageable.

## Open Questions

- What exact table names, columns, constraints, indexes, and row-level security policies should the future game document tables use?
- Should `projects` point directly to the current game document, or should current documents be discovered through `game_documents.project_id`?
- Should every save create a new version, or should drafts and autosaves be coalesced before creating durable versions?
- How should existing Platformer `projects.game_state` rows be migrated, archived, or left as legacy data?
- Should `project_snapshots` be retired, repurposed, or left as a legacy/current-state table?
- Should generated, uploaded, bundled, and curated assets live in one `game_assets` table or separate tables?
- How should editor sessions be introduced for visits, analytics, and future collaboration features?
- When should `data_requests` and `data_access_log` be wired before public beta?
- Do storage access rules need explicit policy migrations beyond bucket public/private flags?

## Current-State Questions Kept Elsewhere

These are current-state findings, not forward-looking decisions:

- No app flow appears to write `project_snapshots`.
- No app flow appears to create `sessions`.
- No asset registry table exists today.
- Storage policy coverage is unclear in the current migrations.

See `docs/current-state/CURRENT_DATA_MODEL.md` for the factual current-state inventory.

## Deferred Decisions

- Actual SQL migrations.
- Generated Supabase type updates.
- Backfill or migration scripts for existing projects.
- API and server-action implementation.
- Replacement editor and runtime implementation.
