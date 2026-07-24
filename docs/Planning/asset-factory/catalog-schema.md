# Asset Factory Catalog Schema

This document defines the structured files used by the asset factory workflow.
The schema is intentionally strict enough for automation while remaining easy to
edit by hand during the first planning pass.

All IDs use lowercase kebab case. IDs should be stable once accepted into the
catalog. Do not include user names, project names, or private prompt fragments
in shared catalog IDs.

## Common Fields

`batchId` identifies one factory run, such as `batch-001`.

`styleContract` names the target visual and runtime contract. Initial values:

- `pixi-top-down-adventure-v1`
- `pixi-overhead-arcade-v1`

`ageBand` values are:

- `5-7`
- `8-10`
- `11-13`
- `14-17`

`role` describes how the engine or Chatty can use the asset. Initial values:

- `player-character`
- `arcade-player-object`
- `npc`
- `prop`
- `container`
- `item`
- `collectible`
- `hazard`
- `terrain-tile`
- `tileset`
- `background`
- `projectile`
- `effect`
- `ui-icon`
- `ui-panel`

`defaultAnchor` uses normalized coordinates. `{ "x": 0.5, "y": 1 }` means
bottom-center. `{ "x": 0.5, "y": 0.5 }` means center.

`sourceNeedIds` links a planned asset back to raw needs. Every production asset
must have at least one source need.

`generation` records how new image content is produced. For this factory,
`generation.tool` must be `codex-image-gen`, `generation.credentialSource` must
be `codex-managed`, and `generation.appRuntimeApiKeyUsed` must be `false`.
`generation.model` must record the actual Codex-supported GPT Image model used
for that asset. As of the 2026-06-03 check against official OpenAI image
generation docs, the target model is `gpt-image-2`. New production batches must
re-check current OpenAI/Codex model availability and use the latest available
model, recording the actual model on every generated asset.
`generation.manualImageConstructionAllowed` must be `false`. This means asset
production agents must not build production art with Python, Pillow, SVG,
canvas, procedural drawing, screenshots, manual pixel work, or any other
non-model image construction process.

Factory generation must not use the running app's image-generation server
actions, local app configuration, `.env.local`, `OPENAI_API_KEY`, or any app
runtime credential. App runtime credentials are only for images created by users
inside the app.

For planned assets, `generation.promptsUsed` may contain the prompt that should
be sent and `generation.generatedAt` / `generation.generationRequestIds` may be
empty. For produced assets, QA may accept the asset only when `tool`, `model`,
`modelVersion`, `credentialSource`, `appRuntimeApiKeyUsed`, `promptsUsed`,
`generatedAt`, `generationRequestIds`, and `operatorAgent` are filled with the
actual Codex image generation request provenance.

If the Codex-managed generation surface does not expose a stable request ID,
the produced record may instead keep `generationRequestIds` empty only when it
records a nonempty `provenanceUnavailableReason`, a nonempty `finalizedAt`, and
the accepted output's checked file hash. This exception records an unavailable
field; it must never erase or replace a request ID that the generation surface
did expose.

`characterIdentityLock` is required for every asset with role
`player-character`, `arcade-player-object`, or `npc`. It defines the traits
that must remain identical across every frame, pose, direction, and animation.
It applies to humans, animals, aliens, fantasy creatures, vehicles,
object-characters, robots, and any other player or NPC subject. If a trait does
not apply, write `not applicable` rather than omitting it.

`animationContract` has two variants. Adventure characters use
`kind: "adventure-character"` and list states, directions, and frames per
animation. Arcade player objects use `kind: "arcade-profile"` and list a
profile such as `arcade-static`, `arcade-thrust`, `arcade-shooter`, or
`arcade-catcher`, with states, directions, and frames per animation.

`status` values:

- `planned`
- `in-production`
- `needs-retry`
- `accepted`
- `rejected`
- `blocked`

`retryQueueStatus` values:

- `queued`
- `in-production`
- `normalized`
- `qa-ready`
- `accepted-after-retry`
- `deferred`
- `rejected`
- `blocked`

## Static Catalog Source

Until the database registry migration, the current shared catalog source of
truth is `lib/game-engine/assets.ts`. The catalog planner and catalog
integrator must enumerate current bundled asset IDs from that file before
planning reuse. If the file is unavailable in a future environment, assume an
empty catalog and record that assumption in `catalog-plan.json`.

