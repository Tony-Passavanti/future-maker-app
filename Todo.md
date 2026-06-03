# FMS — Next Steps

Ordered by priority. Review this file at the start of each session before picking up work.

## Where we are right now (2026-05-02, Day 9 in progress)

- **Sprint status:** Day 8 is fully closed. Day 9 has shipped game rename from the editor header, editor session open/close tracking, session_id threading through event writes, full-screen play mode with follow-up review fixes, and polish for loading states plus toasts.
- **Last merged:** PR #47 (fixes from PR #46 review: preserve editor state during play mode and pause the hidden editor preview).
- **Days 1-3:** shipped on schedule (Slices A, C1, D1, D2, D3a-d).
- **Day 3 rollover (app shell + my-games + New Game + editor shell):** shipped post-Day-3 as Slices E1-E5 (PRs #16, #17, #18, #19, #20, #22) by Day 5 morning.
- **Day 4:** mostly absorbed elsewhere; see Day 4 section below for what shipped vs. moved to Day 7.
- **Day 5:** Platformer engine shipped in PR #24.
- **Day 6:** live Platformer config editor shipped in PR #26.
- **Up next:** Continue Day 9 with the remaining G7 brand pass wrap-up.
- **Decisions locked / MVP scope:** unchanged (see bottom of file).

---

## ✅ 0. Claude / dev workflow

**Done.** `AGENTS.md` is the definitive entry point. Conventions live in
`docs/development/workflow.md` (git, PR rules, pre-commit Codex review loop,
env, file naming, dev-server policy, Node version pin, formatter / linter setup)
and in `docs/development/tdd-rules.md` (per-zone test approach). `CLAUDE.md`
only points agents back to `AGENTS.md`.

---

## Done: 1. Initialize Supabase locally + apply migrations

**Done.** `supabase init` ran; `[auth.hook.custom_access_token]` registered in `supabase/config.toml`; eight migrations apply cleanly via `supabase db reset`; `supabase/seed.sql` populates `consent_scope_catalog`; types generated to `types/database.types.ts`. JWT hook later required two follow-up fix migrations (ambiguous-ref + `SECURITY DEFINER`) - both shipped. Day 6 added `projects.game_state` for persisted Platformer config.

---

## 2. Build `lib/logEvent.ts` (sliced)

Split into three slices, each landing with its caller (no code without a live caller):

- ✅ **C1 — basic insert (Day 1, PR #5):** `logEvent({ childProfileId, eventType, payload })` resolves `pseudonym_id` from `child_profiles` and inserts one row in `events`. No consent filtering, no detail tables. Zone 2 integration test in `lib/logEvent.test.ts`.
- ⏭️ **C2 — consent filtering (Day 7, when Chatty becomes the first live caller):** applies active-consent-scope filter to the payload before insert (e.g., `ai_logging` off ⇒ strip `prompt_text` / `response_text`). Originally scheduled for Day 4 alongside the consent UI; rescheduled because the consent UI itself shipped during onboarding (no separate Day 4 slice was needed) and `logEvent` still has no caller writing prompt/response text until Chatty.
- ⏭️ **C3 — detail tables (Day 7, when Chatty lands):** optional write to `ai_interactions` / `safety_events` detail rows alongside the `events` row.

### `lib/encryption.ts` — landed in Day 7 F5

AES-GCM helpers for `safety_events.trigger_content_encrypted`. Landed with Chatty's first safety-event caller in F5, preserving the "no hypothetical future needs" rule in `CLAUDE.md`.

---

## 3. Add core shadcn components

Add **on demand** as each component gets a live caller (per the no-abstraction-without-caller rule). Original list was: button, input, label, form, card, dialog, dropdown-menu, select, toast.

- ✅ `button`, `card`, `input`, `label`, `dropdown-menu` — added during Slices D1, D2, E1, E2, E3.
- ⏭️ `form`, `dialog`, `select`, `sonner` (toast) — add when their first caller lands. Likely Day 8 (image-gen approve/retry dialog) for `dialog`, Day 9 (toasts) for `sonner`.

---

## ✅ 4. Set up git remote + push to GitHub

**Done.** Repo at `https://github.com/Tony-Passavanti/future-maker-app`. Branch and merge policy lives in `docs/development/workflow.md`; pre-commit Codex review loop is in place.

⏭️ **Vercel preview deploys** — still TODO; planned for Day 10 alongside the demo-grade deploy.

---

## Current foundation (verified 2026-04-26)

- **Schema:** 8 migrations in `supabase/migrations/` (identity + consent, projects + sessions, events + detail tables, RLS, JWT hook, JWT-hook ambiguous-ref fix, projects RLS via JWT pseudonym_id claim, `projects.game_state`).
- **Seed:** `supabase/seed.sql` populates `consent_scope_catalog`.
- **Stack:** Next.js 16.2 + Turbopack + Tailwind v4 + TypeScript; Vitest for Zone 1/2/4 tests; Playwright for Zone 3.
- **shadcn:** `base-nova` style, `slate` base color, `lucide` icons, CSS variables. Components added so far: button, card, input, label, dropdown-menu.
- **Working features (post-merge):** see `docs/product/working-features.md` — single source of truth for what runs end-to-end today.

## May 3 sprint — 11-day plan (Apr 22 → May 3, 2026)

One slice per day where possible. Each day's deliverable must ship: test + lint + typecheck green, merged to `main`. If a day slips, the next day compresses — do not push the demo date.

### Day 1 — Apr 22 / 23 — Foundation: event logging ✅ shipped

- ✅ **Slice A — `chore/vitest-bootstrap` (PR #3):** Vitest + `@vitest/ui` installed, `npm test` wired, smoke test.
- ✅ **Slice C1 — `feat/log-event-basic` (PR #5):** `logEvent` inserts an `events` row with `pseudonym_id` resolved from `child_profile_id`. Zone 2 integration test in `lib/logEvent.test.ts`.
- ✅ **Encryption lib landed in Day 7 F5.** The first caller is Chatty's encrypted `safety_event` path for blocked prompts.

Consent filtering (Slice C2) and detail-table writes (Slice C3) land with their callers on Day 7 (see §2 above and Day 4 below).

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

### Day 3 — Thu Apr 24 — Login + route guards, then app shell + routing ✅ shipped (with rollover)

**Slice D3 — rolled over from Day 2 — ✅ all merged:**

- ✅ **D3a (PR #11):** `/my-account` parent account hub.
- ✅ **D3b (PR #12):** `/login` page with `signInWithPassword`.
- ✅ **D3c (PR #13):** default-deny route guards in `proxy.ts`.
- ✅ **D3d (PR #14):** sign-out button on `/my-account` (later moved into the header in E2).

**Original Day 3 (app shell + my-games + New Game + editor shell) — rolled forward to Day 5 morning, shipped as Slices E1–E5:**

- ✅ **E1 (PR #16):** App shell `(app)` route group with logo + wordmark header.
- ✅ **E2 (PR #17):** Sign-out moved into header dropdown.
- ✅ **E3a (PR #18):** Projects RLS uses JWT `pseudonym_id` claim — fixed a latent policy bug discovered when E3b first tried to read projects.
- ✅ **E3b (PR #19):** `/my-games` renders the active child's projects (cards + empty state).
- ✅ **E4 (PR #20):** New Game button creates a Platformer project (auto-named).
- ✅ **E5 (PR #22):** Editor shell at `/games/[id]` (preview + Chatty placeholders).

**Ship (met):** login + guards green; full route tree (`/signup` → `/onboarding` → `/my-account` → `/my-games` → `/games/[id]`) navigable end-to-end with RLS-enforced ownership.

### Day 4 — Fri Apr 25 — Consent flow + JWT hook verification

Status: **mostly absorbed elsewhere — only the consent screen actually shipped on Day 4.** Tracked here so nothing is forgotten.

- ✅ Parent consent screen during onboarding (writes `consent_records` append-only) — shipped earlier in the onboarding flow (PR #8), not as its own Day 4 slice.
- ⏭️ **Slice C2 — `feat/log-event-consent-filter`:** moved to **Day 7**. `logEvent` still has no caller writing `prompt_text` / `response_text` until Chatty, so building C2 now would violate the "no abstraction without a caller" rule in `CLAUDE.md`.
- ⏭️ **End-to-end JWT-hook verification via `logEvent`:** moved to **Day 7**. The JWT-claim half is already proven by `lib/onboarding/setActiveChild.test.ts`; the round-trip "log an event as the parent session and confirm `pseudonym_id` lands in `events`" test piggybacks on Chatty's first real caller.
- ⏭️ **COPPA-gate verification (`ai_logging` off ⇒ `prompt_text` null in `ai_interactions`):** blocked until Day 7 because nothing writes `ai_interactions` until C3 / Chatty. Lands with that slice.
- **Ship (revised):** consent screen done; remaining verifications absorbed into Day 7 alongside their natural callers.

### Day 5 - Sat Apr 26 - Platformer engine - shipped

- Canvas-based platformer driven entirely by a JSON `GameConfig` (character, levels, hazards, collectibles, colors).
- 3 pre-built levels, default character, one hazard type, coins.
- Arrow-key movement, jump, death on hazards, collect coins, level-complete, and game-complete states.
- Level-complete message appears, then auto-advances to the next level and waits for Space before starting.
- **PR #24:** playable Platformer preview renders in the editor shell.
- **Ship (met):** config-in, playable-game-out. No saveable editor UI in this slice.

The editor shell at `/games/[id]` (E5) already had the preview pane reserved; Day 5's engine renders into it. Day 6 wired real React state and persistence on top.

### Day 6 - Sun Apr 27 - Editor: live preview wired to config - shipped

- Editor renders the engine from a config stored in React state.
- Manual control panel mutates Level 1 name and character color; preview updates live.
- Save button persists config to `projects.game_state`.
- Save path scopes writes by the active child's resolved `pseudonym_id`.
- Platformer config validation is bounded and persisted payloads are normalized so unknown client keys are stripped.
- Editable controls are disabled during save to avoid stale save-status races.
- **PR #26:** live Platformer config editing and save round-trip.
- **Ship (met):** editing config -> preview updates -> save round-trips.

### Day 7 — Mon Apr 28 — Chatty: structured edits

Now also absorbs the deferred Day 4 verifications (see Day 4 above) — Chatty is the first real caller for all of them, so they land in the same slice family.

- Chat panel UI (shadcn).
- Claude API call with a tool/schema that emits structured edits to `GameConfig` (not free-form code).
- **Slice C2 — `feat/log-event-consent-filter` (rescheduled from Day 4):** look up the child's active consent scopes and strip payload fields not permitted by scope (e.g., `ai_logging` off ⇒ strip `prompt_text` / `response_text`). Zone 2 integration test covering allowed + denied cases. Lands before C3 since C3 builds on it.
- **Slice C3 — `feat/log-event-detail-tables`:** extend `logEvent` so `ai_interaction` / `safety_event` event types also write a row to their detail table, with the `events.id` as the parent. Zone 2 integration test.
- ✅ **F5 — `lib/encryption.ts`:** AES-GCM helpers, key from `FMS_SAFETY_ENCRYPTION_KEY` (local) / Supabase Vault (prod). Zone 1 unit tests cover round-trip and wrong-key rejection.
- Apply edits to config state; log each exchange via `logEvent` as `ai_interaction`.
- ✅ **F5 — Basic prompt filter:** deterministic disallow list runs before the API call; blocked prompts do not call Claude, do not mutate `projects.game_state`, and write `safety_event` with `trigger_content_encrypted` set via the encryption lib.
- **End-to-end JWT-hook verification via `logEvent` (rescheduled from Day 4):** with the parent signed in via the real auth flow, call `logEvent` and assert `pseudonym_id` in the resulting `events` row matches the JWT claim. One Zone 4 integration test.
- **COPPA-gate verification (rescheduled from Day 4):** with `ai_logging` off, an `ai_interaction` write through `logEvent` produces `prompt_text = null` / `response_text = null` in `ai_interactions`. Zone 2 integration test using the C2 + C3 path together.
- **Ship:** kid types "make him jump higher" → jump velocity changes → game updates; flagged prompt writes encrypted `safety_event`; logged Day 4 verifications green.

### Day 8 — Tue Apr 29 — Image generation with approve/retry gate

- ✅ First slice: OpenAI image-generation preview path from Chatty. Playwright uses `FMS_FAKE_IMAGE_GENERATION=1`; real usage reads `OPENAI_API_KEY`.
- ✅ Dialog: preview + **Use this** / **Try again** / **Cancel**.
- OpenAI GPT Image call from server action; return image data URL for approval.
- ✅ On preview: store generated image bytes in private Supabase Storage; on accept: verify the signed preview token, promote the image to public storage, and write the public URL into `GameConfig.character.spriteUrl`.
- ✅ On reject / cancel: cleanup of private preview objects + log attempt as `ai_interaction` with accepted/rejected state.
- **Ship:** kid generates a dragon sprite, rejects two, accepts one; accepted one appears in the game.
- **Credential boundary:** the app's `OPENAI_API_KEY` is for user-requested
  image generation inside the app only. Asset-factory warehouse generation runs
  through Codex-managed image generation access and must not use the app's local
  runtime credentials.

**Day 8 follow-ups (deferred from PR #37 / #38 reviews):**

- ✅ Wrap the accept-path `logEvent` call in `acceptChattyImagePreviewForUser` in try/catch so an observability failure (RPC outage, network blip) cannot break the user-visible accept response after the sprite has already been persisted. Slice added a Vitest case where `logEvent` throws and the action still returns `{ ok: true }` plus a one-line `console.error` breadcrumb.
- ✅ In `rejectChattyImagePreviewForUser`, add a `console.warn` on the invalid-token branch so HMAC-secret-rotation deploy mismatches leave a server-side breadcrumb instead of silently no-op'ing every reject (which would also leak staged bytes indefinitely). Slice added a Vitest case spying `console.warn` on a tampered token.

### Day 9 — Wed Apr 30 — Play mode + polish + sessions + admin

Original Day 9 was play mode + polish only. Expanded 2026-05-02 to also cover
session tracking, game rename, and a read-only admin dashboard so the demo
walkthrough can be reviewed end-to-end. Slice order below; one PR per slice.

- ✅ **G1 — Rename game (editor header):** pencil icon to the right of the
  title on `/games/[id]` with `title="Edit Name"`; click → inline editable
  input → server action updates `projects.name`. RLS already scopes by
  `pseudonym_id`. Shipped in PR #44.
- ❌ **G2 — Rename game (`/my-games` card):** intentionally skipped; the
  `/my-games` card rename affordance is out of scope for this demo.
- ✅ **G3 — Open/close session on editor mount:** insert one `sessions` row
  when `/games/[id]` loads; close on unmount / route-change / `visibilitychange`
  via `navigator.sendBeacon` best-effort. One session = one sitting (edit and
  play interleave inside it). Shipped in PR #45.
- ✅ **G4 — Thread `session_id` through event writes:** add `session_id`
  parameter to `logEvent` and the three RPCs (`log_ai_interaction_event`,
  `save_chatty_edit_event`, `log_safety_event`); editor passes the active
  session id from G3 into chatty + image + save call sites.
- ✅ **G5 — Full-screen play mode:** hide editor chrome, render game only,
  Esc to return. Logs `play_started` / `play_ended` events tied to the active
  `session_id` (no new session row — see G3 reasoning). Shipped in PR #46;
  review fixes shipped in PR #47.
- ✅ **G6 — Polish: loading + empty + error toasts:** add `sonner` (deferred
  shadcn from §3 above); toasts on save success/failure and image-gen failure;
  skeletons on `/my-games` and editor load.
- **G7 — Brand styling pass:** per `docs/development/brand.md` — fonts,
  colors, animated wordmark, Chatty avatar. Applies to header, auth screens,
  splash/empty states. Split into sub-slices:
  - ✅ **G7a — Brand foundation:** DM Sans + Bricolage Grotesque wired via
    `next/font`; brand palette CSS vars; `--primary` → brand blue, `--accent`
    → brand purple; slate retained for neutral chrome.
  - ✅ **G7b/c/d — Wordmark + auth/onboarding pass (combined):** built
    `<FutureMakerWordmark>` with per-letter brand-palette color cycle and
    `prefers-reduced-motion` fallback; dropped on `/signup` and `/login`
    below the rocket; typography + spacing pass on signup, login, and
    onboarding (`CardTitle` to `text-2xl`, vertical rhythm to `gap-8`).
  - ✅ **G7e — App shell header polish.**
  - ✅ **G7f — `/my-account` restyle.**
  - ✅ **G7g — Editor chrome polish (Chatty panel, toolbar, save bar).**
  - ✅ **G7h — Empty / loading states + sonner toast theme.**
- ✅ **G8 — Admin dashboard: session list:** `/admin` route gated by an email
  allowlist in `FMS_ADMIN_EMAILS` env var (`.env.example` adds the empty key;
  real value in `.env.local` only). Lists recent sessions: child pseudonym,
  project name, opened/closed timestamps, event count. Read-only.
- ✅ **G9 — Admin: session detail drill-down:** `/admin/sessions/[id]` shows
  the event timeline for one session — chatty prompts + responses, image gen
  attempts (accepted/rejected), saves, safety events. Decrypts
  `safety_events.trigger_content_encrypted` server-side for display.

- **Ship:** demo-grade visual polish on the happy path; every Chatty edit,
  image-gen attempt, and play burst attributable to a `sessions` row visible
  in the admin view.

### Day 10 — Thu May 1 — End-to-end rehearsal + safety hardening

- Full walkthrough: signup → onboarding → new game → 5 Chatty edits → 1 image gen → save → play.
- Fix every jank.
- ✅ Add sensible rate limits to image gen: each child can reserve up to five
  Chatty image preview requests per rolling 15 minutes before OpenAI is called.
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

## Post-MVP cleanup backlog

Captured so these follow-up items are not lost. Each item should become its own
focused implementation slice with the normal Plan -> Implement -> Review loop
when picked up.

- **Adult account navigation:** remove the `My Games` header link when the user
  is viewing only the adult account surface, because it currently jumps directly
  to the active child's games.
- **Game viewport sizing:** expand the game screen's visible play area so the
  rendered viewport matches the available page or game-section space instead of
  showing a small cropped portion of the larger map.
- **Editor-mode playability:** explore allowing the game to be played directly
  from the editor preview instead of requiring full-screen play mode.
- **Generated asset rights/licensing gate:** before any public or commercial
  launch, confirm the rights to use, redistribute, and retain generated game
  assets produced through the Codex image generation tool / GPT Image models.
  Record the final decision in
  `docs/Planning/asset-factory/imagine-gen-license.md`.

## May 3 MVP scope (locked — see `docs/product/mvp-plan.md`)

- Platformer template only. No freeform AI code gen. No top-down template.
- Chatty edits a fixed JSON schema (character, level, colors, sounds). AI does not write game code.
- Image generation in scope, with **approve/retry gate**: generated image shown to kid from private temporary storage; only on "Use this" does it promote to public storage and apply. Rejected bytes should not be retained long term.
- Parent onboarding + single child profile. No parent dashboard. No shareable links.

## Decisions locked (don't re-open without reason)

- Parent-only auth (kids never log in); email/password + Google OAuth via Supabase
- Pseudonymization from day one; `pseudonym_id` injected into JWT via custom access token hook
- COPPA-gated raw text: `ai_interactions.prompt_text` / `response_text` nullable, require `ai_logging` consent scope
- Safety trigger content encrypted at rest (AES-GCM, app-layer, key from Supabase Vault)
- Append-only `events` table as canonical research log; heavy text in detail tables (`ai_interactions`, `safety_events`)
- Append-only `consent_records` (revocations are new rows, never updates)
- `slate` retained as shadcn neutral chrome (`--muted`, `--border`, `--secondary`); `--brand-blue-strong` (`#2D6BB8`) for `--primary` / `--ring`, `--brand-purple-strong` (`#7553BF`) for `--accent`. Strong companions to canonical brand-blue / brand-purple keep white text on default buttons / Chatty bubbles / DropdownMenu focus surfaces above WCAG AA (4.5:1). Original "`slate` as shadcn base color" decision relaxed for G7 brand pass on 2026-05-02 (see G7a in Day 9).

## G7 follow-ups (post-MVP / nice-to-have)

- **Brand palette color space:** brand colors are stored as hex (`--brand-*`) while neutrals stay oklch. Tailwind v4 opacity modifiers and `color-mix()` interpolate slightly differently across spaces. If interpolation issues surface, convert brand hex → oklch.
- **Dark-mode contrast review:** `--brand-blue-strong` and `--brand-purple-strong` were tuned for WCAG AA on the light theme (white background). Dark mode currently reuses them on dark backgrounds, where contrast is different. Dark mode is not user-toggleable in MVP, so deferred. Revisit if dark mode ships.
