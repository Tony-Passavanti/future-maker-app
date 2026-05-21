# Codex Execution Plans (ExecPlans):

This document describes the requirements for an execution plan ("ExecPlan"), a design document that a coding agent can follow to deliver a working feature or system change. Treat the reader as a complete beginner to this repository: they have only the current working tree and the single ExecPlan file you provide. There is no memory of prior plans and no external context.

## FMS usage

In Future Maker Studio, use an ExecPlan for multi-slice, complex, risky, ambiguous, or autonomous initiatives. Do not require a full ExecPlan for every narrow single-slice change. For routine one-PR work, use the concise slice plan required by `AGENTS.md`.

For multi-slice work, the ExecPlan is the higher-level living document that explains the user goal, context, slice sequence, validation strategy, decisions, discoveries, and recovery notes. Each slice inside that initiative still needs its own `AGENTS.md` TDD plan before code is written, including behavior, zone, test level, first failing test, why it fails now, out of scope, and likely files.

For multi-agent work, the ExecPlan must also include a `Parallelization Plan`.
That section is the coordination source for which slices may run at the same
time, which slices must run in order, which files each slice owns, which files
are locked to one serialized slice, and which Git base branch all slice
branches target. Parallel implementation work must use separate Git worktrees as
described in `docs/development/workflow.md`.

An accepted ExecPlan is autonomous by default once it is ready. Ready means it
names the target base branch and merge policy, defines the first slice or
milestone, names the validation commands, records any dependency decisions
needed to start, and has no unresolved product, safety, privacy, or architecture
decisions blocking implementation. For parallel execution, ready also means the
plan identifies the parallel-eligible slices, their dependencies, their file
ownership, and any shared-risk files that must be serialized. If those
conditions are true, the agent should execute the next slice, or the next set of
currently eligible parallel slices, without asking for routine confirmation. If
any condition is missing, the agent should ask only for the missing decision and
then continue once it is resolved.

For a multi-slice initiative that uses a named integration branch, the ExecPlan
must also state the final integration step: after all slice PRs merge into the
integration branch, open a PR from that integration branch to `main`, complete
the required checks and GitHub PR reviewer cycle on that final PR, resolve or
respond to findings, and leave the PR unmerged for Tony's final review. Agents
must not merge that final PR into `main` unless Tony explicitly approves the
merge.

When this document says to commit frequently, apply that within the repository workflow in `docs/development/workflow.md`: keep commits coherent, preserve one slice per PR, run the required local review and verification before committing non-documentation changes, and use the GitHub PR reviewer loop before merging.

## How to use ExecPlans and PLANS.md

When authoring an executable specification (ExecPlan), follow PLANS.md _to the letter_. If it is not in your context, refresh your memory by reading the entire PLANS.md file. Be thorough in reading (and re-reading) source material to produce an accurate specification. When creating a spec, start from the skeleton and flesh it out as you do your research.

When implementing an executable specification (ExecPlan), do not prompt the user for "next steps"; simply proceed to the next milestone. Keep all sections up to date, add or split entries in the list at every stopping point to affirmatively state the progress made and next steps. Resolve ambiguities autonomously, and commit frequently.

When discussing an executable specification (ExecPlan), record decisions in a log in the spec for posterity; it should be unambiguously clear why any change to the specification was made. ExecPlans are living documents, and it should always be possible to restart from _only_ the ExecPlan and no other work.

When researching a design with challenging requirements or significant unknowns, use milestones to implement proof of concepts, "toy implementations", etc., that allow validating whether the user's proposal is feasible. Read the source code of libraries by finding or acquiring them, research deeply, and include prototypes to guide a fuller implementation.

## Requirements

NON-NEGOTIABLE REQUIREMENTS:

- Every ExecPlan must be fully self-contained. Self-contained means that in its current form it contains all knowledge and instructions needed for a novice to succeed.
- Every ExecPlan is a living document. Contributors are required to revise it as progress is made, as discoveries occur, and as design decisions are finalized. Each revision must remain fully self-contained.
- Every ExecPlan must enable a complete novice to implement the feature end-to-end without prior knowledge of this repo.
- Every ExecPlan must produce a demonstrably working behavior, not merely code changes to "meet a definition".
- Every ExecPlan must define every term of art in plain language or do not use it.

