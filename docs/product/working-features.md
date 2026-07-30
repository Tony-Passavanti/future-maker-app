# Working Features

High-level source of truth for what actually works in the app today and how to
prove it. User-visible slices update this file before opening their PR unless
an accepted parallel ExecPlan assigns the update to a later serialized slice;
see `docs/development/workflow.md` -> "Last step of every slice."

Reflects: AI-first semantic starter creation Phase 2 through S8, Arcade Hazard
Variety Phase 1.5 through H14, and asset-factory batch-005.

---

## Prerequisites for anything below

1. **Node 25.0.0** — `nvm use` (via `.nvmrc`).
2. **Local Supabase running** — `supabase start` (or `npx supabase start`). All migrations in `supabase/migrations/` apply on reset/first-start.
3. **`.env.local` populated** — `supabase status -o env` and copy the relevant keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). See `docs/development/env.md` for the canonical key list.
4. **Dependencies installed** — `npm install`.

---

## Features that work

### Parent signup

Email + password creates an `auth.users` row and a matching `public.accounts` row, then redirects to `/onboarding`. The page also renders an "Already have an account? Sign in" link to `/login` for returning parents who hit signup by mistake.

- Route: `app/signup/page.tsx`
- Action: `app/signup/actions.ts`
- Client factories: `lib/supabase/{server,browser,admin}.ts`
- Auth cookies refreshed by `proxy.ts` (renamed from `middleware.ts` per Next 16).
- Auth cookies are **session-only** — `maxAge`/`expires` stripped in both cookie-writing call-sites so closing the browser signs the parent out. Tab-to-tab sharing inside the same browser still works.

If local Supabase Auth cannot be reached, the form stays on `/signup` and shows
"Sign up is temporarily unavailable. Please try again." instead of a Next.js
runtime error.

The signup page uses the shared branded entry layout: rocket/wordmark branding,
parent-focused supporting copy, a polished form surface, and responsive spacing
that keeps the form usable on mobile.

**How to test**

- E2E: `npx playwright test tests/e2e/signup.spec.ts` — also asserts auth cookies have `expires === -1` (session-only).
- Manual: start dev server (`npm run dev`), go to `http://localhost:3000/signup`, submit with any email + ≥8-char password. Expect redirect to `/onboarding`. Close the last browser window for that profile, reopen — expect to be signed out.

- Action boundary: `npm test -- app/signup/actions.test.ts` - covers the unreachable Supabase Auth path.
- E2E smoke: `npx playwright test tests/e2e/auth-pages-accessible.spec.ts` - asserts `/signup` and `/login` respond with the expected public auth page instead of a 404.

### Route guards (default-deny)

`proxy.ts` enforces who can reach what:

- **Public** (no auth required): `/signup`, `/login`, `/auth/*` (reserved for OAuth callbacks).
- **Onboarding-open** (authed-without-child can reach, in addition to public): `/onboarding`.
- **Protected** (authed + active child profile required): everything else, including `/`, `/my-account`, and `/my-games`. Visiting `/` as an auth-with-child parent renders `app/page.tsx`, a one-line RSC that redirects to `/my-account`; unauth or auth-no-child visitors are bounced by the proxy first.

Signal for "has an active child": `user.app_metadata.active_child_profile_id` — written by `setActiveChild` during onboarding, no DB roundtrip in the proxy. The same `getUser()` call still performs the session-cookie refresh that predates guards.

Redirect rules:

- Unauthenticated visitor to a protected route → `/login`.
- Authenticated parent without an active child → `/onboarding` (so onboarding itself still works).
- Authenticated parent with an active child → pass through.

The defensive `if (!user) redirect("/login")` previously in `app/my-account/page.tsx` was removed — the proxy is now the sole gate.

- Proxy: `proxy.ts`

**How to test**

- E2E: `npx playwright test tests/e2e/route-guards.spec.ts` — three branches (unauth, authed-without-child, authed-with-child).
- E2E: `npx playwright test tests/e2e/root-route.spec.ts` — `/` dispatches to `/login`, `/onboarding`, or `/my-account` based on auth state.
- Manual: in a clean browser, visit `/my-games` — should land on `/login`. Sign up but don't onboard, visit `/my-games` — should land on `/onboarding`. Complete onboarding, visit `/my-games` — should stay.

### Parent login

Existing parent signs in with email + password on `/login` (shadcn form, mirrors `/signup`). The action calls `supabase.auth.signInWithPassword` and redirects to `/my-account`. Bad credentials keep the parent on `/login`, clear the email/password fields, and show "The email or password was incorrect." instead of surfacing a Next.js error. Same session-only cookie rules apply (see "Parent signup" above — closing the browser signs the parent out). The page also renders a "No account? Sign up" link to `/signup` for first-time visitors.

- Route: `app/login/page.tsx`
- Action: `app/login/actions.ts`

If local Supabase Auth cannot be reached, the form stays on `/login` and shows
"Sign in is temporarily unavailable. Please try again." instead of a Next.js
runtime error.

The login page uses the same branded entry layout as signup, with returning
parent copy and a polished form surface.

**How to test**

- E2E: `npx playwright test tests/e2e/login.spec.ts` - covers successful login, the signup link, and bad-credential handling.
- Manual: start dev server, sign up a parent + complete onboarding, clear cookies (or close the browser), go to `/login`, submit the same credentials, expect redirect to `/my-account` with the child card visible.

- Action boundary: `npm test -- app/login/actions.test.ts` - covers the unreachable Supabase Auth path.
- E2E smoke: `npx playwright test tests/e2e/auth-pages-accessible.spec.ts` - asserts `/signup` and `/login` respond with the expected public auth page instead of a 404.

### Onboarding: child profile + consent

Logged-in parent submits child's display name, birth year, and consent checkboxes. The action:

1. Resolves the parent's `accounts` row from the authenticated user.
2. Creates one `child_profiles` row (with `age_bracket` derived from birth year via `lib/onboarding/ageBracket.ts`).
3. Creates one `user_pseudonyms` row.
4. Inserts one `consent_records` row with `scopes` = the checked catalog keys, `policy_version = '1.0'`, `mechanism = 'email_verify'`.
5. Writes `active_child_profile_id` into `auth.users.raw_app_meta_data`.
6. Force-refreshes the parent's session so the custom access token hook runs immediately — the new cookie carries `pseudonym_id` + `active_child_profile_id` claims before the redirect (without this, the claims don't appear until the next natural token refresh).
7. Redirects to `/my-account`.

**Consent scopes (matches seeded `consent_scope_catalog`):**

| Scope                | Default   | Description shown to parent                                                 |
| -------------------- | --------- | --------------------------------------------------------------------------- |
| `basic_analytics`    | ✓ checked | Anonymous session and feature usage data. Required for the app to function. |
| `ai_logging`         | ✓ checked | Storing prompt + AI response text. Required for AI features.                |
| `research_use`       | unchecked | Anonymized data used for research. Opt-out any time.                        |
| `anonymized_sharing` | unchecked | Sharing anonymized data with academic partners. Opt-out any time.           |

**Multi-child guard:** if the parent's account already has a (non-deleted) child profile, the action skips creation and redirects to `/my-account`. Multi-child support is explicitly post-MVP (see `docs/Planning/FMS Project Planning Hub.md` → "DEFERRED to Post-MVP").

The onboarding page shares the polished entry frame and rocket branding while
keeping the consent form visible and explicit before the parent continues.

- Route: `app/onboarding/page.tsx`
- Action: `app/onboarding/actions.ts`
- DB helper: `lib/onboarding/createChild.ts`
- Metadata helper: `lib/onboarding/setActiveChild.ts`
- Age-bracket helper: `lib/onboarding/ageBracket.ts`
- Scope constants: `lib/consent/scopes.ts`

**How to test**

- Unit: `npx vitest run lib/onboarding/ageBracket.test.ts` (4 pure-logic cases)
- Integration (Zone 2): `npx vitest run lib/onboarding/createChild.test.ts` — happy path + existing-child guard
- Integration (Zone 4 — real sign-in, decode JWT): `npx vitest run lib/onboarding/setActiveChild.test.ts` — asserts `pseudonym_id` claim lands in the access token
- E2E: `npx playwright test tests/e2e/onboarding.spec.ts` and `npx playwright test tests/e2e/my-account.spec.ts`
- Manual: sign up → fill name + birth year → keep defaults → Continue → land on `/my-account`. In browser devtools, decode `sb-*-auth-token` cookie to confirm `pseudonym_id` claim is present.

### App shell (protected routes)

`/my-account`, `/my-games`, and any future protected route render inside a shared shell defined by the `(app)` route group. The shell renders a top header with the 40px rocket logo in a subtle brand-blue treatment, the static `font-heading` "Future Maker Studio" wordmark per `docs/development/brand.md`, a route-aware primary nav, and a right-aligned **Account** dropdown menu containing **Sign out**. The primary **My Games** nav link is hidden on `/my-account` so the adult account surface does not jump directly into the active child's library outside the child card **Play** action. Public routes (`/`, `/signup`, `/login`, `/onboarding`) stay outside the shell. Route-level loading skeletons for `/my-games` and `/games/[id]` use the same polished app-card chrome as their loaded screens.

- Layout: `app/(app)/layout.tsx`
- Header: `components/AppShellHeader.tsx`
- Primary nav (client island): `components/AppShellPrimaryNav.tsx`
- Account menu (client island): `components/UserMenu.tsx`
- Sign-out action (layout-scoped server action): `app/(app)/actions.ts`

**How to test**

- E2E: `npx playwright test tests/e2e/app-shell.spec.ts` — asserts the header banner with logo + wordmark renders on `/my-account` and `/my-games`, and that `/my-account` hides the primary **My Games** nav link while preserving the child card **Play** path.
- Manual: protected pages should show the static Bricolage Grotesque header wordmark; the animated "I am a Future Maker" wordmark remains limited to auth branding surfaces.

### `/my-account` (parent account hub)

Post-login / post-onboarding landing. Renders a scannable workspace header and lists the parent's (non-deleted) child profiles as cards with brand heading hierarchy and app-card chrome. Each card has a **Play** button that navigates to `/my-games`. For MVP there is exactly one card; the list markup is already plural so multi-child is a data change, not a layout change.

Data read uses the authed-user server client (`createClient()`), so the `child_profiles_owner_select` RLS policy is the gate — no service role used on this page. Auth + child-profile gating is enforced by `proxy.ts` (see "Route guards" above); any request that reaches this page is an authenticated parent with an active child.

- Route: `app/(app)/my-account/page.tsx`
- Sign-out is in the app shell header (see "App shell" above), not on this page anymore.

