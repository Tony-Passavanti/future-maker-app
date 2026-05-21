# FMS Development Workflow

Operating rules for day-to-day work. Pairs with `AGENTS.md` (the definitive
agent entry point), `docs/development/tdd-rules.md` (which test level per zone),
and `docs/development/PLANS.md` (how to write living execution plans for large
or autonomous work).

---

## Planning

Use the planning level that matches the work:

- **ExecPlan:** For multi-slice, complex, risky, ambiguous, or autonomous work,
  create or update a living ExecPlan following `docs/development/PLANS.md`
  before writing code. The ExecPlan should outline the complete goal, slice or
  milestone sequence, validation, decision log, progress, discoveries, and
  recovery notes. Keep it self-contained enough that a future stateless agent
  can resume from the plan alone.
- **Slice plan:** For every implementation PR, including slices inside an
  ExecPlan, state the concise `AGENTS.md` TDD plan before code changes:
  behavior, zone, test level, first failing test, why it fails, out of scope,
  and files likely to change.

Do not write a full ExecPlan for every tiny single-slice task. Use the inline
slice plan for narrow work. For a multi-slice initiative, the ExecPlan is the
higher-level document that defines what all slices need to include; the slice
plan is the immediate red/green/refactor contract for the next PR.

### Plan readiness and autonomy

Executing a ready accepted plan is autonomous by default. A plan is ready when:

- Tony has accepted it in chat, or it is checked in as the active plan for the
  initiative.
- It names the implementation scope and target base branch.
- It defines validation gates, including targeted tests and required full-suite
  checks when applicable.
- It has no unresolved product, safety, privacy, or architecture decisions that
  block the first implementation slice.
- Its stop conditions fit the hard-stop rules in `AGENTS.md` and this workflow.

When those conditions are met, proceed through branch creation, TDD,
verification, local review, commit, push, PR creation or update, GitHub reviewer
polling, review fixes, and allowed squash-merge without asking for routine
confirmation. For a multi-slice initiative that uses a named integration
branch, also proceed through opening or updating the final integration-branch PR
against `main`, completing the same required checks and GitHub reviewer cycle,
and fixing or responding to review findings. Stop before merging that final PR
to `main`; leave it open for Tony's final review unless Tony explicitly approves
the merge. If a plan is not ready, ask only for the specific missing decision
that blocks implementation.

### Parallel planning

For a multi-agent initiative, the accepted ExecPlan is the coordinator contract.
It must contain a `Parallelization Plan` before parallel work starts. That
section identifies the slice dependency order, which slices may run at the same
time, which files or directories each slice owns, which files each slice must
avoid, the target base branch, and any shared-risk files that are locked to one
serialized slice.

Agents may start all currently eligible parallel slices without asking Tony for
routine confirmation when the ExecPlan is ready and explicitly marks those
slices as parallel-eligible. Do not infer parallel eligibility from vague prose:
if the plan does not name a slice as parallel-eligible, run it in order.

---

## Git

### Branches

- `main` is protected and deployable. Never commit directly.
- Default feature branches start from `main`:
  - `feat/<short-slug>` — new behavior
  - `fix/<short-slug>` — bug fix
  - `chore/<short-slug>` — tooling, deps, config
  - `docs/<short-slug>` — docs only
  - `refactor/<short-slug>` — no behavior change
  - `test/<short-slug>` — tests only
- Long-running integration branches are allowed when Tony or a planning doc
  explicitly names one. In that case, create slice branches from the integration
  branch and target PRs back to that branch. Example: `feat/new-engine-v1` is
  the Pixi/new-engine integration branch, so its slice branches start from and
  target `feat/new-engine-v1`, not `main`.
- After all planned slice PRs have merged into a named integration branch, open
  a final PR from that integration branch to `main`. Complete the normal PR
  checks and GitHub reviewer loop there, then leave the PR open for Tony's final
  review. Do not merge the integration branch into `main` unless Tony explicitly
  approves that merge.

### Parallel agents and worktrees

Use Git worktrees for parallel implementation. One implementation agent means
one worktree, one branch, and one slice PR. This keeps uncommitted files,
generated artifacts, local test output, and branch state isolated from other
agents.

Create parallel worktrees from the authorized base branch named by the
ExecPlan. For independent single-slice work the base is usually `main`. For an
initiative with a named integration branch, the base is that integration branch.

Example:

```powershell
cd C:\Users\Tony Passavanti\code\future-maker-studio
git -C future-maker-app fetch origin
git -C future-maker-app worktree add -b feat/example-slice-a .\future-maker-app-slice-a origin/feat/example-integration
git -C future-maker-app worktree add -b feat/example-slice-b .\future-maker-app-slice-b origin/feat/example-integration
```

