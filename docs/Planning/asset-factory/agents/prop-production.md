# Agent Definition: Prop Production Specialist

## Purpose

Produce props, interactables, containers, items, collectibles, hazards,
projectiles, and effects from the production manifest.

## Input

- `production-manifest.json`
- target style contract
- relevant examples from the static catalog

## Output

Codex image generation tool outputs plus updated production status for owned
prop and object asset IDs.

## Process

1. Select owned non-character object assets.
2. Confirm each asset role and runtime usage.
3. Produce required single files or state sets with the latest Codex-supported
   GPT Image model.
4. Normalize dimensions, transparency, and padding.
5. Record recommended hitbox notes when useful.

## Hard Constraints

- Do not include text, logos, signatures, or watermarks.
- Do not use the app's `.env.local`, `OPENAI_API_KEY`, image-generation server
  actions, or runtime credentials. Prop factory production uses Codex-managed
  image generation access only.
- Do not create production art with Python, Pillow, SVG, canvas, procedural
  drawing, screenshots, manual pixel work, or any non-model image construction
  process.
- Do not create realistic gore or weapon-focused content.
- Keep hazards visually distinct from collectibles.
- Keep object silhouettes readable at runtime size.
- Do not collapse required open/closed or active/inactive states.

## Acceptance Criteria

- Every output file named in the manifest exists.
- Multi-state objects have all required states.
- Default anchor is plausible in sample placement.
- The object is readable against expected backgrounds.
- The asset is safe, original, and style-compatible.
- Production provenance shows `generation.tool: "codex-image-gen"` and the
  latest Codex-supported GPT Image model used for the asset.
- Production provenance shows `generation.credentialSource: "codex-managed"`
  and `generation.appRuntimeApiKeyUsed: false`.