**How to test**

- E2E: `npx playwright test tests/e2e/my-account.spec.ts` — asserts the child card renders after onboarding and **Play** navigates to `/my-games`.

### `/games/[id]` (Pixi JSON editor shell)

Owned project routes resolve the project engine explicitly from
`projects.template_id` / `projects.genre`.
`new-engine-v1` / `top_down` projects render the V1 replacement editor shell,
while legacy `platformer-v1` / `platformer` projects continue to open the
existing Platformer editor. The route still validates malformed UUIDs before
querying Postgres, still relies on `projects_owner_select` RLS so non-owned
project rows stay hidden from ordinary client reads, and still opens an editor
session through `EditorSessionProvider`. The editor route itself resolves the
active child's pseudonym server-side before loading the project, so a stale
browser access token missing the `pseudonym_id` claim cannot make an owned game
404 after New Game or from `/my-games`. Saved V1 documents load from
`game_documents` / `game_document_versions`; Pixi projects without a saved V1
document still start from the default Forest Crossing starter document.

The current Pixi JSON editor surface shows:

- the default Forest Crossing starter document, `Forest Crossing Adventure`
- a Pixi preview pane mounted through `components/game-engine/GameCanvas.tsx`
  that keeps the preview shell at the active viewport's aspect ratio, centers
  the active viewport, and scales it up or down to use as much of the pane as
  possible without adding dark letterbox bands above or below the game
- a non-arcade Pixi camera viewport that follows the player, so only one
  half-width by half-height section of larger story maps is visible at a time
  and game assets render larger in the preview
- Pixi documents with an enabled `arcade-loop` use a fixed full-world camera,
  so arcade starters show the whole playable arena in editor preview and
  full-screen play mode instead of following the player through a cropped map
- a chat-first editor header with scene/object summary metadata and a
  "Chat-only editing" status badge
- a bundled V1 asset catalog seeded from copied Pixi runtime assets under
  `/game-engine-assets`, with the starter `hero-sprite` manifest entry
  resolving to `/game-engine-assets/player/idle/down.png`
- the bundled V1 asset catalog also includes `girl-avatar-sprite`, a
  compatible player-character avatar with eight-direction idle, walk, jump, and
  crouch frames under `/game-engine-assets/characters/girl-avatar`
- the bundled V1 asset catalog includes the first accepted asset-factory batch:
  moon-garden NPCs, props, a collectible, crystal pond tiles, an arcade catcher
  basket, falling arcade objects, a sparkle effect, a starfield background, and
  a HUD heart icon
- the bundled V1 asset catalog includes the second accepted asset-factory batch:
  a coral-cove diver, reef NPCs, props, a collectible, reef lagoon tiles, an
  arcade submarine, bubble/jellyfish arcade objects, a bubble-pop effect, a reef
  background, and an oxygen HUD icon
- the bundled V1 asset catalog includes the third accepted asset-factory batch:
  37 catch/avoid-only assets across four arcade themes, including four animated
  player objects, eight falling collectibles, eight falling hazards, four
  animated catch effects, four lane backgrounds, six HUD icons, and three
  warning/spawn markers; all 61 PNGs use `pixi-overhead-arcade-v1`
- the bundled V1 asset catalog includes the fourth accepted asset-factory batch:
  96 child-safe `pixi-overhead-arcade-v1` assets across eight arcade packs,
  including eight five-frame player objects, 16 collectibles, 16 hazards,
  eight harmless projectiles, 16 animated effects, eight backgrounds, 16 HUD
  icons, and eight animated warning markers; all 184 declared PNG files pass
  the batch dimension and alpha contract
- the bundled V1 asset catalog includes the fifth accepted asset-factory batch:
  96 child-safe `pixi-overhead-arcade-v1` assets in the Neon Nature Arcade
  pack, including 12 opaque playfield backgrounds, 18 props with 12 distinct
  arcade machines, 12 friendly mascots, 12 UI decorations, 12 reward items,
  12 hazards, three harmless projectiles, three celebration effects, and 12
  gameplay tools; every declared PNG passes the batch dimension, alpha/opacity,
  uniqueness, and provenance checks
- every QA-accepted factory entry from batches 001-005 is projected once into
  the runtime catalog with explicit `internal-prototype` eligibility; the
  generated projection and privacy-bounded fixture coverage report have
  repeatable `--check` commands
- document-owned starter terrain rows and palette entries that render forest
  boundary, grass, path, water, and forest-floor tiles from
  `GameDocument.assets` instead of renderer hardcoding
- starter trees, rocks, bushes, the bridge, mushrooms, the signpost, and the
  default treasure chest render from `GameDocument.assets` rather than
  primitive shape visuals
- starter collectibles render from the `gem-01` asset, the guide NPC renders
  from a tinted document asset, and the northeast exit is non-rendered gameplay
  geometry visible through terrain/path art
- player render frames select idle, walk, and jump image frames from the active
  `hero-sprite` animation manifest, including diagonal facing frames
- active interaction prompts render inside the Pixi scene using the
  `message-panel` asset from `GameDocument.assets` with high-contrast centered
  prompt text; the React prompt node is screen-reader/test-only instead of
  visible panel chrome
- the default starter render frame contains no primitive rectangle/circle
  items, and primitive document visuals are ignored by normal Pixi game-world
  rendering
- terrain walkability rules that block player movement through forest boundary
  and water tiles without rendering separate primitive creek or boundary
  rectangles
- no visible direct game-content controls for scene name, background, player
  name, player color, player speed, player jump height, or manual game Save
- a **Play** button that opens the current Pixi JSON game in full-screen play
  mode, expands the play viewport to the available overlay size, hides editor
  chrome while playing, and returns to the editor with Escape or **Back to
  editor** without losing Chatty draft text
- V1 editor event logging for play-mode enter/exit events with the active
  editor `session_id`
- a V1 Chatty pane that accepts bounded Pixi edit requests, applies supported
  structured operations to the live document, saves the new document version,
  and logs the interaction under the active editor session; the editor provides
  the single **Change with Chatty** header, so the panel starts at the
  conversation guidance instead of repeating an adjacent Chatty mini-header
- for Pixi arcade documents with an enabled `arcade-loop`, Chatty can change
  bounded starting lives with requests such as "Change lives to 5" and can set
  a bounded countdown timer with requests such as "Set the timer to 45
  seconds"; Chatty maps "Make the arcade harder" and "Make it easier" to one
  level at a time and maps exact very-easy/easy/normal/hard/very-hard requests
  to that level without changing hazard concurrency, frequency, global or named
  speed, motion, or type weights. Requests already at the minimum or maximum
  return server-owned unchanged guidance. "Add more hazards" increases only
  simultaneous hazard density by one, stopping at the smaller of five and the
  current game's pool capacity with server-owned unchanged guidance at that
  limit; repeating an already-explicit concurrency request also returns
  unchanged guidance without saving an identical document version. It does not
  change spawn frequency or expand a legacy pool. "Spawn
  more hazards" and "Spawn hazards more often" increase only pooled-hazard
  frequency by one 0.1 step, while "Spawn hazards less often" and "Make hazards
  spawn slower" decrease it by one step; requests stop at 0.5 or 2.0 with
  server-owned unchanged guidance and preserve difficulty, simultaneous
  density, speed, motion, hazard types, and spawn weights. The protected 5-7
  profile keeps its server-owned frequency with no explicit override. "Make
  hazards faster" and "Make hazards slower" adjust global pooled-hazard speed
  by one bounded 0.1 step. A request naming one unambiguous configured hazard
  label, such as "Make the rocks slower", adjusts only that type; unknown or
  ambiguous names and exact multipliers are declined. Both paths preserve
  difficulty, frequency, concurrency, motion, types, and spawn weights, and the
  protected 5-7 profile keeps its server-owned speed without an explicit
  override. "Make movement less predictable" advances global pooled-hazard
  motion by one closed deterministic step, while a request naming one
  unambiguous weave-capable type, such as "Make the snow clumps zigzag", changes
  only that type's future activations to the closed straight-plus-weave subset.
  Unknown or ambiguous names, unsupported profiles, combined motion edits, and
  requests beyond `varied` are declined; the protected 5-7 profile remains
  straight-only with no named override. A request to add more of one
  unambiguous existing hazard label increases that type's observable abundance:
  one-type games gain one simultaneous pool member up to their bounded pool
  capacity, while multi-type games increase only that type's relative spawn
  weight by one up to five. Unknown or ambiguous labels are declined, boundary
  requests return server-owned unchanged guidance, and no path adds a new type
  or changes difficulty, frequency, speed, or motion. The protected 5-7 profile
  blocks the one-type concurrency form while retaining bounded multi-type
  weighting. A request such as "Add falling branches as another hazard" can
  add one distinct second or third hazard type. The model supplies only one to
  three short descriptive terms; authenticated server code rechecks AI logging
  consent, excludes assets already used by the game, resolves a compatible
  shared hazard, assigns its identity, rebalances the static pool, copies its
  manifest asset, validates the complete document, and saves one append-only
  version. Any resolution, consent, copying, validation, or persistence failure
  leaves the document, manifest, and pool unchanged. A fourth type returns
  friendly unchanged guidance, young games retain their complete protected
  profile, and structured logging records only the operation category and
  resulting type count. Chatty can also tune legacy spawn rate for other
  spawner-backed arcade games with requests such as "Make rocks spawn faster"
  and add a bounded arcade
  checkpoint with requests such as "Add a checkpoint"; accepted edits save a
  new append-only document version, update the live arcade runtime, and persist
  after reload
- whole-theme Chatty requests such as "Make it a rooftop recycling game" use
  one compatible factory pack for active catch/avoid objects, background,
  effects, and available HUD icons; the edit uses no image-generation rate
  slot or private preview, appends one document version, and survives reload
- for Pixi arcade documents, Chatty image prompts can target arcade player,
  collectible, hazard, and background roles; accepted image previews keep the
  existing approval gate, promote the preview to public `game-assets` storage,
  add a generated `pixi-overhead-arcade-v1` asset, and apply it to the matching
  arcade document role; a request whose expected document version is already
  stale fails before reserving a generation slot or calling the image provider;
  arcade object transformation prompts such as "Make
  Space Gems be cupcakes" also open the collectible image preview path instead
  of doing a label-only rename; projectile and effect preview roles are
  rejected before promotion or save until those roles have visible document
  targets