Tags can cross style contracts, but image files cannot. Two visually similar
assets with the same theme but different style contracts must have separate
asset IDs because anchors, sizes, animation contracts, and QA checks may differ.

## Packs

A pack is a reusable group of assets that share a style contract, theme, and
integration purpose. Examples include a moon-garden adventure pack or a
star-catcher arcade pack. In the static catalog, each asset has one primary
`packId`. Future registry work may add secondary pack membership, but this
first workflow treats `packId` as single-valued to keep integration and search
simple.

## `game-briefs.json`

Purpose: source ideas for games that imply asset demand.

Shape:

```json
{
  "batchId": "batch-001",
  "briefs": [
    {
      "briefId": "brief-001",
      "title": "Moon Garden Rescue",
      "template": "pixi-top-down-adventure-v1",
      "ageBand": "8-10",
      "summary": "A small rescue adventure in a glowing moon garden.",
      "gameplay": {
        "playerGoal": "Find three star seeds and return them to the gardener.",
        "coreLoop": ["explore", "collect", "talk", "unlock"],
        "winCondition": "Return all star seeds to the garden gate.",
        "failCondition": "None; hazards slow or reset the player."
      },
      "world": {
        "setting": "night garden",
        "tone": "gentle, magical, safe",
        "scenes": ["moon garden", "crystal pond"]
      },
      "assetHints": [
        "child explorer",
        "gardener NPC",
        "star seeds",
        "moon flowers"
      ]
    }
  ]
}
```

## `batch.json`

Purpose: batch-level metadata for ownership, lifecycle status, and target
coverage.

Shape:

```json
{
  "batchId": "batch-001",
  "status": "fixture",
  "owner": "asset-factory-planning",
  "parentBatchId": null,
  "startedAt": null,
  "completedAt": null,
  "targetCounts": [
    {
      "styleContract": "pixi-top-down-adventure-v1",
      "role": "player-character",
      "targetCount": 1
    }
  ],
  "notes": ["Fixture batch used to demonstrate handoff files."]
}
```

## `raw-asset-needs.json`

Purpose: direct extraction of asset needs from game briefs. This file should not
over-optimize for reuse. The catalog planner handles dedupe.

Shape:

```json
{
  "batchId": "batch-001",
  "needs": [
    {
      "needId": "need-001",
      "sourceBriefId": "brief-001",
      "label": "Child explorer player",
      "role": "player-character",
      "styleContract": "pixi-top-down-adventure-v1",
      "description": "Friendly child explorer for an 8-direction adventure map.",
      "requiredForGameplay": true,
      "quantity": 1,
      "tags": ["child", "explorer", "adventure", "friendly"]
    }
  ]
}
```

## `catalog-plan.json`

Purpose: deduped warehouse plan that groups raw needs into reusable packs.

Shape:

```json
{
  "batchId": "batch-001",
  "packs": [
    {
      "packId": "moon-garden-adventure-pack",
      "styleContract": "pixi-top-down-adventure-v1",
      "themeTags": ["night", "garden", "magic", "gentle"],
      "plannedAssetIds": ["moon-garden-explorer-01", "star-seed-01"]
    }
  ],
  "dedupeDecisions": [
    {
      "decisionId": "dedupe-001",
      "sourceNeedIds": ["need-003", "need-014"],
      "plannedAssetIds": ["star-seed-01"],
      "reason": "Both needs describe small glowing collectible seeds."
    }
  ],
  "reuseCandidates": [
    {
      "sourceNeedIds": ["need-015"],
      "existingAssetIds": ["message-panel"],
      "decision": "reuse-confirmed",
      "reusedAssetId": "message-panel",
      "reason": "The existing message-panel bundled asset satisfies the prompt-panel need."
    }
  ]
}
```

## `production-manifest.json`

Purpose: source of truth for specialist production agents.

Shape:

