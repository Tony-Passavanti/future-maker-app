# Planning Status Index

Read this file before selecting an ExecPlan from `docs/Planning/`. A plan is
executable only when this index identifies it as active and the plan itself
satisfies the readiness rules in `AGENTS.md` and `docs/development/PLANS.md`.
Unchecked boxes in an archived or deferred plan are not authorization to resume
that work.

## Active

- `ARCADE_HAZARD_VARIETY_PHASE_1_5_EXEC_PLAN.md` — Phase 1 S5 is manually
  accepted and Tony has authorized autonomous H0 and H1-H14 implementation, including
  the independent H3A-H3C, H4A-H4G, and H5A-H5B slices, on
  `feat/ai-first-semantic-starters`. This active listing has one pre-execution
  guard: H0 must not begin until planning PR #261 has reviewer completion on
  its latest head and is squash-merged into that integration branch. Stop after
  H14 for the plan's manual gate.

## Gated

- `AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_2_EXEC_PLAN.md` — do not begin S6
  until Tony explicitly accepts the completed Phase 1.5 hazard-variety manual
  test.

## Deferred and not currently authorized

- `ASYNC_GENERATION_JOBS_EXEC_PLAN.md`
- `AUDIO_FOUNDATION_EXEC_PLAN.md`
- `LAYERED_AI_SAFETY_EXEC_PLAN.md`

These plans describe possible future initiatives. Refresh their assumptions
against current code and obtain explicit prioritization before implementation.

## Completed or status-reconciliation plans still at the planning root

- `AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_1_EXEC_PLAN.md` — S1-S5 and the
  manual product gate are complete; retained as the direct predecessor to the
  gated Phase 1.5 plan.
- `CHAT_ONLY_EDITOR_POLISH_EXEC_PLAN.md` — completed historical initiative.
- `PIXI_FULL_ASSET_RENDERING_EXEC_PLAN.md` — completed historical initiative.
- `CLEANUP_V1_EXEC_PLAN.md` — stale final-PR status; reconcile it with current
  GitHub and `main` before deciding whether any work remains. Do not resume it
  from unchecked boxes alone.

These files remain at the root because this archive change is limited to the
starter-creation lineage. A later housekeeping change may archive other
completed initiatives after verifying their final repository state.

## Archived starter-creation history

The following files live under `archive/starter-creation/` and must not be
executed. They preserve decisions, failures, measurements, and PR history that
may help an active plan:

- `LLM_INTERPRETED_CREATION_EXEC_PLAN.md` — completed historical architecture;
  its deterministic-first direction is superseded.
- `STARTER_PROMPT_ROUTING_EXEC_PLAN.md` — completed routing follow-up;
  superseded for future free-form interpretation.
- `STARTER_PLANNER_RELIABILITY_EXEC_PLAN.md` — completed reliability work;
  superseded for future free-form interpretation.
- `STARTER_SAFE_MISS_CLASSIFIER_FOLLOWUP_EXEC_PLAN.md` — completed diagnostic
  follow-up; superseded for future free-form interpretation.
- `SEMANTIC_ASSET_CACHE_EXEC_PLAN.md` — superseded before implementation; its
  Chatty offer and pgvector-first scope is not the active design.
- `SHARED_ASSET_AI_INTEGRATION_EXEC_PLAN.md` — completed baseline merged through
  PR #254; its shipped outputs are inputs to the active Phase 1 plan.

When moving a plan into an archive, add a prominent status banner inside the
file, update this index, and update all repository references to its archived
path. Never delete historical plans merely to make the active directory look
clean.
