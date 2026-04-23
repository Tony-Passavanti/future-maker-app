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

## Decisions locked (don't re-open without reason)

- Parent-only auth (kids never log in); email/password + Google OAuth via Supabase
- Pseudonymization from day one; `pseudonym_id` injected into JWT via custom access token hook
- COPPA-gated raw text: `ai_interactions.prompt_text` / `response_text` nullable, require `ai_logging` consent scope
- Safety trigger content encrypted at rest (AES-GCM, app-layer, key from Supabase Vault)
- Append-only `events` table as canonical research log; heavy text in detail tables (`ai_interactions`, `safety_events`)
- Append-only `consent_records` (revocations are new rows, never updates)
- `slate` as shadcn base color