Purpose and intent come first. Begin by explaining, in a few sentences, why the work matters from a user's perspective: what someone can do after this change that they could not do before, and how to see it working. Then guide the reader through the exact steps to achieve that outcome, including what to edit, what to run, and what they should observe.

The agent executing your plan can list files, read files, search, run the project, and run tests. It does not know any prior context and cannot infer what you meant from earlier milestones. Repeat any assumption you rely on. Do not point to external blogs or docs; if knowledge is required, embed it in the plan itself in your own words. If an ExecPlan builds upon a prior ExecPlan and that file is checked in, incorporate it by reference. If it is not, you must include all relevant context from that plan.

## Formatting

Format and envelope are simple and strict. Each ExecPlan must be one single fenced code block labeled as `md` that begins and ends with triple backticks. Do not nest additional triple-backtick code fences inside; when you need to show commands, transcripts, diffs, or code, present them as indented blocks within that single fence. Use indentation for clarity rather than code fences inside an ExecPlan to avoid prematurely closing the ExecPlan's code fence. Use two newlines after every heading, use # and ## and so on, and correct syntax for ordered and unordered lists.

When writing an ExecPlan to a Markdown (.md) file where the content of the file _is only_ the single ExecPlan, you should omit the triple backticks.

Write in plain prose. Prefer sentences over lists. Avoid checklists, tables, and long enumerations unless brevity would obscure meaning. Checklists are permitted only in the `Progress` section, where they are mandatory. Narrative sections must remain prose-first.

## Guidelines

Self-containment and plain language are paramount. If you introduce a phrase that is not ordinary English ("daemon", "middleware", "RPC gateway", "filter graph"), define it immediately and remind the reader how it manifests in this repository (for example, by naming the files or commands where it appears). Do not say "as defined previously" or "according to the architecture doc." Include the needed explanation here, even if you repeat yourself.

Avoid common failure modes. Do not rely on undefined jargon. Do not describe "the letter of a feature" so narrowly that the resulting code compiles but does nothing meaningful. Do not outsource key decisions to the reader. When ambiguity exists, resolve it in the plan itself and explain why you chose that path. Err on the side of over-explaining user-visible effects and under-specifying incidental implementation details.

Anchor the plan with observable outcomes. State what the user can do after implementation, the commands to run, and the outputs they should see. Acceptance should be phrased as behavior a human can verify ("after starting the server, navigating to [http://localhost:8080/health](http://localhost:8080/health) returns HTTP 200 with body OK") rather than internal attributes ("added a HealthCheck struct"). If a change is internal, explain how its impact can still be demonstrated (for example, by running tests that fail before and pass after, and by showing a scenario that uses the new behavior).

Specify repository context explicitly. Name files with full repository-relative paths, name functions and modules precisely, and describe where new files should be created. If touching multiple areas, include a short orientation paragraph that explains how those parts fit together so a novice can navigate confidently. When running commands, show the working directory and exact command line. When outcomes depend on environment, state the assumptions and provide alternatives when reasonable.

Be idempotent and safe. Write the steps so they can be run multiple times without causing damage or drift. If a step can fail halfway, include how to retry or adapt. If a migration or destructive operation is necessary, spell out backups or safe fallbacks. Prefer additive, testable changes that can be validated as you go.

Validation is not optional. Include instructions to run tests, to start the system if applicable, and to observe it doing something useful. Describe comprehensive testing for any new features or capabilities. Include expected outputs and error messages so a novice can tell success from failure. Where possible, show how to prove that the change is effective beyond compilation (for example, through a small end-to-end scenario, a CLI invocation, or an HTTP request/response transcript). State the exact test commands appropriate to the project’s toolchain and how to interpret their results.

Capture evidence. When your steps produce terminal output, short diffs, or logs, include them inside the single fenced block as indented examples. Keep them concise and focused on what proves success. If you need to include a patch, prefer file-scoped diffs or small excerpts that a reader can recreate by following your instructions rather than pasting large blobs.

## Milestones

Milestones are narrative, not bureaucracy. If you break the work into milestones, introduce each with a brief paragraph that describes the scope, what will exist at the end of the milestone that did not exist before, the commands to run, and the acceptance you expect to observe. Keep it readable as a story: goal, work, result, proof. Progress and milestones are distinct: milestones tell the story, progress tracks granular work. Both must exist. Never abbreviate a milestone merely for the sake of brevity, do not leave out details that could be crucial to a future implementation.

