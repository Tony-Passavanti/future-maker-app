# New Engine Planning Roadmap

This document keeps the current documentation work aligned with the larger Future Maker Studio goal: replacing the current Platformer-specific editor with a new generation game-building engine while preserving the working product until the replacement is ready.

It is a planning-control document, not an architecture spec.

## 1. Source Context

The initial repository analysis prompt established the first phase of work:

- Inspect the current repository thoroughly.
- Create a factual current-state inventory.
- Do not modify app behavior.
- Do not refactor code.
- Do not create the future architecture yet.
- Do not implement new features.
- Identify follow-up documents needed before future engine work.

The same prompt named the long-term direction:

- A unified game intermediate representation.
- A 2D-first runtime implementation.
- An eventual 3D runtime.
- A newer editor/runtime that will replace the current Platformer editor when ready.

The current Platformer editor must continue to work until the replacement is ready.

## 2. Ultimate Goal

Build a replacement game editor and runtime that can support richer game creation than the current Platformer-specific editor, while keeping the existing app stable during the transition.

The replacement system should eventually support:

- A canonical game intermediate representation.
- A 2D-first runtime that can execute games built by the new editor.
- A future path to 3D runtime support.
- AI-assisted game creation that edits structured game data rather than arbitrary app code.
- Asset generation, approval, storage, and reuse.
- Parent/child ownership, consent, pseudonymization, and safety logging already present in the app.

## 3. Current Working Principle

Current-state documents describe what exists.

Planning documents record decisions, gaps, and proposed future direction.

Implementation starts only after the required planning gates in this document are complete.

## 4. Completed Documentation Steps

| Step | Status | Document | Notes |
| ---- | ------ | -------- | ----- |
| Repository inventory | Complete | `docs/current-state/REPO_INVENTORY.md` | Created from the initial prompt. Inventories app structure, framework, auth, editor, runtime, data model, AI, assets, tests, deployment, environment variables, boundaries, reuse candidates, replacement candidates, and open questions. |
| Current game editor and runtime inventory | Complete | `docs/current-state/CURRENT_GAME_EDITOR.md` | Documents the current Platformer editor, runtime, save paths, Chatty integration, image preview flow, and limitations. |
| Current data model inventory | Complete | `docs/current-state/CURRENT_DATA_MODEL.md` | Documents current Supabase tables, migrations, RLS posture, persistence flows, storage buckets, and current gaps. Future decisions were removed from this file so it remains factual. |
| Future data model decisions | Complete | `docs/Planning/DATA_MODEL_DECISIONS.md` | Records the hybrid approach: keep `projects` as the root, keep `projects.game_state` as temporary Platformer state, and use new versioned tables for future game documents. |
| Founder brief Markdown replacement | Complete outside this roadmap | `docs/Planning/future-maker-studio-founder-messaging.md` | User confirmed this untracked Markdown file replaces the deleted founder brief PDF. This is strategic context, not current technical truth. |
| Pixi JSON customization execution guide | Complete | `docs/Planning/PIXI_JSON_GAME_CUSTOMIZATION_EXECUTION_GUIDE.md` | Concrete Pixi-backed top-down execution plan based on the local Pixi starter, including branch flow, PR gates, review loop, milestone gates, and ordered slices. |
| Pixi JSON document contract | Complete | `docs/Planning/PIXI_JSON_GAME_DOCUMENT_CONTRACT.md` | Defines the first concrete JSON document, runtime state, asset references, validation rules, and domain operations that Chatty may use instead of editing game code. |

## 5. Remaining Documentation Steps

These should be completed before replacement-engine implementation begins.

