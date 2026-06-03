# Codex Image Generation License Terms

Status: Pending public/commercial approval.

This file records the rights decision for assets generated through the Codex
image generation tool with GPT Image models.

Current planning decision: generated assets may be used for internal prototype,
planning, fixture, and non-commercial demo games after they pass the asset
factory QA workflow and carry complete generation metadata. This does not settle
public launch, redistribution, or commercial-use rights.

Before the app goes live publicly or commercially, this file must be updated
with the approved usage terms for the actual tool and model family used. Until
that approval is recorded, public or commercial shipment of generated shared
warehouse assets remains blocked.

Current required generation metadata:

- `generation.tool`: `codex-image-gen`
- `generation.model`: latest Codex-supported GPT Image model used for the
  asset; current target as of 2026-06-03 is `gpt-image-2`
- `generation.modelVersion`: actual model version or snapshot when available
- `generation.credentialSource`: `codex-managed`
- `generation.appRuntimeApiKeyUsed`: `false`
- `generation.generationRequestIds`: request IDs or tool-call IDs for the
  generation attempts
- `generation.generatedAt`: generation timestamp
- `generation.operatorAgent`: specialist agent that produced the asset

Record at minimum:

- approved tool name, model name, and model version policy
- confirmation that factory generation uses Codex-managed access rather than
  the app's local `OPENAI_API_KEY`
- commercial-use permission
- attribution requirements
- redistribution permission for bundled game assets
- restrictions on training, retention, or reuse
- review owner and approval date

Fixture data in `batches/batch-001` may use `fixture-codex-image-gen-terms`
only as an example. Internal prototype assets may use
`pending-codex-image-gen-internal-prototype` until this file records the final
approved public/commercial license type. Public or commercial assets must use
the final approved license type recorded here.
