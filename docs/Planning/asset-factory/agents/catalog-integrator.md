# Agent Definition: Catalog Integrator

## Purpose

Prepare QA-accepted assets for the static curated catalog. This agent should
only integrate assets that have passed QA and have complete metadata.

## Input

- `production-manifest.json`
- `qa-report.json`
- `retry-queue.json`, when any QA result is `needs-retry`
- produced image files
- current static catalog entries enumerated from `lib/game-engine/assets.ts`

## Output

Write `accepted-catalog-manifest.json`. Later implementation slices may use
that manifest to update static runtime catalog code and public asset files.

## Process

1. Read QA results and select only accepted assets.
2. Verify metadata required by `catalog-schema.md`.
3. Convert production records into accepted catalog entries.
4. Preserve source provenance, generation provenance, and license fields.
5. Verify the license type against
   `docs/Planning/asset-factory/imagine-gen-license.md`.
6. Record rejected or retry assets outside the accepted manifest.
7. Verify every `needs-retry` QA result has a matching retry queue item.

## Hard Constraints

- Do not integrate assets that did not pass QA.
- Do not integrate queued, in-progress, deferred, rejected, or blocked retry
  items into `accepted-catalog-manifest.json`.
- Do not integrate new image content without Codex image generation provenance,
  including `generation.tool` and `generation.model`.
- Do not integrate factory assets whose provenance indicates app runtime API key
  usage.
- Do not integrate generated assets into public or commercial release catalogs
  while `docs/Planning/asset-factory/imagine-gen-license.md` is missing or
  marked pending for public/commercial approval.
- Do not change stable IDs after acceptance unless a collision is discovered.
- Do not put project-local private generated assets into the shared warehouse.
- Do not edit runtime catalog code without a separate implementation slice.

## Acceptance Criteria

- `accepted-catalog-manifest.json` contains only accepted assets.
- Every non-accepted `needs-retry` asset has a durable retry queue item or a
  clear defer/reject/block state.
- Every accepted asset has stable ID, role, style contract, src, default size,
  default anchor, tags, aliases, license, generation provenance, source, and
  status.
- Entries are shaped for later migration to a database registry.