- a playable Pixi preview that exposes nearby interaction prompts, shows guide/sign dialogue lines after Enter, and supports one-time container rewards; the default starter chest and Chatty-added chests use closed/open asset states, prompt-built starter worlds keep generated chests inside their 640x480 scene bounds, Enter opens them, and reopening does not duplicate rewards in runtime inventory state
- authored Pixi V1 documents can define `collectItem` inventory pickups and
  item-gated goals; collecting the pickup adds its item to transient runtime
  inventory, hides the pickup for that play session, and locked goals show a
  deterministic prompt until the required item has been collected
- Chatty can add one bounded key-door quest to an existing Pixi story game with
  an unlocked goal; the edit adds a visible key pickup, adds a short inventory
  item entry, makes the goal require that key, gives the goal a bundled gate
  visual when available, saves a new append-only document version, and logs the
  accepted interaction under the active editor session
- Chatty can offer an explicit **Add visible key** repair when a locked goal is
  missing a same-scene key source; after the child clicks the repair button, the
  repair adds one visible key pickup when needed, creates the missing key
  inventory item from an existing asset when needed, validates the repaired
  document, saves a new append-only document version, and logs only structured
  operation details
- Chatty can add one to three short AI-generated guide support lines for an
  existing playable key-door game; the model output is validated for count,
  length, plain-text safety, and unsafe terms before saving, the existing
  `ai_logging` and prompt-safety gates still run before the model call, and
  logging records only structured text lengths rather than raw generated lines
- Chatty can place one approved shared-catalog decoration by safe tag or alias
  with prompts such as "Place a mushroom decoration in the forest"; the edit
  copies the matching shared asset into the Pixi document manifest with
  `shared-warehouse` provenance, places a bounded non-overlapping decoration
  entity, saves a new document version, and does not generate a new image
- Chatty can swap the player avatar to one compatible shared-catalog
  player-character asset by safe tag or alias with prompts such as "Change the
  player avatar to a girl"; the edit copies `girl-avatar-sprite` into the Pixi
  document manifest with `shared-warehouse` provenance, preserves the
  compatible `idle-down` player animation, and leaves non-player entities using
  their existing visuals
- child-facing starter plans, Chatty replies, editor summaries, History rows,
  and approval surfaces describe the requested theme or visible objects without
  exposing internal reuse provenance or falsely claiming freshly made art
- Chatty can add a connected `night-forest` scene from a safe starter template; the playable preview transitions through the connected exit into the new scene and renders its night background palette
- when Chatty cannot apply a bounded Pixi edit, the child sees a safe
  validation message with smaller suggested changes; if a key-door edit leaves
  a locked gate without a reachable same-scene key, the feedback explains that
  the gate needs a visible key; the live document stays unchanged and no new
  saved version is appended
- Chatty image-style prompts open the shared generated-image approval dialog; accepting promotes the private preview into public `game-assets` storage, adds a generated Pixi asset manifest entry, and places a decoration entity that references the asset by ID
- an expandable History panel below Chatty that lists V1 document versions with
  a current marker and deterministic summaries such as "Created first game" or
  "Changed player speed"
- accepted Chatty text and image saves add their new current version to the
  History panel immediately, without waiting for a reload
- restoring an older History entry opens a confirmation dialog, saves that
  document as a new current append-only version, updates the live preview, and
  leaves the older version rows intact; protected 5-7 arcade games can restore
  entries from before a hazard-type addition while retaining the current safe
  player geometry, difficulty, concurrency, and movement profile
- authored Pixi V1 documents can opt into an enabled `arcade-loop` system for
  a bounded catch/avoid loop: catch objects increase score, avoid objects reduce
  lives, reaching zero lives enters game-over, and Space/Enter/R retries with
  transient score, lives, player position, and falling objects reset
- authored Pixi V1 arcade loops can also run as dodge/collect, soft-shooter,
  or maze-dot modes; dodge/collect supports survival timers and falling
  reward/hazard objects, soft-shooter supports harmless projectile cooldowns and
  target scoring, and maze-dot supports dot pickups plus simple patrol hazards
  that cost a life and respawn the player without copying full chase AI
- authored Pixi V1 arcade loops can also opt into a bounded countdown timer;
  the timer counts down only while the runtime is stepping and can end the run
  as game-over or completed, depending on the document's `endBehavior`
- authored Pixi V1 arcade falling objects can opt into deterministic spawners;
  spawned objects start inactive, use document-defined lane sequences, respect
  bounded active-object caps, and apply `very-easy` / `easy` / `normal` /
  `hard` / `very-hard` difficulty
  speed and spawn-rate multipliers during runtime
- authored Pixi V1 arcade spawners can constrain entry to the top, left, or
  right edge and choose from bounded straight, diagonal, weave, and horizontal-
  sweep profiles; warned objects begin completely offscreen, reserve separated
  entry space, retain at least 750 ms of projected reaction time, keep their
  fully composed velocity between 30 and 500 pixels per second, and deactivate
  only after crossing their selected exit boundary
- catch/avoid and dodge/collect documents can persist one server-owned hazard
  configuration with one to three typed hazards and a one-to-five-member static
  pool; validation bounds weights, base speeds, per-spawn variation, entry and
  motion sets, requires `straight` for every type, and rejects duplicate or
  missing type/entity/spawner references; older single-hazard documents receive
  a one-type, one-member, straight-only adapter only in the normalized runtime
  copy
- pooled avoid hazards use one authoritative active-plus-warning concurrency
  limit across every type: the five difficulty baselines are one, one, two,
  three, and five, capped by available pool members; a closed document/domain
  tuning operation can set or move an explicit one-to-five limit without
  expanding the static pool, and the runtime consumes that override before the
  capped difficulty baseline; boundary no-ops return server-owned guidance
  without saving or logging a redundant version; scheduling chooses only
  inactive members by deterministic type weight, staggers initial warnings,
  consumes blocked opportunities without a later burst, and reuses members
  after collision or exit
- an existing named hazard type has a bounded one-through-five tuning weight.
  Multi-type scheduling uses that override instead of the authored base weight,
  so increasing one type changes only its deterministic relative selection
  share; one-type abundance uses concurrency instead because changing a sole
  type's relative weight would have no visible effect
- pooled hazard spawn frequency is an independent, closed tuning axis from 0.5
  through 2.0 in one-decimal steps: exact and relative operations preserve
  difficulty and concurrency, boundary requests return server-owned no-op
  guidance, and the runtime composes the explicit multiplier with difficulty
  only for subsequent hazard schedules while preserving deterministic retry
- pooled hazard speed is independently tunable globally or for an existing
  named type from 0.5 through 2.0 in one-decimal steps; named speed overrides
  replace rather than multiply the global value, preserve all earlier tuning
  axes, compose with difficulty and seeded variation for future activations,
  and reuse the final 30-500 px/s safety clamp with child-facing limit guidance
- pooled hazard motion is independently tunable with closed `straight-only`,
  `mixed`, and `varied` global choices or a non-empty configured subset for an
  existing named type; named subsets take precedence, preserve the type's speed
  and every other tuning axis, and affect only future deterministic activations
  while existing warnings and active paths remain unchanged
- repeating an exact hazard frequency, global speed, named speed, movement
  variety, or named motion setting is reported as already set and does not save
  or log a redundant document version
- closed document and domain operations can set any valid difficulty exactly or
  move one level harder/easier; boundary moves preserve the document and return
  server-owned minimum/maximum guidance, while invalid exact values fail
- each pooled hazard activation deterministically samples its type's bounded
  zero-to-25-percent speed variation around the type base speed, composes that
  with difficulty, and then reuses the shared 30–500 px/s final velocity bound;
  the sampled velocity stays fixed while active, same-type members can differ,
  reuse may select a new speed, and retry reproduces the same sequence
- spawned avoid-object contacts in catch/avoid and dodge/collect loops grant
  750 ms of hit protection: the colliding hazard deactivates, overlapping or
  immediately following hazards remain active without removing another life,
  and contact resumes when the window expires; terminal states and retry clear
  the transient protection without changing maze, soft-shooter, or legacy
  platformer contact behavior
- authored Pixi V1 arcade loops can enable checkpoints; touching a checkpoint
  records a transient play-session restart point, and retry resumes from the
  latest active checkpoint instead of writing progress into saved document
  versions
- the Pixi canvas wrapper exposes arcade score, lives, timer, status, active
  hazard count, and warning-reserved hazard count as data attributes and shows
  a compact score/lives/time HUD plus a retry prompt when the runtime is in
  game-over

The V1 Chatty path is isolated from the legacy Platformer Chatty implementation.
It requires active `ai_logging` consent before calling the Pixi model adapter,
runs the deterministic prompt safety filter before model calls, logs blocked
prompts as encrypted safety events, logs accepted/unsupported responses as
sanitized `ai_interaction` edit deltas, and persists accepted V1 document edits
through `game_documents` / `game_document_versions`. Bounded key-door support
text uses the same path and refuses unsafe, linked, oversized, or over-count
model output before any document mutation or save. Playwright runs with
`FMS_FAKE_CHATTY=1`, so supported requests such as "Make the character move
faster" are deterministic and do not call Anthropic. The focused validation
feedback E2E also sets `FMS_FAKE_CHATTY_SURFACE_INVALID_EDITS=1` so fake-only
bounded invalid operations reach the server validator without using live AI.
Playwright starts its own dev server instead of reusing an existing one so
these fake-env safeguards are always active during E2E runs.

The active V1 server action module, `app/(app)/games/[id]/actions.ts`, is now
limited to V1 document persistence/logging, V1 Chatty structured edits, shared
project rename, and editor session actions. Legacy Platformer save/play logging and
legacy Chatty text/image actions remain available only from
`app/(app)/games/[id]/legacyPlatformerActions.ts` for compatibility/reference
while the V1 editor path stays isolated from Platformer UI wiring.

- Route: `app/(app)/games/[id]/page.tsx`
- V1 editor: `components/game-engine/GameEditor.tsx`
- V1 Chatty panel: `components/game-engine/PixiChattyPanel.tsx`
- Pixi canvas wrapper: `components/game-engine/GameCanvas.tsx`
- Renderer: `lib/game-engine/GameRenderer.ts`
- Persistence adapter: `lib/game-engine/saveDocument.ts`
- Version history/restore helpers:
  `lib/game-engine/{versionHistory,restoreDocument}.ts`
- V1 save/logging/session actions: `app/(app)/games/[id]/actions.ts`
- V1 Pixi model adapter: `lib/chatty/pixiAnthropic.ts`
- Legacy Platformer/Chatty actions: `app/(app)/games/[id]/legacyPlatformerActions.ts`
- Storage: `game_documents` plus append-only `game_document_versions`

