@AGENTS.md

# Future Maker Studio — Agent Operating Rules

Read this, `AGENTS.md`, and `Todo.md` before any work. Read `docs/development/tdd-rules.md` before writing any production code or tests. Read `docs/development/workflow.md` for git, PR, env, file-naming, and dev-server conventions. Read `docs/development/brand.md` before building any page with branding space (header, nav, auth screens, splash / loading / empty states).

## Workflow: Plan → Implement → Review

Every coding task runs through three stages. Do not skip stages.

### 1. Plan

Before any code changes, state:

- **Behavior** — one sentence, single behavior, no "and"
- **Zone** — 1 pure logic / 2 DB / 3 UI / 4 auth (see `docs/development/tdd-rules.md`)
- **Test level** — unit / integration / E2E
- **First failing test** — file path + test name
- **Why it fails now** — which code path is missing
- **Out of scope**
- **Files likely to change**

For multi-slice features, use the `Plan` subagent to draft the slice list first. For single-slice tasks, state the above inline.

### 2. Implement — red → green → refactor

Use `/tdd-slice` to walk this loop. Non-negotiable evidence requirements:

1. **Red** — write the test, run it, **paste the failing output**. If it fails for a different reason than predicted, stop and re-plan.
2. **Green** — write the minimum code to pass. Run the test. **Paste the passing output**.
3. **Refactor** — only if needed. No new behavior. Tests stay green.

### 3. Review

Before committing, invoke the `code-reviewer` subagent with the local diff.
Do not push code just to make it reviewable on GitHub. The reviewer returns
findings to the main agent, and the main agent triages them before any commit is
created. For documentation-only changes, as defined in
`docs/development/workflow.md`, self-review against the checklist below is
enough.

After a PR is pushed, the GitHub PR code reviewer is a second review layer. Wait
for required checks and reviewer automation, poll PR comments and reactions, and
treat a `+1` reaction from `chatgpt-codex-connector[bot]` after the latest push
as reviewer completion with no findings for that push. If no reviewer signal
appears, wait at least 15 minutes after the latest push before merging. Every
follow-up push restarts that reviewer wait window.

**Reviewer checklist:**

- Was a failing test written first, with real failure output shown?
- Does the test verify behavior, not implementation internals or mocks of the thing under test?
- Is the implementation the minimum needed for green?
- Was any unrelated code changed?
- Does `npm test` pass?
- Does `npm run lint` pass?
- Does `npx tsc --noEmit` pass?

## Forbidden

- Writing production code before a failing test exists — except zones explicitly exempt in `docs/development/tdd-rules.md` (migrations, config, docs, scaffolding).
- Combining multiple behaviors in one slice.
- Mocking the unit under test. Mock external I/O only.
- Weakening an assertion to make a red test green.
- Declaring done without pasting passing test output.
- Adding abstractions for hypothetical future needs.
- Unrelated cleanup bundled into a feature slice — open a separate task.

## Required after each slice

State:

- Behavior added
- Test added (file + name)
- Files changed
- Verification output (test + lint + typecheck)
- Next slice, or "done"

**Before opening the PR**, update `docs/product/working-features.md` so it reflects the post-merge state. See `docs/development/workflow.md` → "Last step of every slice". No exceptions except pure refactor / tooling slices with zero user-visible behavior.

## Locked decisions (don't re-open without reason)

See `Todo.md` § "Decisions locked" — parent-only auth, pseudonymization, COPPA-gated raw text, append-only events, safety content encrypted, etc.

Workflow decisions (see `docs/development/workflow.md`):

- Git: `main` protected, feature branches `<type>/<slug>`, optional named integration branches for long-running work, Conventional Commits, squash-merge to the PR base branch, one slice per PR, self-review while solo.
- Review: Codex code review happens locally with a pre-commit subagent, not by pushing to GitHub and running `scripts/codex-pr-comment.ps1`; GitHub PR code review then runs after every PR push and must be polled before merge.
- No pre-commit hooks (husky/lint-staged). Per-slice verification covers it.
- Node pinned to `25.0.0` via `.nvmrc`.
- Prettier + format-on-save; `eslint-plugin-import` for import order.
- Env: `.env.local` local only, `.env.example` tracked, prod via Vercel + Supabase Vault. See `docs/development/env.md`.
- Claude asks before: `npm run dev`, `supabase start`, `git push`, installs, destructive git ops, shadcn adds.