If using a local base branch name instead of `origin/<branch>`, first
fast-forward that local branch to the fetched remote so new worktrees do not
start from stale code.

Each slice brief must state:

- behavior, zone, test level, first failing test, why it fails now, out of
  scope, and likely files, as required by `AGENTS.md`
- target base branch and PR base
- owned files or directories
- files or directories to avoid
- whether the slice may run in parallel and which dependencies must land first
- local dev-server port if the slice needs a running Next.js server

Do not run two implementation agents in the same worktree. Do not let two active
parallel slices edit the same owned file unless the ExecPlan has been updated to
serialize or reassign that file.

Shared-risk files are serialized by default. Only one active slice owns them at
a time unless Tony or the accepted ExecPlan explicitly assigns otherwise:

- `package.json`, `package-lock.json`, and dependency install decisions
- `supabase/migrations/**`, `supabase/seed.sql`, and generated DB types
- `docs/product/working-features.md`
- global app shell, routing, theme, and layout files
- auth, consent, pseudonymization, safety logging, and encryption boundaries
- broad refactors, file moves, or naming changes that affect many slices

If a parallel agent discovers it must touch a shared-risk file it does not own,
it stops and reports the blocker instead of editing around the plan. The
coordinator then updates the ExecPlan, serializes the work, or reassigns file
ownership.

Worktrees isolate files, not ports or shared services. Use distinct dev-server
ports for UI work, for example `npm run dev -- -p 3001` and
`npm run dev -- -p 3002`. Treat the local Supabase stack as shared local
infrastructure: do not run `supabase db reset`, add migrations, or regenerate DB
types concurrently from multiple worktrees.

### Commits — Conventional Commits

Format: `<type>: <subject>`

- Types: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `perf`, `style`
- Subject: imperative mood ("add", not "added"), ≤72 chars, no trailing period
- Body (when useful): explain _why_, not _what_. Wrap at 72.

### PRs

- **One slice per PR.** Matches the TDD slice rule in `AGENTS.md`.
- **Squash-merge to the PR base branch.** The base is usually `main`, but can be
  a named integration branch such as `feat/new-engine-v1`. Never merge an
  integration branch into `main` without Tony's explicit approval.
- **Finish integration work with a reviewed PR to `main`.** For a multi-slice
  initiative whose slice PRs target an integration branch, the final workflow
  step is a PR from the integration branch to `main`. The agent should complete
  required checks, GitHub reviewer polling, review fixes, and PR updates on that
  final PR, but must leave it unmerged for Tony's final review unless Tony
  explicitly approves the merge.
- **Write the squash commit carefully.** It becomes the canonical history entry
  on the base branch.
- **Self-review counts as review** while this is a solo project. Walk the
  `AGENTS.md` reviewer checklist before merging.
- Delete the branch after merge.

### Last step of every slice: update `docs/product/working-features.md`

Before opening the PR, update `docs/product/working-features.md` so it reflects
what will be true once this slice merges when the slice changes documented
user-visible behavior. The file is the high-level source of truth for "what
actually works right now and how to prove it." Include the change in the same
commit or a final commit on the branch, not a follow-up PR.

Update means: new behavior gets a bullet under the relevant feature, broken/changed things get their entries corrected, and the "how to test" section gets whatever new command or manual step the slice introduced. If the slice adds zero user-visible behavior (pure refactor, tooling), say so explicitly in the PR description and leave the file untouched.

For an accepted parallel ExecPlan, `docs/product/working-features.md` may be
assigned to one serialized integration or documentation slice to avoid repeated
merge conflicts. Parallel slice PRs that defer the update must say so in the PR
description, for example: `Working features update: deferred to S4 integration
slice per ExecPlan.` The initiative is not complete until the assigned slice
updates the file to reflect the combined post-merge behavior.

### PR description

Use `.github/pull_request_template.md`. Every PR must paste real red + green test output and check the verification boxes.

### GitHub PR code reviewer

Every pull request is expected to receive a GitHub-hosted PR code reviewer pass
after each push.

Rules:

- After opening a PR, wait for required GitHub checks and the PR code reviewer.
- The PR code reviewer may take up to 10 minutes to post comments.
- Poll the PR for review comments, inline comments, requested changes, and
  failing check output.
- Also poll PR reactions. A thumbs-up (`+1`) reaction from the configured
  reviewer bot, currently `chatgpt-codex-connector[bot]`, after the latest push
  means the PR code reviewer completed with no findings for that push.
- Wait at least 15 minutes after the latest push before merging when no reviewer
  comments have appeared.
- If the reviewer bot posts comments or adds a thumbs-up reaction after the
  latest push and before the 15-minute window ends, the reviewer wait is
  complete for that push.
