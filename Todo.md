# FMS — Next Steps

Ordered by priority. Review this file at the start of each session before picking up work.

---

## 0. Build out the Claude / dev workflow (DO FIRST — blocker for more coding)

Before writing more application code, define how we work together:

- Unit testing conventions — framework choice (Vitest vs. Jest), location (`__tests__/` vs. colocated), coverage expectations, when a PR requires tests
- Integration / end-to-end testing approach — Playwright? Supabase local stack in CI?
- Code style beyond ESLint defaults — formatting, import order, file naming, component structure
- Git workflow — branch naming, commit message style, PR template, review process
- Standardized task flow — when to plan vs. implement, when to spawn subagents, when to ask for review
- Database migration workflow — how to write, review, and apply migrations safely
- Environment variable / secrets management — `.env.local` convention, Supabase Vault usage
- What goes in `CLAUDE.md` / `AGENTS.md` for persistent agent guidance
- When Claude should run the dev server / write tests proactively vs. report and wait

**Deliverable:** updated `CLAUDE.md` (or dedicated `docs/workflow.md`) that captures these conventions.

---

## 1. Initialize Supabase locally + apply migrations

- `cd future-maker-app && npx supabase init`
- Register the JWT hook in `supabase/config.toml`:
  ```toml
  [auth.hook.custom_access_token]
  enabled = true
  uri = "pg-functions://postgres/public/custom_access_token_hook"
  ```
- `npx supabase start` (requires Docker)
- Verify the 5 migrations in `supabase/migrations/` apply cleanly
- Run `seed.sql` to populate `consent_scope_catalog`
- Generate types: `npx supabase gen types typescript --local > types/database.types.ts`

---

## 2. Build `lib/logEvent.ts` (sliced)

Split into three slices, each landing with its caller (no code without a live caller):

- **C1 — basic insert (Day 1):** `logEvent({ childProfileId, eventType, payload })` resolves `pseudonym_id` from `child_profiles` and inserts one row in `events`. No consent filtering, no detail tables. Zone 2 integration test against local Supabase.
- **C2 — consent filtering (Day 7, when Chatty becomes the first live caller):** applies active-consent-scope filter to the payload before insert (e.g., `ai_logging` off ⇒ strip `prompt_text` / `response_text`). Originally scheduled for Day 4 alongside the consent UI; rescheduled because the consent UI itself shipped during onboarding (no separate Day 4 slice was needed) and `logEvent` still has no caller writing prompt/response text until Chatty.
- **C3 — detail tables (Day 7, when Chatty lands):** optional write to `ai_interactions` / `safety_events` detail rows alongside the `events` row.

### `lib/encryption.ts` — deferred to Day 7

AES-GCM helpers for `safety_events.trigger_content_encrypted`. Has no caller until Chatty's safety-event path ships, so building now would violate the "no hypothetical future needs" rule in `CLAUDE.md`. Lands in the same slice that first writes a `safety_event`.

---

## 3. Add core shadcn components

Likely needs: button (already added), input, label, form, card, dialog, dropdown-menu, select, toast (for consent flows and auth UI).

`npx shadcn@latest add input label card dialog form select dropdown-menu sonner`

---

## 4. Set up git remote + push to GitHub

- Create GitHub repo (private to start)
- Add remote, push `main`
- Set up branch protection once branching workflow is decided in step 0
- Connect Vercel to the repo for preview deploys

---

## Current state (what's already done this session)

- **Schema designed and drafted** — 5 migrations in `supabase/migrations/` (identity + consent, projects + sessions, events + detail tables, RLS, JWT hook)
- **Seed file** — `supabase/seed.sql` with consent scope catalog
- **Next.js 16.2 + Turbopack + Tailwind v4 + TypeScript** scaffolded in `future-maker-app/`
- **shadcn initialized** — `base-nova` style, `slate` base color, `lucide` icons, CSS variables

## May 3 sprint — 11-day plan (Apr 22 → May 3, 2026)

One slice per day where possible. Each day's deliverable must ship: test + lint + typecheck green, merged to `main`. If a day slips, the next day compresses — do not push the demo date.

### Day 1 — Apr 22 / 23 — Foundation: event logging

Three PR-sized slices:

