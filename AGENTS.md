# Future Maker Studio Agent Operating Rules

`AGENTS.md` is the definitive entry point for every agent run in this repository.
Other agent-specific files, including `CLAUDE.md`, must point back here rather
than redefining the workflow.

## Required Reading

Read these before planning, implementing, or reviewing work:

- `AGENTS.md`
- `Todo.md`
- `docs/development/tdd-rules.md`
- `docs/development/workflow.md`

Read these when the task calls for them:

- `docs/development/PLANS.md` before authoring, revising, or implementing an
  ExecPlan.
- `docs/development/brand.md` before building or changing any page with
  branding space, including headers, navigation, auth screens, splash/loading
  states, and empty states.
- Relevant planning docs in `docs/Planning/**` when working inside a planned
  initiative such as Pixi JSON/new-engine work.
- Relevant Next.js docs in `node_modules/next/dist/docs/` before changing
  Next.js routes, APIs, conventions, or file structure.

## Next.js Warning

This is not the Next.js you may remember. This version has breaking changes:
APIs, conventions, and file structure may differ from older examples and model
memory. Read the relevant guide in `node_modules/next/dist/docs/` before writing
Next.js code. Heed deprecation notices.

## Planning Levels

Use two planning levels:

1. **ExecPlan for large work.** Use `docs/development/PLANS.md` for multi-slice,
   complex, risky, ambiguous, or autonomous initiatives. An ExecPlan should
   outline the end-to-end goal, the slices or milestones, validation, decisions,
   discoveries, progress, and recovery notes. Keep it updated as work proceeds.
2. **Slice plan for each implementation PR.** Every code slice still starts with
   the concise Plan -> Implement -> Review fields below. The slice plan should
   cite or align with the active ExecPlan when one exists.

Do not create a full ExecPlan for every tiny single-slice task. Use an ExecPlan
when the work spans multiple PRs, contains architectural choices, has meaningful
unknowns, or must be resumable by a stateless future agent. For a multi-slice
initiative, the ExecPlan is the higher-level source that describes what all
slices need to include; each slice then gets its own focused TDD plan before
code is written.

For multi-agent initiatives, the ExecPlan must also identify which slices can
run in parallel, which slices must run in order, which files or directories each
slice owns, and which shared-risk files are locked to one serialized slice.
Parallel implementation agents must work in separate Git worktrees and separate
branches.

## Workflow: Plan -> Implement -> Review

Every coding task runs through three stages. Do not skip stages.

### 1. Plan

Before any code changes, state:

- **Behavior** - one sentence, single behavior, no "and".
- **Zone** - 1 pure logic / 2 DB / 3 UI / 4 auth, using
  `docs/development/tdd-rules.md`.
- **Test level** - unit / integration / E2E.
- **First failing test** - file path + test name.
- **Why it fails now** - which code path is missing.
- **Out of scope**.
- **Files likely to change**.

For multi-slice work, read or create the ExecPlan first. For single-slice tasks,
state the plan inline.

### 2. Implement - Red -> Green -> Refactor

Follow the TDD loop exactly:

1. **Red** - write the test, run it, and paste the failing output. If it fails
   for a different reason than predicted, stop and re-plan.
2. **Green** - write the minimum code needed to pass, run the test, and paste
   the passing output.
3. **Refactor** - only if needed. No new behavior. Tests stay green.

### 3. Review

Before committing non-documentation changes, invoke the `code-reviewer` subagent
with the local diff. Do not push code just to make it reviewable on GitHub. The
reviewer returns findings to the main agent, and the main agent triages them
before any commit is created.

Documentation-only changes, as defined in `docs/development/workflow.md`, may
use self-review.

After a PR is pushed, the GitHub PR code reviewer is a second review layer. Wait
for required checks and reviewer automation, poll PR comments and reactions, and
treat a `+1` reaction from `chatgpt-codex-connector[bot]` after the latest push
as reviewer completion with no findings for that push. If no reviewer signal
appears, wait at least 15 minutes after the latest push before merging. Every
follow-up push restarts that reviewer wait window.

Reviewer checklist:

- Was a failing test written first, with real failure output shown?
- Does the test verify behavior, not implementation internals or mocks of the
  thing under test?
- Is the implementation the minimum needed for green?
- Was any unrelated code changed?
- Does `npm test` pass?
- Does `npm run lint` pass?
- Does `npx tsc --noEmit` pass?