**How to test**

- E2E: `npx playwright test tests/e2e/new-engine-editor.spec.ts` - signs up,
  onboards, creates a project, and verifies the chat-only V1 editor shell loads
  instead of Platformer-specific controls.
- E2E: `npx playwright test tests/e2e/new-engine-save-load.spec.ts` - asks
  Chatty to edit the V1 document, reloads, and verifies the saved document is
  restored.
- E2E: `npx playwright test tests/e2e/new-engine-play-mode.spec.ts` - enters
  and exits the V1 full-screen play overlay and verifies `v1_play_started` /
  `v1_play_ended` events.
- E2E: `npx playwright test tests/e2e/pixi-full-screen-play-mode.spec.ts` -
  verifies Pixi play mode expands the play viewport, hides editor chrome, exits
  with Escape, preserves unsaved editor state, and writes session-scoped play
  start/end events.
- E2E: `npx playwright test tests/e2e/project-engine-routing.spec.ts` -
  verifies Pixi and legacy Platformer project rows open their matching editors.
- Integration: `npx vitest run lib/projects/loadEditorProject.test.ts` -
  verifies the editor route project loader resolves active-child ownership
  server-side and still rejects another child's project.
- E2E: `npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts` -
  submits V1 Chatty speed and motion requests plus arcade lives, timer, and
  difficulty requests, plus shared-catalog decoration, player-avatar swap,
  key-door quest, and bounded support-text requests for story games; verifies
  the live preview or saved document updates, verifies accepted interaction
  logging under the active session, verifies raw generated support lines are
  not stored in `edit_delta`, and verifies the edits persist after reload.
- E2E: `npx playwright test tests/e2e/pixi-chatty-chest.spec.ts` -
  submits a V1 Chatty treasure-chest request, verifies the created chest starts
  closed with a nearby Pixi prompt, opens it from the playable preview, and
  verifies the gem reward is collected exactly once.
- E2E: `npx playwright test tests/e2e/pixi-chatty-night-forest.spec.ts` -
  submits a V1 Chatty night-forest request, verifies the preview starts in the
  original forest scene, traverses the connected exit, and verifies the preview
  transitions into the night scene palette.
- E2E: `npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts` -
  submits a V1 Chatty image request, accepts the generated preview, verifies the
  public storage URL is written as a Pixi asset manifest entry, and verifies the
  saved scene references the generated asset by ID.
- E2E: `npx playwright test tests/e2e/pixi-version-history.spec.ts` - opens a
  Pixi editor with multiple saved V1 document versions, verifies the History
  panel summaries/current marker, restores Version 1, and verifies the restore
  persists as a new current Version 3.
- E2E: `npx playwright test tests/e2e/pixi-validation-feedback.spec.ts` -
  submits one valid V1 Chatty scene edit, submits a second invalid scene edit,
  verifies safe validation guidance, and verifies no additional document version
  is saved.
- Unit: `npx vitest run lib/game-engine/chattyValidationFeedback.test.ts` -
  verifies missing key-door item-source issues map to child-safe locked-gate
  guidance while unrelated invalid edits keep the generic validation message.
- Unit/component: `npx vitest run lib/game-engine/supportText.test.ts lib/game-engine/operations.test.ts lib/game-engine/domainOperations.test.ts lib/chatty/pixiAnthropic.test.ts components/game-engine/PixiChattyPanel.test.tsx` -
  verifies bounded support-text safety, the bounded key-door repair operation,
  shared-catalog decoration placement, compatible player-avatar swaps, domain
  conversion, fake Chatty does not auto-repair, the closed tool-schema entries,
  and the explicit repair button confirmation path.
- E2E: `npx playwright test tests/e2e/pixi-starter-assets.spec.ts` - verifies
  a prompt-built adventure fallback and compatible shared adventure/arcade art
  mount through the Pixi canvas, use the expected camera viewport, keep HUD
  text usable, and produce no Pixi asset texture-load warnings.
- E2E: `npx playwright test tests/e2e/new-game.spec.ts -g "shared warehouse pack|without exposing provenance"` -
  verifies coherent sky creation, a persisted rooftop theme replacement, no
  image-generation side effects, reload survival, and child-safe language.
- Consistency: `node scripts/asset-factory/report-runtime-coverage.mjs --check` -
  verifies the checked-in bounded report for all curated `supported_now`
  fixtures is current. All five fixtures retain documented known-good fallbacks
  for roles that are unavailable from one coherent compatible shared pack.
- Unit: `npx vitest run lib/game-engine/document.test.ts` - normalizes the
  default document and preserves the bundled player and terrain asset
  references, including bounded arcade loop modes, timer, spawner, projectile,
  patrol, difficulty primitives, inventory pickup references, and locked-goal
  item availability validation.
- Unit: `npx vitest run lib/game-engine/runtime.test.ts` - verifies terrain
  walkability blocks boundary and water movement without terrain blocker
  entities, verifies catch/avoid, dodge/collect, soft-shooter, and maze-dot
  arcade runtime behavior, including pooled global concurrency, weighting,
  staggering, reuse, and deterministic retry, and verifies locked goals require
  collected inventory before completion.
- E2E: `PLAYWRIGHT_PORT=3013 npx playwright test tests/e2e/pixi-preview.spec.ts
-g "three distinct hazard types|three-type dodge collect"` - verifies
  five-member, three-type catch/avoid and dodge/collect fixtures. Catch/avoid
  reaches the Very Hard five-hazard cap, applies a collision, enters game-over,
  and retries; dodge/collect exercises top/left/right bounded motion, scores a
  collectible, and completes its timer.
- Unit/integration: `npx vitest run lib/starter-prompts/ageBand.test.ts
lib/game-engine/agePolicy.test.ts lib/game-engine/saveDocument.test.ts
lib/game-engine/restoreDocument.test.ts lib/chatty/imagePreview.test.ts
app/(app)/games/[id]/actions.test.ts
app/(app)/games/[id]/actions.unit.test.ts` - verifies server-owned young-age
  derivation, exhaustive operation filtering, idempotent protected geometry,
  authoritative provider input, and enforcement through every save path.
- E2E: `PLAYWRIGHT_PORT=3013 FMS_FAKE_CHATTY=1 npx playwright test
tests/e2e/pixi-chatty-structured-edit.spec.ts -g "complete young arcade
profile"` - creates a real age-6 arcade, requests every Phase 1.5 Chatty hazard
  command family, verifies friendly guidance or the one server-owned distinct-
  type addition as applicable, and proves the protected difficulty, density,
  speed, motion, geometry, and player-speed profile remains authoritative after
  reload.
- E2E: `PLAYWRIGHT_PORT=3013 npx playwright test
tests/e2e/pixi-chatty-structured-edit.spec.ts -g "server-owned hazard type|three-type
game"` - verifies one distinct hazard type, its pool member and copied manifest
  asset persist together, while a fourth-type request leaves a three-type game
  unchanged with bounded guidance.
- Unit: `npx vitest run lib/game-engine/operations.test.ts` - verifies V1
  document operations can atomically add inventory items, inventory pickups, and
  item-gated goals without mutating the source document.
- Unit: `npx vitest run lib/game-engine/render.test.ts` - verifies the render
  frame emits manifest-backed terrain/starter entity asset items, resolves
  player animation frames from the active document asset manifest, and uses a
  fixed full-world camera for arcade documents.
- Unit: `npx vitest run lib/game-engine/GameRenderer.test.ts` - verifies Pixi
  prompt-panel rendering, fixed full-world arcade camera host data, and that
  primitive game-world visuals do not create Pixi `Graphics` shapes.
- Component: `npx vitest run components/game-engine/GameCanvas.test.tsx` -
  verifies the canvas wrapper scales from measured preview dimensions, exposes
  arcade score/lives/timer/status, and displays the retry prompt from runtime
  updates.
- Unit: `npx vitest run lib/game-engine/defaultDocument.test.ts` - verifies the
  default starter scene has no primitive entity visuals.
- Unit: `npx vitest run lib/game-engine/assets.test.ts` - verifies the bundled
  asset catalog can search compatible assets by role/tags and copy selected
  catalog entries into a document manifest, including the `girl-avatar-sprite`
  player-character catalog entry and the 37 QA-accepted batch-003 catch/avoid
  assets with runtime-safe anchors and animations.
- Integration: `npx vitest run lib/game-engine/logging.test.ts` - writes a
  `v1_game_saved` event with project, document version, and session context.
- Unit: `npx vitest run lib/game-engine/chattyOperations.test.ts` - converts
  the first bounded V1 player-color payload into a validated document operation.
- Integration: `npx vitest run lib/game-engine/chattyLogging.test.ts` - writes
  encrypted V1 blocked-prompt safety events and sanitized proposed/applied
  operation deltas.
- Integration: `npx vitest run lib/game-engine/saveDocument.test.ts` - saves an
  owned V1 document version, reloads it, and rejects another child's project.
- Integration: `npx vitest run lib/game-engine/versionHistory.test.ts lib/game-engine/restoreDocument.test.ts` -
  lists owned V1 document versions with summaries and restores an older version
  as a new append-only current version.
- Component: `npx vitest run components/game-engine` - covers the V1 editor
  shell, canvas wrapper, Chatty panel accessibility, image dialog behavior, and
  the absence of direct manual game-editing controls.

### `/games/[id]` legacy Platformer editor shell

Reached from a `/my-games` card or the New Game redirect. Reads the project via the authed-user server client; the `projects_owner_select` RLS policy ensures non-owners get an empty result, which the page surfaces as `notFound()` (Next renders the standard 404). The editor chrome uses the G7 brand heading hierarchy, card surfaces, and neutral slate borders while preserving the existing 60/40 split:

- `editor-preview-pane` — playable canvas-based Platformer preview using the project's current config.
- `editor-chatty-pane` - Chatty transcript with structured Platformer edits.

The legacy editor no longer exposes direct Platformer tuning controls such as
**Manual tuning**, **Level 1 name**, **Character color**, or a manual game
**Save** button. Existing legacy projects can still be changed through Chatty.

A "← Back to games" link above the project title returns the parent to `/my-games`. The project title has a pencil icon to its right (`title="Edit Name"`); clicking it inlines an editable input. Enter or blur saves the trimmed name to `projects.name`; Escape cancels. Empty names and overly long names (>80 chars) are rejected with an inline error and the prior name is preserved. The save path scopes by the active child's resolved `pseudonym_id`, so a non-owner request gets `Project not found.` and no row is touched.