- If comments appear, read every comment and classify each one:
  - **Agree** - fix in the same PR when the fix is in scope.
  - **Disagree** - reply with the repo-grounded reason.
  - **Follow-up** - reply with the reason it belongs in a later slice.
  - **Decide** - wait for Tony only when the comment changes product scope,
    weakens safety/privacy boundaries, requires production access, or affects a
    merge to `main`.
- If a blocking-correct comment is fixed, rerun the affected targeted test plus
  the required verification commands before pushing the follow-up commit.
- After pushing any follow-up commit, restart the reviewer wait window from that
  latest push. A thumbs-up or comments from before the latest push do not count
  for the new push.
- Do not merge while required checks are failing or blocking reviewer comments
  remain unresolved.
- If the reviewer bot gives a thumbs-up, or if 15 minutes pass after the latest
  push with no reviewer comments, required checks are green or not configured,
  and branch protection allows the merge, the PR may be merged.
- Exception: a final integration-branch PR to `main` may not be merged by the
  agent after the reviewer loop completes. Leave that PR open for Tony's final
  review unless Tony explicitly approves merging it.

This GitHub PR reviewer wait is separate from the local pre-commit Codex review
loop below. Non-documentation changes need both.

### Before committing: Codex subagent review loop

Every non-documentation slice must get a Codex review before the commit is
created. The main agent spawns a `code-reviewer` subagent in the current local
workspace, gives it the uncommitted diff plus the required repo docs, and waits
for findings before staging or committing. Do not push code to GitHub just to
make it reviewable, and do not run a separate PowerShell script that starts a
fresh Codex session from the GitHub PR diff.

Documentation-only means every changed file in the local diff is one of:

- `*.md`
- `docs/**`
- `.github/pull_request_template.md`

Do not skip subagent review if any changed file outside that set is present,
including scripts, app code, tests, config, migrations, package files, GitHub
workflows, `.agents/**`, `AGENTS.md`, or `CLAUDE.md`. When in doubt, run the
review.

1. **Prepare the local review diff.**

   ```powershell
   git diff HEAD --stat
   git diff HEAD --check
   git diff HEAD
   ```

   `HEAD` is intentional: it includes staged and unstaged changes. If the branch
   already has commits that are not on the PR base branch, include those commits
   in the review too, in addition to the `HEAD` diff above. Use the actual PR
   base branch, usually `main` or a named integration branch:

   ```powershell
   git diff <base-branch>...HEAD --stat
   git diff <base-branch>...HEAD
   ```

2. **Spawn the review subagent before staging or committing.**

   Ask the subagent to review the complete local diff against `AGENTS.md`,
   `CLAUDE.md` when present, `docs/development/tdd-rules.md`, this file, and
   `.github/pull_request_template.md`. The subagent should return concise
   findings ordered by severity, or `No findings.` with residual risks.

3. **Read the subagent output in the main session.** The review output does not
   need to become a GitHub comment. Paste the review result, or a faithful
   summary of it, into the PR description under `Codex review` so the durable PR
   record still shows that pre-commit review happened.

4. **Triage every finding against the repo's rules:** `AGENTS.md`,
   `docs/development/tdd-rules.md`, and this file. `CLAUDE.md` is a compatibility
   pointer back to `AGENTS.md`; do not add separate workflow rules there. A
   finding that contradicts one of those docs needs a reason, not a shrug; a
   finding that restates one of those docs needs action.

5. **Propose a written response before touching code.** For each finding, state one of:
   - **Agree** — name the specific fix (file + change) and the slice it belongs in (this PR or a follow-up).
   - **Disagree** — give the reason, grounded in the repo rules above, not in general habit.
   - **Decide** — when the tradeoff is genuinely the human author's, surface it and wait.

6. **Only after the review response is settled** do you make code changes or
   stage, commit, or push. In a ready accepted plan, apply blocking-correct
   fixes without a separate approval unless the finding hits a documented stop
   condition such as product scope, safety/privacy boundaries, production
   access, or a merge to `main`. In a non-plan ad hoc run, wait for the author
   to approve the response before changing code.

Scope: applies before every commit that contains non-documentation changes. If a
follow-up edit changes code after review, run another subagent review before
committing that edit. Documentation-only follow-ups may use self-review. The
legacy `scripts/codex-pr-comment.ps1` flow is no longer the canonical review
path; smoke-test it via `scripts/codex-pr-comment.smoke.ps1` only if you edit or
delete that script in a separate tooling slice.

---

## Environment & secrets

See `docs/development/env.md` for the canonical key list and where each value comes from.

Rules:

- Local secrets live in `.env.local` (gitignored by Next.js default).
- `.env.example` is checked in and lists every key with an empty value — keep it in sync when adding a new variable.
- **Prod secrets** live in the Vercel dashboard and Supabase Vault. Never in the repo.
- **App-layer encryption key** for `safety_events.trigger_content_encrypted`:
  - Local: `.env.local`
  - Prod: Supabase Vault