| Priority | Step | Target document | Purpose |
| -------- | ---- | --------------- | ------- |
| 1 | Current AI and safety inventory | `docs/current-state/CURRENT_AI_AND_SAFETY.md` | Document Chatty, Anthropic/OpenAI usage, prompt filtering, consent gates, image generation, logging, encryption, and safety gaps. |
| 2 | Current test coverage inventory | `docs/current-state/CURRENT_TEST_COVERAGE.md` | Map existing unit, integration, and E2E coverage to current product behaviors. Identify coverage gaps that matter before replacement work. |
| 3 | Engine gap analysis | `docs/Planning/ENGINE_GAP_ANALYSIS.md` | Compare current Platformer-specific implementation to the target replacement engine. Keep this as analysis, not implementation. |
| 4 | Game intermediate representation requirements | `docs/Planning/GAME_INTERMEDIATE_REPRESENTATION_REQUIREMENTS.md` | Define what the canonical game document must express for the first replacement milestone. Avoid over-designing for 3D before the 2D path is clear. |
| 5 | Runtime architecture plan | `docs/Planning/RUNTIME_ARCHITECTURE_PLAN.md` | Decide the first 2D runtime architecture, its boundaries, supported mechanics, rendering model, asset loading model, and test strategy. |
| 6 | Editor architecture plan | `docs/Planning/EDITOR_ARCHITECTURE_PLAN.md` | Decide how the replacement editor manipulates game data, where AI fits, where manual editing fits, and how preview/play mode connects to runtime state. |
| 7 | Asset model plan | `docs/Planning/ASSET_MODEL_PLAN.md` | Decide generated/uploaded/curated asset tracking, storage rules, approval flow, ownership, and how assets are referenced by game documents. |
| 8 | Migration and coexistence plan | `docs/Planning/MIGRATION_AND_COEXISTENCE_PLAN.md` | Define how the current Platformer editor and new editor coexist, how old `projects.game_state` rows are handled, and when cutover happens. |
| 9 | Implementation slice plan | `docs/Planning/NEW_ENGINE_IMPLEMENTATION_SLICES.md` | Break the replacement work into repo-compliant slices with behavior, zone, test level, first failing test, and verification expectations. |
| 10 | CI and deployment readiness plan | `docs/Planning/CI_AND_DEPLOYMENT_READINESS.md` | Decide the minimum CI/deploy checks required before implementation PRs begin or merge. Current repository has no `.github/workflows` directory. |

## 6. Decisions Already Made

- The current Platformer editor remains in place until the replacement is ready.
- The replacement editor should not be forced into the current `projects.game_state` shape.
- `projects` remains the stable project root table.
- Future game state should use a hybrid model: versioned JSON game documents plus relational metadata/projections.
- Current-state docs should remain factual and should not carry future architecture decisions.
- The abbreviation for game intermediate representation should not be used in future writing.

See `docs/Planning/DATA_MODEL_DECISIONS.md` for the data-model-specific decisions.

## 7. Open Questions To Resolve

These questions should be answered in the planning docs before implementation starts:

- What is the minimum game intermediate representation needed for the first replacement milestone?
- Which current Platformer concepts should map into the replacement model, and which should be left behind as legacy MVP behavior?
- What exact relational tables support future game documents, versions, assets, and projections?
- Should every save create a durable version, or should autosaves/drafts be coalesced?
- How will the current Platformer editor coexist with the replacement editor during development?
- What is the cutover trigger from current editor to replacement editor?
- What current tests must remain green throughout replacement work?
- What new tests define the first replacement runtime/editor behavior?
- What CI checks must exist before implementation PRs start or before they are merged?
- What user-facing behavior must remain unchanged until the replacement is ready?

## 8. Required Gates Before Implementation Starts

Replacement-engine implementation should not start until all of these are complete:

- Current-state baseline accepted: `REPO_INVENTORY.md`, `CURRENT_GAME_EDITOR.md`, and `CURRENT_DATA_MODEL.md` reviewed for enough accuracy to serve as source material.
- Current AI/safety inventory complete enough to avoid breaking Chatty, consent gates, event logging, image approval, and encrypted safety logging.
- Current test coverage inventory complete enough to know which tests protect existing behavior.
- Engine gap analysis completed and reviewed.
- Game intermediate representation requirements completed and reviewed.
- Runtime architecture plan completed and reviewed.
- Editor architecture plan completed and reviewed.
- Data model decisions resolved enough to write the first migration slice without guessing.
- Asset model plan completed if the first replacement milestone touches generated, uploaded, curated, or bundled assets.
- Migration and coexistence plan completed so the current Platformer editor remains usable during replacement work.
- Implementation slice plan completed with repo-compliant test strategy for the first slice.
- CI/deployment readiness decision made, including whether GitHub Actions must be added before the first implementation PR or before the first implementation merge.

## 9. Implementation Start Criteria

The first implementation slice may start only when it has:

- A named behavior.
- A declared TDD zone.
- A test level.
- A first failing test path and test name.
- A clear reason the test fails before implementation.
- A small file set.
- Explicit out-of-scope items.
- A rollback/coexistence note if it touches current editor/runtime/data paths.
- A verification plan that includes current regression coverage.

This follows `CLAUDE.md`, `docs/development/tdd-rules.md`, and `docs/development/workflow.md`.

## 10. Recommended Next Step

Create `docs/current-state/CURRENT_AI_AND_SAFETY.md`.

Reason:

- The current replacement plan depends on preserving Chatty, consent gates, safety filtering, encrypted safety logging, image generation, and event logging.
- Those systems cross editor, data model, storage, AI provider, and compliance boundaries.
- They should be inventoried before designing the new editor and runtime around them.
