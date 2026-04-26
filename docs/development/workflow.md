# FMS Development Workflow

Operating rules for day-to-day work. Pairs with `CLAUDE.md` (Plan → Implement → Review) and `docs/development/tdd-rules.md` (which test level per zone).

---

## Git

### Branches

- `main` is protected and deployable. Never commit directly.
- Feature branches off `main`:
  - `feat/<short-slug>` — new behavior
  - `fix/<short-slug>` — bug fix
  - `chore/<short-slug>` — tooling, deps, config
  - `docs/<short-slug>` — docs only
  - `refactor/<short-slug>` — no behavior change
  - `test/<short-slug>` — tests only

### Commits — Conventional Commits

Format: `<type>: <subject>`

- Types: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `perf`, `style`
- Subject: imperative mood ("add", not "added"), ≤72 chars, no trailing period
- Body (when useful): explain _why_, not _what_. Wrap at 72.

### PRs

- **One slice per PR.** Matches the TDD slice rule in `CLAUDE.md`.
- **Squash-merge to `main`.** The squash commit message becomes the canonical history entry, so write it carefully.
- **Self-review counts as review** while this is a solo project. Walk the `CLAUDE.md` reviewer checklist before merging.
- Delete the branch after merge.

### Last step of every slice: update `docs/product/working-features.md`

Before opening the PR, update `docs/product/working-features.md` so it reflects what will be true once this slice merges. This is non-negotiable — the file is the single source of truth for "what actually works right now and how to prove it." Include the change in the same commit (or a final commit on the branch), not a follow-up PR.

Update means: new behavior gets a bullet under the relevant feature, broken/changed things get their entries corrected, and the "how to test" section gets whatever new command or manual step the slice introduced. If the slice adds zero user-visible behavior (pure refactor, tooling), say so explicitly in the PR description and leave the file untouched.

### PR description

Use `.github/pull_request_template.md`. Every PR must paste real red + green test output and check the verification boxes.

### After every push to a PR branch: Codex review loop

Every push that updates an open PR's head ref must be followed by a Codex review pass unless the entire diff since the last Codex review is documentation-only. Follow-up pushes are not exempt just because their latest commit is documentation-only.

Documentation-only means every changed file since the last Codex review is one of:

- `*.md`
- `docs/**`
- `.github/pull_request_template.md`

Do not skip review if any changed file outside that set is present, including scripts, app code, tests, config, migrations, package files, GitHub workflows, `.agents/**`, `AGENTS.md`, or `CLAUDE.md`. When in doubt, run the review.

1. **Run the Codex review script.**

   ```powershell
   .\scripts\codex-pr-comment.ps1 -PrNumber <N>
   ```

   The script runs `codex exec` synchronously (~30–60s, costs tokens), prints the full `# Codex Code Review` response to the terminal, and then writes the same response as a new PR comment via `gh`. It intentionally preserves older Codex review comments so the PR keeps a chronological review history across pushes.

2. **Read the script output in the terminal.** Do not fetch the GitHub comment just to see the review. The PR comment is the durable record; the terminal output is the immediate feedback loop.

3. **Triage every finding from the script output against the repo's rules:** `docs/development/tdd-rules.md`, this file, `AGENTS.md`, `CLAUDE.md`. A finding that contradicts one of those docs needs a reason, not a shrug; a finding that restates one of those docs needs action.

4. **Propose a written response before touching code.** For each finding, state one of:
   - **Agree** — name the specific fix (file + change) and the slice it belongs in (this PR or a follow-up).
   - **Disagree** — give the reason, grounded in the repo rules above, not in general habit.
   - **Decide** — when the tradeoff is genuinely the human author's, surface it and wait.

5. **Only after the author approves the response** do you make code changes or reply on GitHub. Silent "fix it and push" is not the loop — the loop is review → plan → approval → action.

Scope: applies to any push that updates the PR's head ref, including force-pushes. Does not apply to pushes on branches without an open PR. Smoke-test the script itself via `scripts/codex-pr-comment.smoke.ps1` if you edit it.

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

**Claude asks first:**

- Starting the long-running dev server (`npm run dev`)
- Starting Docker / `supabase start` / `supabase stop`
- `git push`, creating GitHub repos, creating/merging PRs
- Installing new dependencies (`npm install <pkg>`)
- Destructive git ops (`reset --hard`, `push --force`, branch deletion, discarding uncommitted work)
- Adding shadcn components (they modify `components.json` and drop code)

**Claude reports and waits (never does unprompted):**

- Anything touching the prod Vercel project
- Anything touching the prod Supabase project
- External accounts (GitHub Actions secrets, Vercel env vars, domain config)

For Zone 3 (UI) work, Claude writes the Playwright E2E test and asks before starting the dev server to run it.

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

**Application code follows the default no-comments rule** (see `CLAUDE.md` → "Doing tasks"). Prefer well-named functions, typed signatures, and descriptive test names over prose comments. Only add a comment when the _why_ is non-obvious and can't be expressed in code — a subtle invariant, a workaround for a specific bug, a constraint a future reader wouldn't infer.

### Formatting

- Prettier with defaults + Tailwind plugin.
- Format-on-save in the editor is the primary mechanism.
- `npm run format` available as an escape hatch.
- **No pre-commit hooks** (husky/lint-staged). The `CLAUDE.md` per-slice verification (test + lint + typecheck) covers the same ground.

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