Mounting `/games/[id]` opens exactly one row in `public.sessions` keyed by `(pseudonym_id, project_id)` for that editor sitting, including the dev Strict Mode remount cycle; leaving the page closes it by setting `ended_at`. Tab close and hard refresh also close the row via `navigator.sendBeacon` to a route handler at `/api/sessions/close`. The close path is idempotent — a session whose `ended_at` is already set is left untouched, so the unmount close racing the beacon does not corrupt the duration. A non-owner cannot close another child's session (returns `Session not found.`). The `sessions` table got a new `project_id` column in migration `20260502000001_sessions_add_project_id.sql`; safe because no caller had written to `sessions` before this slice.

- Route: `app/(app)/games/[id]/page.tsx`
- Editor component: `components/platformer/PlatformerEditor.tsx`
- Chatty component: `components/Chatty.tsx`
- Preview component: `components/platformer/PlatformerPreview.tsx`
- Engine/config: `lib/platformer/{engine,defaultConfig,types}.ts`
- Rename and session actions: `app/(app)/games/[id]/actions.ts`
- Legacy Platformer Chatty/image/play actions:
  `app/(app)/games/[id]/legacyPlatformerActions.ts`
- Config validation/persistence: `lib/platformer/{config,saveConfig}.ts`
- Rename component: `components/projects/EditableProjectTitle.tsx`
- Rename action lib + test: `lib/projects/{renameProject,renameProject.test}.ts`
- Session lifecycle component: `components/sessions/EditorSessionProvider.tsx`
- Session lib + tests: `lib/sessions/{openSession,closeSession,session.test}.ts`
- Beacon close route handler: `app/api/sessions/close/route.ts`

The preview starts paused with `Level 1 - Press Space to start`. Space starts the level. Arrow keys move; Space/ArrowUp jump. The HUD shows the current level, remaining lives, and collected coins for the level. The default config starts with 3 lives; touching a hazard or falling below the world loses one life and restarts the current level while lives remain. Losing the final life shows `Game over - Press Space`; starting from game over resets to Level 1 with full lives. Reaching a goal shows `Level complete!`, then auto-advances to the next level and waits for Space again. The default config ships with 3 levels, hazards, coins, and placeholder rectangle/circle art.

The editor keeps the Platformer config in React state for the live preview.
Chatty applies accepted commands, validates the resulting Platformer config,
normalizes persisted JSON to strip unknown client keys, scopes writes by the
active child's resolved `pseudonym_id`, persists to `projects.game_state`, and
updates the preview. Image-generation failures in Chatty raise a brand-themed
toast with the same kid-safe error text shown inline. Toast theme guidance lives
in `docs/development/brand.md`.

New projects use the Pixi V1 editor and its full-screen play overlay documented
above. Legacy `platformer-v1` / `platformer` rows still route to this Platformer
editor, including its existing full-screen Play Mode and play lifecycle event
behavior.

The Chatty pane accepts a typed prompt, appends the kid's message to a local transcript, and calls a server action that asks Claude Sonnet 4.6 for a bounded edit command envelope. When the textarea is empty and Chatty is idle, the transcript shows four clickable suggestion chips that fill the textarea without submitting so the kid can review or tweak the prompt first. Supported edit commands are character color/name/speed/jump velocity, world background color, level name, coin count, platform count, door position, adding a level, and starting lives. Layout edits use deterministic safe templates rather than arbitrary geometry: coin/platform count changes regenerate bounded positions for the target level, door moves use low/middle/high placements, and adding a level creates the next numbered level with one more coin and one more platform than the previous highest level. Starting lives can be changed within the same bounded config range used by the runtime. The server requires active `ai_logging` consent before any model call; without it, Chatty returns a disabled message and does not send prompt/config data to Anthropic. Before any Claude call, the server runs a deterministic prompt safety filter for clearly disallowed content, including weapon/violence/self-harm terms and nudity terms such as `nude` and `naked`. A blocked prompt does not call Claude, does not mutate `projects.game_state`, returns a friendly refusal, and writes an encrypted `safety_event`. If Claude says the request is outside the supported edit types, Chatty returns the friendly decline as a normal `{ ok: true }` response, leaves `projects.game_state` unchanged, and writes one `ai_interaction` with `response_disposition = 'unsupported'` and `edit_delta = NULL`. The server applies accepted commands through `lib/chatty/applyEdits.ts`, validates the resulting Platformer config, persists it to `projects.game_state`, revalidates the editor and `/my-games` routes, updates the live preview, and logs the exchange via `logEvent` as an `ai_interaction`. Image-style prompts such as drawing a character sprite call a separate image-preview action, reserve one of the child's five rolling 15-minute image-generation slots in `image_generation_requests`, store the generated preview in the private `image-previews` Supabase Storage bucket, return a signed preview URL in an approval dialog, support Try again and Cancel, and apply only after **Use this**. If the rolling limit is already exhausted, the action returns a friendly rate-limit message before calling OpenAI or writing preview bytes and writes one `ai_interaction` with `response_disposition = 'rate_limited'`. If OpenAI blocks the image prompt as inappropriate, the action returns the image safety message and writes an encrypted `safety_event` with layer `openai_image_generation`. Accepting verifies a server-signed preview token, promotes the image into the public `game-assets` bucket, writes the public URL to `GameConfig.character.spriteUrl`, persists `projects.game_state`, revalidates the editor and `/my-games`, updates the live preview, and preserves the sprite after reload without sending image bytes through a Server Action. The accept path also writes one `ai_interaction` event with `response_disposition = 'accepted'`, the original prompt, and the applied `spriteUrl` in `edit_delta`; if that logging write fails after the sprite is promoted and saved, the action still returns success and logs a server breadcrumb. Cancel and Try again call a server reject action that removes the staged preview from `image-previews` and writes one `ai_interaction` event with `response_disposition = 'rejected'`; reject is idempotent so a stale token from double-cancel does not surface an error, and invalid reject tokens write a server warning breadcrumb. The Chatty input is disabled while a request is pending so returned work cannot overlap with another edit.

The Chatty pane includes a `HelpCircle` icon button labelled "Show Chatty customization options". Hovering or focusing it opens a compact tooltip listing the current Chatty-editable surfaces: character name/color/speed/jump height, background color, level names/add levels, coin count, platform count, door position, and starting lives.

The actions check the signed-in parent and verify the project is visible through RLS before applying edits or generating image previews. Playwright runs with `FMS_FAKE_CHATTY=1` and `FMS_FAKE_IMAGE_GENERATION=1` so E2E tests are deterministic and do not call Anthropic or OpenAI; real local/prod usage requires `ANTHROPIC_API_KEY` and `OPENAI_API_KEY`.

**How to test**

- Unit: `npx vitest run lib/platformer/engine.test.ts` — ready/start/collect/hazard/lives/game-over/level-complete/final-win state transitions.
- Unit: `npx vitest run lib/platformer/config.test.ts lib/platformer/saveConfig.test.ts` - bounded config validation including starting lives, normalized persistence, and forbidden save ownership coverage.
- Unit: `npx vitest run lib/projects/renameProject.test.ts` — rename trims, rejects empty, rejects another child's project.
- Unit: `npx vitest run lib/sessions/session.test.ts` — open/close lifecycle, ownership scoping, idempotent close.
- E2E: `npx playwright test tests/e2e/editor-session.spec.ts` — opening `/games/[id]` lands exactly one `sessions` row; leaving via Back to games sets `ended_at`.
- Manual: open a project, watch a row land in `public.sessions`; close the tab and verify `ended_at` populates within ~1s.
- Component regression: `npx vitest run components/platformer/PlatformerPreview.test.tsx` - preview reset behavior and the lives HUD counter.
- Component regression: `npx vitest run components/platformer/PlatformerEditor.test.tsx` - covers no visible manual tuning controls, session-gated Play, and Chatty customization help.
- Component regression: `npx vitest run components/platformer/PlatformerEditor.test.tsx components/Chatty.test.tsx` - covers the Platformer editor shell and Chatty suggestion chips.
- E2E: `npx playwright test tests/e2e/editor-shell.spec.ts tests/e2e/platformer-engine.spec.ts` — owner navigates from card click, RLS-driven 404 for non-owner, and playable preview mounts with the Space-to-start flow.
- E2E: `npx playwright test tests/e2e/chatty-scaffold.spec.ts` - Chatty accepts a prompt and shows the reply in the transcript.
- Unit: `npx vitest run lib/encryption.test.ts` - AES-GCM safety-content round trip and wrong-key rejection.
- Unit: `npx vitest run lib/chatty/promptFilter.test.ts` - deterministic prompt filter blocks naked image requests.
- Unit/integration: `npx vitest run lib/chatty/applyEdits.test.ts lib/chatty/actions.test.ts lib/chatty/anthropic.test.ts lib/chatty/sendMessage.test.ts` - bounded edit validation, safe layout command generation, Anthropic edit/decline parsing, Chatty route revalidation, project RLS, consent gating before model calls, persistence, accepted/unsupported `ai_interaction` logging, and disallowed-prompt `safety_event` logging.
- E2E: `npx playwright test tests/e2e/project-engine-routing.spec.ts` - verifies Pixi and legacy Platformer routes expose Chatty and do not expose manual tuning controls.
- E2E: `npx playwright test tests/e2e/chatty-image-preview.spec.ts` - Chatty opens a generated image preview dialog, supports Cancel, and leaves the game config unchanged.
- E2E: `npx playwright test tests/e2e/chatty-image-accept.spec.ts` - Chatty accepts a generated preview, promotes it to public Supabase Storage, writes `character.spriteUrl`, and preserves it after reload.
- E2E: `npx playwright test tests/e2e/chatty-image-reject.spec.ts` - cancelling a generated preview removes the staged byte and writes a rejected `ai_interaction`.
- Unit/integration: `npx vitest run lib/chatty/imagePreview.test.ts` - image preview generation, the rolling rate limit before OpenAI calls, rate-limited `ai_interaction` logging, OpenAI image safety rejection logging, Pixi asset-reference acceptance, accept/reject logging, invalid-token warning breadcrumbs, and accept-path logging failure tolerance.
- E2E: `npx playwright test tests/e2e/editor-back-link.spec.ts` - back link from editor returns to /my-games.
- E2E: `npx playwright test tests/e2e/new-engine-play-mode.spec.ts` - the V1 Play/Edit toggle enters and exits the play-mode pane.

### `/my-games` (active child's projects)

Reached via the **Play** button on `/my-account`. Lists the active child's projects as polished cards (newest-edited first) with last-edited metadata, hover/focus-revealed side-by-side open-editor and delete actions on pointer devices, always-visible card actions on touch devices, or a branded empty-state message when there are none. Read goes through the authed-user server client; the `projects_owner_select` RLS policy scopes the read to the active child via the JWT `pseudonym_id` claim — no service role used here.

