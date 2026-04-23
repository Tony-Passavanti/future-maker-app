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

## 2. Build `lib/logEvent.ts` + encryption helpers

- `lib/logEvent.ts` — takes `{ child_profile_id (or pseudonym_id from JWT), event_type, payload }`; resolves pseudonym_id; filters payload fields by active consent scopes; inserts into `events` (and detail table if applicable)
- `lib/encryption.ts` — AES-GCM helpers for `safety_events.trigger_content_encrypted`; key from Supabase Vault (prod) or env var (local)
- TypeScript domain types for the event envelope + per-`event_type` payload shapes
- Unit tests for both (once #0 is decided)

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

### Day 1 — Tue Apr 22 (today) — Foundation: logging + encryption

- `lib/encryption.ts` — AES-GCM helpers, key from `FMS_SAFETY_ENCRYPTION_KEY`. Unit tests.
- `lib/logEvent.ts` — resolves `pseudonym_id` from JWT, filters payload by active consent scopes, writes to `events` + optional detail table. Unit tests against local Supabase.
- Domain types for event envelope + per-`event_type` payloads.
- **Ship:** both libs importable and tested.

### Day 2 — Wed Apr 23 — Parent auth + child profile creation

- Supabase email/password signup + login pages (shadcn form).
- Onboarding flow: signup → create single `child_profile` → grant default consent scopes (including `ai_logging`) → land on "My Games."
- Route guards: unauthenticated → `/login`; authenticated without child → `/onboarding`.
- **Ship:** parent can sign up, child profile created, JWT carries `pseudonym_id`.

### Day 3 — Thu Apr 24 — App shell + routing

- Top-level layout, nav, "My Games" list (reads `projects` for the child).
- **New Game** button → creates a project from the Platformer template → redirects to editor.
- Editor shell: split layout (preview 60 / Chatty 40), placeholder content.
- Shadcn adds: `input label card dialog form select dropdown-menu sonner`.
- **Ship:** full route tree navigable end-to-end.

### Day 4 — Fri Apr 25 — Consent flow + JWT hook verification

- Parent consent screen during onboarding. Writes to `consent_records` (append-only).
- Verify JWT hook end-to-end: log an event as the kid's parent session, confirm `pseudonym_id` lands in `events`.
- Verify COPPA gate: with `ai_logging` off, `prompt_text` is `null` in `ai_interactions`.
- **Ship:** data foundation provably working in the app, not just in migrations.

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

- Chat panel UI (shadcn).
- Claude API call with a tool/schema that emits structured edits to `GameConfig` (not free-form code).
- Apply edits to config state; log each exchange via `logEvent` as `ai_interaction`.
- Basic prompt filter (disallow list) before the API call; on trip, write `safety_event` with encrypted trigger content.
- **Ship:** kid types "make him jump higher" → jump velocity changes → game updates.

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