```json
{
  "batchId": "batch-001",
  "assets": [
    {
      "assetId": "moon-garden-helper-01",
      "packId": "moon-garden-adventure-pack",
      "role": "npc",
      "styleContract": "pixi-top-down-adventure-v1",
      "sourceNeedIds": ["need-002"],
      "generation": {
        "tool": "codex-image-gen",
        "model": "gpt-image-2",
        "modelVersion": null,
        "credentialSource": "codex-managed",
        "appRuntimeApiKeyUsed": false,
        "manualImageConstructionAllowed": false,
        "promptsUsed": [
          "Original friendly gardener guide NPC, whimsical game sprite, isolated on a simple solid background for non-creative alpha extraction, no text, no logos."
        ],
        "generatedAt": null,
        "generationRequestIds": [],
        "operatorAgent": "character-production"
      },
      "characterIdentityLock": {
        "subjectKind": "human",
        "canonicalReferenceImagePath": "public/game-engine-assets/characters/moon-garden-helper-01/idle/down.png",
        "bodyPlan": "adult human gardener guide with the same proportions in every frame",
        "skinFurOrSurfaceTone": "deep warm-brown skin tone",
        "hairHornsEarsOrHeadFeatures": "gray curly hair tucked under a soft green garden hat",
        "clothingOrCovering": "leaf-green apron over a lavender shirt and brown garden boots",
        "accessories": "small seed pouch at the waist",
        "palette": [
          "leaf green",
          "lavender",
          "gray",
          "brown",
          "deep warm brown"
        ],
        "silhouette": "friendly gardener with soft hat, apron shape, and waist seed pouch",
        "nonHumanFeatures": "not applicable",
        "allowedVariations": [
          "single idle pose",
          "minor hand placement for idle readability"
        ],
        "forbiddenVariations": [
          "skin tone changes",
          "missing hat",
          "missing apron",
          "missing seed pouch",
          "different hairstyle",
          "different body proportions"
        ],
        "tolerances": {
          "maxSilhouetteWidthChangePercent": 12,
          "maxSilhouetteHeightChangePercent": 12,
          "maxAnchorOffsetPixels": 3
        }
      },
      "description": "Kind gardener helper NPC for a moonlit garden scene.",
      "defaultSize": { "width": 44, "height": 52 },
      "defaultAnchor": { "x": 0.5, "y": 1 },
      "animationContract": {
        "kind": "adventure-character",
        "states": ["idle"],
        "directions": ["down"],
        "framesPerAnimation": { "idle": 1 }
      },
      "tags": ["gardener", "helper", "npc", "garden", "friendly"],
      "aliases": ["gardener", "guide", "helper"],
      "safePrompt": "Original friendly gardener guide NPC, whimsical game sprite, isolated on a simple solid background for non-creative alpha extraction, no text, no logos.",
      "output": {
        "directory": "public/game-engine-assets/characters/moon-garden-helper-01",
        "files": ["idle/down.png"]
      },
      "acceptanceCriteria": [
        "Matches pixi-top-down-adventure-v1 style contract",
        "Every required animation frame exists",
        "Transparent background after normalization",
        "No text, logos, signatures, or franchise references"
      ],
      "status": "planned"
    }
  ]
}
```

## `qa-report.json`

Purpose: validation output from QA review.

Shape:

```json
{
  "batchId": "batch-001",
  "reviewedAt": null,
  "notes": ["QA has not run for this starter batch yet."],
  "results": [
    {
      "assetId": "moon-garden-explorer-01",
      "status": "needs-retry",
      "retryWorkItemId": "retry-batch-001-moon-garden-explorer-01-01",
      "retryAttempt": 0,
      "checks": {
        "filesExist": false,
        "dimensionsValid": false,
        "transparencyValid": false,
        "styleValid": false,
        "identityConsistencyValid": false,
        "safetyValid": false,
        "generationProvenanceValid": false,
        "credentialBoundaryValid": false,
        "manifestValid": true,
        "sampleRenderValid": false
      },
      "findings": ["Production files have not been generated yet."],
      "retryInstructions": [
        "Generate all frames named in the animation contract."
      ]
    }
  ]
}
```

When QA has not run yet, `reviewedAt` should be `null` and `results` may be an
empty array. Once QA runs, every production asset should have a result.

For every `needs-retry` result, QA must create or update a matching
`retry-queue.json` item and set `retryWorkItemId` on the QA result. A
`needs-retry` result without a retry queue item is incomplete QA handoff, not a
routed retry.

## `retry-queue.json`

Purpose: durable handoff from QA back to the owning specialist production agent.
This file distinguishes "QA wrote retry instructions" from "retry work has been
queued and assigned."

Shape:

```json
{
  "batchId": "batch-001",
  "updatedAt": "2026-06-03T00:00:00Z",
  "items": [
    {
      "retryWorkItemId": "retry-batch-001-moon-garden-explorer-01-02",
      "assetId": "moon-garden-explorer-01",
      "owningAgent": "character-production",
      "status": "queued",
      "retryAttempt": 2,
      "sourceQaResult": {
        "reviewedAt": "2026-06-03T00:00:00Z",
        "status": "needs-retry",
        "findings": ["Animation direction mappings failed contact-sheet QA."]
      },
      "instructions": [
        "Regenerate separate identity-locked sheets for idle, walk, jump, and crouch.",
        "Preserve the existing character identity lock."
      ],
      "requiredGates": [
        "Every manifest-required file exists.",
        "Every state and direction reads correctly in a 42x42 contact sheet.",
        "The retried asset returns through normalization and QA."
      ],
      "createdAt": "2026-06-03T00:00:00Z",
      "startedAt": null,
      "completedAt": null
    }
  ]
}
```

`retryAttempt` is the next specialist retry attempt to execute. It must be
greater than the attempt count recorded in the source QA result. Queue items
stay open until the owning specialist has produced new model-generated source
art, the normalizer has prepared outputs, and QA has re-reviewed the asset. If
the team chooses not to retry during the current batch, mark the item
`deferred` and keep the asset out of `accepted-catalog-manifest.json`.

## `accepted-catalog-manifest.json`

Purpose: accepted static catalog entries ready for integration.

Shape:

```json
{
  "batchId": "batch-001",
  "acceptedAssets": [
    {
      "assetId": "star-seed-01",
      "packId": "moon-garden-adventure-pack",
      "role": "collectible",
      "styleContract": "pixi-top-down-adventure-v1",
      "src": "/game-engine-assets/items/star-seed-01.png",
      "animations": [],
      "defaultSize": { "width": 28, "height": 28 },
      "defaultAnchor": { "x": 0.5, "y": 0.5 },
      "tags": ["star", "seed", "collectible", "magic"],
      "aliases": ["star seed", "magic seed", "collectible"],
      "generation": {
        "tool": "codex-image-gen",
        "model": "gpt-image-2",
        "modelVersion": "fixture-model-version",
        "credentialSource": "codex-managed",
        "appRuntimeApiKeyUsed": false,
        "manualImageConstructionAllowed": false,
        "promptsUsed": [
          "Small glowing star seed collectible, whimsical game item icon, isolated on a simple solid background for non-creative alpha extraction, no text, no logos."
        ],
        "generatedAt": "2026-06-03T00:00:00Z",
        "generationRequestIds": ["fixture-request-star-seed-01"],
        "operatorAgent": "prop-production"
      },
      "license": {
        "type": "fixture-codex-image-gen-terms",
        "notes": "Fixture only. Real accepted assets must use the approved Codex image generation license type."
      },
      "source": {
        "batchId": "batch-001",
        "sourceNeedIds": ["need-003"],
        "generationTool": "codex-image-gen",
        "generationModel": "gpt-image-2"
      },
      "status": "accepted"
    },
    {
      "assetId": "moon-garden-explorer-01",
      "packId": "moon-garden-adventure-pack",
      "role": "player-character",
      "styleContract": "pixi-top-down-adventure-v1",
      "src": "/game-engine-assets/characters/moon-garden-explorer-01/idle/down.png",
      "animations": [],
      "defaultSize": { "width": 42, "height": 42 },
      "defaultAnchor": { "x": 0.5, "y": 1 },
      "tags": ["child", "explorer", "garden", "friendly", "player"],
      "aliases": ["explorer", "main character", "garden hero"],
      "generation": {
        "tool": "codex-image-gen",
        "model": "gpt-image-2",
        "modelVersion": "fixture-model-version",
        "credentialSource": "codex-managed",
        "appRuntimeApiKeyUsed": false,
        "manualImageConstructionAllowed": false,
        "promptsUsed": [
          "Original friendly child explorer, whimsical game sprite, isolated on a simple solid background for non-creative alpha extraction, no text, no logos."
        ],
        "generatedAt": "2026-06-03T00:00:00Z",
        "generationRequestIds": ["fixture-request-moon-garden-explorer-01"],
        "operatorAgent": "character-production"
      },
      "characterIdentityLock": {
        "subjectKind": "human",
        "canonicalReferenceImagePath": "public/game-engine-assets/characters/moon-garden-explorer-01/idle/down.png",
        "bodyPlan": "child-sized human explorer with the same proportions in every frame",
        "skinFurOrSurfaceTone": "warm medium-brown skin tone",
        "hairHornsEarsOrHeadFeatures": "short dark curly hair under the same small teal explorer cap",
        "clothingOrCovering": "teal jacket, yellow scarf, dark pants, and brown boots",
        "accessories": "small round backpack and yellow scarf always present",
        "palette": ["teal", "yellow", "dark brown", "warm medium brown"],
        "silhouette": "small explorer with cap brim, scarf, backpack, and sturdy boots",
        "nonHumanFeatures": "not applicable",
        "allowedVariations": [
          "pose",
          "facing direction",
          "walk-cycle limb motion",
          "jump pose",
          "crouch pose"
        ],
        "forbiddenVariations": [
          "skin tone changes",
          "outfit changes",
          "missing backpack",
          "missing scarf",
          "different hairstyle",
          "different body proportions"
        ],
        "tolerances": {
          "maxSilhouetteWidthChangePercent": 12,
          "maxSilhouetteHeightChangePercent": 12,
          "maxAnchorOffsetPixels": 3
        }
      },
      "license": {
        "type": "fixture-codex-image-gen-terms",
        "notes": "Fixture only. Real accepted assets must use the approved Codex image generation license type."
      },
      "source": {
        "batchId": "batch-001",
        "sourceNeedIds": ["need-001"],
        "generationTool": "codex-image-gen",
        "generationModel": "gpt-image-2"
      },
      "status": "accepted"
    }
  ]
}
```