Each milestone must be independently verifiable and incrementally implement the overall goal of the execution plan.

## Parallelization Plan

Every ExecPlan for a multi-agent initiative must contain a `Parallelization
Plan`. This section describes the execution order in plain language and gives a
coordinator enough information to start independent slices in separate worktrees
without asking for another decision. If the initiative is intentionally serial,
the section must say that and explain why.

Use a slice graph. In this document, a slice graph is a list of slices where
each slice names the earlier slices it depends on. A slice may run in parallel
only when all of its dependencies are complete and its write ownership does not
overlap any other active slice.

For each slice, state:

- the slice ID and short behavior
- whether it is serial or parallel-eligible
- which earlier slices it depends on
- which other slices it may run beside
- the target base branch and PR base branch
- the files or directories it owns
- the files or directories it must avoid
- any shared-risk files it locks
- the local dev-server port if UI work needs a running server
- the validation commands required before review
- whether it updates `docs/product/working-features.md` or defers that update
  to a named serialized slice
- for the full initiative, how the final integration-branch PR to `main` will be
  opened, reviewed, and left for Tony's final review

Shared-risk files are files where small edits can affect many slices or create
merge conflicts even when the code compiles. They are serialized by default.
Examples in this repository include dependency files, Supabase migrations,
generated DB types, `docs/product/working-features.md`, global layout or theme
files, and auth, consent, pseudonymization, safety logging, or encryption
boundaries.

An accepted ExecPlan may authorize automatic parallel work by saying which
slices are parallel-eligible. When that is present, a coordinator may start every
currently eligible slice in its own worktree and branch. If the plan does not
explicitly name a slice as parallel-eligible, run it in order.