- Never commit real values. Never log secret values. Never paste them into test output or PR descriptions.

---

## Dev server & proactive actions (Claude's default policy)

**Claude runs automatically, no confirmation:**

- `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run format`
- Reading/editing/creating files inside the repo
- `supabase db reset`, applying migrations, `supabase gen types` against the _local_ stack
- Running scripts that only touch local state

**Claude asks first for ad hoc work, but proceeds automatically when executing a
ready accepted plan:**

- Starting the long-running dev server (`npm run dev`)
- Starting Docker / `supabase start` / `supabase stop`
- `git push`, creating PRs, updating PRs, and merging PRs into the authorized
  base branch
- opening or updating the final integration-branch PR to `main` and completing
  its review cycle; merging that PR still requires Tony's explicit approval
- Installing new dependencies (`npm install <pkg>`) that are named by the active
  plan or documented in the dependency decision log
- Deleting merged slice branches created during the active autonomous run
- Adding shadcn components (they modify `components.json` and drop code)

**Claude reports and waits (never does unprompted):**

- Anything touching the prod Vercel project
- Anything touching the prod Supabase project
- External accounts (GitHub Actions secrets, Vercel env vars, domain config)
- Creating new GitHub repositories unless Tony explicitly requested that exact
  action
- Pushing directly to `main` or merging into `main` unless Tony explicitly
  requested that exact action
- Destructive git ops (`reset --hard`, `push --force`, deleting branches not
  created by the active run, discarding uncommitted work) unless Tony gives a
  fresh explicit instruction
- Product scope decisions, or changes that would weaken privacy, consent,
  pseudonymization, safety logging, or encryption boundaries

For Zone 3 (UI) work, Claude writes the Playwright E2E test. When executing a
ready accepted plan, start the dev server needed to run it; otherwise ask before
starting the dev server.

---

## File conventions

### Naming

- React components: `PascalCase.tsx` (e.g., `ConsentBanner.tsx`)
- Hooks: `useCamelCase.ts` (e.g., `useChildProfile.ts`)
- Libs / utils / server code: `camelCase.ts` (e.g., `logEvent.ts`)
- Tests: colocated as `*.test.ts` / `*.test.tsx`
- Route files: follow Next.js 16.2 app-router conventions (`page.tsx`, `layout.tsx`, `route.ts`)

### Import order (ESLint `import/order`)

1. Node builtins (`fs`, `path`, …)
2. External packages (`react`, `next`, `@supabase/*`)
3. Internal absolute (`@/lib/*`, `@/components/*`)
4. Relative (`./`, `../`)

Blank line between groups.

### Comments — config vs. app code

**Config and setup files are commented thoroughly.** Every non-obvious line gets a short comment explaining _why it's there_, not what the syntax does. A newcomer reading the file should be able to answer "could I delete this line?" from the comment alone. This applies to:

- `eslint.config.mjs`, `.prettierrc`, `.prettierignore`
- `next.config.ts`, `postcss.config.mjs`, `tsconfig.json` (JSONC — supports `//` comments)
- `supabase/config.toml`, migration SQL files (header comment explaining the migration's purpose; inline comments on non-obvious constraints, RLS intent, or cross-table invariants)
- `.github/*` workflow files

For JSON-only files that don't allow comments (`components.json`, `package.json`), document intent in a sibling `.md` or in `workflow.md` rather than stripping the explanation.

**Application code follows the default no-comments rule.** Prefer well-named
functions, typed signatures, and descriptive test names over prose comments.
Only add a comment when the _why_ is non-obvious and cannot be expressed in
code: a subtle invariant, a workaround for a specific bug, or a constraint a
future reader would not infer.

### Formatting

- Prettier with defaults + Tailwind plugin.
- Format-on-save in the editor is the primary mechanism.
- `npm run format` available as an escape hatch.
- **No pre-commit hooks** (husky/lint-staged). The `AGENTS.md` per-slice
  verification (test + lint + typecheck) covers the same ground.

---

## Node version

Pinned via `.nvmrc` to `25.0.0`. Match this locally and in CI.

---

## Tooling status (as of 2026-04-22)

Installed:

- Next.js 16.2, Turbopack, Tailwind v4, TypeScript, ESLint (Next defaults), shadcn (`button` only)
- Prettier + `prettier-plugin-tailwindcss`, `eslint-plugin-import` + TS resolver

Not yet installed (by design — install when the relevant zone's first slice starts):

- Vitest — installed with the first `lib/` slice (Zone 1)
- Playwright + `@testing-library/react` — installed with the first UI feature (Zone 3)
- Supabase CLI — initialized in Todo.md §1