## Database Registry Compatibility

These static fields should map cleanly to a future `game_assets` or
`asset_catalog_entries` table:

- `assetId` -> stable external ID
- `packId` -> collection or pack foreign key
- `role` -> indexed usage category
- `styleContract` -> engine/style compatibility key
- `src` -> storage object path or public URL
- `animations` -> JSON metadata
- `defaultSize` -> JSON metadata or width/height columns
- `defaultAnchor` -> JSON metadata
- `tags` and `aliases` -> search metadata
- `license` -> provenance and reuse constraints
- `generation` -> required tool, model, credential boundary, and
  manual-construction prohibition
- `characterIdentityLock` -> invariant character traits for frame consistency
- `status` -> review lifecycle state
- `source` -> audit/provenance metadata

## `warehouse-gaps.json`

Purpose: report catalog coverage gaps after integration so the next batch can
target missing role, theme, and style combinations.

Shape:

```json
{
  "batchId": "batch-001",
  "generatedAfterBatchId": "batch-001",
  "coverageTargets": [
    {
      "styleContract": "pixi-top-down-adventure-v1",
      "role": "player-character",
      "themeTags": ["forest", "space", "ocean", "city"],
      "targetCount": 6,
      "currentCount": 2,
      "gapCount": 4
    }
  ],
  "recommendedNextBriefs": [
    {
      "styleContract": "pixi-overhead-arcade-v1",
      "reason": "Need more center-anchored player objects for catch/avoid starters."
    }
  ]
}
```

## `runtime-coverage-gaps.json`

Purpose: report how the checked-in runtime selector and starter builder cover
the repository's curated `supported_now` fixtures. Regenerate it with
`node scripts/asset-factory/report-runtime-coverage.mjs`; use `--check` in
verification to reject a stale report.

The report is privacy bounded. It may contain fixture IDs, age bands, template
IDs, style contracts, catalog roles, sanitized pack-derived theme tags,
selected pack IDs, fallback status, and recommended future pack targets. It
must not contain raw prompts, model response text, user or child names, project
IDs, account/profile IDs, or session IDs.

Shape:

```json
{
  "schemaVersion": 1,
  "sourceFixtureSet": "curated-supported-starter-fixtures",
  "sourceCatalog": "factory-runtime-catalog",
  "fixtures": [
    {
      "fixtureId": "age-8-10-018",
      "ageBand": "8-10",
      "templateId": "pixi-catch-avoid-arcade",
      "styleContract": "pixi-overhead-arcade-v1",
      "evaluatedRoles": ["arcade-player-object", "collectible", "hazard"],
      "coveredRoles": ["arcade-player-object", "collectible", "hazard"],
      "sanitizedThemeTags": ["catcher", "star"],
      "selectedPackIds": ["star-catcher-arcade-pack"],
      "fallbackUsed": false,
      "fallbackRoles": [],
      "recommendedFuturePackTarget": null
    }
  ],
  "summary": {
    "evaluatedFixtureCount": 1,
    "fullCoverageCount": 1,
    "fallbackFixtureCount": 0
  }
}
```