## Forbidden

- Writing production code before a failing test exists, except zones explicitly
  exempt in `docs/development/tdd-rules.md`.
- Combining multiple behaviors in one slice.
- Mocking the unit under test. Mock external I/O only.
- Weakening an assertion to make a red test green.
- Declaring done without pasting passing test output.
- Adding abstractions for hypothetical future needs.
- Bundling unrelated cleanup into a feature slice.
- Weakening privacy, consent, pseudonymization, safety logging, or encryption
  boundaries.
- Merging a long-running integration branch into `main` without Tony's explicit
  approval.

## Approval And Autonomous Scope

Autonomy is the default when executing a ready accepted plan. A plan is ready
when it has been accepted by Tony or is already checked into the repository as
the active plan, names the implementation scope and target base branch, defines
the validation gates, and has no unresolved product, safety, privacy, or
architecture decisions blocking the first slice.

For a ready accepted plan, agents continue without separate confirmation for
routine local execution, branch creation, GitHub PR creation and updates,
reviewer polling, review-comment responses, follow-up commits, allowed package
installs, and squash-merges into the authorized PR base branch. When a
multi-slice initiative uses a named integration branch, the final autonomous
step is to open or update a PR from that integration branch to `main`, run the
same required checks and GitHub reviewer cycle on that PR, resolve or respond to
review findings, and then leave the PR unmerged for Tony's final review. If the
plan is not ready, ask only for the missing decision needed to make it ready.

Autonomous execution never permits:

- Touching production Vercel, production Supabase, external account settings,
  production secrets, or GitHub Actions secrets.
- Pushing directly to `main`, merging into `main`, or merging any integration
  branch into `main` without Tony's explicit approval.
- Running destructive git operations such as `git reset --hard`, `push --force`,
  or discarding uncommitted work unless Tony gives a fresh explicit instruction.
- Weakening privacy, consent, pseudonymization, safety logging, or encryption
  boundaries.
- Deciding product scope changes that the active plan does not already settle.

## Required After Each Slice

State:

- Behavior added.
- Test added, with file + test name.
- Files changed.
- Verification output for tests, lint, and typecheck.
- Next slice, or "done".

Before opening the PR, update `docs/product/working-features.md` so it reflects
the post-merge state when the slice changes documented user-visible behavior.
See `docs/development/workflow.md` -> "Last step of every slice". The exceptions
are pure refactor/tooling/docs slices with zero user-visible behavior and slices
inside an accepted parallel ExecPlan where that file is explicitly assigned to a
later serialized integration or documentation slice. Call the exception out in
the PR description.

## Required After Each Multi-Slice Integration Plan

When all slice PRs for a named integration branch have merged, open a final PR
from the integration branch to `main`. Run the full GitHub PR review cycle on
that final PR: wait for required checks, poll reviewer comments and reactions,
respond to or fix findings, and rerun verification after follow-up pushes. Do
not merge the final PR into `main` unless Tony gives explicit approval for that
merge. Leave the reviewed PR open for Tony's final review.

## Locked Decisions

See `Todo.md` -> "Decisions locked". Do not re-open these without a concrete
reason:

- Parent-only auth.
- Pseudonymization from day one.
- COPPA-gated raw text.
- Append-only events and consent records.
- Safety trigger content encrypted at rest.

## Workflow Decisions

See `docs/development/workflow.md` for the canonical details. Current decisions:

- `main` is protected.
- Feature branches use `<type>/<short-slug>`.
- Long-running integration branches are allowed when Tony or a planning doc
  explicitly names one.
- Completed integration branches open a final PR to `main`, complete the PR
  review cycle there, and wait for Tony before merging.
- Parallel implementation agents use separate worktrees, separate branches, and
  disjoint file ownership.
- ExecPlans for multi-agent initiatives identify dependency ordering,
  parallel-eligible slices, file ownership, and shared-risk locks before
  parallel work starts.
- Use Conventional Commits.
- One slice per PR.
- Squash-merge to the PR base branch, not necessarily `main`.
- Local pre-commit Codex review is required for non-documentation changes.
- GitHub PR code review runs after every push and must be polled before merge.
- No pre-commit hooks; per-slice verification covers tests, lint, and typecheck.
- Node is pinned to `25.0.0` via `.nvmrc`.
- Local secrets stay in `.env.local`; production secrets stay in Vercel and
  Supabase Vault.