- **Slice A — `chore/vitest-bootstrap` (shipped, PR #3):** Vitest + `@vitest/ui` installed, `npm test` wired, smoke test.
- **Slice C1 — `feat/log-event-basic` (in progress):** `logEvent` inserts an `events` row with `pseudonym_id` resolved from `child_profile_id`. Zone 2 integration test against local Supabase. Ship only the basic insert path — no consent filter, no detail tables.
- **Encryption lib deferred to Day 7.** No caller until Chatty's safety-event path exists.

Consent filtering (Slice C2) and detail-table writes (Slice C3) land with their callers on Day 4 and Day 7 respectively (see §2 above).

**Day 1 done when:** Slice A merged ✓, Slice C1 merged.

### Day 2 — Wed Apr 23 — Parent auth + child profile creation ✅ ship criterion met

Shipped (PRs #8, #9, #10):
- Supabase email/password **signup** page (shadcn form) → PR #8.
- Onboarding flow: signup → create single `child_profile` → grant default consent scopes (`basic_analytics` + `ai_logging` pre-checked) → land on `/my-games` → PR #8.
- JWT custom access token hook fix (SECURITY DEFINER, ambiguous-ref fix) + forced `refreshSession()` after onboarding so `pseudonym_id` + `active_child_profile_id` claims land on the cookie immediately → PR #8.
- Session-only auth cookies (strip `maxAge`/`expires` in `proxy.ts` + `lib/supabase/server.ts`) → PR #10.
- Working-features doc + per-slice update rule → PR #9.

**Rolled to Day 3 (Slice D3):**
- Separate **login page** (`/login` with `signInWithPassword`) — only `/signup` exists today.
- **Route guards:** unauthenticated → `/login`; authenticated-without-child → `/onboarding`. `proxy.ts` refreshes the session but does not yet gate routes.

**Ship (met):** parent can sign up, child profile created, JWT carries `pseudonym_id`. ✓

### Day 3 — Thu Apr 24 — Login + route guards, then app shell + routing

**First: Slice D3 — rolled over from Day 2**
- `/login` page with `signInWithPassword` (shadcn form, mirrors `/signup`).
- Route guards in `proxy.ts` (or a layout-level check): unauthenticated user hitting a protected route → `/login`; authenticated parent with no child profile → `/onboarding`. Protected set at minimum: `/my-games` and downstream app routes. `/signup`, `/login`, `/onboarding` stay open to authenticated-without-child.
- E2E: login happy path + redirect assertions for each guard branch.

**Then: original Day 3 work**
- Top-level layout, nav, "My Games" list (reads `projects` for the child).
- **New Game** button → creates a project from the Platformer template → redirects to editor.
- Editor shell: split layout (preview 60 / Chatty 40), placeholder content.
- Shadcn adds: `input label card dialog form select dropdown-menu sonner`.
- **Ship:** login works, guards redirect correctly, full route tree navigable end-to-end.

If Day 3 runs long, the app-shell/editor-shell portion can compress into Day 4 (consent flow is already partially landed, so Day 4 has slack).

### Day 4 — Fri Apr 25 — Consent flow + JWT hook verification

Status: **mostly absorbed elsewhere — only the consent screen actually shipped on Day 4.** Tracked here so nothing is forgotten.

- ✅ Parent consent screen during onboarding (writes `consent_records` append-only) — shipped earlier in the onboarding flow (PR #8), not as its own Day 4 slice.
- ⏭️ **Slice C2 — `feat/log-event-consent-filter`:** moved to **Day 7**. `logEvent` still has no caller writing `prompt_text` / `response_text` until Chatty, so building C2 now would violate the "no abstraction without a caller" rule in `CLAUDE.md`.
- ⏭️ **End-to-end JWT-hook verification via `logEvent`:** moved to **Day 7**. The JWT-claim half is already proven by `lib/onboarding/setActiveChild.test.ts`; the round-trip "log an event as the parent session and confirm `pseudonym_id` lands in `events`" test piggybacks on Chatty's first real caller.
- ⏭️ **COPPA-gate verification (`ai_logging` off ⇒ `prompt_text` null in `ai_interactions`):** blocked until Day 7 because nothing writes `ai_interactions` until C3 / Chatty. Lands with that slice.
- **Ship (revised):** consent screen done; remaining verifications absorbed into Day 7 alongside their natural callers.

### Day 5 — Sat Apr 26 — Platformer engine

- Canvas-based platformer driven entirely by a JSON `GameConfig` (character, levels, hazards, collectibles, colors, sounds).
- 3 pre-built levels, default character, one hazard type, coins.
- Arrow-key movement, jump, win/lose states.
- **Ship:** config-in, playable-game-out. No editor UI yet.

### Day 6 — Sun Apr 27 — Editor: live preview wired to config

- Editor renders the engine from a config stored in React state.
- Manual control panel (dev-only, hidden in demo) to mutate config and confirm preview updates live.
- Save button persists config to `projects.game_state`.
- **Ship:** editing config → preview updates → save round-trips.

### Day 7 — Mon Apr 28 — Chatty: structured edits

Now also absorbs the deferred Day 4 verifications (see Day 4 above) — Chatty is the first real caller for all of them, so they land in the same slice family.

- Chat panel UI (shadcn).
- Claude API call with a tool/schema that emits structured edits to `GameConfig` (not free-form code).
- **Slice C2 — `feat/log-event-consent-filter` (rescheduled from Day 4):** look up the child's active consent scopes and strip payload fields not permitted by scope (e.g., `ai_logging` off ⇒ strip `prompt_text` / `response_text`). Zone 2 integration test covering allowed + denied cases. Lands before C3 since C3 builds on it.
- **Slice C3 — `feat/log-event-detail-tables`:** extend `logEvent` so `ai_interaction` / `safety_event` event types also write a row to their detail table, with the `events.id` as the parent. Zone 2 integration test.
- **`lib/encryption.ts`:** AES-GCM helpers, key from `FMS_SAFETY_ENCRYPTION_KEY` (local) / Supabase Vault (prod). Zone 1 unit tests (round-trip, wrong-key rejection).
- Apply edits to config state; log each exchange via `logEvent` as `ai_interaction`.
- Basic prompt filter (disallow list) before the API call; on trip, write `safety_event` with `trigger_content_encrypted` set via the encryption lib.
- **End-to-end JWT-hook verification via `logEvent` (rescheduled from Day 4):** with the parent signed in via the real auth flow, call `logEvent` and assert `pseudonym_id` in the resulting `events` row matches the JWT claim. One Zone 4 integration test.
- **COPPA-gate verification (rescheduled from Day 4):** with `ai_logging` off, an `ai_interaction` write through `logEvent` produces `prompt_text = null` / `response_text = null` in `ai_interactions`. Zone 2 integration test using the C2 + C3 path together.
- **Ship:** kid types "make him jump higher" → jump velocity changes → game updates; flagged prompt writes encrypted `safety_event`; logged Day 4 verifications green.

### Day 8 — Tue Apr 29 — Image generation with approve/retry gate

- DALL-E call from server route; return image URL (not yet stored).
- Dialog: preview + **Use this** / **Try again** / **Cancel**.
- On accept: upload to Supabase Storage, write URL into `GameConfig` (character sprite or background).
- On reject / cancel: discard; do not upload. Log attempt as `ai_interaction` with accepted/rejected state.
- **Ship:** kid generates a dragon sprite, rejects two, accepts one; accepted one appears in the game.

### Day 9 — Wed Apr 30 — Play mode + polish pass 1

- Full-screen play mode (hide editor, show game only, Esc to return).
- Loading states, error toasts, empty states.
- Brand-ish styling pass (fonts, colors, Chatty avatar).
- **Ship:** demo-grade visual polish on the happy path.

### Day 10 — Thu May 1 — End-to-end rehearsal + safety hardening

- Full walkthrough: signup → onboarding → new game → 5 Chatty edits → 1 image gen → save → play.
- Fix every jank. Add sensible rate limits to image gen.
- Deploy to Vercel preview; test on the actual demo machine/network.
- **Ship:** stage-ready build on a URL.

### Day 11 — Fri May 2 — Buffer + rehearsal

- Buffer day for any Day 1–10 slippage.
- Demo script rehearsal; record a backup video in case live fails.
- Final deploy to production.
- **Ship:** demo locked. No code changes after EOD.

### Sat May 3 — Demo day

- No code. Rehearse. Present.

### Risk log / cut-list if behind

Cut in this order if running out of runway:
1. Sound bindings (Chatty can still change colors/levels/character).
2. Background image gen (keep character sprite gen only).
3. Visual polish pass (Day 9) compresses to 2 hours.
4. If Day 7 slips: Chatty ships with a hardcoded edit menu (buttons, not chat) for the demo.

## May 3 MVP scope (locked — see `docs/product/mvp-plan.md`)

- Platformer template only. No freeform AI code gen. No top-down template.
- Chatty edits a fixed JSON schema (character, level, colors, sounds). AI does not write game code.
- Image generation in scope, with **approve/retry gate**: generated image shown to kid; only on "Use this" does it upload + apply. Rejected bytes not retained.
- Parent onboarding + single child profile. No parent dashboard. No shareable links.

## Decisions locked (don't re-open without reason)

- Parent-only auth (kids never log in); email/password + Google OAuth via Supabase
- Pseudonymization from day one; `pseudonym_id` injected into JWT via custom access token hook
- COPPA-gated raw text: `ai_interactions.prompt_text` / `response_text` nullable, require `ai_logging` consent scope
- Safety trigger content encrypted at rest (AES-GCM, app-layer, key from Supabase Vault)
- Append-only `events` table as canonical research log; heavy text in detail tables (`ai_interactions`, `safety_events`)
- Append-only `consent_records` (revocations are new rows, never updates)
- `slate` as shadcn base color