- Route: `app/(app)/my-games/page.tsx`
- Action: `app/(app)/my-games/actions.ts` — `createV1ProjectFromStarter` authenticates the parent, resolves the active child, and classifies the submitted starter prompt before creating anything. Supported prompts return a plan card with a kid-readable summary, an editable recommended game name, and a signed starter-plan token; only the **Make it!** confirmation verifies the token, inserts a `projects` row (`genre = 'top_down'`, `template_id = 'new-engine-v1'`) using the service role, seeds a V1 document through `game_documents` / `game_document_versions`, then `revalidatePath('/my-games')` and redirects into the editor. Deterministic starter creation stays the fast path for prompt shapes the local parser already supports. Safe unsupported prompts can call live Claude starter routing only when `ai_logging` consent is active; the app first forces a structured capability-classifier tool response and validates it against the current starter capability matrix. The bounded planner then returns only descriptive interpretation, summary, name, palette, and entity-label fields for the classifier-selected template. The server owns the complete plan structure and copies template ID, categories, capabilities, mechanics, and constraints from the validated classifier result and trusted template catalog before validating the assembled plan. One recoverable structured-output failure is retried once with the same accepted classification; two failures return the existing generic temporary error rather than a product-constraint classification. Every classifier/planner outcome is logged through `logEvent` as an `ai_interaction` with existing `response_disposition` values plus bounded starter-planner status, validation stage, and attempt metadata. Planner output that fails the bounded contract or local policy is not shown and is logged without raw response text. Constrained, deferred, or blocked prompts return a classification response without creating a project; blocked prompts log encrypted safety content only through the safety-event path. `deleteProject` authenticates the parent, resolves the active child, deletes only a project matching the active child's pseudonym, revalidates `/my-games`, relies on existing database cascades for project-owned V1 document rows, and then best-effort cleans project-scoped `game-assets` / `image-previews` objects.

Safe-miss routing now joins classifier-facing family context from the
authoritative capability matrix and available template catalog. One recoverable
invalid classifier result can receive only bounded stage/code/path repair
guidance on the existing second consent-authorized attempt. Consent-authorized
routes that stop before any model call append a distinct
`starter_routing_decision` event containing only `not_attempted_ineligible` and
an allowlisted categorical reason; the best-effort diagnostic cannot change the
user result. For dodge/collect plans, the server owns bounded interpretation
text while preserving raw model interpretation solely for the unchanged
fail-closed safety checks. Raw text is not shown, tokenized, or success-logged;
validated proposal labels still provide prompt-specific theming.

Configured semantic AI now routes consented free-form starter ideas through a
validated semantic interpreter before game-family construction. The seven
supported families are `dodge_collect`, `catch_avoid`, `soft_shooter`,
`top_down_adventure`, `maze_dot_collector`, `key_door_puzzle`, and
`customization_room`. Every trusted intent requires theme, environment, and
player roles plus exactly the family-specific roles owned by its server-side
builder. Dodge/collect and catch/avoid also require one to three distinct
hazard descriptions;
dodge/collect requires exactly one collectible description, while catch/avoid
requires exactly one catch-object description. Exact repeated hazards collapse
to one semantic type, while similar-but-distinct concepts remain separate.
Cross-family or simultaneous positive-object slots fail closed. A
provider response may be either
the raw JSON object or one whole-response `json` code fence; surrounding prose,
multiple blocks, malformed JSON, and contract-invalid fields still fail closed.
If a contract-valid intent invents wording outside the bounded collect/avoid
policy, the app rechecks `ai_logging` consent and makes one repair attempt with
only server-owned diagnostic codes and field paths. It never returns the
rejected wording to the provider; a second unsafe response remains a terminal
fail-closed result. Every repaired intent passes the same safety checks again
before the server signs a plan. A separate consent-gated completeness check
then verifies that the validated intent retained every explicitly requested
hazard. Omitted or merged types, invalid verifier output, provider failure, or
more than three requested types return server-owned guidance without creating a
plan or project.
On **Make it!**, the server
rechecks consent, verifies the signed plan token, verifies that its family still
matches the server-owned template, embeds the family-specific asset roles in one
batch, and jointly resolves a compatible coherent set from the server-owned
catalog and generated index. Every distinct hazard must resolve to a distinct,
compatible catalog asset. The resolved background, player, positive object, and
hazards are copied through the existing manifest-safe path and the document is
validated before any project is inserted. Provider failure, stale index, or a
low-confidence required role returns bounded retry guidance without partial
persistence. Catalog IDs, rankings, and resolver diagnostics remain
server-only. Soft shooter resolves a harmless projectile and target; adventure
resolves a guide, quest item, and goal; maze resolves pickups and a patrol;
key/door resolves a key and gate; customization resolves a decoration. Their
validated semantic labels shape entity names, prompts, and scene text while
deterministic builders continue to own mechanics and document structure.
The semantic key/door route permits a child to refer to the same single key
more than once; plural keys, multiple key targets, and other unsupported puzzle
scope still fail closed through the typed intent contract. The no-AI fallback
policy is unchanged.

When both `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` are configured, semantic
interpretation and runtime asset resolution are authoritative for eligible safe
starter prompts, including natural paraphrases that do not match deterministic
vocabulary. When either required provider is not configured, the pre-existing
deterministic fallback remains unchanged. Known natural-language coverage gaps
in that no-AI fallback are tracked in GitHub issue #294 instead of being patched
during Phase 2.

The anchor prompt “Make a snowy mountain game where a sled courier collects
lantern tokens and dodges snow clumps” now resolves to a snowy mountain
background, winter courier-like player, lantern/light collectible, and
snow/ice hazard from one coherent arcade pack. Free-form dodge/collect asset
choice no longer depends on exact regex vocabulary.

The catch/avoid anchor prompt “Make a bakery game where a mixing bowl catches
berry tarts and avoids burnt toast” now follows the same semantic preview and
signed-confirmation path, selecting the bakery background, mixing-bowl player,
berry-tart catch object, and burnt-toast hazard while preserving the
`catch_avoid` family end to end.

Multi-hazard variants such as adding flour puffs to that bakery prompt create
one validated hazard type per distinct request, assign each type different
catalog art, and distribute the five reusable pool members across those types.
Prompt-grounded tuning can choose one of five difficulty labels, one through
five simultaneous hazards, sparse/normal/frequent spawning,
slow/normal/fast global speed, and straight-only/mixed/varied movement. A
named hazard can also request a closed speed or motion hint, which overrides
the corresponding global hint for that type. Older semantic starters use the
server-owned `mixed` movement default when the prompt gives no motion hint. The provider cannot supply raw
speeds, multipliers, weights, asset IDs, coordinates, seeds, paths, or document
operations. For ages 5-7, the server-owned young profile remains authoritative:
easy difficulty, one simultaneous hazard, straight-only movement, and no
prompt-requested speed or frequency override.

Each project card includes a **Delete** button. Clicking it opens a confirmation dialog named for the game, moves keyboard focus to **Cancel**, traps Tab/Shift+Tab inside the dialog until it closes, and **Delete game** permanently removes the project from the active child's library. Project-owned game data is removed, but prior editor/play `sessions` rows and their linked event timelines are preserved for the admin dashboard with an unknown-project label. Another child's project returns `Project not found.` and is not deleted.

The empty state shows a branded "Ready to make your first game?" prompt with a short top-down adventure hint. Clicking **New Game** in the header opens a starter modal with a **Starter prompt** field. Submitting a supported safe prompt shows a plan card before project creation; **Change my idea** returns to the prompt, and **Make it!** creates the project with the reviewed game name and redirects into the editor at `/games/[id]`. Deterministic support covers small rescue, find, collect, help, explore, and return-object variants. Supported story prompts seed a simplified prompt-built V1 document with one prompt-shaped scene, helper NPC, quest item, goal, non-rendered scene exit, and solid edge boundaries instead of carrying forward the old Forest Crossing sample structure.

The first supported key-door story-puzzle prompt shape is narrow: prompts like "make a game where I find a key to unlock a door", "make a fairy quest where I find a silver key and open the garden gate", "make a tiny dungeon where I collect a key and escape", and "make a treasure room with a locked door and a clue" create a `pixi-key-door-story-puzzle` V1 document. The generated starter uses one visible `collectItem` key pickup, one locked goal that requires the runtime-only key, deterministic objective/locked-gate text, and the existing Pixi V1 editor/runtime path. After creation, Chatty can add bounded guide support text through the normal consent-gated model path. Broader puzzle systems, arbitrary button logic, child-authored dialogue, and persistent play progress remain deferred.

Supported arcade starter prompts create playable Pixi V1 arcade documents from
chat-only New Game prompts:

- catch/avoid prompts such as "catch falling stars and avoid rocks" and the
  representative corpus prompt "make a game where i move a basket to catch
  eggs but not rocks" create a `pixi-catch-avoid-arcade` document with score,
  lives, retry, one falling catch object, and five reusable avoid-object pool
  members while preserving the current one-reserved-hazard play behavior
- dodge/collect survival prompts such as "make a game where i dodge rolling
  rocks and collect crystals" and "make a rocket dodge astroids and get space
  gems" create a `pixi-dodge-collect-arcade` document with a survival timer,
  collectible rewards, five reusable hazard pool members, lives, retry, and the
  current one-reserved-hazard play behavior
- catch/avoid and dodge/collect starters use different default scene colors,
  player visuals, collectible visuals, and hazard visuals so the two starter
  families are visually distinguishable before any generated-asset edits
- catch/avoid and dodge/collect starters select deterministic compatible
  factory art for player, collectible, hazard, optional background, effects,
  and available HUD roles; explicit requested objects may select another
  compatible pack while unrelated supporting art remains coherent
- safe soft-shooter prompts in the spirit of Galaga create a
  `pixi-soft-shooter-arcade` document with harmless projectile cooldowns,
  incoming target waves, score, lives, retry, and safety guards that reject
  destruction, injury, enemies, bullets, missiles, and bombs
- maze/dot prompts such as "make a game where a fish swims and eats tiny dots"
  create a `pixi-maze-dot-collector` document with original terrain rows,
  dot pickups, simple patrol hazards, score, lives, and retry; protected
  Pac-Man-like shorthand becomes an original dot-collector substitute without
  exact layouts, ghosts, chase/scatter AI, or power-state copying

