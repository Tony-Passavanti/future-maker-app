# TDD Rules for FMS

TDD is correct for pure logic. For other zones it needs adaptation. This doc tells you which approach per zone and why — so the agent picks the right level instead of guessing.

## The meta-rule

Choose the **lowest test level that gives meaningful confidence**. Write that test first. Watch it fail before implementation.

---

## Zone 1 — Pure logic → Classic unit TDD (Vitest)

**Examples:** `lib/logEvent.ts` consent filtering, `lib/encryption.ts` AES-GCM helpers, token expiry logic, payload validators, pure reducers.

**Rule:** Strict red → green → refactor. Colocate tests as `*.test.ts`. Mock external I/O (DB, network) only — never mock the function under test.

---

## Zone 2 — Database, RLS, migrations → Integration against local Supabase

**Examples:** migration correctness, RLS policy enforcement, `custom_access_token_hook`, append-only constraints on `events`/`consent_records`.

**Rule:** Never mock the database. The real failure mode we care about is the policy allowing/denying the wrong row — only a real Postgres with the migration applied can prove that.

**Red-first looks different here:**

1. Spec the policy in plain English in the PR description / task.
2. Write an integration test that attempts both an allowed access and a forbidden one — it will fail because the migration hasn't been applied.
3. Apply the migration → test goes green.

Use `supabase start` locally. Run tests against the local stack.

---

## Zone 3 — UI components → Playwright for golden paths + narrow component tests

**Examples:** consent flow, parent login, child-profile switcher, dashboard.

**Rule:** Do **not** TDD React components at the unit level — it produces brittle, mock-heavy tests that verify render structure rather than behavior. Instead:

1. **Playwright E2E** for the golden-path user journey (click through, assert observable outcome — navigation, persisted state, visible text).
2. **Unit-test only the pure helpers** extracted from the component (formatters, state reducers, validators) — those are Zone 1.
3. For a specific regression, add a targeted **component test** with `@testing-library/react` that reproduces the bug, then fix.

---

## Zone 4 — Auth flows → Integration only, no mocks

**Examples:** parent signup, Google OAuth, child-profile selection writing to `auth.users.raw_app_meta_data`, JWT hook injecting `pseudonym_id`.

**Rule:** Integration tests against the local Supabase stack. No mocked Supabase client. This zone is load-bearing for COPPA compliance and the pseudonymization boundary — test the real thing.

---

## Exempt from "failing test first"

- Migration SQL files (verified by a Zone 2 integration test, not a unit test)
- `supabase/config.toml` changes
- `shadcn` component installs
- Dependency additions
- `*.md` docs
- Type-only declarations with no runtime behavior
- Scaffolding output from a generator (`create-next-app`, `shadcn add`)

If you're not sure, write the test.

---

## Failure modes this catches

1. **Tests that mock the thing under test** — forbidden by Zone 1 rule.
2. **Tests added after the code** — forbidden by "paste failing output before green."
3. **Weakened assertions** — caught in review checklist.
4. **Brittle React unit tests** — avoided by Zone 3 rule.
5. **Mock/prod DB divergence** — avoided by Zone 2/4 "no mocks" rule.

---

## Required frameworks (install when you hit the zone)

- **Zone 1:** Vitest. Install when starting `lib/logEvent.ts` work.
- **Zone 2 / 4:** Supabase local stack (already planned in `Todo.md` §1) + Vitest as the runner.
- **Zone 3:** Playwright + `@testing-library/react`. Install when starting first UI feature.

No test framework is installed yet — that's fine, it's a bootstrap problem. First real code work (`lib/logEvent.ts`) installs Vitest as part of its own slice plan.
