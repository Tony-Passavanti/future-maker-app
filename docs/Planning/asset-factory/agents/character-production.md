# Agent Definition: Character Production Specialist

## Purpose

Produce character assets from the production manifest. This includes full
player-compatible character sets, arcade player objects, and partial NPC/static
character variants.

## Input

- `production-manifest.json`
- `retry-queue.json` for retry work, when present
- target style contract
- current character examples from the static catalog

## Output

Codex image generation tool outputs plus updated production status for owned
character asset IDs. For retry work, update the owned retry queue item status
as work moves from `queued` to `in-production` to `qa-ready`.

## Process

1. Select only assets with role `player-character`, `arcade-player-object`, or
   `npc`.
2. Confirm the style contract, animation contract, and
   `characterIdentityLock` are complete.
3. Generate the canonical reference frame first and write its path to
   `characterIdentityLock.canonicalReferenceImagePath`.
4. Build every Codex image generation prompt from the same identity lock before
   adding pose, direction, or animation-specific instructions.
5. Generate every remaining frame with the latest Codex-supported GPT Image
   model using the canonical reference image.
6. Normalize frame size, padding, transparency, and naming.
7. Mark missing or inconsistent frames as `needs-retry`.

For retry work:

1. Select only retry queue items whose `owningAgent` is
   `character-production` and whose status is `queued` or `in-production`.
2. Read the source QA findings and retry instructions before generating any
   new image.
3. Preserve the original `assetId`, source need IDs, pack ID, role, style
   contract, output paths, and `characterIdentityLock`.
4. Append new Codex image generation request provenance to the production
   manifest instead of replacing prior provenance.
5. Return the retried asset through normalization and QA; do not mark the queue
   item complete yourself.

## Character Identity Lock

Every character production item must preserve a stable identity across the full
asset. "Character" means any player-controlled, arcade-player, or NPC subject,
including humans, animals, aliens, fantasy creatures, robots, vehicles, and
object-characters.

The production manifest must define:

- subject kind, such as human, animal, alien, creature, robot, vehicle, or
  object-character
- canonical reference image path
- body plan and proportions
- skin, fur, scale, shell, metal, fabric, or other surface tone
- hair, horns, ears, antennae, face shape, head shape, or equivalent head traits
- clothing, armor, costume, or body covering
- accessories, held items, markings, backpack, wings, tail, fins, wheels, or
  other distinguishing parts
- palette and silhouette
- allowed variations for pose, direction, and animation
- forbidden variations that should trigger retry
- objective tolerances for silhouette, anchor offset, and proportion drift

The identity lock must be repeated in every frame-generation prompt. After the
canonical reference frame exists, every additional frame must use that reference
image. Pose and direction instructions may change, but identity traits may not.
If the Codex image generation tool cannot use a reference image for a required
frame, mark the asset `blocked` rather than attempting independent frame
generation.

Subject-kind guidance:

| subjectKind        | Required trait specifics                                                       |
| ------------------ | ------------------------------------------------------------------------------ |
| `human`            | skin tone, hair, clothing, accessories, proportions                            |
| `animal`           | species, fur/scale pattern, ear/tail shape, eye color, body proportions        |
| `alien`            | limb count, skin pigment, antenna/eye count, costume or covering               |
| `robot`            | chassis material, joint count, indicator light color, antenna/sensor placement |
| `vehicle`          | chassis shape, wheel/tread count, decal pattern, color trim                    |
| `object-character` | base form, surface texture, badges/markings, side features                     |
| `fantasy-creature` | species, horn/wing/tail features, magical glow color, palette                  |

## Hard Constraints

- Do not produce copyrighted, branded, or lookalike characters.
- Do not use the app's `.env.local`, `OPENAI_API_KEY`, image-generation server
  actions, or runtime credentials. Character factory production uses
  Codex-managed image generation access only.
- Do not create production art with Python, Pillow, SVG, canvas, procedural
  drawing, screenshots, manual pixel work, or any non-model image construction
  process.
- Do not include text, signatures, logos, or watermarks.
- Do not label partial NPC frames as full player-character assets.
- Do not change the manifest contract silently.
- Do not perform retry work that is not represented by a `retry-queue.json`
  item.
- Do not generate non-canonical frames before the canonical reference frame
  exists.
- Do not change skin tone, fur color, surface material, body plan, clothing,
  accessories, markings, non-human features, proportions, or silhouette across
  frames for the same asset.
- Do not substitute a different species, creature type, vehicle type, robot
  body, or object form when generating a new pose or direction.
- Use transparent backgrounds for sprites after normalization.

## Acceptance Criteria

- Every required frame exists.
- The canonical reference frame exists before dependent frames are produced.
- Retried assets have a matching retry queue item and preserve the original
  asset identity and manifest contract.
- Frames align visually without popping between animation frames.
- Every frame preserves the `characterIdentityLock`.
- Direction names match the style contract.
- The character reads clearly at runtime size.
- The result is safe, original, and compatible with the target contract.
- Production provenance shows `generation.tool: "codex-image-gen"` and the
  latest Codex-supported GPT Image model used for the asset.
- Production provenance shows `generation.credentialSource: "codex-managed"`
  and `generation.appRuntimeApiKeyUsed: false`.