Example structure:

    ## Parallelization Plan

    This initiative can run S2 and S3 in parallel after S1 lands. S4 is
    serial because it validates the combined behavior and updates
    docs/product/working-features.md.

    - Slice S1: Add data model
      Status: serial
      Depends on: none
      Parallel with: none
      Target base: feat/example-initiative
      Owns: supabase/migrations/**, types/database.types.ts
      Avoids: app/**, components/**
      Shared-risk locks: Supabase migrations, generated DB types
      Working features update: deferred to S4

    - Slice S2: Add editor UI
      Status: parallel-eligible after S1
      Depends on: S1
      Parallel with: S3
      Target base: feat/example-initiative
      Owns: components/editor/**, tests/e2e/editor-example.spec.ts
      Avoids: supabase/**, package.json, docs/product/working-features.md
      Working features update: deferred to S4

    - Slice S3: Add admin read view
      Status: parallel-eligible after S1
      Depends on: S1
      Parallel with: S2
      Target base: feat/example-initiative
      Owns: app/admin/**, lib/admin/**
      Avoids: components/editor/**, supabase/**
      Working features update: deferred to S4

    - Slice S4: Integration and product docs
      Status: serial
      Depends on: S2, S3
      Parallel with: none
      Target base: feat/example-initiative
      Owns: docs/product/working-features.md and integration fixes discovered
        while validating the combined behavior
      Working features update: owns the combined update

## Living plans and design decisions

- ExecPlans are living documents. As you make key design decisions, update the plan to record both the decision and the thinking behind it. Record all decisions in the `Decision Log` section.
- ExecPlans must contain and maintain a `Progress` section, a `Surprises & Discoveries` section, a `Decision Log`, and an `Outcomes & Retrospective` section. These are not optional.
- When you discover optimizer behavior, performance tradeoffs, unexpected bugs, or inverse/unapply semantics that shaped your approach, capture those observations in the `Surprises & Discoveries` section with short evidence snippets (test output is ideal).
- If you change course mid-implementation, document why in the `Decision Log` and reflect the implications in `Progress`. Plans are guides for the next contributor as much as checklists for you.
- At completion of a major task or the full plan, write an `Outcomes & Retrospective` entry summarizing what was achieved, what remains, and lessons learned.

# Prototyping milestones and parallel implementations

It is acceptable—-and often encouraged—-to include explicit prototyping milestones when they de-risk a larger change. Examples: adding a low-level operator to a dependency to validate feasibility, or exploring two composition orders while measuring optimizer effects. Keep prototypes additive and testable. Clearly label the scope as “prototyping”; describe how to run and observe results; and state the criteria for promoting or discarding the prototype.

Prefer additive code changes followed by subtractions that keep tests passing. Parallel implementations (e.g., keeping an adapter alongside an older path during migration) are fine when they reduce risk or enable tests to continue passing during a large migration. Describe how to validate both paths and how to retire one safely with tests. When working with multiple new libraries or feature areas, consider creating spikes that evaluate the feasibility of these features _independently_ of one another, proving that the external library performs as expected and implements the features we need in isolation.

## Skeleton of a Good ExecPlan

    # <Short, action-oriented description>

    This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

    If PLANS.md file is checked into the repo, reference the path to that file here from the repository root and note that this document must be maintained in accordance with PLANS.md.

    ## Purpose / Big Picture

    Explain in a few sentences what someone gains after this change and how they can see it working. State the user-visible behavior you will enable.

    ## Progress

    Use a list with checkboxes to summarize granular steps. Every stopping point must be documented here, even if it requires splitting a partially completed task into two (“done” vs. “remaining”). This section must always reflect the actual current state of the work.

    - [x] (2025-10-01 13:00Z) Example completed step.
    - [ ] Example incomplete step.
    - [ ] Example partially completed step (completed: X; remaining: Y).

    Use timestamps to measure rates of progress.

    ## Parallelization Plan

    State whether this plan is serial or may use parallel agents. If parallel,
    list each slice with its dependencies, parallel eligibility, target base
    branch, owned files, avoided files, shared-risk locks, dev-server port if
    needed, validation commands, and whether it owns or defers the
    docs/product/working-features.md update.

    ## Surprises & Discoveries

    Document unexpected behaviors, bugs, optimizations, or insights discovered during implementation. Provide concise evidence.

    - Observation: …
      Evidence: …

    ## Decision Log

    Record every decision made while working on the plan in the format:

    - Decision: …
      Rationale: …
      Date/Author: …

    ## Outcomes & Retrospective

    Summarize outcomes, gaps, and lessons learned at major milestones or at completion. Compare the result against the original purpose.

    ## Context and Orientation

    Describe the current state relevant to this task as if the reader knows nothing. Name the key files and modules by full path. Define any non-obvious term you will use. Do not refer to prior plans.

    ## Plan of Work

    Describe, in prose, the sequence of edits and additions. For each edit, name the file and location (function, module) and what to insert or change. Keep it concrete and minimal.

    ## Concrete Steps

    State the exact commands to run and where to run them (working directory). When a command generates output, show a short expected transcript so the reader can compare. This section must be updated as work proceeds.

    ## Validation and Acceptance

    Describe how to start or exercise the system and what to observe. Phrase acceptance as behavior, with specific inputs and outputs. If tests are involved, say "run <project’s test command> and expect <N> passed; the new test <name> fails before the change and passes after>".

    ## Idempotence and Recovery

    If steps can be repeated safely, say so. If a step is risky, provide a safe retry or rollback path. Keep the environment clean after completion.

    ## Artifacts and Notes

    Include the most important transcripts, diffs, or snippets as indented examples. Keep them concise and focused on what proves success.

    ## Interfaces and Dependencies

    Be prescriptive. Name the libraries, modules, and services to use and why. Specify the types, traits/interfaces, and function signatures that must exist at the end of the milestone. Prefer stable names and paths such as `crate::module::function` or `package.submodule.Interface`. E.g.:

    In crates/foo/planner.rs, define:

        pub trait Planner {
            fn plan(&self, observed: &Observed) -> Vec<Action>;
        }

If you follow the guidance above, a single, stateless agent -- or a human novice -- can read your ExecPlan from top to bottom and produce a working, observable result. That is the bar: SELF-CONTAINED, SELF-SUFFICIENT, NOVICE-GUIDING, OUTCOME-FOCUSED.

When you revise a plan, you must ensure your changes are comprehensively reflected across all sections, including the living document sections, and you must write a note at the bottom of the plan describing the change and the reason why. ExecPlans must describe not just the what but the why for almost everything.
