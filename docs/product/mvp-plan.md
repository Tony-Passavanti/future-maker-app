# FMS MVP Plan — May 3, 2026 Demo

Locked scope for the May 3 pitch demo. Anything not on this page is Phase 2.

## Product in one sentence

A kid (8–13) picks a **Platformer** template, uses an AI chat ("Chatty") to customize it in natural language, sees changes live, and plays their game.

## In scope

### Core experience

- **Parent onboarding** — email/password signup, create one child profile, grant consent scopes.
- **Kid landing** — "My Games" list, **New Game** button.
- **Template picker** — single template: **Platformer**.
- **Editor** — split screen:
  - Live game preview (60%) — playable on load with default config.
  - Chatty chat panel (40%).
- **Chatty edits (structured)** — AI translates kid prompts into edits to a fixed JSON schema:
  - Character config (sprite, speed, jump height, name)
  - Level layout (platforms, hazards, collectibles from a fixed library)
  - Colors / background
  - Sound bindings to pickup/hurt/win events
- **Image generation (with approve/retry gate)** — kid can ask Chatty for a custom sprite or background.
  1. OpenAI GPT Image generates the image.
  2. Image shown to the kid in a preview dialog: **Use it** / **Try again** / **Cancel**.
  3. Only on **Use it** does the image get uploaded to storage and applied to the game config.
  4. Rejected images are discarded (not stored, not applied).
- **Save + Play** — save game state, play full screen.

### Data / safety foundation (already built)

- Pseudonymization via JWT hook.
- COPPA-gated text logging (gated by `ai_logging` consent).
- Append-only `events` + detail tables.
- Encrypted `safety_events.trigger_content_encrypted` — encryption lib lands with Chatty's safety-event path (Day 7), not Day 1. No caller until then.
- `logEvent` helper sliced C1 (basic insert, Day 1) → C2 (consent filter, Day 4) → C3 (detail tables, Day 7). See `Todo.md` §2.

## Out of scope for May 3 (Phase 2)

- **Freeform AI-generated HTML5/JS engine** (iframe sandbox path).
- **Top-down template.**
- **Parent dashboard** (insights, data export).
- **Child profile CRUD UI** (one profile per parent, created at onboarding).
- **Shareable game links.**
- **Multi-level authoring UI** (templates ship with 3 fixed levels).
- **Real-world moderation pipeline** beyond basic prompt filtering.

## Image generation UX — detail

Kid types: *"Make the character a dragon with purple wings"*

1. Chatty replies: *"Let me draw that…"* — loading state.
2. Dialog opens with the generated image, two buttons: **Use this** and **Try again**, plus **Cancel**.
3. **Try again** → re-prompts with same request, shows new image. No limit for demo (rate-limit in Phase 2).
4. **Use this** → upload to Supabase Storage, update character sprite config, preview refreshes.
5. **Cancel** → discard, no change.

Logging: generation attempts logged as `ai_interactions` events. Accepted/rejected state captured. Rejected image bytes are **not** retained.

Credential boundary: this app runtime image-generation path is for
user-requested images and may use the app's configured OpenAI API key. The
asset factory is separate warehouse production run through Codex-managed image
generation access and must not use the app's local API key.

## Pre-launch rights/licensing gate

Internal prototypes, planning fixtures, and non-commercial demos may use
generated assets after they pass the relevant QA gate. Before the app goes live
publicly or commercially, generated game assets need a final rights/licensing
review covering the tool, model, commercial use, redistribution, attribution,
and retention/reuse terms. The asset-factory record for that decision lives in
`docs/Planning/asset-factory/imagine-gen-license.md`.

## Brand pillars covered

- **AI literacy** — prompt → iterate → refine is the core loop.
- **Imagination** — kid directs every creative choice.
- **Agency** — every prompt visibly changes their game.
- **Real-world readiness** — mirrors how pro AI tools (Cursor, v0) work: AI edits within a defined system.

## Timeline (11 days, Apr 22 → May 3)

Daily deliverables TBD in Todo.md § "May 3 sprint."

## Non-negotiables

- Template-only. No freeform code gen.
- Image approve/retry gate is part of MVP, not polish.
- Demo must work on stage — prefer shipping less over shipping flaky.
