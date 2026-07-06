# Layered AI Safety: Input Moderation and Generated-Image Vision Review

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to
date as work proceeds. It must be maintained in accordance with
`docs/development/PLANS.md`. Each slice below still requires its own
`AGENTS.md` TDD slice plan before any code is written. Nothing in this plan
may weaken existing privacy, consent, pseudonymization, safety logging, or
encryption boundaries — it only adds layers.

## Purpose / Big Picture

Today the only input-side safety gate is `lib/chatty/promptFilter.ts`, a
deterministic regex list blocking obvious terms (weapons, gore, self-harm,
nudity). It is fast, free, and E2E-testable, but a child (or a mischievous
older sibling) can phrase harmful requests that no regex anticipates. On the
output side, generated images rely on OpenAI's own refusals plus the child
approval dialog — meaning an inappropriate-but-not-refused image would be
shown to the child as a preview.

After this plan, prompts that pass the regex are additionally checked by a
purpose-built moderation classifier before any generative model call, and
every generated image is reviewed by a vision judge ("is this appropriate for
a 10-year-old's game?") **before** the child ever sees the preview. A vision
failure silently regenerates once with a tightened brief; a second failure
returns the existing kid-friendly error. Every block writes the same encrypted
safety event trail the regex filter uses today, so the admin dashboard
(`/admin`) shows them for review.

Observable outcome: a prompt that evades the regex but is flagged by the
classifier gets the friendly refusal, no model call, and an encrypted
`safety_events` row with a new layer label visible in
`/admin/sessions/[id]`; a test-marker "bad image" in the fake pipeline never
reaches the approval dialog.

## Progress

- [x] (2026-07-05) Plan authored.
- [ ] S1: Moderation adapter (`lib/safety/moderation.ts`) + fake + unit tests.
- [ ] S2: Wire moderation into the V1 Chatty text path.
- [ ] S3: Wire moderation into the image pre-generation path.
- [ ] S4: Vision review of generated previews + one tightened-brief retry.
- [ ] S5: Admin dashboard labels for the new safety layers.
- [ ] S6: Env docs and `working-features.md`.

## Parallelization Plan

S1 is the shared foundation. S2 and S3 are parallel-eligible after S1 (they
wire the same adapter into different call sites). S4 is serial after S3
because it extends the same image flow. S5 and S6 are serial last.

- Slice S1: Moderation adapter + fake client
  Status: serial (foundation)
  Depends on: none
  Target base / PR base: `main` (branch `feat/moderation-adapter`)
  Owns: `lib/safety/` (new directory), `.env.example` fake-flag line
  Shared-risk locks: none
  Validation: `npm run verify`
  Working features update: deferred to S6

- Slice S2: Moderation in the V1 Chatty text path
  Status: parallel-eligible after S1
  Depends on: S1
  Parallel with: S3
  Target base / PR base: `main` (branch `feat/moderation-chatty-text`)
  Owns: the V1 Chatty send flow in `app/(app)/games/[id]/actions.ts`,
    related unit/E2E updates
  Avoids: `lib/chatty/imagePreview.ts`
  Shared-risk locks: safety logging call sites (additive only)
  Validation: `npm run verify`, `npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts`
  Working features update: deferred to S6

- Slice S3: Moderation before image generation
  Status: parallel-eligible after S1
  Depends on: S1
  Parallel with: S2
  Target base / PR base: `main` (branch `feat/moderation-image-input`)
  Owns: `lib/chatty/imagePreview.ts` moderation insertion, its tests
  Avoids: `app/(app)/games/[id]/actions.ts`
  Validation: `npm run verify`, `npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts`
  Working features update: deferred to S6

- Slice S4: Vision review of generated previews
  Status: serial
  Depends on: S3
  Target base / PR base: `main` (branch `feat/vision-preview-review`)
  Owns: `lib/safety/visionReview.ts` (new), retry logic in
    `lib/chatty/imagePreview.ts`, tests
  Validation: `npm run verify`
  Working features update: deferred to S6

- Slice S5: Admin visibility
  Status: serial
  Depends on: S2, S3, S4
  Owns: `lib/admin/sessionDetail.ts` layer labels, `app/admin/**` display,
    any migration if `safety_events.layer` is constraint-limited,
    `types/database.types.ts` if regenerated
  Shared-risk locks: Supabase migrations, generated DB types
  Validation: `npm run verify`, `npx playwright test tests/e2e/admin-sessions.spec.ts`
  Working features update: deferred to S6

- Slice S6: Docs
  Status: serial
  Depends on: S5
  Owns: `docs/product/working-features.md`, `docs/development/env.md`
  Shared-risk locks: working-features.md
  Working features update: owns it

Merge policy: one slice per PR, squash-merge to `main` after local
`code-reviewer` review and the GitHub PR reviewer cycle.

## Surprises & Discoveries

(None yet; record moderation false-positive/negative examples here during
implementation — they will drive threshold tuning.)

## Decision Log

- Decision: Keep the regex filter as layer 0 and run it first, unchanged.
  Rationale: it is free, deterministic (E2E tests rely on it), and blocks the
  obvious cases without any network call. The classifier catches what the
  regex cannot; the regex guarantees a floor when the classifier is down.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Use the OpenAI Moderation API (`omni-moderation-latest`) as the
  input classifier.
  Rationale: purpose-built for this task, free of charge at time of writing,
  supports text (and images, useful later), and the repo already carries
  `OPENAI_API_KEY` for image generation. Verify current pricing/terms and
  data-retention policy at implementation time and record findings here.
  Alternative: a Claude Haiku yes/no judge — more child-context-tunable but
  costs per call; keep as a possible layer for borderline scores later.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Use `claude-haiku-4-5-20251001` with image input as the vision
  judge for generated previews, returning a forced tool call
  `{ verdict: "appropriate" | "inappropriate", reason: string }`.
  Rationale: cheap, fast, and the judgment ("appropriate for a 10-year-old's
  game?") needs contextual reasoning a fixed classifier lacks. The repo
  already has `ANTHROPIC_API_KEY`.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Moderation and vision calls run only inside flows already gated by
  active `ai_logging` consent (Chatty text, Chatty image). The deterministic
  starter-prompt path stays regex-only.
  Rationale: those flows already send child text to third-party models under
  that consent; adding a second safety-purposed call introduces no new consent
  category. The deterministic path makes no model calls today and continues
  making none, so consent semantics are unchanged everywhere.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Moderation and vision requests carry only the prompt text or image
  bytes — never child identifiers, pseudonyms, project ids, or session ids.
  Rationale: pseudonymization boundary; the provider needs content, not
  context.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: Fail closed. If the moderation or vision service errors or times
  out (3s budget), the request is refused with the existing kid-friendly
  "try again in a moment" pattern and a server breadcrumb is logged (no
  safety event, since nothing was judged unsafe).
  Rationale: in a children's product, availability loses to safety. The regex
  layer still passed, so the number of affected legitimate requests is small.
  Date/Author: 2026-07-05 / Claude with Tony.

- Decision: One silent regeneration with a tightened brief after a vision
  failure, then give up with the existing kid-safe error message.
  Rationale: most vision failures will be style accidents; one retry fixes
  them without the child ever seeing the bad image, while unbounded retries
  burn cost and hide a systematic problem the safety event should surface.
  Date/Author: 2026-07-05 / Claude with Tony.

## Outcomes & Retrospective

(To be written as milestones complete.)

## Context and Orientation

This is a Next.js 16 App Router app with Supabase. The safety-relevant pieces
today:

- `lib/chatty/promptFilter.ts` — deterministic regex list; returns a
  kid-facing refusal for blocked prompts. Used by the V1 Chatty text path in
  `app/(app)/games/[id]/actions.ts`, the image path in
  `lib/chatty/imagePreview.ts`, and the starter-prompt path in
  `lib/starter-prompts/starterGeneration.ts`.
- `lib/chatty/safetyEvent.ts` — writes blocked prompts as encrypted safety
  events via the `log_safety_event` Postgres RPC:
  `safety_events.trigger_content_encrypted` is AES-GCM ciphertext produced by
  `lib/encryption.ts` with `FMS_SAFETY_ENCRYPTION_KEY`;
  `trigger_content_hash` is a SHA-256 for dedupe. The row records a `layer`
  string identifying which gate fired (existing values include the prompt
  filter and `openai_image_generation` for provider-side image refusals —
  confirm the exact existing values by reading `lib/chatty/safetyEvent.ts`
  and its callers before extending).
- Consent: `ai_logging` must be active (`lib/consent/activeScopes.ts`) before
  any generative model call; both Chatty paths enforce this before filtering.
- Image generation: `lib/imageGeneration/generateImagePreview.ts` (OpenAI
  `gpt-image-1`; deterministic fake when `FMS_FAKE_IMAGE_GENERATION=1`)
  returns image bytes that `lib/chatty/imagePreview.ts` stages in the private
  `image-previews` bucket and exposes to the child through a signed URL in an
  approval dialog.
- Admin review: `/admin/sessions/[id]`
  (`lib/admin/sessionDetail.ts`) already decrypts and displays safety events.

Terms. A "moderation classifier" is a hosted model API that takes text and
returns category scores (violence, sexual content, self-harm, etc.); we map
scores to a block/allow decision with thresholds we choose. A "vision judge"
is a multimodal LLM call that looks at an image and answers a fixed question
through a forced tool call (structured JSON, not prose). "Fail closed" means
when the safety check itself errors, we refuse the request rather than letting
it through. The "fake client" pattern mirrors `FMS_FAKE_CHATTY`: an env flag
switches adapters to deterministic local implementations keyed off marker
strings so Playwright never calls real APIs.

## Plan of Work

S1 creates `lib/safety/moderation.ts`: a `ModerationClient` type, a real
implementation POSTing to OpenAI `/v1/moderations` with
`model: "omni-moderation-latest"` and a 3-second timeout, threshold mapping
(start conservative: block if any category among sexual, violence, self-harm,
harassment, hate exceeds its flagged state or a 0.4 score; record tuning in
this document), and a fake selected by `FMS_FAKE_MODERATION=1` that flags
prompts containing the marker `unsafe-for-kids-marker` and passes everything
else. Result type: `{ verdict: "allow" } | { verdict: "block"; categories:
string[] } | { verdict: "error" }`. Unit tests cover mapping, timeout, and
fake behavior (mock fetch — external I/O only).

S2 inserts the moderation call into the V1 Chatty text flow in
`app/(app)/games/[id]/actions.ts`, after the existing consent gate and regex
filter and before the model adapter call. A `block` returns the same friendly
refusal shape the regex path returns and writes a safety event with layer
`openai_moderation` (extend `lib/chatty/safetyEvent.ts` to accept a layer
parameter if it does not already). An `error` verdict returns the kid-friendly
temporary-failure message. E2E: with `FMS_FAKE_MODERATION=1`, a marker prompt
gets refused and (via the admin page or a DB assertion) a safety event exists;
the standard supported prompt still works.

S3 does the same insertion in `lib/chatty/imagePreview.ts` before the
rate-limit reservation and OpenAI call, so blocked prompts never consume one
of the child's five rolling image slots.

S4 creates `lib/safety/visionReview.ts`: a client taking image bytes + the
asset brief, calling Claude Haiku with an image content block and a forced
tool choice, returning `appropriate` / `inappropriate` / `error`; fake via
`FMS_FAKE_VISION_REVIEW=1` (flag images whose generation prompt contained the
marker). In `lib/chatty/imagePreview.ts`, run the review after generation and
before staging the preview for the child: `inappropriate` → regenerate once
with the brief tightened by appending a fixed style constraint sentence
("bright, friendly, cartoon style suitable for young children; no scary,
violent, or adult content"); second `inappropriate` → child-safe failure
message + safety event with layer `vision_review`; `error` → fail closed.
The signed preview URL is only ever created for an approved image.

S5 teaches `lib/admin/sessionDetail.ts` and the admin detail page the new
layer labels so reviewers can distinguish regex, moderation, provider-refusal,
and vision blocks. If `safety_events.layer` is constrained (check the
migration that created it), add the new values by migration and regenerate DB
types.

S6 adds `FMS_FAKE_MODERATION` and `FMS_FAKE_VISION_REVIEW` to `.env.example`,
`docs/development/env.md`, and `playwright.config.ts` env, and updates
`docs/product/working-features.md`.

## Concrete Steps

From the repository root:

    nvm use && npm install && supabase start
    npm run verify
    npx playwright test tests/e2e/pixi-chatty-structured-edit.spec.ts
    npx playwright test tests/e2e/pixi-chatty-image-accept.spec.ts
    npx playwright test tests/e2e/admin-sessions.spec.ts

For manual testing against real APIs, set `OPENAI_API_KEY` and
`ANTHROPIC_API_KEY` in `.env.local` and leave the fake flags unset.

## Validation and Acceptance

Acceptance is behavioral, with fakes on. Text: the marker prompt returns the
friendly refusal, no document version is saved, no model adapter call happens
(assert on the fake), and one encrypted safety event with layer
`openai_moderation` exists and renders in `/admin/sessions/[id]`. Image: the
marker prompt is refused before any rate-limit slot is consumed (assert
`image_generation_requests` row count unchanged). Vision: a generation whose
prompt carries the vision marker never opens the approval dialog; the
transcript shows the kid-safe failure; a `vision_review` safety event exists;
a normal prompt's dialog flow is unchanged. Every existing safety/consent test
(`lib/logEvent.test.ts`, `lib/chatty/*.test.ts`, `lib/game-engine/chattyLogging.test.ts`)
stays green — these are regression guards on boundaries this plan must not
weaken. Each new test must fail before its implementation (paste red output in
the PR).

## Idempotence and Recovery

All changes are additive layers behind existing gates; reverting any slice
restores the previous (weaker but functional) safety posture without data
migration. Safety-event writes are append-only by design. If moderation
produces damaging false-positive rates in practice, thresholds are constants
in `lib/safety/moderation.ts` — tune and record each change in the Decision
Log with examples.

## Interfaces and Dependencies

No new npm dependencies (plain `fetch`, matching `lib/chatty/anthropic.ts`
style). In `lib/safety/moderation.ts`:

    export type ModerationVerdict =
      | { verdict: "allow" }
      | { verdict: "block"; categories: string[] }
      | { verdict: "error" };

    export type ModerationClient = (input: { text: string }) => Promise<ModerationVerdict>;

In `lib/safety/visionReview.ts`:

    export type VisionReviewVerdict = "appropriate" | "inappropriate" | "error";

    export type VisionReviewClient = (input: {
      imageBytes: Uint8Array;
      mimeType: string;
      brief: string;
    }) => Promise<{ verdict: VisionReviewVerdict; reason?: string }>;

Env: `FMS_FAKE_MODERATION`, `FMS_FAKE_VISION_REVIEW` (test fakes);
existing `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `FMS_SAFETY_ENCRYPTION_KEY`.

## Artifacts and Notes

Provenance: from the 2026-07-05 architecture comparison. This implements the
external proposal's "safety plane" (input classifier + vision judge on every
asset) as thin layers on this repo's existing consent → regex → model → 
approval pipeline, keeping the regex and the child approval gate as the
deterministic outer walls.