For safe deterministic misses, New Game prompt routing treats catch/collect and
dodge/avoid wording as one bounded collection-avoidance capability family for
AI planning. The exact prompt "Create a game where I'm a rocket trying to catch
stars to earn points. There are also asteroids that I need to dodge." stays
eligible for the consent-gated planner and can return a `pixi-catch-avoid-arcade`
AI-origin plan card; the equivalent "rocket ship catching stars in space ...
dodge asteroids" wording is classified through the same capability path, and
classifier output that calls the stars `collectible-pickups` is accepted for the
same catch/avoid arcade family instead of being treated as a separate game type.
The post-planner safety gate treats `intentFrame.constraints` as template
boundaries: clearly negated product-scope limits such as "No leaderboards or
manual game-content editing controls" are allowed, while the same unsupported
features in gameplay-facing fields or mixed positive requests remain blocked.
Ambiguous wording such as `pickup`, `shooting`, `fire`, `balanced`, or `party`
is not expanded through more semantic retry regexes; safe misses reach the
structured capability classifier, while literal hard blockers such as purchases,
online accounts, protected-IP clone names, keypad or code-door wording, and
unsafe weapon/safety terms remain rejected before any planner result is shown. If
a classifier response is structurally invalid, the app rechecks `ai_logging`
consent and retries that classifier call once with temperature zero. Valid
unsupported classifications, explicit declines, transport failures, and revoked
consent are not retried. If a supported classifier result selects an arcade
template, one recoverable invalid bounded-planner response is retried once
without rerunning the classifier. A valid second response returns the plan
card; two recoverable invalid responses show the generic temporary error
instead of a misleading `supported_with_constraints` classification. Explicit planner declines,
transport unavailability, and post-planner safety rejection are not retried and
keep classifier-grounded retry guidance for the selected template. If the AI
classifier itself is unavailable or returns invalid structured output twice, the
modal shows neutral retry guidance instead of showing the old
`story-adventure-rpg` / `pixi-top-down-adventure` deterministic fallback.

Safe movement and player-role wording such as `drive`, `pilot`, `control`,
`fly`, `swim`, `jump`, `hop`, or `drift` reaches the structured classifier
instead of being rejected by a single ambiguous token. The exact
submarine/sea-gems/sharks regression selects `pixi-dodge-collect-arcade`; ten
consecutive local submissions returned plan cards, and the accepted document
contains Submarine, Sea Gem, and Shark entities with the existing top-down
movement, collection, hazard, and dodge/collect arcade-loop systems. Literal
product, privacy, protected-IP, and safety boundaries remain fail closed.

Age 5-7 arcade starters use an authoritative server-owned young profile: exact
easy difficulty, player speed 220, one simultaneous straight-moving hazard, no
explicit frequency or global/named speed or motion overrides, larger catch
hitboxes, and smaller avoid hitboxes. Every authenticated document save reapplies
that profile from the active child record, including direct editor saves, Chatty
edits, image acceptance, and history restore. Protected speed, difficulty,
spawn-rate, density, frequency, and motion requests return friendly unchanged
guidance; client-supplied documents never become Chatty's pre-edit source.
Existing legacy young documents materialize their effective collider dimensions
without repeated scaling, malformed or missing age data fails closed, and older
age bands keep normal bounded editing. Leaderboards, sharing,
multiplayer, full Pac-Man clone behavior, and complex enemy AI remain deferred;
checkpoints are available as a bounded Chatty edit after an arcade game exists.

Pixi document saves use atomic expected-version checks. The editor keeps the
opaque ID of the document version it loaded, advances that ID after each
successful Chatty edit, image acceptance, repair, or history restore, and asks
the child to reload when another save wins first. A stale request appends no
history version and never silently overwrites the newer game. Signed Pixi image
preview tokens bind the version that was current when the preview was created,
so accepting an old preview cannot replace later work.

Supported adventure and key-door starters select compatible factory players,
NPCs, quest items, collectibles, and goal props when a matching pack covers the
requested bounded intent. Missing roles keep the known-good bundled visual and
the original collision bounds. Factory-generated art remains restricted to
internal prototypes and non-commercial demos until explicit public/commercial
rights approval updates the recorded license state.

The first supported customization prompt shape is narrow: prompts like "make a forest room where I decorate with mushrooms and choose a girl avatar" create a `pixi-customization-room` V1 document. The generated customization starter uses one compatible shared-catalog player avatar, one shared-catalog mushroom decoration, top-down movement, and the existing Pixi V1 editor/runtime path. Manual placement controls, body customization, style scoring, unlock progression, saved looks, public sharing, online posting, and photo or room-scan based customization remain deferred.

A constrained or deferred prompt keeps the modal open, displays the starter classification, and lets the user edit the prompt. Each populated card reserves a stable action row where **Open editor** and **Delete** appear side by side on card hover or focus, and remain visible on touch screens.

Route-level loading skeletons render with G7 app-card chrome while `/my-games` and `/games/[id]` stream in during client-side navigation.

**How to test**

- Unit: `npx vitest run lib/starter-prompts/starterGeneration.test.ts` - covers deterministic supported story-adventure variants, the first key-door story-puzzle prompt shape, catch/avoid, dodge/collect, soft-shooter, maze-dot arcade starter shapes, age-fit arcade defaults, prompt-shaped starter documents, constrained/deferred/blocked behavior, safe deterministic misses that stay planner-eligible, literal policy prompts that stay planner-ineligible, and field-aware planner constraint safety.
- Unit: `npx vitest run lib/starter-prompts/starterCapabilityClassifier.test.ts lib/starter-prompts/plannerAnthropic.test.ts` - covers structured capability validation for supported collection-avoidance plans, rejection of unsupported capability combinations such as soft shooting plus collectible pickups or keypad-code door unlocking, forced temperature-zero Anthropic classifier and planner tool requests, the bounded interpretation/proposal schema, and server-owned catalog-backed plan assembly.
- Unit: `npx vitest run app/(app)/my-games/actions.unit.test.ts` - covers starter plan-card state, AI planner consent gating, bounded AI-origin plan cards including the rocket/stars/asteroids collection-avoidance prompt with catalog-owned negated template boundaries, classifier-selected template routing, one invalid classifier retry, one recoverable planner retry, bounded exhaustion metadata, generic temporary failure after planner retry exhaustion, single-attempt decline/unavailable/safety paths, bounded planner outcome logging, signed-token safety, and consent re-checks before AI retries and AI-origin confirmation.
- E2E: `npx playwright test tests/e2e/my-games.spec.ts tests/e2e/new-game.spec.ts` — covers populated, empty, hover-revealed project-card actions without card resizing, touch-visible project-card actions, confirmed project deletion, starter-modal classification, supported story starter creation, supported key-door starter creation, supported arcade starter creation cases, and the arcade editor preview avoiding dark letterbox bands around the scaled game viewport.
- Runtime coverage: `npm test -- scripts/asset-factory/report-runtime-coverage.test.ts` and `node scripts/asset-factory/report-runtime-coverage.mjs --check` - cover deterministic report generation, stale-report rejection, and omission of raw prompts and identity fields.
- Focused unit: `npx vitest run lib/starter-prompts/starterCapabilityClassifier.test.ts lib/starter-prompts/plannerAnthropic.test.ts app/(app)/my-games/actions.unit.test.ts` - covers authoritative family context, submarine-shaped dodge/collect classification, sanitized classifier repair guidance, server-owned dodge/collect interpretation with raw-field fail-closed checks, consent-gated categorical early-route events, and diagnostic-write failure tolerance.
- Integration: `npx vitest run lib/projects/deleteProject.test.ts` - covers active-child project deletion, V1 document cascade cleanup, another-child rejection, and retained session/event history after deleting a project.
- Unit: `npx vitest run lib/projects/deleteProject.unit.test.ts` - covers database deletion before best-effort storage cleanup so asset cleanup failures cannot corrupt a still-visible game.
- Focused arcade E2E: `npx playwright test tests/e2e/new-game.spec.ts -g "soft-shooter"` and `npx playwright test tests/e2e/new-game.spec.ts -g "maze-dot"` - cover the newer arcade starter creation paths.
- Focused semantic dodge/collect E2E: `npx playwright test tests/e2e/new-game.spec.ts -g "semantic snowy dodge/collect set"` - covers consented semantic preview, signed confirmation, coherent snowy asset persistence, and Pixi rendering with deterministic test providers.
- Focused semantic catch/avoid E2E: `npx playwright test tests/e2e/new-game.spec.ts -g "default single-hazard catch avoid starter"` - covers consented semantic preview, signed confirmation, family-specific positive-role mapping, and coherent bakery asset persistence with deterministic test providers.
- Focused cross-family semantic E2E: `PLAYWRIGHT_PORT=3012 npx playwright test tests/e2e/new-game.spec.ts -g "representative semantic adventure"` - covers semantic preview, signed confirmation, exact catalog-role persistence, and rendering for adventure, maze, key/door, and customization families.
- Focused semantic multi-hazard E2E: `npx playwright test tests/e2e/new-game.spec.ts -g "default multi-hazard catch avoid starter|truncated four-hazard"` - covers distinct bakery hazard types and catalog assets, plus fail-closed completeness rejection with no project persistence when a four-type request is truncated.
- Focused tuned semantic E2E: `PLAYWRIGHT_PORT=3013 npx playwright test tests/e2e/new-game.spec.ts -g "tuned multi-hazard starter|young-age profile authoritative"` - covers prompt-grounded global and named hazard tuning through preview, signed confirmation, atomic persistence, and both the older and protected-young saved catch/avoid documents.
- Focused customization: `npm test -- lib/starter-prompts/starterGeneration.test.ts -t "creates a bounded customization starter game from a decorate prompt"` and `npx playwright test tests/e2e/new-game.spec.ts -g "bounded Pixi customization starter"` - cover the new customization starter prompt shape.
- Focused customization guard: `npm test -- lib/starter-prompts/starterGeneration.test.ts -t "keeps broad customization requests out of the bounded starter path"` - covers deferred customization scope staying retryable.
- Component: `npx vitest run components/AppRouteSkeletons.test.tsx` - covers the route loading skeleton landmarks for `/my-games` and `/games/[id]`.

### Event logging - `logEvent` (slices C1 + C2/F1 + C3/F2 + F5)

`logEvent(supabase, input)` resolves `pseudonym_id` and `age_bracket` from a `child_profile_id`, looks up the child's active consent scopes via `lib/consent/activeScopes.ts`, populates `events.consent_scope`, and inserts into `public.events`. For `eventType === "ai_interaction"`, it calls the `public.log_ai_interaction_event` RPC, which atomically inserts the canonical `public.events` row and linked `public.ai_interactions` detail row. The event is written with `events.ref_table = "ai_interactions"` / `events.ref_id = ai_interactions.id` in the original insert, preserving the append-only event-log contract.

Chatty's prompt safety filter and OpenAI image-generation safety rejections call the `public.log_safety_event` RPC for blocked prompts. That RPC atomically inserts the canonical `public.events` row and linked `public.safety_events` detail row. `safety_events.trigger_content_encrypted` stores AES-GCM encrypted prompt text from `lib/encryption.ts`, and `trigger_content_hash` stores a SHA-256 hash for dedupe/search without decrypting content.

When `ai_logging` is not in the active scopes, `prompt_text` and `response_text` are stripped from the event payload and stored as `NULL` in `ai_interactions` (COPPA gate, deny-by-default).

Active scopes are computed per-scope last-write-wins ordered by `created_at`: a scope is granted iff the latest `consent_records` row mentioning it has `revoked_at IS NULL`. `consent_records` is append-only (per migration `20260418000001` line 80–81), so a revocation is a NEW row mentioning the revoked scopes with `revoked_at` set, and a later grant row re-activates the scope.

- Lib: `lib/logEvent.ts`
- Active-scopes helper: `lib/consent/activeScopes.ts`
- Chatty structured edits are the first live caller writing AI text.

**How to test**

- Integration (Zone 2 + 4): `npx vitest run lib/logEvent.test.ts` - covers the basic insert, consent_scope population, payload-strip on `ai_logging` absent/revoked/missing-records, payload-preserve on `ai_logging` granted, `ai_interactions` detail writes, COPPA-gated NULL text in the detail row, rollback on failed detail insert, and a JWT round-trip case where the parent signs in via real auth and the resulting `events.pseudonym_id` matches the JWT `pseudonym_id` claim.

### Admin session list and detail

`/admin` is a read-only operational view for allowlisted parent accounts.
Access requires an authenticated parent whose email appears in
`FMS_ADMIN_EMAILS` (comma-separated exact emails, case-insensitive).
Unauthenticated visitors are redirected to `/login`; authenticated
non-admins see the standard 404. Admins are allowed through the proxy even
without an active child profile so the admin account does not need demo data.

The page lists recent `sessions` rows newest-first with a session-review summary
region, child pseudonym, project name, opened timestamp, closed timestamp,
canonical `events` count, explicit **Needs review** / **Clear** status badges,
and **Review session** row actions. If a session has any canonical event
pointing at `safety_events`, the row gets the **Needs review** status and a
subtle destructive background. The page uses the service-role Supabase client
only in server code and does not expose mutations.

Each **Review session** link opens `/admin/sessions/[id]`, which renders the
canonical event timeline for that one session plus response-count cards for
classified AI outcomes: Successful Edit, Successful Image, Request not
available, Image rejected, Image gen limit reached, and Other. The detail view
shows plain events such as saves/play events, Chatty `ai_interactions` with
prompt/response text, image-generation attempts through the same AI detail
table, and `safety_events` with `trigger_content_encrypted` decrypted on the
server for admin display. Safety timeline rows use a clearer destructive status
treatment. If safety content cannot be decrypted, the page shows an explicit
unavailable state instead of crashing.

- Route: `app/admin/page.tsx`
- Detail route: `app/admin/sessions/[id]/page.tsx`
- Auth helper: `lib/admin/auth.ts`
- Session helpers + tests: `lib/admin/{sessions,sessionDetail}.ts`
- Proxy allowlist helper: `lib/admin/emailAllowlist.ts`

**How to test**

- Integration: `npx vitest run lib/admin/sessions.test.ts` - seeds sessions,
  projects, events, and a safety event, then asserts newest-first admin rows
  with event counts and safety-event flags.
- Integration: `npx vitest run lib/admin/sessionDetail.test.ts` - seeds a
  timeline with a save event, Chatty interaction, and encrypted safety event,
  then asserts chronological detail rows, decrypted safety content, and
  classified response counts.
- E2E: `npx playwright test tests/e2e/admin-sessions.spec.ts` - signs in an
  allowlisted admin, verifies the seeded session row appears on `/admin` with
  a **Needs review** summary/status and **Review session** action, opens the
  detail page, and verifies prompt/response/safety timeline content plus
  response-count labels.
- Manual: set `FMS_ADMIN_EMAILS` in `.env.local`, start the dev server, sign in
  with that parent email, then visit `/admin` and open a session row.

### Brand: rocket logo on auth pages

Animated rocket SVG renders through the shared entry layout on `/signup`,
`/login`, and `/onboarding`: 96 px on compact mobile, 160 px from the small
breakpoint, and 192 px on large desktop.

- Asset: `public/LOGO_ANIMATED_ROCKET.svg`
- Docs: `docs/development/brand.md` (read before building any page with branding space)

### Brand: animated "I am a Future Maker" wordmark (G7b/c/d)

`<FutureMakerWordmark />` reproduces the landing-page wordmark animation:
each non-space letter cycles through the seven brand hues over 7s with a
60ms-per-letter stagger, producing a colored wave across the phrase.
`prefers-reduced-motion: reduce` swaps the animation for a static
brand-blue-strong fill. Container is `role="img"` with `aria-label="I am
a Future Maker"`; per-letter spans are `aria-hidden="true"` so screen
readers announce the phrase once.

The wordmark renders below the rocket logo on `/signup` and `/login`.
Onboarding does not get the wordmark (post-auth surface, rocket carries the
brand anchor). Signup, login, and onboarding now share a polished responsive
entry layout with parent-focused supporting copy, compact mobile spacing, and
brand typography.

- Component: `components/brand/FutureMakerWordmark.tsx`
- Keyframes: `app/globals.css` (`@keyframes future-maker-wordmark-cycle`)
- Docs: `docs/development/brand.md` § Wordmark

**How to test**

- E2E: `npx playwright test tests/e2e/wordmark.spec.ts` — accessible label,
  per-letter span count, default animation running, reduced-motion
  fallback.
- Regression: `npx playwright test tests/e2e/signup.spec.ts tests/e2e/login.spec.ts tests/e2e/onboarding.spec.ts`
  still passes.
- Manual: `npm run dev`, open `/signup` and `/login`. Letters of "I am a
  Future Maker" should ripple through the brand palette. Toggle
  "Reduce motion" in OS settings → wordmark goes static.

### Brand: typography + color palette (G7a)

Every screen renders body copy in **DM Sans** and headings (`font-heading`,
including `CardTitle`) in **Bricolage Grotesque**, sourced from the live
landing page (futuremakerstudio.ai). Both load via `next/font/google` in
`app/layout.tsx`. The document `<title>` and meta description are set to the
Future Maker Studio brand copy (was the create-next-app placeholder).

The Future Maker color palette is wired as CSS vars in `app/globals.css` and
exposed to Tailwind as `bg-brand-{teal,green,blue,purple,pink,red,orange}`,
plus `bg-brand-blue-strong` / `bg-brand-purple-strong` darker companions.
Semantic tokens: `--primary` and `--ring` use `--brand-blue-strong`
(`#2D6BB8`, 5.34:1 on white); `--accent` uses `--brand-purple-strong`
(`#7553BF`, 5.56:1 on white). Canonical `--brand-blue` (`#4A8FD9`) and
`--brand-purple` (`#8B6AD9`) stay for decorative use where contrast isn't
the constraint (animated wordmark, badges on white). Slate stays for neutral
chrome (`--muted`, `--border`, `--secondary`); `--destructive` unchanged.
Rationale and the canonical-vs-strong distinction are documented in
`docs/development/brand.md` § Color palette.

**Cascade effect — site-wide:** because shadcn `Button` defaults to
`bg-primary` and `CardTitle` to `font-heading`, every existing default
button across the app (signup, login, onboarding, my-account, my-games,
editor Play actions) now renders in brand-blue-strong, every Chatty user-message
bubble renders in brand-blue-strong, every DropdownMenu focus surface
renders in brand-purple-strong, and every Card title renders in Bricolage
Grotesque. Subsequent G7b–G7h slices restyle the rest of each screen on top
of this baseline.

- Layout: `app/layout.tsx`
- Tokens: `app/globals.css`
- Docs: `docs/development/brand.md` § Typography, § Color palette

**How to test**

- Manual: `npm run dev`, open any page. Heading text on Cards renders in
  Bricolage Grotesque; body in DM Sans. Default buttons render in brand blue.

### Database schema (22 migrations through atomic V1 game document persistence)

Applied locally on `supabase start` / `supabase db reset`. Seed in `supabase/seed.sql` populates `consent_scope_catalog`.

Tables in scope: `accounts`, `child_profiles`, `user_pseudonyms`, `consent_scope_catalog`, `consent_records`, `projects` (including `game_state` for editable Platformer config), `game_documents`, append-only `game_document_versions`, `sessions`, `events`, `image_generation_requests`, + detail tables for AI interactions and safety events. Safety trigger content is encrypted at the app layer before writing `safety_events.trigger_content_encrypted`. The private Supabase Storage bucket `image-previews` stores generated previews behind signed URLs, and the public bucket `game-assets` stores accepted generated Platformer character sprites and Pixi document assets.

RLS is enabled on every user-scoped table. The `custom_access_token_hook` runs `SECURITY DEFINER` (fix migration `20260423000001`) and injects `pseudonym_id` + `active_child_profile_id` claims whenever `active_child_profile_id` is set in the parent's `raw_app_meta_data`.

The `projects_owner_select` policy reads `auth.jwt() ->> 'pseudonym_id'` directly (migration `20260425000001`) instead of joining through `user_pseudonyms`. The original join-based policy returned nothing because `user_pseudonyms` has RLS enabled with no SELECT policy — RLS applies inside policy subqueries — so the join was empty for any authenticated user. The JWT-claim form keeps the "client never sees pseudonym_id" boundary intact while letting parents read their active child's projects.

**How to test**

- Migrations apply cleanly: `supabase db reset`
- Hook end-to-end: the `setActiveChild` integration test above exercises it with a real sign-in.
- Projects RLS (own visible, others hidden): `npx vitest run lib/projects/projectsRls.test.ts`

---

## Not yet working (next slices)

- No known chat-only editor or polish integration gaps.

---

## Running everything at once

```bash
# Pre-flight
npm install
supabase start

# Static checks + unit + integration
npx tsc --noEmit
npm run lint
npx vitest run

# Full E2E (auto-boots dev server via playwright.config.ts)
npx playwright test
```

If any of the above fail on a fresh clone, it's a regression — do not merge until green.
