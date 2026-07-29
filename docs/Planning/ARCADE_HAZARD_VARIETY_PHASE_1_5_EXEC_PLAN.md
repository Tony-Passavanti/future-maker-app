# Arcade Hazard Variety, Phase 1.5: Types, Density, Speed, and Motion

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must remain current
as work proceeds. Maintain it in accordance with
`docs/development/PLANS.md`. Every implementation slice still begins with the
concise Plan -> Red -> Green -> Refactor -> Review fields required by
`AGENTS.md`.

## Purpose / Big Picture

Children should be able to make an arcade game feel meaningfully different by
changing more than one global speed or spawn-rate number. After this plan, a
catch/avoid or dodge/collect game can contain up to three visually distinct
hazard types, up to five simultaneous hazard instances, different speeds among
instances of the same type, different base speeds among types, and a bounded
mix of straight, diagonal, weaving, and horizontal-sweep movement. Hazards
always begin fully outside the visible playfield and enter only from the top,
left, or right. They never spawn from below the screen.

A child can request these properties during starter creation or change them
later with Chatty. General requests such as "make the game harder" move through
five difficulty levels. Specific requests remain independent: "add more
hazards" changes simultaneous density, "spawn hazards more often" changes
frequency, "make the icicles faster" changes one type's speed, "make the
snowballs zigzag" changes one type's motion, and "add falling branches as
another hazard" adds a distinct type. These adjustments must compose rather
than silently overwrite one another.

This plan is Phase 1.5 in the AI-first semantic starter initiative. It runs
after Tony accepts the Phase 1 S5 dodge/collect manual result and before Phase
2 S6. Its slice PRs target `feat/ai-first-semantic-starters`. After its final
slice, update draft PR #255, complete the latest-push GitHub reviewer cycle,
leave that PR open and unmerged, and stop for Tony's manual acceptance. Do not
start Phase 2 S6 until Tony explicitly accepts the Phase 1.5 result.

## Progress

- [x] (2026-07-25) Product direction recorded: support multiple types and
      multiple instances, five difficulty levels, independent density and
      frequency commands, per-type and per-instance speeds, and bounded
      multi-direction motion.
- [x] (2026-07-25) Entry boundary recorded: every hazard begins fully off-screen
      at the top, left, or right and receives a warning before entry; bottom
      entry is forbidden.
- [x] (2026-07-25) Entry gate A: Tony explicitly accepted the Phase 1 S5
      dodge/collect manual result after the invalid-wrapper and unsafe-output
      repair fixes passed live testing.
- [x] (2026-07-25) Entry gate B: Tony explicitly accepted this finalized Phase
      1.5 ExecPlan and authorized autonomous implementation through its final
      integration slice.
- [x] (2026-07-25) Completeness review finalized the 750 ms hit-protection and
      projected-reaction guarantees, motion/tuning bounds, pool identity,
      semantic deduplication, unique asset selection, atomic persistence, and
      exact boundary responses. No implementation has started.
- [x] (2026-07-25) H0 parameterized the Playwright development-server port,
      passed local and latest-head GitHub review, and squash-merged PR #262
      into `feat/ai-first-semantic-starters` as `a7e77a4`.
- [x] (2026-07-26) H1: Bounded motion, document validation, fair edge warnings, focused
      unit coverage, and the isolated-port Playwright journey are green on
      `feat/arcade-hazard-motion`. Full Vitest (981 tests), lint, typecheck, and
      the final top/left/right Playwright rerun pass. Three local review rounds
      resolved six initial findings; three follow-up local review rounds resolved
      three additional geometry findings and ended with no findings. PR #263's
      latest-head GitHub review found that renderer-clamped warning centers
      could diverge from reservation centers; the focused red now passes with
      shared clamped-center comparison. The follow-up full Vitest (970 tests),
      lint, typecheck, and port-3013 Playwright journey pass. Local review,
      including the clamp follow-up round, ended with no findings. The
      follow-up push triggered three more actionable GitHub findings covering
      catch-path preservation, edge-adjacent diagonal direction, and catch
      exclusion from hazard reservations. Their three focused reds now pass;
      the full Vitest rerun (972 tests), lint, typecheck, and port-3013
      Playwright journey pass. The additional local review returned no
      findings. The next latest-head review found that fixed oscillation phase
      could point out of the scene at right/bottom lanes; the two focused edge-
      profile reds now pass with midpoint-aware phase, as do full Vitest (974
      tests), lint, typecheck, and the port-3013 Playwright journey. Local
      review returned no findings. Another follow-up push, latest-head GitHub
      review, and squash-merge remain. The next review identified cross-edge
      corner overlap hidden by Euclidean center distance; its 100-by-100 red
      now passes with padded entry-bound comparison, along with full Vitest
      (975 tests), lint, typecheck, and the port-3013 Playwright journey. Local
      review returned no findings. The next follow-up push, latest-head GitHub
      review, and squash-merge remain. Its review found the maximum runtime step
      consumed part of the promised first-visible-frame reaction margin; the
      focused 800 ms activation-path red now passes by reserving that step, as
      do full Vitest (980 tests), lint, typecheck, and the port-3013 Playwright
      journey. Local review returned no findings. The next follow-up push,
      latest-head GitHub review, and squash-merge remain. That review found
      narrow high-speed hazards could tunnel through the player between
      endpoints; the focused 500 px/s side-entry red now passes with swept
      spawned-hazard contact detection. Local follow-up review then found the
      endpoint chord could miss supported oscillating arcs and projectile hits
      could leave a stale sweep. Focused weave, horizontal-sweep, and projectile
      ordering reds now pass with bounded curve segments and intercepted-sweep
      removal. The repeated 980-test suite, lint, typecheck, and isolated-port
      Playwright journey pass. Final local review confirmed the bounded curve
      coverage and projectile ordering with no findings; follow-up push and
      latest-head GitHub review found that oscillating hazards could despawn
      during a temporary cross-axis excursion. The focused lane-zero weave red
      now passes by gating deactivation on the selected exit edge; repeated
      981-test suite, lint, typecheck, and isolated-port Playwright journey pass;
      local review found no issues. PR #263 received a clean latest-head `+1`
      after every thread was resolved and squash-merged into
      `feat/ai-first-semantic-starters` as `e524677`.
- [x] H2: Prevent overlapping hazard contacts from removing multiple lives
      inside one protection window. Slice plan recorded before implementation:
      behavior — spawned avoid contacts remove at most one life per 750 ms
      protection window; TDD zone — 1 pure logic; test level — unit; first
      failing test — `lib/game-engine/runtime.test.ts` named `removes only one
life for overlapping hazards inside the protection window`; why it fails
      now — `processTriggers` applies every overlapping avoid life delta in
      entity order and runtime state has no protection timer; out of scope —
      scheduling, pools, semantic routing, Chatty, assets, persistence, and
      non-spawned maze/platformer/soft-shooter contact changes; likely files —
      `lib/game-engine/types.ts`, `lib/game-engine/runtime.ts`,
      `lib/game-engine/runtime.test.ts`, `docs/product/working-features.md`, and
      this ExecPlan. The corrected red reproduced two life losses from two
      simultaneously active spawned hazards. The focused green proves one life
      loss, only the accepted collider deactivated, exact 750 ms expiry,
      terminal and retry reset, plus unchanged maze, soft-shooter, and legacy
      platformer behavior. Runtime (69 tests) and legacy platformer (7 tests)
      focused suites pass. Full Vitest (984 tests), lint, and typecheck pass;
      local review found that a frame could straddle protection expiry before
      swept contact evaluation and that dodge/collect plus direct soft-shooter
      contact needed explicit coverage. The first follow-up used recursive step
      splitting, but review correctly found that it delayed exact-boundary
      contact and replayed unrelated per-step systems. Near-expiry sweep and
      exact-expiry reds now pass by comparing each movement sweep's earliest
      time of impact with the pre-step protection duration; both protected modes
      and repeated unprotected soft-shooter contact pass in the 72-test runtime
      suite. Final review then found the conservative curved-path padding could
      report contact before the real sine arc. Focused weave and horizontal-
      sweep reds now pass with monotonic exact-path entry solving, alongside the
      74-test runtime suite. Repeated full Vitest (989 tests), lint, and
      typecheck pass. Final local review confirmed exact curved and linear TOI,
      expiry equality, mode boundaries, and cleanup behavior with no findings;
      commit `05411c5` opened PR #264 against the integration branch. GitHub
      review found new protection was not aged through the post-impact frame
      remainder and scene order could win over physical contact order. Focused
      duration and two-hazard ordering reds now pass by retaining end-of-frame
      duration and preselecting the earliest eligible TOI. Repeated gates and
      local review remain. Full Vitest (991 tests), lint, and typecheck pass;
      local review confirmed impact-time aging, deterministic TOI ordering,
      equality, and mode boundaries with no findings. Follow-up commit
      `16099de` was pushed and both findings were answered and resolved.
      Latest-head GitHub review then found that first-entry-only TOI skipped a
      hazard whose overlap continued across protection expiry. The focused red
      now passes by selecting the earliest point in each exact or linear
      overlap interval at or after expiry; the preservation case for protection
      outlasting the whole step also passes. Focused runtime is 78/78 and full
      Vitest (993 tests), lint, and typecheck pass. Local review found no code
      issue and required this evidence update. Follow-up commit `7220e7f`
      answered and resolved the final finding; PR #264 received a clean
      latest-head `+1` with zero unresolved threads and squash-merged into
      `feat/ai-first-semantic-starters` as `4995c7e`.
- [x] H3A: Add the bounded multi-type hazard and static-pool representation.
      Slice plan recorded before implementation: behavior â€” arcade documents
      expose a validated bounded hazard-pool contract; TDD zone â€” 1 pure
      logic; test level â€” unit; first failing test â€”
      `lib/game-engine/document.test.ts` named `normalizes a bounded multi-type
hazard pool with unique reusable members`; why it fails now â€” the arcade
      system has no hazard configuration, type identity, or pool-member
      contract; out of scope â€” runtime scheduling, concurrent activation,
      per-activation speed selection, semantic/provider routing, Chatty,
      persistence, and asset generation; likely files â€”
      `lib/game-engine/types.ts`, `lib/game-engine/document.ts`,
      `lib/game-engine/document.test.ts`,
      `lib/starter-prompts/starterGeneration.ts`, focused starter-generation
      tests, `docs/product/working-features.md`, and this ExecPlan. Worktree
      `phase-1-5-h3a` and branch `feat/arcade-hazard-pools` start from
      integration commit `4995c7e`. The first red returned `undefined` for the
      normalized hazard contract. The green adds typed normalization,
      one-to-three types, one-to-five static members, unique type/member/spawner
      identity, reference and allocation validation, mandatory `straight`,
      compatible entry/profile sets, and normalized-copy-only legacy adaptation.
      Focused reds also reject unknown references, unpooled avoid spawners,
      ambiguous legacy multi-spawners, and a legacy active limit larger than its
      one-member pool. Catch/avoid and dodge/collect starters now emit five
      reusable members with one default type, unique seeds, equal weight,
      variation 0.15, mixed movement metadata, shared type art, and the existing
      one-reserved-hazard runtime behavior. Full-suite discovery required older
      multi-hazard runtime fixtures to declare explicit pools and domain label /
      theme expectations to include every visual member. Initial local review
      found H3A had prematurely accepted H4B-H4E's optional tuning axes without
      their slice-specific invariants. The production types, normalizer,
      starter output, and tests no longer define or accept any tuning object;
      mixed and straight-only behavior are represented only by each type's
      closed motion-profile set until the authorized H4 slices land. Document
      74/74. Final local re-review then found typed hazard definitions could
      omit their required entry/profile sets and inherit legacy spawner
      defaults. Two focused omission reds now pass by requiring those arrays on
      typed definitions while retaining defaults only for old spawner fields.
      The first repeated full gate had one transient local-Supabase upstream
      insert failure in `imagePreview.test.ts`; its focused retry passed, then
      the unchanged full suite passed. Starter 68/68, runtime 78/78, domain
      operations 77/77, full Vitest 1021/1021, lint, and typecheck pass. Final
      local re-review confirmed both P1s resolved and returned no remaining
      findings. Commit `1cf9094` opened PR #265 against
      `feat/ai-first-semantic-starters`. GitHub review found that the existing
      bounded avoid-label edit renamed every pooled entity but left the
      associated hazard-type label stale. The focused domain-operation red
      reproduced `Rocks` after an edit to `Storm Clouds`; operation application
      now synchronizes the matching pooled type label. Local follow-up review
      found that a direct rename of one member would then leave same-type member
      names inconsistent. A second focused red reproduced the mixed names; any
      pooled-member rename now keeps every member of that type and its shared
      type label aligned. Both focused tests pass. The repeated full gate passes
      Vitest 1022/1022, lint, and typecheck. Final local re-review confirms the
      standalone-member regression and non-pooled behavior are covered with no
      remaining findings. Follow-up commit `9551b12` answered and resolved the
      GitHub finding; PR #265 received a clean latest-head `+1` with zero
      unresolved threads and squash-merged into
      `feat/ai-first-semantic-starters` as `bbd7f2a`.
- [x] H3B: Schedule pooled hazards under one global concurrency limit.
      Slice plan recorded before implementation: behavior — pooled avoid
      hazards share one authoritative active-plus-warning concurrency limit;
      TDD zone — 3 UI/visible preview path; test level — unit runtime coverage
      plus a focused Playwright E2E journey; first failing test —
      `lib/game-engine/runtime.test.ts` named `enforces one global
active-plus-warning cap across pooled hazard types`; why it fails now —
      runtime has no server-owned pooled concurrency baseline and instead
      compares a global role reservation count with each legacy spawner's
      `maxActive`; out of scope —
      per-activation speed variation, five-level difficulty, explicit tuning,
      semantic/provider routing, Chatty, persistence, and asset generation;
      likely files — `lib/game-engine/runtime.ts`,
      `lib/game-engine/runtime.test.ts`, `tests/e2e/pixi-preview.spec.ts`,
      `docs/product/working-features.md`, and this ExecPlan. The interim
      server-owned caps are easy 1, normal 2, and hard 3, bounded by pool
      capacity. Scheduling must reserve warnings globally, choose only inactive
      members, stagger first warnings, consume blocked opportunities without a
      backlog burst, reuse members after collision or exit, preserve seeded
      weighting and deterministic replay, and keep fixed base speed until H3C.
      Worktree `phase-1-5-h3b` and branch
      `feat/arcade-hazard-concurrency` start from integration commit `bbd7f2a`.
      The genuine first red expected Normal's two reservations but received one.
      This corrected the plan's predicted independent-per-spawner failure:
      current runtime already counts reservations globally by role, but every
      pooled spawner still carries `maxActive: 1`, accidentally enforcing one.
      Production implementation had not started, so the slice was re-planned
      around replacing that legacy comparison with the system-owned pooled cap.
      The green centralizes pooled scheduling, admits at most one new warning
      per runtime step for visible staggering, selects an inactive type/member
      by the configuration seed and type weights, uses the selected type's fixed
      base speed, consumes due opportunities while capacity is full or fairness
      fails, and records only transient scheduler sequence state. Focused tests
      cover all three interim caps, pool-capacity bounds, warning reservations,
      inactive selection, exact 1:3 deterministic weighting, distinct type
      speeds, stagger timing, no-backlog behavior, deterministic replay, retry,
      and reuse after collision or exit; runtime is 90/90. The first browser
      attempt failed before runtime because the snowy prompt needs the semantic
      interpreter while the fixture directly invokes the deterministic builder;
      the known bakery catch/avoid generation path corrected the fixture. The
      genuine Zone 3 red then observed zero because active/warning hazard data
      attributes did not exist. The renderer now publishes both bounded counts,
      and the focused port-3013 Playwright journey passes after observing a
      warning, two simultaneous active hazards, collision game-over, and retry.
      Cross-suite reconciliation updated H3A's one-reservation starter
      expectation to Normal's observed maximum of two and made the render test
      follow whichever weighted pool member owns the warning. A local Supabase
      upstream insert and a cold Playwright-config import timeout both passed
      focused unchanged retries; the consistently greater-than-five-second cold
      import now has a test-only ten-second allowance. The required full Vitest
      gate with `--maxWorkers=2` passes 1034/1034, as do lint and typecheck. A
      three-test preview-file run also passed both hazard journeys; its unrelated
      legacy smoke still expects the New Game button to bypass the now-current
      starter modal and was left out of this scheduler slice. Final self-review
      found that a pooled activation rejected for fairness retained a due
      interval and could retry on the next frame. The focused no-immediate-retry
      red reproduced that warning; pooled fairness failures now reset the
      consumed interval, runtime remains 90/90, and the final required full gate
      remains 1034/1034. The focused Playwright journey passes again using the
      visible `Try again` control for deterministic focus, with lint and
      typecheck clean. Final local review found no issues in cap enforcement,
      consumption, deterministic weighting/retry, fixed type speed, renderer
      diagnostics, or visible coverage. Commit, PR, and GitHub review remain.
      Commit `fad3ca3` opened PR #266 against
      `feat/ai-first-semantic-starters`; latest-head GitHub review returned a
      clean `+1` with zero review threads, and PR #266 squash-merged into the
      integration branch as `3b57d29`.
- [x] H3C: Assign deterministic per-activation hazard speed variation.
      Slice plan recorded before implementation: behavior — each pooled hazard
      activation receives a deterministic bounded speed that remains stable for
      that activation; TDD zone — 1 pure runtime logic; test level — unit; first
      failing test — `lib/game-engine/runtime.test.ts` named `assigns
deterministic per-activation speeds to pooled hazards`; why it fails now —
      pooled motion uses only the type's fixed base speed and difficulty
      multiplier; out of scope — pool allocation, global concurrency changes,
      five-level difficulty, explicit speed tuning, semantic/provider routing,
      Chatty, persistence, and asset generation; likely files —
      `lib/game-engine/runtime.ts`, `lib/game-engine/runtime.test.ts`,
      `lib/game-engine/types.ts`, `docs/product/working-features.md`, and this
      ExecPlan. The factor is exactly `1 - v + (2 * v * u)` for validated
      variation `v` and deterministic half-open sample `u`; zero variation must
      ignore the sample. Compose type base speed, variation, and difficulty,
      then reuse H1's final 30–500 px/s vector bound. Runtime state must retain
      the selected speed until collision/exit and may choose a new deterministic
      value on reuse. Cover endpoints, same-type and different-type speeds,
      active stability, replay, retry, and the 500-base/hard/max-variation bound.
      Worktree `phase-1-5-h3c` and branch
      `feat/arcade-hazard-speed-variation` start from integration commit
      `3b57d29`.
      The first red found two active same-type hazards both at the fixed 120
      px/s base. The green derives a half-open seeded sample per member and
      activation sequence, applies the exact symmetric factor, and passes the
      varied base through H1's existing final vector enforcement before storing
      the warning/active velocity. A focused reuse red then showed that merely
      adding consecutive sequence values changed speed by only about
      0.000000014 px/s; a deterministic 32-bit avalanche now produces
      meaningfully distinct reuse samples without sacrificing replay. Focused
      tests cover lower/exclusive-upper endpoints, zero variation, same-type
      differences, different type bases, active stability, reuse, retry replay,
      and a 500-base/hard/max-sample composition clamped to 500. H3C focused
      tests are 5/5 and combined runtime/render/starter tests are 183/183. The
      required full Vitest gate passes 1039/1039 with `--maxWorkers=2`; lint and
      typecheck pass. Final local review found no issues in half-open sampling,
      formula composition, H1 bound reuse, warning/active stability, sequence
      advancement, retry replay, tests, or slice scope. Commit, PR, and GitHub
      review remain.
      Commit `c82f1c4` opened PR #267 against
      `feat/ai-first-semantic-starters`; latest-head GitHub review returned a
      clean `+1` with zero threads, and PR #267 squash-merged into the
      integration branch as `fe405a6`.
- [x] H4A: Add five difficulty levels without rewriting other game state.
      Slice plan recorded before implementation: behavior — difficulty changes
      move through five closed levels while preserving every non-difficulty
      document field; TDD zone — 1 pure logic; test level — unit; first failing
      test — `lib/game-engine/operations.test.ts` named `moves through five
difficulty levels without rewriting the game document`; why it fails now —
      document and operation contracts accept only easy, normal, and hard;
      out of scope — any hazard tuning object, concurrency/frequency/speed/
      movement/weight operations, natural-language mappings, semantic routing,
      persistence, and assets; likely files — `lib/game-engine/types.ts`,
      `lib/game-engine/document.ts`, `lib/game-engine/operations.ts`,
      `lib/game-engine/domainOperations.ts`, their focused tests,
      `docs/product/working-features.md`, and this ExecPlan. Add `very-easy` and
      `very-hard` with speed multipliers 0.7/1.5, spawn-rate multipliers
      0.65/1.5, and default pooled concurrency 1/5 while preserving the current
      easy/normal/hard pairs and Normal default. Exact set and one-level harder/
      easier operations must be closed, invalid exact values must fail, and
      boundary increments must make no document change with server-owned
      minimum/maximum guidance. Cover all levels, inverse increments, structural
      preservation, age-policy baselines, and legacy three-level normalization.
      Worktree `phase-1-5-h4a` and branch
      `feat/arcade-five-level-difficulty` start from integration commit
      `fe405a6`. Red evidence: the named test rejected `very-easy` with
      `result.ok === false`, exactly because the three-level contract did not
      recognize it. Green expands normalization, document/domain operations,
      categorical logging, and the provider schema to the five closed values;
      adds relative harder/easier operations with state-aware boundary
      guidance; and replaces H3B's interim concurrency map with the accepted
      1/1/2/3/5 baselines. The named test covers all five exact presets,
      structural preservation, inverse traversal, both no-op boundaries, and
      invalid exact rejection. Focused operation/domain/document/runtime/
      Chatty/logging verification passes 359/359, including legacy hard
      normalization, existing Normal/young-age profiles, and all five runtime
      concurrency baselines. The required full Vitest gate passes 1042/1042
      with `--maxWorkers=2`; lint and typecheck pass. Local review, commit, PR,
      and GitHub review remain. First local review found that the relative
      document operation accepted an arbitrary direction and that successful
      harder traversal lacked an inverse regression. The follow-up red accepted
      `sideways`, mutated toward easier, and emitted it in the summary. Closed
      direction validation now rejects it without mutation, and the named test
      proves a successful harder step followed by easier restores the source.
      Post-fix full verification again passes 1042/1042; lint and typecheck pass.
      Final local re-review found no remaining issues. Commit, PR, and GitHub
      review remain. Commit `306e8f6` opened PR #268 against
      `feat/ai-first-semantic-starters`; GitHub checks and latest-head review
      remain. Latest-head GitHub review returned a clean `+1` with no comments
      or threads, and PR #268 squash-merged into the integration branch as
      `100a6ce`.
- [x] H4B: Add exact and relative hazard-concurrency operations.
      Slice plan recorded before implementation: behavior â€” hazard concurrency
      changes independently within the document's static pool capacity; TDD
      zone â€” 1 pure logic; test level â€” unit; first failing test â€”
      `lib/game-engine/operations.test.ts` named `changes hazard concurrency
without changing other tuning axes`; why it fails now â€” hazard
      configuration has no tuning representation or concurrency operations;
      out of scope â€” frequency, speed, movement, spawn-weight, natural-language,
      semantic, persistence, and asset changes; likely files â€”
      `lib/game-engine/types.ts`, `lib/game-engine/document.ts`,
      `lib/game-engine/operations.ts`, `lib/game-engine/domainOperations.ts`,
      `lib/game-engine/runtime.ts`, categorical logging/provider exhaustiveness,
      their focused tests, `docs/product/working-features.md`, and this ExecPlan.
      Exact and relative changes use 1â€“5 bounds and the smaller static pool
      capacity; an absent override starts from the capped difficulty baseline;
      boundary and above-cap requests preserve the document with server-owned
      guidance; runtime consumes the override before the same capped baseline
      and preserves it across retry. Worktree `phase-1-5-h4b` and branch
      `feat/arcade-hazard-concurrency-controls` start from integration commit
      `100a6ce`. Red evidence: the named test returned `result.ok === false`
      because `set-arcade-hazard-concurrency` did not exist. Green introduces
      only optional `hazards.tuning.maxConcurrent`, closed exact/relative
      document and domain operations, numeric/categorical logging, provider
      schema exhaustiveness, and runtime override consumption. Focused tests
      cover 1â€“5 validation, every absent-override difficulty baseline, inverse
      steps, explicit and implicit global boundaries, smaller-pool boundaries,
      above-cap exact no-ops, structural/difficulty preservation, normalization,
      runtime pool capping, and retry. Focused operation/domain/document/runtime/
      Chatty/logging verification passes 363/363. The required full Vitest gate
      passes 1046/1046 with `--maxWorkers=2`; lint and typecheck pass. Local
      review, commit, PR, and GitHub review remain. First local review found
      that the live Chatty action ignored authoritative no-op summaries, saved
      an unchanged version, logged the operation as applied, and returned the
      provider's false success reply. The follow-up server-action red failed
      both exact-above-small-pool and relative-at-maximum cases with an accepted
      saved version. Operation results now explicitly mark authoritative
      boundary no-ops; the authenticated action returns an `unchanged`
      disposition with only the server-owned guidance and performs no save,
      operation log, or revalidation. The focused action regression passes 2/2.
      Post-fix focused verification passes 401/401 and the full gate passes
      1048/1048; lint and typecheck pass. Final local re-review found no
      remaining issues. Commit `ab4cf41` opened PR #269 against
      `feat/ai-first-semantic-starters`; GitHub checks and latest-head review
      remain. GitHub review found that a mixed envelope with one real change and
      one boundary no-op still logged both as applied and returned blanket
      provider success. The follow-up red reproduced that with a lives change
      plus an above-pool concurrency request. Envelope results now retain
      per-operation change status; the action saves the real edit, excludes the
      no-op from `appliedOperations`, and returns the combined server-owned
      summary. Focused action verification passes 3/3; the combined focused gate
      passes 402/402 and the full gate passes 1049/1049; lint and typecheck pass.
      Post-fix local review found no remaining issues. Follow-up commit
      `8c68f4c` was pushed, the review thread was answered and resolved, and
      latest-head GitHub review returned a clean `+1`. PR #269 squash-merged
      into the integration branch as `e0b1296`.
- [x] H4C: Add exact and relative hazard-frequency operations.
      Slice plan recorded before implementation: behavior â€” hazard spawn
      frequency changes independently on a bounded one-decimal grid; TDD zone â€”
      1 pure logic; test level â€” unit; first failing test â€”
      `lib/game-engine/operations.test.ts` named `changes hazard frequency
without changing other tuning axes`; why it fails now â€” H4B tuning has
      only concurrency and there is no frequency operation or runtime override;
      out of scope â€” speed, movement, spawn-weight, natural-language, semantic,
      persistence, and asset changes; likely files â€” game-engine types,
      normalization, operations, domain operations, runtime, categorical
      logging/provider exhaustiveness, their focused tests, working features,
      and this ExecPlan. Exact values use 0.5â€“2.0 on a one-decimal grid;
      relative changes start from neutral 1.0, step by 0.1 with decimal rounding,
      land on crossed bounds, preserve difficulty/maxConcurrent, and return
      server-owned guidance only on subsequent boundary no-ops. Runtime composes
      frequency with difficulty for subsequent schedules without active-object
      changes, backlog, or replay drift. Worktree `phase-1-5-h4c` and branch
      `feat/arcade-hazard-frequency-controls` start from `e0b1296`.
      Red evidence: the named test returned `result.ok === false` because
      `set-arcade-hazard-frequency` was outside the closed operation union.
      Green introduces only optional `hazards.tuning.frequencyMultiplier`,
      exact and relative document/domain operations, one-decimal validation,
      categorical logging and provider-schema exhaustiveness, authoritative
      boundary no-op handling in the live Chatty action, and pooled-runtime
      composition with the difficulty spawn-rate baseline. Focused tests cover
      exact preservation of concurrency, absent-neutral relative steps,
      inverse restoration, both bound crossings and subsequent no-ops, invalid
      values/directions, normalization precision, domain conversion, action
      no-save guidance, deterministic runtime timing, retry, and one-per-frame
      backlog behavior. Focused verification passes 369/369. After clearing
      the local fake-image flag for its mocked-network tests and retrying one
      transient local database upstream response, the required full Vitest
      gate passes 1052/1052; lint and typecheck pass. Local review found only
      that invalid frequency direction guidance reused the concurrency label.
      A genuine follow-up red reproduced that wording; a frequency-specific
      validator now returns the correct server-owned issue, and the named test,
      lint, and typecheck pass. Final local re-review found no remaining issues.
      Commit `41e06ff` opened PR #270 against
      `feat/ai-first-semantic-starters`; GitHub checks and latest-head review
      remain. GitHub review found that an increased multiplier immediately
      compared elapsed idle-pool timers against shorter intervals, which could
      turn accumulated old-rate time into consecutive overdue warnings. The
      follow-up runtime red retained 200 ms of old-rate progress and scheduled
      immediately instead of preserving its fractional interval progress.
      Runtime state now records the effective hazard spawn-rate multiplier and
      rebases every pooled member's hidden interval timer when difficulty or
      explicit frequency changes, without changing active state, warning
      progress, or motion. Local review required a rounding-sensitive proof for
      the per-spawner interval calculation. Against the prior multiplier-ratio
      approximation, an 850 ms spawner at effective rates 0.39 then 0.455 did
      not schedule after the next 1 ms tick; using each spawner's actual rounded
      old/new intervals now preserves its exact runtime progress and passes.
      Final local re-review found no remaining issues. Focused verification
      passes 368/368; after retrying one transient local database upstream
      response, the full gate passes 1054/1054; lint and typecheck pass.
      Follow-up commit `3d844c2` was pushed, the review thread was answered and
      resolved, and latest-head GitHub review returned a clean `+1`. PR #270
      squash-merged into the integration branch as `2cd9b82`.
- [x] H4D: Add global and named-type hazard-speed operations.
      Slice plan recorded before implementation: behavior - one named hazard
      speed changes independently while preserving every other type and tuning
      axis; TDD zone - 1 pure logic; test level - unit; first failing test -
      `lib/game-engine/operations.test.ts` named `changes one named hazard speed
without changing other types or axes`; why it fails now - H4C tuning has
      no global/per-type speed representation, operation, or runtime override;
      out of scope - movement, spawn-weight, natural-language mapping, semantic
      creation, persistence, and asset changes; likely files - game-engine
      types, normalization, document/domain operations, runtime, provider and
      categorical logging exhaustiveness, action no-op tests, focused tests,
      working features, and this ExecPlan. Exact global and named values use
      0.5-2.0 on a one-decimal grid. Relative global edits start at 1.0;
      relative named edits inherit an existing global value or 1.0, then persist
      their own 0.1-stepped override. Named overrides take precedence rather
      than multiplying with global speed, all crossings land on the bound, and
      only subsequent same-direction boundary requests are no-ops. Runtime
      composes difficulty with exactly one explicit named-or-global multiplier,
      then seeded variation, then the existing 30-500 px/s final clamp; active
      motions and deterministic replay remain unchanged. Worktree
      `phase-1-5-h4d` and branch `feat/arcade-hazard-speed-controls` start from
      integration commit `2cd9b82`.
      Red evidence: the named test returned `result.ok === false` because
      `set-arcade-hazard-type-speed` was outside the closed operation union.
      Green introduces only optional global and per-type speed tuning, four
      exact/relative closed document/domain operations, bounded one-decimal
      normalization, categorical logging/provider exhaustiveness, and runtime
      named-or-global precedence before seeded variation and the existing final
      velocity clamp. Focused tests cover neutral/inherited baselines, inverse
      steps, crossings and subsequent no-ops, invalid precision and type IDs,
      global edits preserving named overrides, all earlier axes preserving both
      speed fields, normalization, action no-save guidance, 0.8-over-1.2
      precedence rather than 0.96 multiplication, safe-maximum guidance,
      clamping, and deterministic retry. Initial local review found that an
      accepted but runtime-clamped edit returned and logged the provider's
      blanket reply, and that safe-maximum guidance ignored the lateral
      velocity budget consumed by weave and horizontal-sweep motion. Genuine
      action and operation reds reproduced both gaps. Applied results now mark
      clamp-limited summaries as authoritative while still saving and logging
      the accepted operation, and editor guidance shares the runtime's exact
      oscillation-aware linear-speed bound. Follow-up local review found that a
      mixed envelope evaluated clamp authority at each intermediate step, so a
      later difficulty edit could introduce an unreported clamp or leave stale
      guidance after removing one. The mixed-envelope red proved both orders;
      summaries now strip intermediate clamp text and derive one authoritative
      result from the final composed document. A focused rerun also exposed and
      fixed the non-arcade/no-speed fast path before the full gate. Focused
      verification passes 374/374. With the documented local fake-image flag
      scoped off, the full gate passes 1060/1060; lint and typecheck pass. Final
      local re-review found no remaining issues. Commit `39a85db` opened PR
      #271 against the integration branch.
      GitHub review found that named-type validation eagerly looked up an
      arcade system after the configuration validator had already rejected a
      non-arcade document, causing a throw instead of structured issues. The
      exact and relative non-arcade red reproduced the throw; the type lookup
      now safely defers to the configuration issue when no enabled configured
      arcade system exists. Focused verification passes 375/375; the full gate
      passes 1061/1061 with the fake-image flag scoped off; lint and typecheck
      pass. Follow-up local review found no issues. Follow-up commit `c91f850`
      was pushed and the first review thread was answered and resolved. Latest-
      head GitHub review then found that the real provider
      prompt still described hazard speed as unsupported and the fake local
      client sent named hazard-speed wording to player speed. Provider
      instructions now advertise only the closed global and existing named-
      type operations, including authoritative `hazardTypeId` lookup from the
      document. Fake routing distinguishes player, global hazard, and named
      hazard targets and supports exact or relative requests without changing
      the existing spawn-frequency precedence. The global/named, exact/
      relative, player-disambiguation, and provider-instruction reds now pass.
      Local follow-up review found the fake exact-value regex could match a
      valid prefix of an invalid token (`1.95` as `1` or `2.5` as `2`). The
      off-grid/out-of-range red reproduced fallback to player speed. Fake
      routing now parses the complete numeric token, validates the same 0.5-2.0
      one-decimal grid, and declines a recognized invalid hazard-speed request
      without falling through to another target. The next local review found
      an unrelated number in a document-owned label such as `Rock 2` could be
      mistaken for an exact multiplier and that a negative sign could be
      dropped. The label-number and signed-value reds now pass by recognizing
      a signed numeric token only after explicit `speed to`, `speed at`, or
      `speed =` syntax; relative named requests ignore unrelated digits. Final
      follow-up review found substring lookup could select `Rock` before the
      more specific `Red Rock`. The overlapping-label red now passes with
      whole normalized phrase matching, longest-match precedence, and a safe
      decline for equally specific ambiguous matches. The final full-gate
      sequence encountered documented transient local-Supabase upstream
      failures while seeding restore, project-load, project-RLS, and event-log
      tests; each focused retry passed, and the unchanged full suite then
      passed.
      Focused verification passes 377/377; the full gate passes 1063/1063 with
      the fake-image flag scoped off; lint and typecheck pass. Follow-up local
      review found no remaining issues. Commit, push, thread resolution, and
      latest-head GitHub review remain. Follow-up commit `9c5c0c3` was pushed,
      the second review thread was answered and resolved, and latest-head
      GitHub review found that a global edit clamping different types at
      opposite limits reported only the maximum. The two-type red now proves a
      slow type below 30 px/s and a fast type above 500 px/s produce both safe-
      minimum and safe-maximum guidance; the summary collector no longer
      returns after its first applicable bound. Focused verification passes
      378/378; the full gate passes 1064/1064 with the fake-image flag scoped
      off; lint and typecheck pass. Local review found no issues. Follow-up
      commit `f78b3bd` was pushed, the third review thread was answered and
      resolved, and latest-head GitHub review found the internal `global` scope sentinel
      could collide with a valid type ID of `global`. The mixed named/global
      red reproduced the missing minimum guidance; final-scope collection now
      uses distinct `undefined` and string set entries, so both targets are
      evaluated. Focused verification passes 379/379. The first full rerun hit
      a documented transient local-Supabase account-insert failure in
      `sendMessage.test.ts`; its focused retry passed, then the unchanged full
      gate passed 1065/1065 with the fake-image flag scoped off. Lint and
      typecheck pass. Local review found no issues. Commit, push, thread
      resolution, and latest-head GitHub review remain.
      Final GitHub review superseded the provisional provider/fake-routing
      work described above: the accepted plan reserves every natural-language
      hazard-speed mapping for H10 after H4G's age-policy boundary. H4D removed
      those mappings and the four speed types from the advertised Anthropic
      schema, added runtime tool-input allowlisting so an unadvertised model
      operation cannot bypass that boundary, and retained only closed domain,
      document, runtime, logging, and categorical-reply exhaustiveness. The
      final scope-boundary red proved a model-returned speed operation was
      accepted despite not being advertised; it now fails closed. Focused
      verification passed 373/373 and the final full gate passed 1065/1065;
      lint and typecheck passed. Local review returned no findings, latest-head
      GitHub review returned a clean `+1`, and PR #271 squash-merged into the
      integration branch as `c874992`.
- [x] H4E: Add global and named-type hazard-movement operations.
      Slice plan recorded before implementation: behavior - one named hazard
      motion profile changes independently; TDD zone - 1 pure logic; test
      level - unit; first failing test - `lib/game-engine/operations.test.ts`
      named `changes one named hazard motion profile without changing global
variety or other types`; why it fails now - H4D tuning has no global or
      per-type motion selection and no closed movement operation; out of scope - natural-language Chatty mapping, spawn-weight operations, semantic
      creation, persistence, assets, and active-path rewrites; likely files -
      game-engine types, normalization, document/domain operations, runtime,
      categorical provider/logging exhaustiveness, focused tests, working
      features, and this ExecPlan. Worktree `phase-1-5-h4e` and branch
      `feat/arcade-hazard-motion-operations` start from integration commit
      `c874992`.
      Red evidence: the named-type operation returned `result.ok === false`
      because H4D had no motion tuning field or closed operation. Green adds
      optional global variety and per-type motion subsets, strict document and
      domain validation, named-over-global precedence, deterministic global
      profile selection, categorical logging/reply exhaustiveness, and runtime
      consumption only when motion tuning is present so untuned documents keep
      their existing spawner behavior. Self-review follow-up reds prove
      duplicate subsets fail validation and named motion requests on non-arcade
      documents return structured issues rather than throwing. Local review
      found a tuned type subset could replace a particular pool member's
      incompatible spawner profiles and leave no valid spawn combination. The
      runtime regression reproduced an incompatible straight-only member
      receiving a weave warning; scheduling now intersects tuned profiles with
      each member's configured profiles and entry edges, consumes incompatible
      due opportunities without a backlog, and selects a compatible member.
      Focused verification passes 386/386; the full gate passes 1069/1069;
      lint and typecheck pass. Follow-up local review returned no remaining
      findings. Commit `7f8e73b` opened PR #272 against the integration branch.
      GitHub review found that a valid tuning choice could leave an entire type
      without a compatible member, and that speed-clamp guidance still used
      spawner profiles excluded by the new tuning. The two operation reds
      reproduced both failures. Shared pure motion helpers now drive runtime,
      normalization, and clamp guidance; normalization requires every promised
      effective profile to be supported by at least one compatible member, and
      guidance considers only profiles runtime can select. A follow-up local
      review tightened the first fix from any compatible intersection to full
      effective-profile coverage; a `varied`-with-straight-only-members
      regression now proves the complete set cannot be silently narrowed.
      Focused verification passes 387/387. The full rerun hit one documented
      transient local-Supabase account-insert failure in
      `renameProject.test.ts`; its focused retry passed, then the unchanged full
      gate passed 1070/1070. Lint and typecheck pass, and final local re-review
      found no remaining issues. Follow-up commit `9f155d8` was pushed, both
      GitHub threads were answered and resolved, latest-head review returned a
      clean `+1`, and PR #272 squash-merged into the integration branch as
      `f349308`.
- [x] H4F: Add atomic expected-version document persistence.
      Slice plan recorded before implementation: behavior - two saves from the
      same expected current version allow exactly one winner; TDD zone - 2 DB;
      test level - integration; first failing test -
      `lib/game-engine/saveDocument.test.ts` named `allows exactly one save
from two requests with the same expected version`; why it fails now -
      `save_game_document_version` accepts no expected version and serializes
      both writes as successful versions; out of scope - age-policy lookup,
      client-document policy, semantic routing, hazard operations, and Phase 2;
      likely files - one narrow Supabase migration, generated database types,
      save/load/version-history helpers, every production save caller and its
      signed/client state, focused persistence/action/image/restore/starter
      tests, working features, and this ExecPlan. Worktree `phase-1-5-h4f` and
      branch `feat/game-document-expected-version-save` start from integration
      commit `f349308`.
      Red evidence: both concurrent requests succeeded and the assertion
      expected one winner but received two. Green adds a five-argument,
      service-role-only RPC with an explicit first-save precondition and a
      row-locked current-version comparison. The winning transaction appends
      and advances the head; initial-after-existing, mismatched, and concurrent
      stale requests append nothing and return bounded reload guidance. Loads
      now return the opaque current version ID. Direct saves, Chatty edits,
      key-door repair, signed Pixi image previews, history restore, and all
      starter creation paths carry their original expected version; successful
      editor mutations advance client version state. Focused persistence is
      9/9, action/Chatty UI is 43/43, and the broader affected persistence,
      preview, history, restore, starter, and caller suites pass 164/164. A
      stale signed-preview regression also proves promoted asset cleanup and no
      history append. Local review found three Playwright seed helpers still
      used the removed four-argument RPC, malformed expected IDs could expose a
      raw UUID parse error, and restore lacked an explicit stale-head proof.
      The seed helpers now use the initial/current preconditions, malformed IDs
      fail with bounded guidance before RPC dispatch, and focused restore,
      Chatty, and image-preview stale regressions prove no append or false
      success. Follow-up local review returned no findings. A clean local
      database reset applied all 22 migrations
      through H4F. The current Supabase CLI image omitted its historical local
      `service_role`/`authenticated` table grants after reset, so validation
      restored the expected grants only in the disposable local database; no
      grant change belongs to this slice. Final full Vitest passes 1077/1077;
      lint and typecheck pass. Five of six affected Playwright journeys pass;
      the H4F version-history, validation/repair, and pooled-runtime seed paths
      are green. `pixi-preview.spec.ts`'s legacy smoke test still expects the
      New Game button to navigate immediately rather than open the current
      starter modal; that unrelated pre-existing assertion is recorded for
      recovery and remains out of H4F scope. Commit `656191d` opened PR #273
      against `feat/ai-first-semantic-starters`. GitHub review found that the
      editor panel omitted an intentional `null` initial-save precondition and
      the actions rejected it as if it were a missing argument, which stranded
      legacy projects without a document root. The focused UI red received no
      fifth argument where `null` was required, and the signed-image red
      returned `{ ok: false }` instead of creating version 1. The panel and
      save-capable Chatty/image/repair actions now distinguish `undefined`
      (missing) from `null` (atomically prove no root), and signed preview
      acceptance preserves the same distinction. The focused follow-up suites
      pass 66/66. Full Vitest passes 1079/1079 with the documented local fake-
      image test flag disabled; lint and typecheck pass. Local re-review of the
      complete follow-up diff returned no findings. Follow-up commit `1ae2027`
      was pushed, the finding was answered and resolved, and PR #273 received a
      clean latest-head `+1`. It squash-merged into
      `feat/ai-first-semantic-starters` as `7ef66aa`.
- [x] H4G: Enforce authoritative age fit at every client-document save boundary.
      Slice plan recorded before implementation: behavior - every authenticated
      save of a 5-7 arcade document preserves the complete server-owned young
      profile; TDD zone - 4 auth; test level - integration with focused component
      and E2E coverage; first failing test -
      `app/(app)/games/[id]/actions.test.ts` named `rejects a tampered Pixi
document and preserves the server-owned young arcade profile`; why it
      fails now - Chatty applies provider operations to the client-supplied
      document and every authenticated save helper persists candidates without
      a centralized server-owned age policy; out of scope - new Chatty language
      mappings, transactional starter creation, semantic multi-hazard routing,
      adding hazard types, and Phase 2; likely files - a new pure age-policy
      helper under `lib/game-engine/**`, authenticated save/load/restore and
      image-preview helpers, `app/(app)/games/[id]/actions.ts`, focused Zone 4
      and component/E2E tests, `docs/product/working-features.md`, and this
      ExecPlan. Worktree `phase-1-5-h4g` and branch
      `feat/young-document-save-guard` start from reviewed integration commit
      `7ef66aa`.
      Red evidence: the authenticated action test captured the model receiving
      client-injected concurrency 5, global/frequency speed 2, and varied motion
      instead of the saved document. Follow-up genuine reds proved legacy
      implicit colliders failed closed, unsupported ages 4 and 18 were accepted,
      removing the arcade system and protected entities could turn an existing
      young arcade into an unrestricted non-arcade save, structured validation
      issues were dropped, and a forged first-save player collider was accepted.
      Green centralizes the server-owned age lookup and policy beneath every
      authenticated document save, makes Chatty load and version-check the
      authoritative document before the provider, blocks protected operations
      with friendly unchanged guidance, restores stable-ID geometry
      idempotently, materializes legacy effective colliders, and preserves
      structured validation feedback. Direct saves, image acceptance, and
      historical restore query the real saved document and retain authorized
      content while reapplying the complete young profile. The first local
      review found that valid execution-level type, spawner, motion, and effect
      fields could bypass the restored tuning object, and that an untrusted
      first save could establish forged but internally aligned geometry. The
      focused reds now pass by restoring every execution field from the stable-
      ID server head and requiring an opaque in-process trusted baseline that
      only server starter creation supplies; direct, image-acceptance, and
      restore integration regressions cover those paths. Re-review then found
      the pooled-hazard assumption rejected supported young soft-shooter and
      maze-dot starters. Mode-aware unit and real-Supabase regressions now prove
      both trusted initial saves and subsequent projectile, spawner, falling,
      and patrol execution restoration, while every young arcade builder emits
      explicit aligned player geometry. Final local review returned no
      findings; its residual risk is that these two modes have unit and real-
      Supabase coverage rather than separate browser journeys. The complete
      affected focused suite passes 114/114. The first two full-suite attempts
      each hit a known transient local-Supabase upstream insert failure in an
      unrelated test setup; both isolated retries passed, and the unchanged
      final full Vitest rerun passes 1112/1112 with local fake image generation
      disabled. Lint, typecheck, and `git diff --check` pass. The focused
      Chromium journey creates an age-6 arcade, requests a harder game, verifies
      unchanged guidance and the exact persisted profile, reloads, and passes
      1/1. Commit `5a05b58` opened PR #274 against the integration branch.
      GitHub review suggested restoring multi-type `spawnWeight`; triage kept
      the field mutable because the accepted H12 contract explicitly requires
      young multi-type abundance to change relative selection share while all
      young concurrency, speed, and motion caps remain enforced. The decision
      was explained on the PR and the thread was resolved. Review of the
      documentation-only follow-up found a P1 regression: the young operation
      filter also blocked adventure-game movement edits even though only arcade
      documents are protected. A pure red and real-Supabase authenticated
      action red now pass by giving the filter the authoritative saved document
      and applying young restrictions only when it contains `arcade-loop`;
      young non-arcade movement persists at speed 275 while existing arcade
      blocking remains green. The affected suite passes 116/116 and full Vitest
      passes 1114/1114; lint, typecheck, and diff-check pass. Local follow-up
      review returned no findings, with the residual risk that the non-arcade
      regression is integration-tested rather than browser-tested. Follow-up
      commit `ac7d945` was pushed, the P1 was answered and resolved, and the
      exact latest head received a clean `+1`. PR #274 squash-merged into
      `feat/ai-first-semantic-starters` as `022ed15`.
- [x] H5A: Add transactional starter-creation persistence. Slice plan recorded
      before implementation: behavior - verified starter confirmation persists
      one atomic project-document aggregate; TDD zone - 2 database; test level -
      integration against local Supabase; first failing test -
      `app/(app)/my-games/actions.test.ts` named `rolls back starter creation
when the initial document insert fails`; why it fails now - starter
      creation inserts `projects` before a separate document-save RPC, and no
      single database transaction owns both rows; out of scope - semantic
      classification, supported families, hazard count, provider behavior,
      prompt-requested tuning, user-visible behavior, and Phase 2; likely files -
      one new migration under `supabase/migrations/**`, generated
      `types/database.types.ts`, `app/(app)/my-games/actions.ts`, its focused
      real-Supabase tests, and this ExecPlan. Worktree `phase-1-5-h5a` and branch
      `feat/transactional-starter-creation` start from reviewed integration
      commit `022ed15`. Red was captured against the real local stack: PostgREST
      reported that `create_starter_project_with_document(...)` was absent. The
      new service-role-only RPC now inserts the project, document root, initial
      version, and current-version pointer in one transaction; a null document
      triggers the existing version-table non-null constraint and leaves zero
      rows. Verified starter persistence prepares the authoritative H4G age
      policy before crossing that RPC boundary. Focused real-Supabase and action
      coverage passes 72/72 for rollback, application success, cross-account
      ownership rejection, duplicate confirmations, and consent loss before
      transaction dispatch. A clean local reset applied all 23 migrations; the
      known current-CLI local grants were restored only in the disposable local
      database. Local review requested explicit anonymous/authenticated RPC
      denial and direct 5-7 transactional age-policy coverage. Both real-stack
      regressions now pass: non-service roles receive permission denial with no
      aggregate, an untrusted young arcade baseline writes nothing, and the
      trusted baseline persists the exact protected profile at version 1. Full
      Vitest passes 1120/1120 with the documented local fake-image
      test flag disabled for the test process; lint, typecheck, and diff-check
      pass. Local re-review requested a calendar-independent young fixture; it
      now derives a six-year-old birth year from the current year, its focused
      regression passes, and final local re-review returned no findings. Commit
      `f13e5ba` records the reviewed implementation. PR #275 targets
      `feat/ai-first-semantic-starters`; exact latest head `3969f9e` received a
      clean GitHub reviewer `+1` with no comments or configured checks. PR #275
      squash-merged into the integration branch as `6079046`.
- [x] H5B: Add single-hazard catch/avoid semantic family routing. Slice plan
      recorded before implementation: behavior - a supported semantic
      catch/avoid prompt preserves its family and positive object through
      preview, confirmation, and persistence; TDD zone - 3 UI; test level - E2E
      with focused unit/integration support; first failing test -
      `tests/e2e/new-game.spec.ts` named `creates a default single-hazard catch
avoid starter`; why it fails now - the semantic intent, interpreter,
      resolver, signed token, and semantic builder accept only `dodge_collect`
      with a `collectible` slot; out of scope - hazard arrays, more than one
      hazard type, completeness verification, requested tuning, unsupported new
      families, and Phase 2; likely files - `lib/starter-prompts/semanticIntent*`,
      `lib/starter-prompts/semanticInterpreter*`, the semantic asset resolver
      and generation server with focused tests, `app/(app)/my-games/actions*`,
      `tests/e2e/new-game.spec.ts`, `playwright.config.ts`,
      `docs/product/working-features.md`, and this ExecPlan. Worktree
      `phase-1-5-h5b` and branch `feat/semantic-arcade-family-routing` start from
      reviewed integration commit `6079046`. Genuine Red first showed the
      bakery journey returning the deterministic plan without an `AI
interpretation`; the focused action regression then confirmed that the
      existing deterministic catch/avoid match bypassed the semantic route.
      Green adds the strict family union, family-specific positive-role
      resolution, family/template signed-token consistency, and catch/avoid
      preview/confirmation/document generation through H5A persistence. The
      focused semantic/action suite passes 144/144; the bakery catch/avoid and
      snowy dodge/collect Playwright journeys each pass; full Vitest passes
      1126/1126 with fake image generation disabled for the test process; lint,
      typecheck, and diff-check pass. Required local review returned no
      findings; live-provider variability remains bounded by the strict
      contract and fail-closed path. PR #276 targets the integration branch.
      GitHub review on head `9939a09` found that unsupported and low-confidence
      retry copy still named only dodge/collect concepts. Genuine follow-up Red
      captured both stale messages, including catch/avoid confirmation; the
      messages are now family-neutral and the catch/avoid low-confidence branch
      is covered. Focused semantic/action tests pass 144/144. One full-suite
      attempt hit an unrelated transient local-Supabase upstream response in
      the existing stale-restore test; that test passed independently and the
      complete rerun passes 1126/1126. Lint, typecheck, and diff-check pass, and
      required local re-review returned no findings. Exact latest head
      `ec7bbe2` received a clean GitHub reviewer `+1` after the actionable thread
      was answered and resolved. PR #276 squash-merged into the integration
      branch as `a2eeda9`.
- [x] H5C: Ship default age-safe multi-hazard semantic creation. Slice plan
      recorded before implementation: behavior - a supported semantic arcade
      prompt creates an age-safe document containing every validated distinct
      hazard type up to three; TDD zone - 3 UI with Zone 4 consent-loss and H5A
      Zone 2 transaction support; test level - E2E with focused unit and
      integration coverage; first failing test - `tests/e2e/new-game.spec.ts`
      named `creates a default multi-hazard catch avoid starter`; why it fails
      now - H5B's strict semantic families carry and resolve exactly one hazard
      description, with no completeness verification or multi-type document
      generation; out of scope - prompt-requested tuning, more than three
      distinct hazard types, new semantic families, H5A database-contract
      changes, Chatty edits, and Phase 2; likely files - semantic intent,
      interpreter, completeness provider, resolver, generation server, starter
      action, focused tests, `tests/e2e/new-game.spec.ts`, working features, and
      this ExecPlan. Worktree `phase-1-5-h5c` and branch
      `feat/semantic-multi-hazard-planning` start from reviewed integration
      commit `a2eeda9`. Genuine Red captured the E2E persisting only one
      `Burnt Toast` type for a two-hazard bakery request and the focused schema
      rejecting the new bounded array. Green adds exact-repeat
      canonicalization, server-owned stable keys, the closed completeness
      verifier, batched distinct-asset resolution, multi-type document
      generation, all-entry safety checks, consent-loss and four-type
      fail-closed paths, and single-family regressions. Focused tests pass
      166/166; full Vitest passes 1148/1148 with fake image generation disabled;
      the snowy, single-hazard bakery, multi-hazard bakery, and truncated
      four-hazard Playwright journeys pass 4/4; lint, typecheck, and diff-check
      pass. Required local review found that the multi-hazard wrapper could
      discard the base resolver's coherent hazard choice and that the legacy
      generic hazard customization could rename every persisted pool member to
      the first hazard. Follow-up Red captured `mixed-hazard` instead of the
      coherent `snow-hazard` and persisted `burnt toast` names across both
      types. The wrapper now preserves an unused coherent choice before its
      distinct-ID fallback, and multi-hazard plans omit the legacy all-hazards
      rename. Re-review then found that per-hazard coherence could still select
      a later hazard from a pack whose shared assets were discarded. Follow-up
      Red captured `a-toast` plus `b-flour` instead of two confident distinct
      hazards from retained `pack-a`; selection now prefers confident unused
      candidates from the retained complete-set pack before falling back to a
      different pack. Focused tests pass 166/166. One full-suite attempt hit the
      existing transient local-Supabase restore timeout; the test passed alone
      and the complete rerun passes 1148/1148. The four required Playwright
      journeys pass 4/4, and lint, typecheck, and diff-check pass after all
      fixes. Required local re-review returned no findings. Implementation
      commit `27ca241` is pushed in PR #277 targeting the integration branch;
      GitHub review found that deriving the retained pack from the first hazard
      could still mix packs when another pack was the only complete confident
      set. Genuine follow-up Red selected `pack-a` instead of complete
      `pack-b`. The resolver now scores shared roles and every distinct-hazard
      assignment jointly per pack, selects a deterministic highest-scoring
      complete set, and uses cross-pack fallback only when no complete set
      exists. The next latest-head GitHub review found that the no-complete-pack
      fallback could greedily consume a later hazard's only confident asset.
      Genuine Red produced `a-overlap` followed by no selection instead of the
      valid distinct assignment `b-alternative`, `a-overlap`; the fallback now
      runs the same bounded joint distinct-candidate search across all confident
      candidates. The following GitHub review found that a contract-valid
      `too_many_hazard_types` decline carrying `requestedHazardCount: 4` was
      rejected as an unknown field. Genuine Red captured the dedicated decline
      failing validation; it now has its own 4-through-12 count-bearing variant,
      while the existing unsupported variants still reject a count. Focused
      tests passed 172/172, full Vitest passed 1154/1154, the four required
      Playwright journeys passed 4/4, and lint, typecheck, and diff-check passed.
      Required local re-review returned no findings. The next GitHub review
      found that the deterministic three-hazard bakery fixture emitted a rolling
      pin without a corresponding fake embedding target. Genuine Red reproduced
      the confirmation-time exception. The following review rejected mapping
      that label to an unrelated icy-gust visual as false semantic coverage.
      A second genuine Red expected the fake interpreter to retain a requested
      real icy-gust third hazard but observed only two hazards. The fixture now
      requests and emits `icy gust`, resolves its actual catalog entry, and
      asserts that persisted catalog ID rather than only creation success. The
      expanded focused suite passes 205/205, full Vitest passes 1155/1155 with
      local fake-image mode disabled for the test process, the four required
      Playwright journeys pass 4/4, and lint, typecheck, and diff-check pass.
      Both required local re-reviews returned no findings. Exact latest head
      `2d80972` received a clean GitHub reviewer `+1` after every actionable
      thread was answered and resolved. PR #277 squash-merged into the
      integration branch as `555414e`.
- [x] H5D: Add requested starter tuning with authoritative age-fit precedence.
      Slice plan recorded before implementation: behavior - a supported tuned
      semantic arcade prompt creates a bounded requested-tuning document after
      authoritative age-fit precedence; TDD zone - 3 UI with Zone 4 consent and
      H5A Zone 2 transaction regressions; test level - E2E with focused unit and
      integration coverage; first failing test - `tests/e2e/new-game.spec.ts`
      named `creates a tuned multi-hazard starter while preserving authoritative
age fit`; why it fails now - H5C's live semantic contract, signed plan,
      and document generator carry no prompt-wide or per-type tuning; out of
      scope - Chatty H7-H13 commands, more than three distinct hazard types, new
      semantic families, arbitrary numeric/provider operations, age-policy
      changes, migrations, and Phase 2; likely files - semantic intent and
      interpreter, live semantic plan/action/token route, document generation,
      focused schema/generation/action/token tests, `tests/e2e/new-game.spec.ts`,
      working features, and this ExecPlan. Worktree `phase-1-5-h5d` and branch
      `feat/semantic-multi-hazard-creation` start from reviewed integration
      commit `555414e`. Genuine E2E Red completed preview and confirmation but
      persisted `normal` difficulty with 1.0 speed/spawn multipliers instead of
      requested `very-hard` with 1.5 multipliers, confirming that H5C's live
      route carries no tuning. Focused schema Reds then rejected eight new
      closed tuning cases, and a generation normalization Red proved that
      requested motion profiles must remain compatible with each server-owned
      pool member. Green extends the strict semantic union and signed token with
      qualitative global and per-hazard hints, maps them to server-owned
      difficulty/speed/frequency values, and applies the authoritative 5-7
      profile last. Re-signed out-of-range tuning fails before
      generation, revoked consent fails before confirmation generation, and a
      real-local-Supabase regression persists tuned controls in the same
      version-1 aggregate. Focused tests pass 137/137; full Vitest passes
      1170/1170 with fake image generation disabled; the snowy, default
      multi-hazard bakery, and tuned bakery Playwright journeys pass 3/3 on
      port 3013; lint, typecheck, and diff-check pass. Required local review is
      complete with no findings. PR #278 targets the integration branch.
      GitHub review on exact head `7f35884` found that older semantic documents
      without an explicit motion hint retained the spawner's implicit
      straight-only behavior instead of H5D's documented `mixed` default, and
      that the young-age assertion stopped short of the complete signed
      confirmation path. Genuine follow-up Red observed no hazard tuning where
      `{ movementVariety: "mixed" }` was required. Applying the mixed default
      then exposed a dodge/collect normalization Red because one legacy lane did
      not cross the newly enabled side-entry edges. Generation now writes the
      mixed default and server-owned type motion capabilities for every older
      semantic document while retaining only lanes valid for both top and side
      entry. A new age-6 Playwright journey proves that a very-hard, frequent,
      varied request persists exactly the protected easy difficulty,
      concurrency 1, straight-only movement, and no speed/frequency/type
      overrides after signed confirmation and reload. The snowy, default
      bakery, tuned older bakery, and tuned young bakery journeys pass 4/4.
      Follow-up full Vitest passes 1170/1170; lint, typecheck, and diff-check
      pass. Required local re-review returned no findings. Exact latest head
      `14334ef` received a clean GitHub reviewer `+1` after both actionable
      threads were answered and resolved. PR #278 squash-merged into the
      integration branch as `097bdf9`.
- [x] H6: Retired; its former combined customization scope is H7-H13.
- [x] (2026-07-25) Documentation PR #261 review required an interim H3
      concurrency rule, port-aware Playwright configuration, per-slice working
      feature updates, and focused Chatty slices. The plan now runs the defined
      H1-H5D and H7-H14 slices,
      including independent H3A-H3C, H4A-H4G, and H5A-H5D slices, with
      unchanged product scope.
- [x] (2026-07-25) Every PR #261 review finding through commit `8cfadf8` was
      answered and resolved. The final review round identified exact relative
      increments, observable one-type abundance, distinct-asset exclusion, and
      Playwright-port ownership as the remaining contract details; this
      revision resolves them without changing authorized product scope.
- [x] (2026-07-25) Latest-head PR #261 review required the combined H4 tuning
      work to obey the one-behavior slice rule. H4A-H4E now isolate difficulty,
      concurrency, frequency, speed, and motion behind separate red tests,
      branches, PRs, working-feature updates, and review gates.
- [x] (2026-07-25) Latest-head PR #261 review found that concurrency edits
      could claim success beyond a legacy document's static pool. H4B and H8
      now use the smaller of five and pool capacity as the effective maximum.
- [x] (2026-07-25) Latest-head PR #261 review found that Chatty edits could
      bypass H5D's authoritative 5–7 age-fit profile. H4G now introduces a
      server-owned edit-policy boundary, and H8-H13 carry focused regressions.
- [x] (2026-07-25) Latest-head PR #261 review assigned runtime consumption to
      H4B-H4E and split the former H5 into reviewed semantic creation and tuning
      slices.
- [x] (2026-07-25) Latest-head PR #261 review required an explicit catch/avoid
      discriminant and positive-object slot, plus real local-Supabase tests for
      consent loss and atomic persistence failure.
- [x] (2026-07-25) Latest-head PR #261 review authorized a narrow transactional
      starter-creation RPC and moved exact-repeat normalization before distinct
      counting and asset resolution.
- [x] (2026-07-25) Latest-head PR #261 review required H5C to land with its
      minimum live caller and separately required focused Zone 3 Playwright
      coverage before pooled scheduling H3B merges.
- [x] (2026-07-25) Latest-head PR #261 review moved port isolation to H0 before
      every browser slice and added focused Zone 3 Playwright coverage to H1.
- [x] (2026-07-25) Latest-head PR #261 review made named speed a true
      named-or-global override, attached the external gate to H0, and confirmed
      H5C owns multi-type generation while H5D owns tuning only.
- [x] (2026-07-25) Latest-head PR #261 review moved the age-fit edit guard into
      prerequisite H4G and required `straight` in every hazard type profile set.
- [x] (2026-07-25) Latest-head PR #261 review made the saved Pixi document
      authoritative in H4G and moved its red to the actual Pixi server action.
- [x] (2026-07-25) Latest-head PR #261 review moved the saved-document load
      before the provider call, added atomic expected-version saves, and defined
      edge-relative straight motion for every entry edge.
- [x] (2026-07-25) Latest-head PR #261 review assigned H1 the fully composed
      runtime speed bound, required H3C/H4D to reuse it, and gave H4F/H5A
      explicit ownership of their migrations and generated database-type files.
- [x] (2026-07-25) Latest-head PR #261 review added activation-time fairness,
      effective-baseline concurrency increments, and moved latest-main
      reconciliation inside H14's local and GitHub review boundary.
- [x] (2026-07-25) Latest-head PR #261 review expanded H4G's authoritative young
      profile enforcement to direct document saves and image-preview acceptance,
      closing every client-document persistence bypass.
- [x] (2026-07-25) Latest-head PR #261 review split Zone 2 expected-version
      persistence into H4F and moved the Zone 4 age-policy guard to dependent
      H4G, giving each behavior an independent red, branch, PR, and review.
- [x] (2026-07-25) Latest-head PR #261 review moved H4G's final age-policy
      reapplication beneath every authenticated document save and added
      noncompliant historical-version restore coverage.
- [x] (2026-07-25) Latest-head PR #261 review split transactional persistence,
      single-hazard family routing, default multi-hazard creation, and requested
      tuning into H5A-H5D, and explicitly retired the nonexistent H6 gate.
- [x] (2026-07-25) Latest-head PR #261 review expanded H4F ownership to every
      production save caller and its original expected-version state, forbidding
      a legacy non-CAS fallback on the independently merged slice.
- [x] (2026-07-25) Latest-head PR #261 review removed an undefined creation-
      success event from H5A; the atomic unit is exactly the project and initial
      document version, with a real null-document rollback probe.
- [x] (2026-07-25) Latest-head PR #261 review defined absent speed-override
      baselines: global starts at 1.0 and a new named override starts from the
      inherited global value when present, otherwise 1.0.
- [x] (2026-07-25) Latest-head PR #261 review removed future tuning fields from
      H4A; H4B-H4E now each introduce only their own representation alongside
      its operation and runtime consumption.
- [x] (2026-07-25) Latest-head PR #261 review defined symmetric half-open seeded
      speed variation and aligned final interfaces with the shared semantic
      description, supported-intent fields, and `globalSpeedMultiplier` name.
- [x] (2026-07-25) Latest-head PR #261 review expanded H4G's complete young
      profile to player speed 220 and idempotently protected catch/avoid
      transform and explicit-collider geometry.
- [x] (2026-07-25) Latest-head PR #261 review kept H4G fail-closed for unknown
      protected entity IDs and assigned H13 the only trusted path for admitting
      a server-built, once-scaled new hazard baseline.
- [x] (2026-07-25) Latest-head PR #261 review required H5C/H5D to extend the
      existing declined-intent union rather than narrowing away unsupported and
      safety-blocked results or their encrypted safety-event path.
- [x] (2026-07-25) Activation condition: PR #261 passed latest-head review with
      no unresolved findings and squash-merged into
      `feat/ai-first-semantic-starters` as `84f5c48` before H0 started.
- [x] H7: Map Chatty general difficulty commands. Slice plan recorded before
      implementation: behavior - a supported Chatty general-difficulty request
      changes only the arcade difficulty by one relative level or to one exact
      supported level; TDD zone - 3 UI with the existing Zone 4 young-age
      operation-policy boundary; test level - E2E with focused unit,
      conversion, provider, action, reply, and logging coverage; first failing
      test - `lib/game-engine/domainOperations.test.ts` named `maps relative
Chatty difficulty without erasing explicit hazard tuning`; why it fails
      now - the accepted plan says Chatty's mapper still emits only the legacy
      three exact presets even though H4A/H4G established the lower-level
      five-level and age-policy operations; out of scope - concurrency,
      frequency, speed, motion, type weights/types, starter creation, new
      provider operations, database changes, and Phase 2; likely files - Chatty
      Pixi provider/fake mapper/tests, domain operation tests, authenticated
      game action tests, structured-edit E2E, logging/component regressions,
      working features, and this ExecPlan. Worktree `phase-1-5-h7` and branch
      `feat/chatty-hazard-difficulty` start from reviewed integration commit
      `097bdf9`. The named domain-operation test first failed for an invalid
      test fixture whose named motion override was unsupported by its legacy
      spawner, not for the predicted mapping gap, so implementation stopped and
      the fixture was corrected to an already-valid explicit tuning state. It
      then passed unchanged, confirming H4A/H4G already preserve difficulty-
      orthogonal tuning below Chatty. The genuine mapper Red observed "Make the
      arcade harder" emitting exact `set hard` with the stale reply instead of
      one relative `change harder` operation. A provider Red also captured the
      missing relative-versus-exact instruction, and an authenticated-action
      Red caught an exact very-hard endpoint request returning "Set" copy while
      leaving the document unchanged. Green maps harder/easier relatively,
      recognizes all five exact labels, adds explicit closed provider guidance,
      returns authoritative minimum/maximum or already-set summaries, and
      preserves/logs every existing hazard-tuning axis. The missing child-
      profile path fails closed, while the existing age-6 action and browser
      regressions keep the complete young profile. Focused unit/component tests
      pass 261/261; the older accepted-difficulty and protected-young Playwright
      journeys pass independently on port 3013. The first full-suite attempt
      hit an unrelated transient local-Supabase upstream response in the
      existing legacy Chatty unsupported-request test; that test passed
      immediately in isolation and the complete rerun passes 1184/1184 with
      fake image generation disabled. Lint, typecheck, and diff-check pass.
      Required local review returned no findings. GitHub review on PR #279
      found that exact-preset no-op copy compared only the preset label, even
      though a prior spawn-rate edit can leave that label with noncanonical
      multipliers. A genuine follow-up Red observed a changed hard reset being
      summarized as `already hard`; Green reuses the complete operation-change
      comparison before returning no-op guidance. The focused operation/action
      regressions pass 62/62 and the complete follow-up suite passes 1185/1185.
      Lint, typecheck, and diff-check pass; required local re-review returned no
      findings. Exact latest head `cd35a61` received a clean GitHub reviewer
      `+1` after the actionable thread was answered and resolved. PR #279
      squash-merged into the integration branch as `e879309`.
- [x] H8: Map Chatty simultaneous-density commands. Slice plan recorded before
      implementation: behavior - a supported Chatty `add more hazards` request
      increases simultaneous hazard concurrency by one within the current
      game's effective pool maximum; TDD zone - 3 UI with the existing Zone 4
      young-age operation-policy boundary; test level - E2E with focused unit,
      conversion, provider, action, reply, logging, and component coverage;
      first failing test - `lib/game-engine/domainOperations.test.ts` named
      `maps add more hazards to concurrency only`; why it fails now - Chatty has
      no hazard-concurrency domain request even though H4B/H4G established the
      lower-level bounded operation and age policy; out of scope - spawn-
      frequency language including `spawn more hazards`, difficulty, speed,
      motion, type weights/types, pool expansion, starter creation, database
      changes, and Phase 2; likely files - Chatty Pixi provider/fake mapper/tests,
      domain operation tests, authenticated game action tests, structured-edit
      E2E, logging/component regressions, working features, and this ExecPlan.
      Worktree `phase-1-5-h8` and branch `feat/chatty-hazard-density` start from
      reviewed integration commit `e879309`. The named domain-operation test
      passed unchanged, confirming H4B/H4G already provide the bounded relative
      operation and preserve difficulty, frequency, speed, motion, and type
      weights below Chatty. The genuine mapper Red observed `Add more hazards`
      being declined, while a provider Red captured the missing density-versus-
      frequency instruction. Green maps that request to one relative concurrency
      increase, keeps `spawn more hazards` and new-type requests out of density,
      and returns child-facing simultaneous-hazard copy. Focused conversion,
      provider, authenticated action, logging, age-policy, legacy-pool, and
      component regressions pass 229/229. The accepted older-child Playwright
      journey proves concurrency increases from two to three and persists; the
      protected-young Playwright journey remains green. The complete suite
      passes 1193/1193; lint, typecheck, and diff-check pass. Required local
      review found that the deterministic fake excluded new-type language but
      the live-provider instruction did not. A genuine follow-up Red captured
      the missing provider boundary; Green explicitly reserves new, different,
      type, and kind language from concurrency. The first follow-up full-suite
      attempt hit an unrelated transient local-Supabase upstream response while
      inserting a session-test pseudonym; the test passed immediately in
      isolation and the complete rerun passes 1193/1193. Lint and typecheck
      pass. Required local re-review returned no findings. GitHub review on PR
      #280 then found that the deterministic fake's prompt-wide `spawn` and
      `new` guards misrouted valid density requests containing harmless context.
      Genuine follow-up Reds reproduced both examples; Green scopes exclusions
      to spawn-frequency and distinct-type phrases adjacent to hazard language.
      Focused regressions pass 232/232, the density Playwright journey passes
      again, the complete suite passes 1196/1196, and lint, typecheck, and diff-
      check pass. Required local re-review then found two uncovered type-
      expansion variants: `more types of hazards` and `an extra kind of hazard`.
      Both genuine Reds observed an incorrect concurrency operation; Green now
      excludes any `type/kind of hazard` phrase regardless of modifier while
      preserving ordinary density wording. Focused regressions pass 234/234,
      the complete suite passes 1198/1198, and lint and typecheck pass. Required
      local re-review returned no findings. Latest-head GitHub review then found
      that a qualified named-abundance request such as `Add more rock hazards`
      still matched the three independent density tokens. A genuine Red
      observed the wrong global-concurrency operation; Green requires the
      quantity word to modify `hazard` directly, reserving qualified abundance
      for H12. Focused regressions pass 235/235, the complete suite passes
      1199/1199, and lint, typecheck, and diff-check pass. Required local re-
      review returned no findings. Latest-head GitHub review then found that the
      live-provider prompt lacked the same named-abundance exclusion. A genuine
      provider-prompt Red captured the mismatch; Green explicitly reserves
      named or qualified hazard requests such as `add more rock hazards` from
      concurrency. Focused tests remain 235/235, the complete suite remains
      1199/1199, and lint and typecheck pass. Required local re-review returned
      no findings. Latest-head GitHub review then found that an explicit rate
      request such as `Add more hazards at a faster rate` still reached density
      first. Genuine fake and provider-prompt Reds captured the wrong axis and
      missing live instruction; Green excludes hazard-related rate, frequency,
      often, and frequently phrasing from concurrency so H9 owns it. Focused
      tests pass 236/236, the complete suite passes 1200/1200, and lint,
      typecheck, and diff-check pass. Required local re-review returned no
      findings. Latest-head GitHub review then identified two remaining
      density ambiguities in the deterministic development provider: interval
      wording (`add more hazards every second`) and a postpositive named-type
      qualifier (`add more hazards of the rock type`). Genuine mapper Reds
      observed both incorrectly producing the concurrency operation, while a
      provider-prompt Red captured the missing live-model guidance. Green
      reserves interval expressions for H9 and both prepositive and
      postpositive named-type abundance for H12; the focused provider suite
      passes 97/97. With local fake image generation explicitly disabled for
      unit-test validation, the complete suite passes 1202/1202; lint,
      typecheck, and diff-check pass. Latest-head GitHub review then found that
      the plan's H13 anchor phrase `add falling branches as another hazard`
      could still reach density because the development matcher combined a
      distant `add` with `another hazard`. A genuine mapper Red observed the
      wrong concurrency operation and a provider-prompt Red captured the live
      guidance gap. Green requires the density verb and quantity phrase to be
      adjacent and explicitly reserves the H13 anchor; the focused provider
      suite passes 98/98. Latest-head GitHub review then identified `add more
hazards per second` as an equivalent H9 interval form not covered by the
      existing `every second` guard. Genuine mapper and provider-prompt Reds
      captured the wrong density operation and incomplete live guidance. Green
      reserves interval/time-unit wording on either side of `hazard`, including
      `every`, `per`, `each`, seconds, minutes, and intervals; the focused
      provider suite passes 99/99. Required local review found that bare
      `once` and `each` were too broad because they may introduce a condition
      or describe each simultaneous hazard. Genuine positive Reds showed `add
more hazards once the player reaches level 2` and `add more hazards, each
with a warning` being declined. Refactor narrows the H9 reservation to
      actual time units, intervals, or cadence wording while retaining the
      explicit `per second` regression; the focused provider suite passes
      101/101. Latest-head GitHub review then found that `add more hazards one
at a time` contradicted a concurrency increase without matching any
      reserved axis. Genuine mapper and provider-prompt Reds captured the wrong
      operation and missing live guidance. Green declines one-at-a-time,
      singly, and individually wording rather than increasing simultaneous
      density; the focused provider suite passes 102/102. Latest-head GitHub
      review then found that the live tool schema still allowed an exact
      concurrency value or a decrease even though H8 authorizes only a one-step
      increase. Genuine provider Reds showed both unsupported outputs being
      accepted. Green adds explicit live-model guidance and structurally
      rejects exact/decreasing concurrency output before it can reach the
      server action; the focused provider suite passes 104/104. Required local
      review then found that post-response rejection alone still advertised
      unsupported choices to the constrained model and would turn those
      selections into invalid-output feedback instead of a friendly decline.
      A genuine AJV Red proved that exact and decreasing concurrency remained
      valid tool inputs. Green removes exact concurrency from the live schema,
      constrains relative concurrency to `increase`, and retains the parser
      guard as defense in depth; the focused provider suite passes 105/105.
      Latest-head GitHub review then found that `add more hazards faster`
      combined density wording with an H9/H10 qualifier that H8 silently
      ignored. Genuine mapper and provider-prompt Reds captured the wrong
      concurrency operation and guidance gap. Green reserves hazard-relative
      faster, slower, speed, quickly, and rapidly wording from concurrency; the
      focused provider suite passes 106/106. Latest-head GitHub review then
      found the negative assertion was incomplete: the reserved prompt fell
      through to the generic player-speed mapper and still produced a wrong
      operation. A strengthened genuine Red required a full decline and
      observed `make-player-move-faster`. Green short-circuits hazard-speed
      requests before all generic fallbacks; the focused provider suite remains
      106/106. Required local review then found the symmetric proximity guard
      also declined an explicit player request that mentioned hazards only as
      context. A genuine positive Red observed `make the player faster so they
can dodge hazards` being declined. Green preserves explicit player-
      directed speed syntax while retaining the hazard-directed short-circuit;
      the focused provider suite passes 107/107. Latest-head GitHub review then
      found another previously supported explicit form, `increase the player
speed so hazards are easier to dodge`. Its genuine Red declined because
      `easier` reached arcade difficulty before the generic speed fallback.
      Green broadens direct player-speed ownership across increase, raise,
      boost, change, and set phrasing and resolves it before unrelated arcade
      axes; the focused provider suite passes 108/108. Latest-head GitHub
      review then found the early hazard-speed decline also intercepted the
      pre-existing frequency phrase `make hazards spawn faster`. A genuine
      positive Red observed that request declining. Green preserves explicit
      hazard spawn-speed syntax for the existing spawn-rate mapper while still
      declining hazard movement-speed qualifiers; the focused provider suite
      remains 108/108. Latest-head GitHub review then identified three
      equivalent boundary forms: `spawn more quickly`, `speed of the player`,
      and an exact `two at a time` concurrency count. Three genuine Reds
      observed both supported speed requests declining and the exact count
      receiving an arbitrary one-step increase. Green recognizes quickly and
      rapidly as explicit spawn cadence, accepts both player-before-speed and
      speed-of-player ownership, and reserves numeric or spelled-out at-a-time
      counts from relative density; the focused provider suite passes 110/110.
      Latest-head GitHub review then found an exact target expressed as `until
four are on screen`, outside the at-a-time construction. A genuine full-
      decline Red observed the arbitrary one-step increase. Green reserves
      numeric or spelled-out counts when paired with concurrency cues such as
      hazards, on screen, at once, active, simultaneous, together, there-are,
      or total while preserving the existing level-number context regression;
      the focused provider suite passes 111/111. Latest-head GitHub review then
      found explicit `increase hazard spawn speed` ownership and the reversed
      numeric context `at level 2, add more hazards`. Genuine positive Reds
      observed both declining. Green recognizes action + hazard-spawn +
      rate/speed/frequency ownership and requires an exact number to directly
      quantify hazards or pair tightly with a concurrency cue; both level-
      number word orders remain density. The focused provider suite passes
      112/112. Required local review then found the spawn-speed ownership
      exemption admitted verbs the existing mapper could not consume, allowing
      `reduce hazard spawn speed` to fall through to player speed. A genuine
      full-decline Red observed `make-player-move-faster`. Green limits the H8
      exemption to `increase`, which the current spawn mapper consumes, and
      leaves broader directional verbs for H9; the focused provider suite
      passes 113/113. Latest-head GitHub review then found a target-later
      player request, `increase movement speed so the player can avoid
hazards`, still reached the hazard-speed reservation before the legacy
      player-speed fallback. A genuine positive Red observed a decline. Green
      recognizes action + movement-speed + player-purpose syntax as explicit
      player ownership while retaining the hazard-directed reservation; the
      focused provider suite passes 114/114. Required local review then found
      that the new ownership form also admitted directionless `set`/`change`
      wording even though its only operation means faster. A genuine full-
      decline Red observed `set movement speed so the player can avoid hazards`
      producing `make-player-move-faster`. Green limits that target-later form
      to increase, raise, or boost; the focused provider suite passes 115/115.
      The complete follow-up suite passes 1220/1220; lint, typecheck, and diff-
      check pass. Required local re-review returned no findings. Latest-head
      GitHub review then found that explicit player-jump wording with later
      hazard-speed context was declined and that exact spelled-out counts above
      ten escaped the relative-only concurrency guard. Two genuine Reds
      observed the supported jump request declining and `until eleven are on
screen` receiving an arbitrary one-step increase. Green exempts only
      direct player-jump syntax from the hazard-speed reservation and recognizes
      digit or common spelled-number tokens across serialized and exact
      concurrency cues; the focused provider suite passes 117/117. Required
      local review then found that a contextual `player jump` sentence could
      mask a separate hazard-speed command and fall through to jump height. A
      genuine full-decline Red observed that wrong operation. Green narrows the
      exemption to the supported imperative `make <player> jump higher`; the
      focused provider suite passes 118/118. Required local re-review then
      found that a separate second-sentence hazard-speed command could still be
      masked by the imperative jump command. A genuine full-decline Red
      observed the jump operation silently winning. Green requires same-clause
      `so`/`to` purpose linkage from jump height to hazard context; the focused
      provider suite passes 119/119. Required local re-review then found that
      same-clause `so hazards move faster` still requested a hazard-speed effect
      rather than describing player purpose. A genuine full-decline Red
      observed jump height silently winning. Green limits the exemption to the
      player or a player pronoun dodging/avoiding hazards; the focused provider
      suite passes 120/120. Required local re-review then found that a valid
      jump-purpose clause could still mask an additional hazard-speed command
      elsewhere in the prompt. A genuine full-decline Red observed jump height
      silently winning. Green matches and removes the actual contextual speed
      phrase, then grants the exemption only when no hazard-speed request
      remains; the focused provider suite passes 121/121. The first complete-
      suite attempt
      hit an unrelated transient local-Supabase upstream response while seeding
      the existing restore-document test; that test passed immediately in
      isolation and the complete rerun passes 1223/1223. Lint, typecheck, and
      diff-check pass. After the clause-boundary correction, another complete-
      suite attempt hit the same unrelated upstream response while inserting
      the existing young non-arcade action fixture; that test passed immediately
      in isolation and the complete rerun passes 1224/1224. Lint, typecheck,
      and diff-check pass. After the semantic purpose correction, the complete
      suite passes 1225/1225; lint, typecheck, and diff-check pass. After the
      remaining-prompt correction, the complete suite passes 1226/1226; lint,
      typecheck, and diff-check pass. Required local re-review returned no
      findings. Latest-head GitHub review then found that `react quickly`
      player context was still classified as hazard speed by the prompt-wide
      proximity rule. A genuine positive Red observed the supported density
      request declining. Green replaces proximity with syntactic hazard-speed
      ownership (hazard movement/speed/spawn or an immediately speed-qualified
      density phrase) and retains the explicit directionless player-speed
      decline independently; the focused provider suite passes 122/122. The
      complete suite passes 1227/1227; lint, typecheck, and diff-check pass.
      Required local review then found that ordinary hazard-subject `go faster`
      and modal `should move faster` commands could miss the new grammar and
      fall through to player speed. Two genuine full-decline Reds observed the
      wrong-axis player operation. Green expands only the hazard-subject
      movement/modal forms while retaining the player-reaction density case;
      the focused provider suite passes 124/124. Three complete-suite attempts
      encountered unrelated local-Supabase upstream responses in existing
      delete-project, Chatty persistence, session, and admin fixture paths; all
      affected tests passed immediately in isolation. The unchanged complete
      gate then passes 1229/1229; lint, typecheck, and diff-check pass. Required
      local review then found singular modal agreement in `the hazard needs to
move faster` could still fall through to player speed. A genuine full-
      decline Red observed the wrong-axis operation. Green recognizes both
      `need to` and `needs to`; the focused provider suite passes 125/125. The
      complete suite passes 1230/1230; lint, typecheck, and diff-check pass.
      Required local review then found the standard plural possessive
      `hazards' speed` could fall through to player speed. A genuine full-
      decline Red observed the wrong-axis operation. Green recognizes singular
      and plural hazard possessives; the focused provider suite passes 126/126.
      The complete suite passes 1231/1231; lint, typecheck, and diff-check pass.
      Required local review then found target-later player-speed reductions
      could fall through to the opposite `make-player-move-faster` operation.
      Genuine full-decline Reds cover reduce, lower, and decrease alongside
      directionless set wording. Green reserves those unsupported directions
      before the generic speed fallback; the focused provider suite passes
      129/129. The first complete-suite attempt hit another unrelated local-
      Supabase upstream response while inserting an existing image-preview
      fixture; that test passed immediately in isolation and the complete rerun
      passes 1234/1234. Lint, typecheck, and diff-check pass. Required local
      review then found direct player/character speed reductions could also
      fall through to the opposite faster operation. Genuine full-decline Reds
      cover direct player and character target order. Green reserves reduce,
      lower, and decrease for player-before-speed, speed-of-player, and target-
      later forms; the focused provider suite passes 131/131. The complete
      suite passes 1236/1236; lint, typecheck, and diff-check pass.
      Required local review then found infinitival `hazards to move faster`
      could fall through to player speed. A genuine full-decline Red observed
      the wrong-axis operation. Green recognizes standalone `to` within the
      hazard-subject movement grammar; the focused provider suite passes
      132/132. A follow-up class-level Red used the unenumerated but clear
      `hazards accelerate faster` form and observed the same wrong-axis player
      operation. Green adds a residual hazard+speed fail-closed boundary only
      after supported density, explicit player/jump, and spawn operations have
      resolved, preventing unknown vocabulary from reaching generic player
      speed while retaining `react quickly`; the focused provider suite passes
      133/133. The complete suite passes 1238/1238; lint, typecheck, and diff-
      check pass. Required local review then found movement `at a faster rate`
      could reach the arcade spawn-rate mapper. The initial default-document
      test passed for the wrong reason, so implementation stopped and the Red
      was replanned with a real catch/avoid document; it then observed the
      wrong spawn-rate operation. Green recognizes movement-verb rate syntax
      before spawn mapping while retaining `hazards spawn at a faster rate`;
      the focused provider suite passes 134/134. The complete suite passes
      1239/1239; lint, typecheck, and diff-check pass. Required local re-review
      returned no findings. Latest-head GitHub review then found explanatory
      current-count context (`I only see one hazard`) was mistaken for an exact
      target. A genuine positive Red observed the density request declining,
      while `add two hazards` remained pinned as an unsupported exact target.
      Green requires a target verb or an explicit concurrency cue instead of
      treating every number before `hazard` as a target; the focused provider
      suite passes 136/136. The complete suite passes 1241/1241; lint,
      typecheck, and diff-check pass. Required local review then found bare
      `have` could express current possession rather than a target. A genuine
      positive Red observed `I have one hazard. Add more hazards` declining,
      while `Have two hazards on screen` remained pinned as an exact decline
      through its concurrency cue. Green removes ambiguous `have` from target
      verbs; the focused provider suite passes 138/138. The complete suite
      passes 1243/1243; lint, typecheck, and diff-check pass. Required local
      review then found bare present-tense `there are` also describes current
      state. Two genuine positive Reds observed both word orders declining,
      while `make sure there are two hazards` remained pinned as a target.
      Green reserves future/directive existence wording but allows bare present
      existence as context; the focused provider suite passes 141/141. The
      complete suite passes 1246/1246; lint, typecheck, and diff-check pass.
      Required local review then found current `two hazards total` context was
      still classified as exact. Two genuine positive Reds observed both word
      orders declining, while `make it two hazards total` remained pinned as a
      target through its verb. Green removes context-free `total` from exact
      cues; the focused provider suite passes 144/144. The complete suite
      passes 1249/1249; lint, typecheck, and diff-check pass. Required local
      review then found present-state `two hazards on screen` remained context-
      free exact syntax. A genuine positive Red observed the density request
      declining. Green requires `until`, a clause-start imperative `have`, an
      existing target verb, or serialized syntax for concurrency cues; the
      focused provider suite passes 145/145. The first complete-suite attempt
      hit another unrelated local-Supabase upstream response while inserting
      the existing young-policy fixture; that test passed immediately in
      isolation and the complete rerun passes 1250/1250. Lint, typecheck, and
      diff-check pass. Required local review then found unambiguous `until there
are four hazards` and `until four hazards are active` targets escaped.
      Two genuine full-decline Reds observed arbitrary one-step increases.
      Green lets target-owned `until` accept count-plus-hazard or count-plus-
      concurrency-cue forms; the focused provider suite passes 147/147. The
      complete suite passes 1252/1252; lint, typecheck, and diff-check pass.
      Required local re-review returned no findings. Latest-head GitHub review
      then found target-owned present tense in `so there are four on screen`
      escaped while contextual present tense was correctly allowed. A genuine
      full-decline Red observed an arbitrary one-step increase. Green recognizes
      `so there are` only when followed by a count plus hazard or concurrency
      cue; the focused provider suite passes 148/148. The complete suite passes
      1253/1253; lint, typecheck, and diff-check pass. Required local review
      then found sentence-initial discourse `So there are...` remained present-
      state context. A genuine positive Red observed the density request
      declining. Green anchors purpose `so there are` to a preceding same-clause
      density or `make it` request; the focused provider suite passes 149/149.
      The complete suite passes 1254/1254; lint, typecheck, and diff-check pass.
      Required local re-review returned no findings. Latest-head GitHub review
      then found equivalent target purpose without literal `there are`: `so
four appear at once`, `so four stay active`, and `so we see four at once`.
      Three genuine full-decline Reds observed arbitrary one-step increases.
      Green generalizes the already request-anchored `so` grammar to count plus
      hazard/concurrency cue; the focused provider suite passes 152/152. The
      complete suite passes 1257/1257; lint, typecheck, and diff-check pass.
      Required local review then found unrelated `level 2` purpose context
      could be consumed as the count. Two genuine positive Reds observed both
      active/together forms declining. Green requires the count directly after
      `so`, `so there are`, or `so we see`; the focused provider suite passes
      154/154. The complete suite passes 1259/1259; lint, typecheck, and diff-
      check pass. Required local review then found tightly scoped `only` and
      `exactly` target modifiers escaped. Three genuine full-decline Reds
      observed arbitrary one-step increases. Green permits only those modifiers
      immediately before the owned count; the focused provider suite passes
      157/157. The complete suite passes 1262/1262; lint, typecheck, and diff-
      check pass. Required local re-review returned no findings. Latest-head
      GitHub review then found `a dozen` exact quantity and `every hour`
      frequency wording escaped to relative density. Two genuine Reds observed
      arbitrary one-step increases. Green adds bounded collective exact-count
      words and the remaining standard time-unit family so H9 owns interval
      requests; the focused provider suite passes 159/159. The complete suite
      passes 1264/1264; lint, typecheck, and diff-check pass. Required local
      review then found long age units (`8-year-olds`, `eight years old`) were
      mistaken for cadence. Two genuine positive Reds observed density
      declining, while `every year` stayed pinned as frequency. Green requires
      every/per/each ownership for time units and keeps explicit interval/
      cadence wording; the focused provider suite passes 162/162. The first
      complete-suite attempt hit another unrelated local-Supabase upstream
      response while writing the existing image-preview log event; that test
      passed immediately in isolation and the complete rerun passes 1267/1267.
      Lint, typecheck, and diff-check pass. Required local review then found
      tightly scoped `once an hour` and `once a second` cadence escaped. Two
      genuine Reds observed arbitrary concurrency increases. Green reserves
      only `once a/an/every <time unit>` without restoring broad bare `once`;
      the focused provider suite passes 164/164. The complete suite passes
      1269/1269; lint, typecheck, and diff-check pass. Required local re-review
      returned no findings. Latest-head GitHub review then found spelled-number
      `every two seconds` escaped the digit-only cadence quantity. A genuine Red
      observed an arbitrary concurrency increase. Green consolidates cadence
      around the shared count-token and time-unit vocabularies; the focused
      provider suite passes 165/165. The complete suite passes 1270/1270; lint,
      typecheck, and diff-check pass. Required local re-review returned no
      findings. Latest-head GitHub review then found three remaining fake-only
      ownership gaps: `so that four are on screen` was treated as relative
      density, `twice a second` was not reserved for frequency, and a supported
      jump request using `so I can dodge hazards faster` was declined. Three
      genuine Reds reproduced those outcomes. Green allows the optional
      conjunction only inside the purpose-count grammar, reserves bounded
      once/twice/thrice cadence wording, and recognizes first-person pronouns
      only inside the supported jump-purpose clause; the focused provider suite
      passes 168/168. The first complete-suite attempt encountered the existing
      local-Supabase upstream-response flake while inserting a test account;
      that file passed 7/7 immediately in isolation and the complete rerun
      passes 1273/1273. Lint, typecheck, and diff-check pass. Required local
      re-review returned no findings. Latest-head GitHub review then found that
      general multiplicative cadence (`four times a second`) still escaped the
      bounded once/twice/thrice rule. A genuine Red observed an arbitrary
      concurrency increase. Green reserves count-owned `times per interval`
      forms for H9; the focused provider suite passes 169/169. Tony then
      clarified that the deterministic fake must not grow into a substitute
      natural-language parser. From this point forward, fake-only vocabulary
      variants are non-production scope unless they expose a safety boundary or
      block the canonical deterministic test harness; production flexibility
      belongs in the constrained AI schema/parser path. Two complete-suite
      attempts encountered unrelated local-Supabase upstream/time-out flakes;
      the remaining affected file passed 5/5 immediately in isolation and the
      complete rerun passes 1274/1274. Lint, typecheck, and diff-check pass.
- [x] H8 completion: PR #280 passed local validation and required local review,
      reached a clean latest-head GitHub `+1` on `35fa2c6`, and squash-merged
      into `feat/ai-first-semantic-starters` as `c952c72` with zero unresolved
      review threads.
- [ ] H9: Map Chatty spawn-frequency commands.
      Slice plan — behavior: a supported Chatty spawn-frequency request adjusts
      only arcade hazard frequency by one bounded step. Zone: 3 UI with the
      existing Zone 4 young-user boundary. Test level: integration, with focused
      unit coverage at the provider/schema and conversion boundaries plus one
      Playwright journey. First failing test:
      `lib/chatty/pixiAnthropic.test.ts` named `maps spawn more hazards to
frequency only`. Why it fails now: H4C already supplies the closed
      relative frequency operation and conversion, but the deterministic
      provider either declines the canonical request or routes legacy spawn
      wording through `set-arcade-spawn-rate`, while the live instruction does
      not positively map the frequency intent. The ExecPlan's originally named
      `lib/game-engine/domainOperations.test.ts` Red is therefore already green
      at the lower layer; the first genuine missing path is provider mapping.
      Out of scope: exact frequency values, simultaneous density, difficulty,
      hazard speed/motion/type/weight changes, broader fake-language parsing,
      and H10-H14 behavior. Files likely to change:
      `lib/chatty/pixiAnthropic.ts`, `lib/chatty/pixiAnthropic.test.ts`,
      `lib/game-engine/domainOperations.test.ts`,
      `app/(app)/games/[id]/actions.unit.test.ts`,
      `components/game-engine/PixiChattyPanel.test.tsx`,
      `tests/e2e/pixi-chatty-structured-edit.spec.ts`,
      `docs/product/working-features.md`, and this ExecPlan.
      Red evidence: the focused test failed because `Spawn more hazards`
      produced legacy `{ type: "set-arcade-spawn-rate",
spawnRateMultiplier: 1.25 }` and its old reply instead of the expected
      relative hazard-frequency operation. Follow-up genuine Reds showed the
      other three canonical fixtures still taking that legacy path, the live
      prompt missing positive relative-frequency instructions, and the live
      schema still accepting exact frequency output. Green adds only four
      anchored fake fixtures, moves production interpretation into explicit
      live-provider instructions, exposes only relative increase/decrease in
      the live schema, and structurally rejects exact output. The provider suite
      passes 178/178; the focused provider/conversion/action/component set
      passes 322/322 before the final provider assertions. The adult Playwright
      journey persisted only frequency `1.1`; the expanded young journey first
      exceeded its inherited 30-second budget across three round trips, then
      passed with a test-local 60-second budget and preserved the complete
      server-owned profile for both frequency directions. The complete suite
      passes 1289/1289; lint, typecheck, and diff-check pass. Required local
      review then found that a provider could emit the relative frequency
      operation twice in one otherwise valid multi-operation response, causing
      a forbidden two-step change. A genuine live-provider Red reproduced the
      accepted duplicate envelope. Green rejects more than one relative
      frequency operation across all tool uses while still allowing one beside
      independent operations; the provider suite passes 179/179. The complete
      rerun passes 1290/1290; lint, typecheck, and diff-check pass. Initial-head
      GitHub review then found that the new slower-spawn mapping could steal a
      supported legacy spawner request from an arcade document without a pooled
      `hazards` configuration. Three genuine Reds reproduced the fake decline,
      the unconditional live instruction, and acceptance of pooled-frequency
      output for a legacy document. Green gates canonical fake routing on the
      document shape, gives the live model an overriding document-aware routing
      constraint, and structurally rejects pooled-frequency output without a
      configured pool while preserving legacy `set-arcade-spawn-rate`; the
      provider suite passes 181/181. The complete rerun passes 1292/1292; lint,
      typecheck, and diff-check pass.
      Required local re-review then found the document predicate allowed a
      disabled arcade loop that the authoritative domain converter rejects. A
      genuine live-provider Red reproduced the invalid accepted output. Green
      now requires both an enabled arcade loop and configured hazards; the
      provider suite passes 182/182. The complete rerun passes 1293/1293; lint,
      typecheck, and diff-check pass.
      Latest-head GitHub review then found that one pooled-frequency operation
      could be combined with legacy `set-arcade-spawn-rate`, changing both
      cadence axes. A genuine live-provider Red reproduced the accepted mixed
      envelope. Green rejects only that conflicting combination while retaining
      independent multi-operation responses; the provider suite passes 183/183.
      The complete rerun passes 1294/1294; lint, typecheck, and diff-check pass.
- [x] H9 completion: PR #281 passed local validation and required local review,
      received a clean latest-head GitHub `+1` on `2a8d93e`, and squash-merged
      into `feat/ai-first-semantic-starters` as `6d137bd` with zero unresolved
      review threads.
- [x] H10: Map Chatty global and named-type speed commands.
      Slice plan — behavior: a supported global or unambiguous named hazard
      speed request adjusts only its selected speed multiplier by one bounded
      step. Zone: 3 UI with the existing Zone 4 young-user boundary. Test level:
      integration, with focused provider/schema, target-lookup, conversion,
      server-boundary/logging, component, and Playwright coverage. First failing
      test: `lib/chatty/pixiAnthropic.test.ts` named `maps a named hazard speed
request to only that type`. Why it fails now: H4D already supplies closed
      global/named relative speed conversion, but Chatty's live schema excludes
      every speed operation and the deterministic provider declines hazard-speed
      requests before resolving a configured type. The ExecPlan's originally
      named lower-layer test is already green, so the first genuine missing path
      is provider mapping and validated document-aware lookup. Out of scope:
      exact multipliers, ambiguous or unknown target guessing, frequency,
      concurrency, difficulty, motion, type/weight creation, broader fake NLP,
      and H11-H14 behavior. Files likely to change:
      `lib/chatty/pixiAnthropic.ts`, `lib/chatty/pixiAnthropic.test.ts`,
      `lib/game-engine/domainOperations.test.ts`,
      `app/(app)/games/[id]/actions.unit.test.ts`,
      `components/game-engine/PixiChattyPanel.test.tsx`,
      `tests/e2e/pixi-chatty-structured-edit.spec.ts`,
      `docs/product/working-features.md`, and this ExecPlan.
      Red evidence: the named canonical provider test returned a decline because
      H8/H9 reserved hazard-speed language; AJV rejected both relative speed
      operations because the live tool schema did not advertise them; the live
      request lacked speed-selection guidance; and simulated unknown-type and
      duplicate-speed model outputs were accepted. Green exposes only relative
      global and named-type speed operations to the live model, instructs it to
      use one exact configured type ID, and rejects missing pools, unknown IDs,
      or more than one speed operation before conversion. Required local review
      found that simulated tool output could still bypass the advertised enum,
      select an existing ID for an unknown prompt target, choose the global
      operation for a named prompt, or choose between labels that are ambiguous
      after singular/plural normalization. Genuine Reds reproduced each
      acceptance. Green validates direction, operation target shape, full
      significant label-token correlation, and canonical label uniqueness
      before conversion. The fake provider is
      intentionally limited to canonical global fixtures and exact configured
      labels; broader language flexibility remains the production model's
      responsibility. Server-boundary coverage proves a named edit changes and
      logs only its selected override, component coverage keeps it on the text
      path, and the protected-young table covers both global and named requests.
      Focused unit/integration verification passes 268/268. Focused Playwright
      verification passes the protected-young profile and named-speed
      persistence journeys (2/2). The complete gate passes 1314/1314; lint,
      typecheck, and diff-check pass. Final local review returned no findings.
      Commit `373006a` opened PR #282 against the integration branch. GitHub
      review found that a model could reverse an explicit faster/slower request
      or map an unknown named target to the global operation. Genuine Reds
      reproduced both direction reversals and the unknown-name/global case.
      Green rejects explicit direction contradictions and authorizes global
      output only when the prompt structurally targets generic hazards. Focused
      re-review then prevented the live validator from becoming a narrow second
      language router and covered varied sentence structure, cadence conflicts,
      pre- and post-nominal unknown qualifiers, demonstratives, shared movement
      verbs, movement-rate phrasing, and explicit all-kinds quantifiers. Each
      actionable finding received a genuine Red before Green; fake routing was
      not expanded. Final provider verification passes 209/209, the two
      Playwright journeys pass, the full gate passes 1324/1324, and lint,
      typecheck, and diff-check pass. Final follow-up local review returned no
      findings. Follow-up commit `7b9d212` was pushed to PR #282. Latest-head
      GitHub review then found that a named speed operation could be accepted
      without a relative direction in the prompt, and that a recognized speed
      request could be mapped only to cadence. Genuine live-provider Reds
      reproduced both cases. Green requires exactly one direction-bound speed
      operation for a validated speed intent and binds independent cadence
      clauses separately. Subsequent local review exercised structural
      boundaries around independent edits, coordinated target lists, exact
      values, configured labels containing connectors, singular/plural label
      references, punctuation, quantifiers, and internal clause handling. The
      implementation now splits only on connector spans outside document-owned
      labels and validates target-only list fragments with canonical configured
      label tokens. No fake-provider vocabulary was added; the fake path remains
      limited to canonical fixtures while the constrained live model owns broad
      language interpretation. Every actionable finding received a genuine Red
      before Green. Final provider verification passes 229/229, focused
      provider/server/component verification passes 298/298, typecheck and
      diff-check pass, and final local review returned no findings. Final full
      gate passed 1344/1344 and commit `88239b7` was pushed. Latest-head GitHub
      review then found two remaining fail-closed gaps: negated speed requests
      and worded exact multipliers. Genuine Reds covered direct and contracted
      pre/post-predicate negation, valid independent trailing constraints, and
      the repository's existing bounded word-number units for times and percent.
      Green rejects only the negated or exact speed proposition and reuses
      `ARCADE_COUNT_TOKEN`; no positive fake-language mapping was added. Final
      provider verification passes 238/238 and final local review returned no
      findings. Full verification passed 1353/1353 and follow-up `a1f47a0` was
      pushed. Latest-head GitHub review exposed that treating any connector as
      permission for arbitrary extra operations would require a second natural-
      language router. H10 now deliberately fails closed for combined speed
      requests and accepts exactly one direction-bound speed operation; users
      can send independent edits separately. Sentence/newline boundaries are
      structural combination markers, while punctuation inside exact configured
      labels and terminal emphasis are preserved. Global and named target-shape
      validation shares bounded movement fillers and fails closed for contextual,
      qualified, or noncontiguous label spans. Worded post-direction magnitudes
      reuse the existing count grammar. Genuine Reds covered every GitHub and
      local-review finding; no fake mapping was expanded. Final provider
      verification passes 246/246, typecheck and diff-check pass, and final local
      review returned no findings. Full verification passed 1361/1361 and
      follow-up `2986b26` was pushed. Latest-head GitHub review then tightened
      two structural boundaries without adding language routing: comma-delimited
      `then` marks sequencing while a single `then` remains a movement filler,
      and configured named targets resolve by actual canonical spans so a nested
      shorter label is suppressed but separate label spans remain ambiguous.
      Genuine Reds cover both cases; provider verification passes 249/249 and
      final local review returned no findings. Subsequent latest-head reviews
      closed fail-open gaps for unsupported exact values, unknown targets,
      partial combined commands, noun-form global and named requests, and
      bounded singular/plural label correlation. The work stayed on the live
      Anthropic-client path with only external model I/O stubbed; the fake
      provider was not expanded. Final commit `5e2693d` passed provider
      verification 324/324, the complete gate 1439/1439, lint, typecheck,
      Prettier, diff-check, and required local review. PR #282 had zero
      unresolved threads and squash-merged into
      `feat/ai-first-semantic-starters` as `55b7527`.
      Two final lexical-only suggestions (`never` and comparative adverbs) were
      explicitly triaged rather than extending the deterministic validator into
      another English parser. They are evidence for the semantic
      classification/extraction boundary, not authorized H10 regex work.
- [x] (2026-07-27) H11: Map Chatty global and named-type motion commands.
      Slice plan — behavior: an accepted global or unambiguous named hazard
      motion request changes only the selected closed motion setting. Zone: 3
      UI with the existing Zone 4 young-user boundary. Test level: integration,
      with focused provider/schema, document-aware conversion, server-boundary,
      component, and Playwright coverage. First failing test:
      `lib/chatty/pixiAnthropic.test.ts` named `accepts a named hazard motion
tool output`. Why it fails now: H4E already supplies the closed motion
      operations and runtime behavior, but Chatty's live tool schema omits both
      operations and its fake provider declines the canonical requests. The
      originally planned lower-layer operation test is already green, so the
      first genuine missing path is provider mapping. Out of scope: arbitrary
      curves, homing, bouncing, unseeded randomness, speed, frequency,
      concurrency, type/weight creation, and broad fake-provider language
      parsing. Files likely to change: `lib/chatty/pixiAnthropic.ts`,
      `lib/chatty/pixiAnthropic.test.ts`,
      `app/(app)/games/[id]/actions.unit.test.ts`,
      `components/game-engine/PixiChattyPanel.test.tsx`,
      `tests/e2e/pixi-chatty-structured-edit.spec.ts`,
      `docs/product/working-features.md`, and this ExecPlan.
      Red evidence: the live schema rejected the named closed motion operation;
      the fake provider declined both canonical global and named requests; the
      live system prompt lacked motion instructions; and simulated wrong-step
      and unknown-ID tool outputs were accepted. Green exposes only the two
      existing closed motion operations, advances global variety by one bounded
      step, resolves an exact configured weave-capable type for a named request,
      and structurally binds live output to exactly one matching operation.
      The deterministic fake path remains limited to the accepted canonical
      fixtures; phrase-by-phrase vocabulary expansion is deliberately deferred
      to the semantic classification/extraction follow-up. Self-review found
      that the first live validator still required those exact fake phrases. A
      genuine Red showed varied live wording being rejected despite a correct
      closed provider operation. Green removed prompt-text matching from the
      live boundary: the model owns language interpretation, while server code
      validates only one next-step global choice or one configured,
      weave-capable named type and rejects repeated or out-of-bounds output.
      Required local review then found that document-valid output could still
      choose a different configured type than the label present in the prompt.
      A genuine Red reproduced a rocks request incorrectly targeting icicles.
      Green reuses document-owned label correlation only for target identity:
      exactly one configured label must match the named operation's ID, and a
      global motion operation is rejected when a configured named target is
      present. This does not classify motion wording or add synonyms.
      Self-review added one final structural Red for a repeated named subset in
      reversed profile order; Green now recognizes the same closed set
      independent of order and declines the no-op. Local re-review then found
      that a valid motion operation could be accepted for an unmistakable
      existing lives or label command. Genuine Reds reproduced both collisions.
      Green reuses the existing deterministic operation classifier only as a
      negative conflict guard; it adds no motion vocabulary and still accepts
      varied live-model motion wording. Follow-up review found the conflict
      guard could misclassify command-like words inside a valid configured
      label such as `Checkpoint Rocks`. A genuine Red reproduced the rejected
      motion edit. Green masks exact canonical configured-label spans with the
      generic word `hazard` only for negative class-conflict detection, so the
      label cannot invent another command while actual lives and rename
      requests remain rejected. Final structural review found masking a
      single-word label such as `Lives` could erase the real command instead.
      A genuine Red reproduced the accepted wrong operation. Green masks only
      multi-word configured labels; single command nouns retain their existing
      deterministic operation meaning. A subsequent suggestion generalized the
      same overlap to arbitrary multi-word labels such as `Extra Lives` and
      would require operation-specific natural-language parsing across every
      generated label. Per Tony's explicit boundary, that lexical matrix is
      triaged to the semantic classification/extraction follow-up rather than
      extending H11's deterministic validator.
      Initial-head GitHub review found two closed-contract issues: nested
      configured labels such as `Rocks` and `Falling Rocks` were treated as
      ambiguous instead of selecting the longest contiguous target, and valid
      provider output with `[weave, straight]` was rejected because only one
      subset order was accepted. Genuine Reds reproduced both failures. Green
      suppresses only shorter label spans contained by a longer match and
      validates the two-profile subset order-independently. Focused local
      re-review returned no findings.
      Focused provider, server-boundary, and component verification passes
      415/415; the snowy semantic starter Playwright persistence journey passes
      1/1. The first complete-suite run reached 1,451 passing tests but hit the
      known local Supabase upstream-response flake in
      `lib/projects/deleteProject.test.ts`; that file passed 5/5 in isolation
      and a complete retry passed 1,459/1,459. After the GitHub fixes, unrelated
      Supabase upstream-response flakes in `lib/chatty/sendMessage.test.ts` and
      `lib/logEvent.test.ts` each passed immediately in isolation (7/7 and
      13/13); the final complete retry passed 1,461/1,461. Lint, typecheck,
      changed-file Prettier, and diff-check pass. Required local review's
      actionable structural findings are fixed; the final arbitrary-label
      lexical generalization is explicitly triaged to semantic follow-up under
      Tony's approved boundary. Commit `08eeefb` opened PR #283 against
      `feat/ai-first-semantic-starters`; GitHub checks and latest-head review are
      pending. GitHub review then found that an explicitly negated motion
      request could still accept the provider's operation. A genuine Red for
      `Do not make movement less predictable` reproduced the unsafe acceptance;
      Green reuses the existing explicit-prohibition guard and fails closed
      before applying motion. Attempts to special-case separately scoped
      trailing prohibitions exposed an open-ended clause and punctuation parser,
      so those experiments and their test-only cases were removed. Per Tony's
      approved boundary, distinguishing a valid motion request followed by an
      unrelated prohibition is deferred to semantic classification rather than
      expanding H11 regex routing. Final focused verification passes 416/416;
      the complete suite passes 1,462/1,462 at this exact two-file code state,
      with lint, typecheck, Prettier, and diff-check green. Later exploratory
      review iterations also reached 1,466/1,466 before the parser experiment
      was removed. Latest-head GitHub review then found a separate runtime
      contract gap: deterministic one-type starter pools advertised weave on
      the hazard type while their spawners still defaulted to straight-only.
      A genuine starter-generation Red showed all pooled spawners missing their
      entry and motion capability fields. Green initializes each top-entry
      pooled spawner with the compatible closed straight, diagonal, and weave
      subset, so the already advertised named weave operation survives document
      conversion. The deterministic fallback now records explicit
      `straight-only` initial tuning, preserving its original top/straight
      runtime until Chatty advances it through `mixed` and `varied`; resolved
      semantic hazards retain their richer top/left/right four-profile path.
      A conversion regression applies both global steps, and runtime coverage
      verifies the fallback still starts top/straight. Final local re-review
      returned no findings. The same GitHub review suggested distinguishing an unknown named
      motion request from a global request by parsing free-form prompt wording.
      That language-classification requirement is explicitly deferred to the
      semantic follow-up under Tony's anti-regex boundary; H11 continues to
      fail closed where structural evidence exists without adding a target-cue
      phrase matrix. The latest-head GitHub reviewer repeated that semantic
      target-classification suggestion without identifying a new structural
      defect. It was answered and resolved under Tony's approved anti-regex
      boundary. PR #283 completed its latest-head review cycle and squash-
      merged into `feat/ai-first-semantic-starters` as `469a3cd`.
- [x] H12: Map Chatty same-type abundance commands.
      Slice plan recorded before implementation on
      `feat/chatty-hazard-abundance` from integration commit `469a3cd`.
      Behavior: a named existing-hazard abundance request increases that
      type's observable abundance within server-owned bounds. TDD zone: Zone 1
      pure logic, with the established authenticated boundary, component, and
      browser regressions added after the domain behavior is green. Primary
      test level: unit. First failing test:
      `lib/game-engine/domainOperations.test.ts`, `maps add more of a named
hazard to its weight without adding a type`. It fails now because the
      closed domain-operation union and converter have no existing-type
      abundance operation. Out of scope: adding a distinct hazard type,
      changing global difficulty, frequency, speed, or motion, expanding the
      pool, weakening young-profile policy, and adding open-ended phrase or
      regex routing. Files likely to change:
      `lib/game-engine/domainOperations.ts`,
      `lib/game-engine/domainOperations.test.ts`, `lib/game-engine/types.ts`,
      `lib/game-engine/document.ts`, `lib/game-engine/document.test.ts`,
      `lib/game-engine/operations.ts`, `lib/game-engine/operations.test.ts`,
      `lib/chatty/pixiAnthropic.ts`, `lib/chatty/pixiAnthropic.test.ts`,
      `app/(app)/games/[id]/actions.unit.test.ts`,
      `components/game-engine/PixiChattyPanel.test.tsx`,
      `tests/e2e/pixi-chatty-structured-edit.spec.ts`,
      `docs/product/working-features.md`, and this ExecPlan. Red was captured
      before production code: the named multi-type operation returned
      `converted.ok === false`, so the planned test failed at
      `domainOperations.test.ts:516` with one failed and 83 skipped tests.
      Green adds one closed `increase-arcade-hazard-type-abundance` operation.
      In a one-type game it advances bounded concurrency; in a multi-type game
      it writes only the selected type's one-through-five tuning weight, which
      deterministic runtime selection consumes in preference to the authored
      base weight. The live provider boundary requires exactly one operation,
      one existing ID, and one uniquely matched configured-label span from the
      prompt. It rejects distinct multiple targets, known non-abundance command
      classes, explicit prohibitions, and mismatched or ambiguous targets. The
      deterministic provider owns only the canonical `add more <configured
    label>` fixture rather than a vocabulary matrix. Authenticated age policy
      blocks the one-type concurrency result for ages 5-7 while preserving only
      bounded multi-type spawn-weight tuning through authoritative save
      preparation; speed and motion overrides remain stripped. A genuine age-
      policy Red showed the allowed weight disappearing, and the real local-
      Supabase save/load regression now passes 1/1. Required local review's
      three structural P1 findings were fixed with configured-label span
      containment, the existing deterministic class-conflict guard, normalized
      conflict input, and the young save-boundary change. Final local re-review
      found no code issues; its documentation-only placement finding is fixed
      here. Focused verification passes 772/772 across nine files; lint,
      typecheck, and diff-check pass. The port-3013 Chromium journey creates a
      two-type semantic bakery game, increases only Burnt Toast abundance,
      verifies the accepted logged interaction and unchanged unrelated axes,
      reloads, and passes 1/1. With local fake image generation disabled for
      unit validation, the complete suite passes 1,483/1,483 across 87 files.
      PR #284 targeted `feat/ai-first-semantic-starters`. GitHub had no
      configured checks or review threads, and the latest-head reviewer twice
      returned an explicit account usage-limit notice instead of code
      feedback. After the required 15-minute fallback window elapsed with the
      head unchanged and mergeable, PR #284 squash-merged as `162fb1e`.
- [ ] H13: Add distinct hazard types through Chatty atomically.
      Slice plan recorded before implementation on
      `feat/chatty-hazard-type-addition` from integration commit `162fb1e`.
      Behavior: a safe request to add one distinct hazard creates one
      server-owned hazard type atomically. TDD zone: Zone 2 database and
      transactional persistence. Primary test level: integration. First
      failing test: `lib/chatty/hazardTypeAddition.test.ts`, `leaves the saved
document and manifest unchanged when hazard type addition fails`. It
      fails now because Chatty has no closed distinct-type operation, semantic
      resolver path, trusted new-entity baseline, or transactional builder for
      this edit. Out of scope: hazard removal, fourth-type admission, more than
      one new type per request, motion-math changes, starter semantic-contract
      changes, client/model-supplied IDs or assets, and phrase-by-phrase regex
      routing. Files likely to change:
      `lib/chatty/hazardTypeAddition.test.ts`,
      `lib/chatty/hazardTypeAddition.server.ts`,
      `lib/chatty/pixiAnthropic.ts`, `lib/chatty/pixiAnthropic.test.ts`,
      `lib/game-engine/domainOperations.ts`,
      `lib/game-engine/domainOperations.test.ts`,
      `lib/game-engine/saveDocument.ts`, `lib/game-engine/saveDocument.test.ts`,
      `lib/game-engine/agePolicy.ts`, `lib/game-engine/agePolicy.test.ts`,
      `app/(app)/games/[id]/actions.ts`,
      `app/(app)/games/[id]/actions.unit.test.ts`,
      `components/game-engine/PixiChattyPanel.test.tsx`,
      `tests/e2e/pixi-chatty-structured-edit.spec.ts`,
      `docs/product/working-features.md`, and this ExecPlan. Red was captured
      before production code: Vitest failed to load
      `lib/chatty/hazardTypeAddition.test.ts` because
      `./hazardTypeAddition.server` did not exist, yielding one failed suite
      and zero collected tests. This was the predicted missing transactional
      server path, not a fixture or environment failure. Green adds the closed
      descriptive-only operation, configured-hazard-only semantic exclusion,
      server-owned resolution/identity/manifest/pool construction, one narrow
      in-process young protected-entity baseline, optimistic atomic persistence,
      fourth-type guidance, and numeric/categorical logging. The real local
      Supabase matrix preserves one saved version across resolver, consent,
      manifest-copy, validation, and stale-version failures and proves forged
      baselines cannot write. Initial local review found four structural issues:
      unsafe provider terms could reach embeddings, known non-addition commands
      lacked a class-conflict guard, exclusion covered unrelated manifest art,
      and young full-pool rebalancing restored donor geometry. Four genuine Reds
      reproduced them. Green now filters normalized provider terms before
      external resolution, rejects only known conflicting command classes,
      follows configured hazard entity visuals for exclusion, and preserves the
      exact trusted 0.82-scaled geometry for one young donor reassignment through
      an ordinary later save. Re-review returned no findings. The focused
      service/provider/domain/resolver/logging/action/component/save-policy set
      passes 632/632 across nine files. With local fake image generation disabled,
      the complete suite passes 1,511/1,511 across 88 files; lint, typecheck, and
      diff-check pass. Port-3013 Chromium proves both successful atomic addition
      and the unchanged three-type limit in 2/2 journeys. Implementation commit
      `7337138` opened PR #285 against `feat/ai-first-semantic-starters`.
      GitHub reports no configured checks. Initial GitHub review found that a
      source-less legacy hazard manifest entry could evade catalog-ID exclusion;
      after a genuine Red added a defensive post-selection asset-ID overlap
      check, local re-review found that exclusion also had to occur before
      ranking so an eligible runner-up was not discarded. A second genuine Red
      proved the configured catalog entry was absent from resolver input. Green
      now maps configured visual asset IDs through the server-owned compatible
      hazard catalog before ranking and retains the post-selection overlap guard.
      The focused real-Supabase suite passes 11/11, final local re-review returns
      no findings, the complete 1,511-test gate and 2/2 browser journeys pass.
      Review of follow-up commit `331e038` then found that growing a legacy
      one-member adult pool without explicit tuning could raise effective
      concurrency from one to the normal preset's two. A genuine Red,
      `preserves effective concurrency when an adult legacy pool grows`, failed
      because the resulting two-member pool had no `maxConcurrent` override.
      Green captures effective concurrency using the runtime's canonical
      difficulty baseline before pool growth and materializes the prior value
      only when growth would otherwise raise it. Focused Green passes 12/12;
      local re-review returns no findings; lint, typecheck, and diff-check pass;
      the complete suite passes 1,512/1,512 across 88 files; and both targeted
      Chromium journeys pass 2/2. Review of follow-up commit `a59ed99` found two
      further structural cases: a provider-proposed label could exactly duplicate
      a configured type and make later named edits ambiguous, and source/donor
      entity lookup assumed the start scene even though valid references are
      document-global. Three genuine Reds proved resolver invocation for the
      duplicate and generic failures for both growing and full pools whose
      entities live in a non-start scene. Green performs only exact normalized
      label identity checking after provider classification, before resolution;
      it does not add phrase routing. Entity lookup now follows each pool member
      to its owning scene, mutations remain in that scene, and new IDs are unique
      across all scenes. Focused Green passes 15/15, local re-review returns no
      findings, lint, typecheck, and diff-check pass, the complete suite passes
      1,515/1,515 across 88 files, and both targeted Chromium journeys pass 2/2.
      Review of follow-up commit `263cda9` found that the exact guard still
      differed from the canonical punctuation/plural identity already used by
      later named routing, and that full-pool size validation used the source
      scene even when the donor lived elsewhere. A genuine identity Red proved
      `Burnt Toasts!` could bypass a configured `Burnt Toast`; the geometry Red
      was re-planned after its first fixture was itself invalid, then used a
      valid 46-by-46 donor scene that fits its current 44px member but not the
      proposed 48px asset. Green extracts the existing routing identity into one
      dependency-neutral shared helper consumed by both paths and validates
      growth against the source scene but reassignment against the donor scene.
      No new phrase cases were added. Focused service/provider Green passes
      372/372, local re-review returns no findings, lint, typecheck, and
      diff-check pass, the complete suite passes 1,516/1,516 across 88 files,
      and both targeted Chromium journeys pass 2/2. Review of follow-up commit
      `c76bf64` found that copying a selected catalog asset could overwrite a
      conflicting, unrelated legacy or project manifest entry with the same
      asset ID. A genuine real-Supabase Red proved the rewrite on a decoration
      asset and persisted a changed head. Green derives the same trusted catalog
      manifest used by the eventual copy, admits only absent or exactly matching
      entries, catches invalid catalog IDs, and otherwise fails before candidate
      construction or persistence. Focused Green passes 17/17, local re-review
      returns no findings, lint, typecheck, and diff-check pass, the complete
      suite passes 1,517/1,517 across 88 files, and both targeted Chromium
      journeys pass 2/2. PR #285 completed its latest-head GitHub review with
      zero unresolved threads and a `+1` from
      `chatgpt-codex-connector[bot]`, then squash-merged into
      `feat/ai-first-semantic-starters` as `900805e`.
- [x] H14: Integrate, balance, document, review, and publish the
      Phase 1.5 manual test runbook. Slice plan recorded before test changes on
      `test/arcade-hazard-variety-integration` from integration commit
      `900805e`. Behavior: the integrated hazard-variety runtime remains fair
      and independently editable across all five difficulty levels. TDD zone:
      Zone 1 pure runtime behavior, with Zone 3 authenticated browser acceptance
      after the runtime matrix is green. Primary test level: E2E integration.
      Initial inventory found the proposed runtime-first test would duplicate
      existing focused coverage for all five caps, warning separation, fair
      entry, bounded speed, collision protection, backlog consumption, and
      profile lifecycle. The first genuine missing path is therefore
      `tests/e2e/pixi-preview.spec.ts`, `runs three distinct hazard types across
a five-member pool through warning collision and retry`. It fails now
      because the existing pooled browser fixture has five members but only one
      hazard type and observes only the Normal two-hazard cap. Out of scope:
      new game families, new motion profiles, arbitrary natural-language or
      regex routing, changed
      safety or age-policy boundaries, and Phase 2 S6. Files likely to change:
      `lib/game-engine/runtime.test.ts`, `tests/e2e/pixi-preview.spec.ts`,
      `tests/e2e/pixi-chatty-structured-edit.spec.ts`,
      `docs/product/working-features.md`, the Phase 1 and Phase 2 ExecPlans,
      `docs/Planning/README.md`, the Phase 1.5 manual-test runbook, and this
      ExecPlan. H14 fetched `origin/main` at `bc9a5a8`; that commit is already
      an ancestor of the H14 head, so no reconciliation merge is required. The
      first Playwright attempt was discarded as Red evidence because a
      cross-worktree `node_modules` junction caused Turbopack to stop before
      application code. After a physical `npm ci`, the unchanged test produced
      the genuine Red: expected three hazard types, received the fixture's one
      Burnt Toast type. Green assigns the five existing members across three
      types with distinct base speeds and variations, runs the catch/avoid
      fixture at the Very Hard five-hazard cap, and retains warning, collision,
      game-over, and retry assertions; the focused Chromium journey passes 1/1.
      The H14 balance matrix now runs all five difficulty presets in the 640 by
      480 world and checks the one/one/two/three/five caps together with minimum
      warning time, top-only fully offscreen starts, non-overlapping warnings,
      and the 500 px/s vector bound; all five rows pass. A separate normalized
      three-type/five-member dodge/collect fixture covers top, left, and right
      entry plus straight, diagonal, weave, and horizontal sweep capabilities,
      reaches multiple active hazards, scores a collectible, and completes its
      timer; its focused Chromium journey passes 1/1. Initial local review found
      that the fixture's three labels still shared one visible sprite, that the
      runbook's five-level comparison reused a game with an explicit concurrency
      override, and that its young-player named commands targeted absent labels.
      The revised fixtures map the three labels to three distinct bundled assets
      and names, verify their palettes in the running canvas, and observe
      multi-axis movement across frames while retaining the configured closed
      profile set. The five-level procedure now starts from an untuned fresh
      game, and the protected procedure targets its configured Rocks label. The
      full focused preview file passes 4/4 after those corrections. The authenticated age-6
      journey now attempts every H7-H13 Chatty family using only the existing
      canonical fake fixtures and proves the protected difficulty, concurrency,
      straight-only motion, speed/frequency overrides, player speed, and
      geometry remain authoritative after the allowed server-owned type
      addition; it passes 1/1. The manual runbook contains fourteen creation
      and customization prompts, five-level comparisons, expected semantic and
      visual results, protected-young checks, and exact mismatch diagnostics.
      Final local verification passes 1,517/1,517 Vitest tests across 88 files,
      lint, typecheck, Prettier, and diff-check. All New Game browser coverage
      passes 16/16, all Pixi Chatty browser coverage passes 20/20, and the final
      Pixi Preview coverage passes 4/4. One repeat full-suite attempt received a
      transient local-Supabase upstream-response failure in the unchanged
      restore-document test; its immediate focused rerun passed 7/7 and the next
      complete rerun passed 1,517/1,517. Final local re-review reports no
      findings. PR #286 targets `feat/ai-first-semantic-starters`. Its initial
      GitHub review found that the five-level matrix did not yet repeat every
      locked lifecycle invariant and that the runbook preamble incorrectly
      grouped prompt 12 with the tuned bakery edits. The matrix now exercises
      player-bound reaction-margin deferral, eventual exit, one-life overlap
      protection, and no-backlog-burst behavior for every preset in addition to
      its existing warning, entry, speed, overlap, and cap assertions; the
      focused runtime file passes 106/106. The runbook now identifies prompt 12
      as a separate one-type creation flow. Local follow-up review reports no
      findings. Latest-head GitHub review then required exact 750 ms boundary
      proof and removal of static-scene colors from the live hazard-palette
      assertion. Every preset now rejects 749 ms and accepts 751 ms of reaction
      room after the first rendered movement step. The browser fixture captures
      a same-scale full-screen baseline with pooled visuals transparent, then
      proves changed pixels from red-, green-, and blue-tinted versions of the
      three distinct trusted assets; the tint channels cannot satisfy one
      another. Both projects reach the same five-active/600 ms full-screen state
      before capture. The test also requires successful requests for each exact
      asset URL and a connected tint component whose normalized mask has source
      alpha-silhouette IoU above 0.75. The highest wrong-source comparison is
      0.644, and a white fallback texture cannot pass. Focused runtime coverage
      remains 106/106, the focused browser journey passes 1/1, the complete
      preview file passes 4/4, and final local follow-up review reports no
      findings. GitHub re-review of commit `6438390` completed with zero
      unresolved threads and a `+1` from `chatgpt-codex-connector[bot]`. PR
      #286 then squash-merged into `feat/ai-first-semantic-starters` as
      `2aab5cb`. The latest `origin/main` commit `bc9a5a8` remains an ancestor
      of that integration head, so no reconciliation commit was required. PR
      #255's first full Phase 1.5 latest-head review found one environment-
      inventory omission: the existing E2E-only semantic-completeness switch
      was used by the provider and Playwright but absent from `.env.example`
      and `docs/development/env.md`. Follow-up branch
      `docs/semantic-completeness-env` owns only that documentation correction;
      runtime and fake-provider behavior are unchanged. The required local
      `code-reviewer` returned no findings. Lint and typecheck pass. An initial
      full-test attempt lacked `.env.local` and stopped 22 Supabase-backed
      suites before collection; after the ignored local env was installed,
      1,511/1,517 tests passed and six unchanged image-generation tests exposed
      the local Playwright fake-image switch. With that E2E-only switch set to
      non-enabling `0` for the process, its focused suite passes 7/7 and the
      complete suite passes 1,517/1,517 across 88 files. PR #288 completed
      latest-head review with zero unresolved threads and a `+1`, then
      squash-merged the inventory correction into the integration branch as
      `d678344`. PR #255's exact-head review of `d678344` reported no issues.
      The PR remains draft, open, and unmerged for Tony's manual gate.
      Documentation PR #289 is the final repository checkpoint. Because
      merging that checkpoint creates a new integration head, H14 remains
      unchecked until PR #255 completes review on the post-merge head. Record
      that terminal reviewer signal on PR #255 without another repository push.
      PR #290 then addressed the terminal review's bounded completeness-response
      finding, merged as `dd0a6ba`, and PR #255 reported no major issues on that
      exact frozen head with every review thread resolved.
- [x] (2026-07-29) Manual gate: Tony explicitly accepted Phase 1.5 hazard
      variety and authorized autonomous Phase 2 S6-S9 implementation.

## Parallelization Plan

Run H0, H1, H2, H3A-H3C, H4A-H4G, H5A-H5D, and H7-H14 serially. H6 is retired
and authorizes no work. Although some
tests live in different files, the
slices share `lib/game-engine/types.ts`, `lib/game-engine/document.ts`,
`lib/game-engine/runtime.ts`, `lib/starter-prompts/`, and Chatty's operation
contracts. Parallel edits would create competing authorities for motion,
difficulty, and semantic hazard identity.

Every slice starts from the latest
`origin/feat/ai-first-semantic-starters`, uses its own branch and worktree, and
opens one PR back to `feat/ai-first-semantic-starters`. Use Conventional
Commits, capture a genuine red before production code, invoke the local
`code-reviewer` before every non-documentation commit, complete GitHub checks
and review for the latest push, and squash-merge only into the integration
branch. Never merge the integration branch into `main` without Tony's explicit
approval.

- H0, Playwright port isolation. Status: serial. Depends on both entry gates
  and the external PR #261 activation condition.
  Branch: `chore/playwright-configurable-port`. Owns only
  `playwright.config.ts`, its focused configuration test, and any package script
  strictly required to expose the same validated port to the dev command. It
  does not change product behavior and therefore does not update working
  features. Locks Playwright configuration while active.
- H1, bounded motion and entry. Status: serial. Depends on H0.
  Branch: `feat/arcade-hazard-motion`. Owns the motion and warning portions of
  `lib/game-engine/types.ts`, `document.ts`, `runtime.ts`, `render.ts`, and
  their colocated tests, including final composed vector-magnitude enforcement.
  Avoids semantic intent, asset resolution, Chatty, starter generation, package
  files, database files, and product docs other than the required
  working-features entry. Locks the game-document and runtime contracts.
  Classify the visible path as Zone 3. Run focused
  document/runtime/render tests, a Playwright preview journey with
  `PLAYWRIGHT_PORT=3013`, and the full test, lint, and typecheck gates. Update
  `docs/product/working-features.md` for the post-merge behavior.
- H2, contact protection. Status: serial. Depends on H1. Branch:
  `feat/arcade-hazard-hit-protection`. Owns spawned avoid-contact runtime state,
  collision application, retry/terminal reset behavior, and focused runtime
  tests. Avoids scheduler, pool, semantic, Chatty, asset, package, database, and
  unrelated product-document changes. Locks arcade contact semantics. No dev
  server is required. Run focused runtime tests plus the full gates and update
  working features for the post-merge behavior.
- H3A, multi-type pool representation. Status: serial. Depends on H2.
  Branch: `feat/arcade-hazard-pools`. Owns the hazard-group and pool-member
  types and normalization portions of the game-engine files plus starter
  document construction in `lib/starter-prompts/starterGeneration.ts` and
  focused tests. Avoids runtime scheduling, speed assignment, semantic provider,
  and Chatty files. Locks the hazard-pool document contract and starter
  generation. No dev server is required. Run focused document/generation tests
  and the full gates, then update working features for the post-merge behavior.
- H3B, global pooled concurrency. Status: serial. Depends on H3A. Branch:
  `feat/arcade-hazard-concurrency`. Owns only active/warning-reserved global cap
  enforcement, inactive-member selection, staggering, no-backlog behavior, and
  focused runtime tests. Avoids changing the pool schema, per-activation speed,
  semantic, and Chatty files. Locks pooled runtime scheduling. Classify the
  visible pooled path as Zone 3 and run a focused
  Playwright game-preview journey in addition to runtime tests and full gates,
  then update working features.
- H3C, deterministic speed variation. Status: serial. Depends on H3B. Branch:
  `feat/arcade-hazard-speed-variation`. Owns only seeded activation-speed
  selection, reuse of H1's final vector-magnitude enforcement, and its runtime
  state/tests. Avoids pool allocation, concurrency, semantic, and Chatty
  changes. Locks per-activation hazard speed semantics. No dev server is
  required. Run focused runtime tests and full gates, then update working
  features.
- H4A, five-level difficulty. Status: serial. Depends on
  H3C. Branch: `feat/arcade-five-level-difficulty`. Owns only difficulty
  representation in `lib/game-engine/types.ts`, `document.ts`,
  `operations.ts`, `domainOperations.ts`, and tests, plus only the exact/relative
  difficulty domain operations needed for its behavior. Avoids
  concurrency/frequency/speed/motion operations, natural-language mappings,
  semantic interpretation, and asset resolution. Locks the difficulty document
  contract. No dev server is required. Run focused
  operation/document tests and full gates, then update working features.
- H4B, concurrency operations. Status: serial. Depends on H4A. Branch:
  `feat/arcade-hazard-concurrency-operations`. Owns only exact/relative
  concurrency representation and operation/domain types, application, replies,
  scheduler consumption in `lib/game-engine/runtime.ts`, and focused tests. Avoids other
  tuning axes and natural-language mapping. No dev server is required. Run
  focused operation/document/runtime tests and full gates, then update working
  features.
- H4C, frequency operations. Status: serial. Depends on H4B. Branch:
  `feat/arcade-hazard-frequency-operations`. Owns only exact/relative frequency
  representation and operation/domain types, one-decimal arithmetic,
  application, replies, scheduler interval consumption in
  `lib/game-engine/runtime.ts`, and focused
  tests. Avoids other axes and natural-language mapping. No dev server is
  required. Run focused operation/document/runtime tests and full gates, then
  update working features.
- H4D, speed operations. Status: serial. Depends on H4C. Branch:
  `feat/arcade-hazard-speed-operations`. Owns only global and validated
  named-type speed representation and operation/domain types, one-decimal
  arithmetic, application, replies, and focused tests. Avoids other axes and
  natural-language mapping.
  No dev server is required. Run focused operation/runtime tests and full gates,
  then update working features.
- H4E, movement operations. Status: serial. Depends on H4D. Branch:
  `feat/arcade-hazard-motion-operations`. Owns only global variety and validated
  named-type motion representation and profile operation/domain types,
  application, replies, runtime profile selection/motion consumption, and
  focused tests. It may update
  bounded Chatty schemas only for compile-time
  exhaustiveness; H7-H13 own natural-language mapping. No dev server is
  required. Run focused operation/document/runtime tests and full gates, then
  update working features.
- H4F, atomic expected-version persistence. Status: serial. Depends on H4E.
  Branch: `feat/game-document-expected-version-save`. Owns the narrow
  compare-and-swap migration under `supabase/migrations/**`, the expected-version
  save contract in `lib/game-engine/saveDocument.ts`, focused real-Supabase
  integration tests, every production save caller and its expected-version state,
  and any database-type regeneration caused only by that migration. Callers
  include direct game saves, Pixi Chatty saves, key-door repair, image-preview
  acceptance, version restore, and starter creation. Locks migrations, generated
  database types, the low-level document save contract, and all save-call state
  while active. It does not change age policy or product-visible game behavior.
  Run focused Zone 2 integration tests, caller regressions, and full gates. This
  persistence-only slice does not update working features.
- H4G, authoritative age-fit document guard. Status: serial. Depends on H4F.
  Branch: `feat/young-document-save-guard`. Owns the authenticated server-side
  age-band lookup, exhaustive operation-policy boundary for existing and future
  hazard edits, and centralized age-policy enforcement below every authenticated
  document save path, including direct saves, image-preview acceptance, and
  historical-version restores. It owns its
  use of H4F's expected-version save boundary but does not modify its migration.
  It does not add new language mappings. Run focused action, real-Supabase
  auth/age, component, and Playwright regressions plus full gates, then update
  working features.
- H5A, transactional starter creation. Status: serial. Depends on H4G. Branch:
  `feat/transactional-starter-creation`. Owns its transactional creation RPC
  migration under `supabase/migrations/**`, the starter persistence helper,
  focused real-Supabase tests, and database-type regeneration caused only by
  that migration. Locks starter persistence, migrations, and generated database
  types while active. It does not change semantic schemas or product-visible
  behavior and therefore does not update working features.
- H5B, semantic arcade family routing. Status: serial. Depends on H5A. Branch:
  `feat/semantic-arcade-family-routing`. Owns only the single-hazard semantic
  family discriminant, positive-object roles, family-preserving action/token
  routing, focused tests, and its default catch/avoid Playwright journey. It
  avoids hazard arrays, completeness verification, requested tuning, and
  migrations. Locks the semantic family contract. Update working features.
- H5C, default semantic multi-hazard creation. Status: serial. Depends on H5B.
  Branch: `feat/semantic-multi-hazard-planning`. Owns bounded hazard arrays,
  normalization, completeness verification, multi-hazard asset resolution,
  default document generation, focused semantic/action tests, and its default
  multi-hazard Playwright journey. It reuses H5A persistence and H5B family
  routing without modifying either contract and carries no requested tuning.
  Locks multi-hazard planning and resolution. Update working features.
- H5D, requested age-safe starter tuning. Status: serial. Depends on H5C.
  Branch: `feat/semantic-multi-hazard-creation`. Owns starter-wide and per-type
  tuning interpretation, age-fit precedence, tuned document generation,
  signed-token extension, focused tests, and a tuned Playwright journey. Locks
  the tuning and age-fit extensions to H5C's live route. Run focused semantic,
  generation, action, and token tests, the tuned browser path, and all full
  gates; then update working features. H5D must not merge if the journey fails.
- H6 is retired. Its former combined customization scope was split into H7-H13;
  there is no H6 branch, PR, or implementation gate.
- H7, Chatty difficulty. Status: serial. Depends on H5D. Branch:
  `feat/chatty-hazard-difficulty`. Owns only exact/relative difficulty provider
  mapping, fake mapping, conversion, logging metadata, focused tests, and the
  corresponding Playwright journey. It extends H4G's exhaustive operation
  classification but does not recreate the boundary. Update working features.
- H8, Chatty density. Status: serial. Depends on H7. Branch:
  `feat/chatty-hazard-density`. Owns only simultaneous-concurrency language,
  fake/provider mapping, conversion, boundary replies, logging metadata,
  focused tests, and its Playwright journey. Update working features.
- H9, Chatty frequency. Status: serial. Depends on H8. Branch:
  `feat/chatty-hazard-frequency`. Owns only spawn-frequency language,
  fake/provider mapping, conversion, boundary replies, logging metadata,
  focused tests, and its Playwright journey. Update working features.
- H10, Chatty speed. Status: serial. Depends on H9. Branch:
  `feat/chatty-hazard-speed`. Owns global and unambiguous named-type speed
  language, fake/provider mapping, conversion, boundary replies, logging
  metadata, focused tests, and its Playwright journey. Update working features.
- H11, Chatty motion. Status: serial. Depends on H10. Branch:
  `feat/chatty-hazard-motion`. Owns global variety and unambiguous named-type
  profile language, fake/provider mapping, conversion, boundary replies,
  logging metadata, focused tests, and its Playwright journey. Update working
  features.
- H12, Chatty same-type abundance. Status: serial. Depends on H11. Branch:
  `feat/chatty-hazard-abundance`. Owns only named existing-type weight changes
  and the documented conditional concurrency step, plus fake/provider mapping,
  replies, logging metadata, focused tests, and its Playwright journey. Update
  working features.
- H13, Chatty distinct-type addition. Status: serial. Depends on H12. Branch:
  `feat/chatty-hazard-type-addition`. Owns the external semantic resolver call,
  consent recheck, manifest/pool/document transaction, fourth-type guidance,
  safety and logging metadata, a real local-Supabase atomicity integration test,
  focused action/component tests, and its Playwright journey. Update working
  features. It must not alter motion math or semantic starter contracts.
- H14, integration and manual gate. Status: serial. Depends on H13. Branch:
  `feat/arcade-hazard-variety-integration`. Owns combined E2E fixtures,
  safe synchronization of latest `origin/main`, balancing corrections proven by
  tests, both AI-first ExecPlans,
  `docs/Planning/README.md`, the new manual runbook, and
  final reconciliation of `docs/product/working-features.md`. It may change
  shared implementation files only for integration defects reproduced by a
  failing test. Locks all shared initiative files. Use port 3013. Run the full
  tests, lint, typecheck, all New Game and Pixi Chatty Playwright coverage, and
  a production build if required by the repository workflow.

At the start of H14, fetch `origin/main` and incorporate it into the H14 worktree
using the repository's safe non-destructive workflow: rebase only when the
published H14 branch can be updated without rewriting history; otherwise merge
`origin/main`. Never force-push. Resolve any conflicts in H14, then run H14's
complete local verification and required pre-commit `code-reviewer` against the
reconciled diff before committing or pushing it. Squash-merge the reviewed H14
PR into the integration branch. Then update PR #255, complete required checks
and the latest-head GitHub reviewer cycle, resolve every actionable finding,
and leave the PR draft/open/unmerged for Tony's manual test and explicit
approval.

## Surprises & Discoveries

- Observation: H10's latest-head review loop demonstrated that deterministic
  validation becomes non-scalable when it also tries to enumerate open-ended
  English vocabulary.
  Evidence: production-path correctness fixes were followed by lexical-only
  suggestions for additional prohibition words and comparative adverbs. Those
  suggestions were triaged after the validator's structural safety and
  operation-consistency responsibilities were verified.

- Observation: The document validator already accepts `spawner.maxActive` from
  1 through 30, but a generated catch/avoid game contains only one reusable
  hazard entity with `maxActive: 1`.
  Evidence: `makeArcadeAvoidObject` in
  `lib/starter-prompts/starterGeneration.ts` creates one `falling-rock`, while
  `normalizeSpawner` in `lib/game-engine/document.ts` validates the broader
  numeric range.
- Observation: The runtime counts active or warning-reserved objects by arcade
  role across the whole scene, even though the limit is stored on each
  spawner.
  Evidence: `countReservedSpawnedObjects` and `updateArcadeSpawners` in
  `lib/game-engine/runtime.ts`; the existing test `reserves an avoid spawn slot
while synchronized warnings are active` proves two avoid spawners currently
  share a one-object cap.
- Observation: Falling speed is currently a document-fixed positive Y value,
  and runtime state has no per-spawn velocity or motion phase.
  Evidence: `updateFallingMotion` reads
  `entity.components.fallingMotion.speedY` every frame. Supporting instance
  variation therefore requires bounded runtime motion state, not only more
  entity copies.
- Observation: Current difficulty changes only speed and spawn-rate
  multipliers. Increasing spawn rate cannot create another active object when
  only one pooled entity exists.
  Evidence: `ARCADE_DIFFICULTY_PRESETS` in
  `lib/game-engine/operations.ts` and the one-entity starter construction.
- Observation: PR #261 review found that H3 originally referred to a difficulty
  concurrency baseline that H4A had not introduced yet.
  Evidence: the current three-level difficulty contract has only speed and
  spawn-rate multipliers. H3B now owns an interim easy 1, normal 2, hard 3
  mapping that H4A replaces with the accepted five-level mapping.
- Observation: `playwright.config.ts` hard-codes port 3000, so merely naming
  port 3013 in this plan does not isolate a worktree browser run.
  Evidence: PR #261 review traced both `baseURL` and `webServer.url` to 3000.
  H0 now owns a tested environment-driven port configuration before any browser slice.
- Observation: The configured local `.env.local` enables fake image generation
  for manual/browser runs, which bypasses transport mocks in six unrelated
  image-generation unit tests when the full Vitest suite loads that file.
  Evidence: the first environment-backed H0 full run produced 934 passes and
  six failures only in `generateImagePreview.test.ts`; scoping
  `FMS_FAKE_IMAGE_GENERATION=0` to the test process produced 940 passes.
- Observation: H1 changes visible warning and entry behavior, so focused
  runtime/render proof alone cannot validate browser wiring.
  Evidence: PR #261 latest-head review made H1 a Zone 3 path with a focused
  top/left/right preview journey on the H0-provided isolated port.
- Observation: `stepRuntime` intentionally caps a single call at 100 ms, so a
  300 ms warning cannot be advanced by one synthetic 300 ms test step.
  Evidence: H1's first focused green attempt left warnings at 100 ms; the
  corrected runtime tests advance the real clock in at most 100 ms increments,
  matching the live render loop.
- Observation: Warning reservation checks must compare only other spawner
  reservations, not every active scene entity.
  Evidence: H1's starter-based render regression initially deferred a valid
  warning because static active entities were treated as entry reservations;
  limiting the separation check to runtime spawner state restored the intended
  hazard-only contract.
- Observation: Bounding only a weave's inward vector does not bound its fully
  composed instantaneous speed because sinusoidal displacement adds lateral
  velocity.
  Evidence: H1 local review calculated a possible 905 px/s lateral component
  at the individual amplitude/frequency maxima. The document now rejects
  incompatible oscillation pairs, runtime reserves vector magnitude for the
  oscillation, and a focused regression proves the peak remains at most 500
  px/s.
- Observation: End-position intersection alone can miss a hazard that crosses
  a very small world within one capped runtime step.
  Evidence: H1 local review supplied the crossing case; focused coverage now
  proves swept bounds register entry and immediately deactivate the fully
  exited object instead of stranding it active offscreen.
- Observation: Entry/profile compatibility must be validated in both
  directions, and a warning reservation can become crowded before it expires.
  Evidence: H1's second local review found that a mixed profile list retained
  an unusable member and that only player fairness was rechecked at activation.
  Focused regressions now require every profile to support a configured edge
  and cancel activation when another hazard moves into the reserved gap.
- Observation: One final full-suite attempt received a transient upstream
  response while a pre-existing image-preview test inserted a local-Supabase
  account.
  Evidence: The isolated test passed immediately afterward, and the complete
  rerun passed all 962 tests without an H1 change.
- Observation: A later H1 follow-up full-suite attempt received the same class
  of transient local-Supabase upstream response while creating test accounts
  in `saveDocument.test.ts` and, on a subsequent cycle,
  `deleteProject.test.ts`.
  Evidence: Each exact failing test passed immediately in isolation, and the
  unchanged complete reruns passed all 972 and then all 975 tests.
- Observation: Transform rectangles are not always the collision geometry, and
  the warning presentation asset is optional in otherwise valid documents.
  Evidence: PR #263 review found that collider sizes/offsets could invalidate
  transform-based entry safety and that assetless avoid spawners skipped the
  delay. H1 now aligns and projects `getEntityBounds` collider geometry, keeps
  the 300 ms reservation independently of presentation, and renders a bounded
  built-in warning when no asset is configured.
- Observation: Collider-only entry alignment is also insufficient when an
  offset collider extends away from its visual, and spacing must measure both
  hazards' collider bounds.
  Evidence: Follow-up local review demonstrated negative-offset top/side
  visuals entering early and an oversized neighboring collider passing the
  transform-sized gap. Placement/world crossing now uses the union of visual
  and collider extents, while collision fairness and separation use actual
  collider bounds on both sides.
- Observation: Warning separation needs the stored edge prediction for both
  centers, not an offscreen collider center for one side.
  Evidence: A focused 42 px same-edge case passed a 44 px required gap because
  half-height displacement inflated the diagonal distance. H1 now uses each
  warning's predicted edge point for center distance and collider bounds only
  for required dimensions.
- Observation: A warning's stored edge prediction can lie outside the scene
  even though its visible marker is clamped inside by the renderer.
  Evidence: PR #263 latest-head review supplied an offset-collider case where
  two raw centers passed the gap while their rendered markers overlapped at the
  edge. H1 now applies the renderer-equivalent clamp before comparing warning
  reservations, with a focused two-spawner regression.
- Observation: Hazard entry planning must remain isolated from catch spawners,
  both when activating an object and when checking warning reservations.
  Evidence: PR #263 review found catch objects no longer honored authored
  `resetY`/`bottomY` paths and could delay nearby hazards. H1 now keeps catch
  activation on its original falling path and excludes catch spawners from
  avoid-only warning gaps, with focused regressions for both boundaries.
- Observation: Alternating diagonal signs are unsafe for a lane near a cross-
  axis edge because the outward sign can carry a narrow/tall object away before
  it becomes visible.
  Evidence: PR #263 review supplied the edge-adjacent case. H1 now selects the
  diagonal cross-axis sign toward the world midpoint, and a focused regression
  proves a left-edge top entry has positive horizontal progress.
- Observation: Oscillation phase needs the same lane-aware inward bias as
  diagonal direction.
  Evidence: PR #263 review demonstrated that phase zero sends a right-edge
  weave or bottom-edge horizontal sweep fully outward in its first step. H1 now
  selects phase zero or pi toward the world midpoint, with focused regressions
  for both profiles.
- Observation: Euclidean warning-center distance does not guarantee rectangular
  entry bounds are separated when hazards approach a shared corner from
  different edges.
  Evidence: PR #263 review supplied two 100-by-100 bounds whose centers pass the
  former radius check while the rectangles overlap on both axes. H1 now
  compares the actual warning/entry AABBs with 16 pixels of required padding.
- Observation: Fairness measured from the fully outside activation position
  loses up to one capped runtime step before the first moved frame is rendered.
  Evidence: PR #263 review traced the shared 100 ms step cap and supplied the
  near-threshold case. H1 now reserves that maximum step in addition to the
  750 ms reaction margin, with a focused 800 ms path regression.
- Observation: Endpoint-only trigger checks can miss a narrow hazard moving up
  to 50 pixels during one legal 100 ms runtime step.
  Evidence: PR #263 review supplied a 500 px/s side-entry tunneling case. H1 now
  carries each moved avoid hazard's collider sweep into trigger processing, and
  a focused 10-pixel collider regression proves the life loss is applied.
- Observation: A straight chord between oscillating-motion endpoints does not
  cover the actual sine arc, and movement sweeps outlive projectile resolution
  unless interception explicitly invalidates them.
  Evidence: Local review supplied both cases. Four bounded curve segments with
  conservative chord-error padding cover weave and horizontal-sweep motion,
  while projectile resolution removes intercepted target sweeps before trigger
  processing. Three focused regressions preserve both behaviors.
- Observation: Treating every fully-outside boundary as terminal conflicts with
  supported oscillation because a hazard may temporarily leave and re-enter on
  its cross axis before reaching the authored exit edge.
  Evidence: PR #263 review supplied a top-entry lane-zero weave that exits left
  around 500 ms. Deactivation now checks only the active motion's selected
  bottom, left, or right exit; a focused regression preserves that journey.
- Observation: Decrementing hit protection for an entire runtime frame before
  evaluating movement can accept a swept collision that occurred during the
  protected portion of a frame that straddles expiry.
  Evidence: H2 local review supplied a 50 ms remaining / 100 ms step case, then
  rejected recursive full-step splitting because it replayed warning, spawner,
  input, and animation work. Swept hazards now report earliest time of impact
  inside the unchanged single step; focused coverage proves an early sweep is
  ignored and exact-boundary contact resumes.
- Observation: H1's conservative chord-error padding prevents missed curved
  collisions but is a lower bound on time of impact, so it cannot decide which
  side of a protection-expiry boundary contains the real contact.
  Evidence: H2 final review supplied the ambiguity. Oscillating paths now split
  mathematically at derivative critical points and solve their monotonic AABB
  entry intervals; focused weave and horizontal-sweep contacts just after expiry
  are accepted without weakening H1's collision coverage.
- Observation: A protection window must begin at physical impact, not the frame
  endpoint, and the hazard accepted for that impact must be selected by TOI
  rather than document entity order.
  Evidence: PR #264 review supplied both cases. New protection subtracts the
  post-impact portion of the current frame, while a contact prepass selects the
  earliest eligible spawned hazard before applying entity effects. Focused 10 ms
  impact and reversed scene/physical order regressions preserve both rules.
- Observation: First time of impact is insufficient when a hazard enters during
  protection and remains overlapping after the exact expiry boundary.
  Evidence: Latest-head PR #264 review supplied a 50 ms protection / 100 ms
  sweep case. Linear and exact curved sweeps now expose their overlap intervals
  and select the earliest eligible instant at or after expiry, while a focused
  preservation case proves protection that outlasts the whole step still blocks
  contact.
- Observation: Once one hazard type has several static visual members, role-
  based label and theme operations correctly target every member, while legacy
  tests with several spawned avoids must opt into the authoritative pool rather
  than relying on the single-spawner adapter.
  Evidence: H3A's first full suite exposed two domain-operation expectations and
  eleven runtime fixtures. Updating only those expectations/fixtures produced
  green 77-test domain and 78-test runtime suites without changing scheduling.
- Observation: Chatty difficulty, density, frequency, speed, motion, abundance,
  and type addition have independent failure and safety paths.
  Evidence: PR #261 review found that the former combined H6 could not satisfy
  the repository's one-behavior slice rule. They are now H7-H13, after the
  one-time Playwright configuration change was isolated as H0.
- Observation: The plan is serialized, so its user-visible slices cannot use
  the parallel-plan exception to defer working-features documentation.
  Evidence: PR #261 review applied the `AGENTS.md` last-step rule. Every slice
  now owns its post-merge working-features update.
- Observation: A mocked action test cannot prove H13 leaves persisted document
  and manifest state unchanged after a mid-operation failure.
  Evidence: PR #261 latest-head review classified the guarantee as Zone 2. H13
  now starts with a real local-Supabase integration test and mocks only external
  provider/resolver I/O.
- Observation: Relative tuning is not testable until its arithmetic and bound
  behavior are exact, and increasing weight alone is invisible in a one-type
  game.
  Evidence: PR #261 latest-head review required additive 0.1 multiplier steps,
  integer weight steps, and a bounded one-type concurrency step.
- Observation: A new hazard type is not visually distinct if resolution reuses
  an asset already assigned to an existing type.
  Evidence: PR #261 latest-head review required existing hazard asset IDs to be
  excluded before ranking a Chatty type addition.
- Observation: A maximum output-array length cannot distinguish an honest
  three-type request from a four-type request silently truncated by a provider.
  Evidence: PR #261 latest-head review required an explicit requested count and
  closed `too_many_hazard_types` disposition.
- Observation: Additive decimal steps cannot be exactly invertible when stored
  override values retain finer precision than the step grid.
  Evidence: PR #261 latest-head review identified 1.95 -> 2.0 -> 1.9 as a
  counterexample, so exact overrides now require one-decimal values.
- Observation: Replacing the existing easy/hard multipliers would change old
  games even when their difficulty labels remain the same.
  Evidence: PR #261 latest-head review compared the shipped 0.85/0.8 easy and
  1.25/1.25 hard pairs with the proposed values; the five-level table now keeps
  those shipped pairs exactly.
- Observation: H5D exposes a complete tuned Zone 3 starter-creation journey as soon as
  it merges, so action and interpreter tests alone are insufficient.
  Evidence: PR #261 latest-head review required a prompt-to-preview-to-confirm
  Playwright golden path in H5D rather than deferring first browser proof to H14.
- Observation: A provider can make its own requested count consistent with a
  silently truncated array, so count equality is not independent completeness
  evidence.
  Evidence: PR #261 latest-head review required a separate consent-gated
  prompt-versus-intent completeness result before preview signing.
- Observation: Per-type speed and motion hints cannot carry prompt-wide
  difficulty, concurrency, or frequency into a newly created game.
  Evidence: PR #261 latest-head review traced those promised starter controls
  to no semantic field; H5D now has one closed global tuning object.
- Observation: Pool representation, global concurrency scheduling, and
  per-activation speed variation have independent failure paths and observable
  contracts.
  Evidence: PR #261 latest-head review split the former H3 into H3A, H3B, and
  H3C, each with its own red, branch, PR, working-features update, and review.
- Observation: Five-level difficulty and the concurrency, frequency, speed,
  and motion operation families have independent failure paths and observable
  contracts.
  Evidence: PR #261 latest-head review split the former H4 into H4A through
  H4E, each with one first failing test, branch, PR, working-features update,
  and review.
- Observation: Existing young-age arcade generation overwrites difficulty after
  construction, so semantic requested tuning needs explicit age-fit precedence.
  Evidence: `applyArcadeAgeFitProfile` currently sets the 5–7 profile to easy,
  0.75 speed, and 0.8 frequency; H5D now also caps concurrency and motion for
  that age band.
- Observation: A globally valid concurrency value can still be unobservable
  when it exceeds a particular document's static hazard pool.
  Evidence: PR #261 latest-head review compared H3A's one-member legacy adapter
  with H4B's former unconditional maximum of five. H4B and H8 now stop at the
  document's effective pool-bound maximum and return no-op guidance there.
- Observation: Applying age-fit only during starter creation does not make it
  authoritative during later Chatty edits.
  Evidence: PR #261 latest-head review traced `sendPixiChattyMessage` to active
  child and consent lookup without an age-band edit policy. H4G now owns that
  server-side policy boundary, and every affected later command has a 5–7
  regression.
- Observation: Guarding only Chatty operation application still leaves direct
  saves, image-preview acceptance, and historical-version restore able to
  persist noncompliant young-age tuning.
  Evidence: PR #261 latest-head review traced those paths to document
  persistence outside `sendPixiChattyMessage`. H4G now centralizes final
  authenticated age-policy enforcement below every user-triggered document save
  and proves direct, image, and restore behavior against real persisted state.
- Observation: Delaying that boundary until H7 exposes young H5C/H5D games to
  existing difficulty and spawn-rate edits, and `straight-only` is unsafe when
  a type can omit `straight`.
  Evidence: PR #261 latest-head review moved the guard to prerequisite H4G and
  made `straight` mandatory in H3A's validated type contract.
- Observation: Persisted tuning has no observable value until runtime consumes
  it, and multi-hazard planning can be proven before starter tuning is exposed.
  Evidence: PR #261 latest-head review assigned scheduler/motion consumption to
  H4B-H4E and split the former H5 into H5A persistence, H5B family routing, H5C
  default multi-hazard creation, and H5D requested tuning with age-safe
  precedence.
- Observation: The current semantic union and action route only
  `dodge_collect`, so catch/avoid cannot be inferred safely from an existing
  template or positive asset.
  Evidence: PR #261 latest-head review traced the hard-coded family,
  `collectible` slot, preview objective, and template selection. H5B now defines
  and preserves a strict `catch_avoid`/`catchObject` alternative through signed
  confirmation.
- Observation: Browser success cannot prove confirmation-time consent loss or
  database atomicity.
  Evidence: PR #261 latest-head review classified H5C's consent boundary as
  Zone 4 and H5A persistence as Zone 2; both now require authenticated
  real-local-Supabase failure tests.
- Observation: The existing starter flow inserts a project before saving its
  initial document version, and compensating deletion can also fail.
  Evidence: PR #261 latest-head review showed that no test can prove atomicity
  without a single database transaction; H5A now owns a narrow creation RPC.
- Observation: Resolving assets before exact-repeat normalization wastes work
  and can falsely require two assets for one semantic hazard type.
  Evidence: PR #261 latest-head review moved canonical merge and distinct-count
  validation ahead of every hazard asset query.

## Decision Log

- Decision: Chatty validators enforce closed operation shape, target identity,
  bounds, and fail-closed structural invariants; they do not grow through
  phrase-by-phrase English vocabulary additions after the accepted slice
  grammar is covered.
  Rationale: semantic classification and extraction own language flexibility.
  Continuing H10's regex review loop would spend implementation effort on a
  brittle parallel language router and repeat the architecture this initiative
  is replacing.
  Date/Author: 2026-07-27, Tony and Codex.

- Decision: Support at most three distinct hazard types and five simultaneous
  hazard instances in Phase 1.5.
  Rationale: These limits create visible variety while bounding document size,
  semantic output, asset resolution calls, collision work, warnings, and
  manual balancing.
  Date/Author: 2026-07-25, Tony and Codex.
- Decision: Hazards may enter only from fully off-screen top, left, or right
  positions. Bottom entry is invalid.
  Rationale: The player occupies the lower playfield in current arcade
  templates; bottom entry is difficult to see and undermines fair reaction
  time.
  Date/Author: 2026-07-25, Tony and Codex.
- Decision: Phase 1.5 supports straight, diagonal, gentle weave, and horizontal
  sweep profiles. Bouncing, homing, chasing, arbitrary curves, physics-driven
  paths, teleporting, and sudden unannounced direction changes are deferred.
  Rationale: A closed profile set is expressive, testable, deterministic, and
  compatible with entry warnings.
  Date/Author: 2026-07-25, Tony and Codex.
- Decision: Use deterministic seeded choices for type, pool instance, entry,
  speed, and motion phase. Never use `Math.random` in runtime scheduling.
  Rationale: A game may feel unpredictable to a child while remaining
  reproducible for tests, retries, and debugging.
  Date/Author: 2026-07-25, Codex.
- Decision: Store five difficulty baselines separately from explicit hazard
  tuning.
  Rationale: "Make it harder" and "spawn hazards more often" express different
  intent. A later general difficulty change must not erase an explicit density,
  frequency, speed, or movement choice.
  Date/Author: 2026-07-25, Tony and Codex.
- Decision: Reuse the same safe life-loss behavior for every hazard type in
  this phase.
  Rationale: Hazard-specific damage, powers, status effects, and movement AI
  are new mechanics rather than visual/difficulty variety.
  Date/Author: 2026-07-25, Tony and Codex.
- Decision: Extend the current static `GameEntity` model with a bounded pool of
  validated hazard entities rather than creating arbitrary runtime-only
  entities.
  Rationale: Static pooled entities keep rendering, collision, asset manifest,
  signed-token, and document-validation boundaries intact. Each pool entity has
  a unique ID but may safely reference the same server-owned asset as another
  instance of its type.
  Date/Author: 2026-07-25, Codex.
- Decision: No new package is authorized. Database changes are limited to an
  H4F expected-version compare-and-swap save migration and an H5A transactional
  project-plus-initial-document-version RPC; hazard configuration remains in
  the validated game document.
  Rationale: Deterministic scheduling needs no database change, but concurrent
  edits need atomic version preconditions and starter creation cannot rely on a
  compensating delete. Both migrations are narrow guarantees for accepted
  persistence behavior.
  Date/Author: 2026-07-25, Codex.
- Decision: Validate `PLAYWRIGHT_PORT` as decimal digits in the inclusive range
  1024 through 65535, default to 3000, and derive the Playwright base URL,
  server probe URL, and Next dev command from that one integer.
  Rationale: One validated source prevents cross-worktree port drift and fails
  before starting a server when a value is fractional, nonnumeric, privileged,
  or outside the TCP port range.
  Date/Author: 2026-07-25, Codex.
- Decision: Split Chatty customization into seven serial behavior slices,
  isolate Playwright port support in one tooling slice, and move final
  integration to H14.
  Rationale: Each command family needs its own genuine red, minimal green,
  review boundary, working-features update, and recoverable PR.
  Date/Author: 2026-07-25, Codex after PR #261 review.
- Decision: Split five-level difficulty and the four independent hazard-tuning
  operation families into H4A-H4E.
  Rationale: Difficulty, concurrency, frequency, speed, and motion each have a
  distinct failure path and observable contract, so each needs its own genuine
  red, minimal green, review boundary, working-features update, and recoverable
  PR.
  Date/Author: 2026-07-25, Codex after PR #261 review.
- Decision: Concurrency operations use `min(5, pool capacity)` as their
  document-specific effective maximum and do not expand a normalized legacy
  pool.
  Rationale: A successful edit must change playable density. New Phase 1.5
  starters already contain five static members, while preserving the
  lightweight one-member legacy adapter avoids hiding pool allocation inside a
  tuning operation.
  Date/Author: 2026-07-25, Codex after PR #261 review.
- Decision: Chatty derives the active child's age band on the server and checks
  a closed age-fit edit policy before applying any hazard operation.
  Rationale: The provider, client, saved game, and requested operation cannot
  be trusted to preserve the authoritative 5–7 limits. A central exhaustive
  boundary prevents later command slices from reopening safety decisions.
  Date/Author: 2026-07-25, Codex after PR #261 review.
- Decision: Every tuning operation slice owns its runtime consumption, and
  semantic starter work is split into H5A transactional persistence, H5B family
  routing, H5C default multi-hazard creation, and H5D requested age-safe tuning.
  Rationale: Persisting an operation without play-time proof can create a false
  success. Separate persistence, family, multi-hazard, and tuning slices give
  each contract a genuine red and keep the integration branch safe at every
  merge point.
  Date/Author: 2026-07-25, Codex after PR #261 review.
- Decision: Semantic arcade intent uses explicit `dodge_collect` with
  `collectible` or `catch_avoid` with `catchObject`; H5C verifies consent and
  H5A verifies atomic persistence against real local Supabase.
  Rationale: A discriminated positive slot prevents cross-family coercion, and
  real auth/consent/database tests are required to prove no project is created
  after permission loss or a partial write failure.
  Date/Author: 2026-07-25, Codex after PR #261 review.
- Decision: H5A may add one transactional creation RPC, and H5C canonicalizes
  exact repeated hazards before count validation or asset resolution.
  Rationale: Atomicity cannot rely on compensation, and one repeated semantic
  type should consume one type slot and one resolved asset.
  Date/Author: 2026-07-25, Codex after PR #261 review.
- Decision: One avoid-object contact starts 750 ms of player hit protection.
  Only the colliding hazard deactivates; other hazards continue moving, and
  contacts during the protection window cannot remove another life.
  Rationale: The current entity-order collision loop can otherwise consume
  several lives in one frame when pooled hazards overlap.
  Date/Author: 2026-07-25, Tony and Codex.
- Decision: A scheduled hazard must provide at least 750 ms of projected travel
  time from its first visible frame to possible overlap with the player's
  current bounds, in addition to the minimum 300 ms warning. If the selected
  path cannot provide that margin, the deterministic scheduler tries another
  valid entry/path or defers the spawn without creating backlog.
  Rationale: An edge warning alone does not make a fast side-entry hazard fair
  when the player is already close to that edge.
  Date/Author: 2026-07-25, Tony and Codex.
- Decision: Preserve only a lightweight additive adapter for existing
  one-hazard documents; do not build a database migration or a general legacy
  version framework.
  Rationale: The app has no production document population, but the adapter
  keeps current templates, fixtures, and locally saved games useful at low
  complexity.
  Date/Author: 2026-07-25, Codex.

## Outcomes & Retrospective

All H0-H14 implementation and integration work through `dd0a6ba` is reviewed
and merged into `feat/ai-first-semantic-starters`; the final exact-head PR #255
review reported no major issues and every thread is resolved. The integrated automated
evidence covers three distinct hazard types, five pooled
instances, top/left/right entry, the closed straight/diagonal/weave/horizontal-
sweep profile set, and the one/one/two/three/five concurrency ladder. Every
difficulty row enforces a 300 ms warning minimum, the 750 ms player reaction
boundary (749 ms rejected and 751 ms accepted), one-life overlap protection,
eventual path exit, no backlog burst, and the 500 px/s vector-speed ceiling.
The initial difficulty, speed, frequency, and concurrency baselines required no
balancing changes. Arbitrary free-angle motion, acceleration, homing, and entry
from below remain intentionally unsupported. PR #286 merged H14's implementation
as `2aab5cb`, PR #288 merged the environment correction as `d678344`, and PR
#290 merged the bounded completeness-response correction as `dd0a6ba`. Tony
accepted the manual result on 2026-07-29 and authorized Phase 2. PR #255 remains
draft, open, and unmerged while that work continues.

## Context and Orientation

The app stores a Pixi game as a validated `GameDocument` defined in
`lib/game-engine/types.ts` and normalized in
`lib/game-engine/document.ts`. A scene contains static `GameEntity` objects.
The renderer creates ephemeral runtime state in `lib/game-engine/runtime.ts`.
"Ephemeral" means the positions and timers change while a game is playing but
are not written back to the saved document.

Catch/avoid and dodge/collect use the `arcade-loop` system. A hazard entity has
an `arcadeObject` with role `avoid`, a collider, a life-loss hazard component,
motion, and a spawner. Today `fallingMotion` supplies one positive vertical
speed and the spawner reuses the same entity after it leaves the screen or
collides. `updateArcadeSpawners` schedules activation, and
`updateFallingMotion` moves active objects straight down. A warning marker is
runtime presentation state shown before an avoid object becomes active.

In this plan, a "hazard type" is one semantic and visual kind, such as snow
clump, icicle, or falling branch. A "hazard instance" is one simultaneously
active copy of a type. A "pool" is the bounded set of static hazard entities
that the runtime reuses. "Concurrency" is the maximum number of active or
warning-reserved hazard instances. A "motion profile" is one validated movement
rule from the closed set straight, diagonal, weave, or horizontal sweep. A
"deterministic scheduler" chooses the next type, pool entity, entry point,
speed, and profile from a seed and sequence so the same document and inputs
produce the same choices.

Semantic starter creation is server-owned. A consented safe prompt is parsed by
`lib/starter-prompts/semanticInterpreter.ts` into a strictly validated union in
`lib/starter-prompts/semanticIntent.ts`. The model never receives the catalog
and never selects asset IDs. Server code under
`lib/game-engine/semantic-assets/` resolves validated text against the
server-owned catalog. The chosen asset references and intent are carried
through the existing signed-token and confirmation boundaries in
`app/(app)/my-games/actions.ts`. Preserve input filtering, consent rechecks,
COPPA boundaries, pseudonymization, encrypted safety logging, bounded output
diagnostics, manifest copying, and final document validation.

Chatty uses a closed operation union in `lib/game-engine/types.ts`, validates
domain operations in `lib/game-engine/domainOperations.ts`, applies them in
`lib/game-engine/operations.ts`, and maps bounded natural-language requests in
`lib/chatty/pixiAnthropic.ts`. Chatty may request a type or tuning operation but
must not emit arbitrary document patches, asset IDs, URLs, code, or runtime
scripts.

## Plan of Work

### H0: Playwright port isolation

Parameterize `playwright.config.ts` from a bounded `PLAYWRIGHT_PORT`
environment variable, defaulting to the existing port 3000. Derive `baseURL`,
`webServer.url`, and the dev-server command from the same validated integer.
Reject non-integer values and values outside 1024 through 65535 before starting
a server. This tooling behavior must not alter application runtime behavior.

The first failing test is `playwright.config.test.ts` named `uses one validated
PLAYWRIGHT_PORT for the server command and URLs`. It fails because the current
configuration hard-codes port 3000 in two fields and does not pass a port to the
dev command. Add focused default, override, and invalid-value tests. Run every
browser journey in H1-H5D and H7-H14 with `PLAYWRIGHT_PORT=3013`; do not
hard-code 3013 as the repository default.

### H1: Bounded motion profiles and fair entry

Add a closed hazard-motion contract to `lib/game-engine/types.ts`. Use explicit
profile names such as `straight`, `diagonal`, `weave`, and
`horizontal-sweep`; an allowed entry edge union of `top`, `left`, and `right`;
and bounded parameters needed by those profiles. Do not accept `bottom` as an
entry edge. Extend `lib/game-engine/document.ts` to validate every numeric
field and reject combinations that cannot enter and leave the current world.
Keep effective vector magnitude inside 30 through 500 pixels per second rather
than applying 500 independently to both axes. Enforce this bound on the fully
composed runtime velocity after applying the existing difficulty multiplier,
not only on the stored base vector, and expose one enforcement path that H3C and
H4D must reuse when they add seeded variation and explicit tuning. Bound weave
amplitude to 16 through 96 pixels and frequency to 0.2 through 1.5 cycles per
second. A
top-entry path must have positive vertical progress; a left-entry path must
have positive horizontal progress; a right-entry path must have negative
horizontal progress. H14 may narrow product defaults based on play evidence but
may not widen these validation caps without a new decision.

Define `straight` relative to the selected entry edge: top travels along the
positive-Y inward normal, left along positive X, and right along negative X.
It is valid for every allowed edge and always exits through the opposite edge.
Do not interpret `straight` as vertical-only. Add validation/runtime coverage
for a type whose only allowed entry is left or right under `straight-only`,
including the 5–7 policy.

Extend runtime spawner state with the selected entry edge, velocity, weave
phase/amplitude/frequency where applicable, and exit boundary. A hazard starts
fully outside the world by at least its complete width or height. Top-entry
profiles may be straight, diagonal, or weave. Left/right entry supports
edge-relative straight, horizontal sweep, and a bounded diagonal component. A
profile must eventually
leave the world without relying on collision. Deactivate it after its complete
bounds cross any exit edge; do not bounce, wrap, clamp, or re-enter it.

Generalize the avoid warning so it marks the actual entry edge and predicted
entry point. Keep a minimum 300 ms warning at every difficulty level. Warning
state reserves a concurrency slot. From the first visible frame, the selected
path must provide at least 750 ms before its projected bounds could overlap the
player's current bounds. Recheck that projection against the player's
then-current bounds when the warning expires. If the warned path is no longer
fair, cancel it without activating the hazard, deterministically select another
eligible path with a fresh minimum 300 ms warning, or defer the spawn if none
qualifies. Separate simultaneous
warning/entry bounds by at least the larger hazard dimension plus 16 pixels so
warnings do not conceal one another or form an immediate wall. Never activate
a hazard on top of the player, and ensure the first visible frame crosses from
outside rather than appearing inside the world.

Classify the visible preview path as Zone 3. The first failing test is
`tests/e2e/pixi-preview.spec.ts` named `shows warned hazards entering from top
left and right`. It fails because runtime motion is fixed to positive Y and the
document contract has no entry edge or profile. Add focused document/runtime
reds for the same contract. Document tests reject bottom entry, unbounded speed,
zero-exit paths, and unknown profiles. Runtime tests cover deferred unfair paths
and separated warnings, including a player moving toward the warned edge before
activation; render tests cover warning positions on all three edges. Run this
browser journey with `PLAYWRIGHT_PORT=3013` before H1 merges.
Include focused runtime cases proving a 500 px/s stored vector at hard
difficulty still has a final magnitude no greater than 500 px/s.

### H2: Multi-contact hit protection

Add 750 ms of runtime hit protection after an avoid-object contact. Deactivate
only the colliding spawned hazard. Keep every other hazard active, but ignore
additional avoid life deltas until the protection window expires. Reset this
state on retry and terminal completion. This protection applies only to the
catch/avoid and dodge/collect spawned-hazard loops and does not change maze
patrol, soft-shooter, or platformer contact behavior.

The first failing test is `lib/game-engine/runtime.test.ts` named `removes only
one life for overlapping hazards inside the protection window`. It fails
because the collision loop applies every avoid-object life delta in entity
order and runtime state has no contact-protection timer. Add focused tests for
simultaneous contacts, contact after expiry, deactivating only the colliding
hazard, preserving other active hazards, retry reset, terminal reset, and
non-regression coverage for maze patrol, soft shooter, and platformer contact.

### H3A: Multi-type hazard and pool representation

Introduce one server-owned arcade hazard configuration that contains a bounded
pool capacity, a deterministic schedule seed, and one to three hazard type
definitions. Each type has a stable ID, label, asset reference through the
existing entity visual, integer spawn weight from 1 through 5, base speed,
per-spawn speed variation from 0 through 0.25 of base speed, and allowed motion
profiles. Every type's allowed profile set must include `straight`; reject a
type that omits it so global `straight-only` and the mandatory 5–7 policy can
never produce an empty eligible set. Keep five static pool entities in a
fully capable generated document. Allocate at least one entity to every
configured type; remaining pool slots may be assigned by deterministic weight.
Every entity ID and spawner seed must be unique, and every pooled entity must
carry one validated server-owned hazard-type ID.

New Phase 1.5 starter documents use pool capacity 5, equal initial type weights
of 1, per-spawn variation of 0.15, and default movement variety `mixed`.
`mixed` still describes a validated closed profile set; H3C later owns seeded
per-activation selection. The lightweight legacy adapter uses pool capacity 1,
variation 0, and `straight-only` so an existing one-hazard document keeps its
played behavior. During normalization, adapt a legacy single-spawner document
to the new one-type/one-instance representation and reject inconsistent legacy
multi-spawner limits. Do not mutate stored documents outside the existing
normalize-on-load behavior.

Update catch/avoid and dodge/collect starter builders to emit the bounded static
pool without changing their default art, one-active-hazard runtime behavior, or
life-loss behavior. Initially configure one type; H5C plans and activates
semantically distinct type generation, while H5D only layers requested tuning
onto that live path. Existing one-hazard games must continue to load and play.

The first failing test is `lib/game-engine/document.test.ts` named `normalizes a
bounded multi-type hazard pool with unique reusable members`. It fails because
the document has no hazard-group/type identity or pool contract. Add focused
tests for one-to-three types, one-to-five members, unique member/entity IDs,
type allocation, weights, starter output, invalid references, and lightweight
legacy normalization. Include a type with only weave/diagonal and prove it is
rejected for omitting `straight`. Do not add global concurrent activation or
runtime speed selection in H3A.

### H3B: Global pooled concurrency scheduling

Move the authoritative avoid-object concurrency limit out of contradictory
per-spawner values. Before H4A exists, map the current three presets to an
interim server-owned concurrency baseline of easy 1, normal 2, and hard 3,
always capped by pool capacity. H4A replaces this closed interim mapping with
the accepted five-level baseline and optional explicit tuning. The scheduler
must count active and warning-reserved instances globally, choose only an
inactive pool entity, and stagger first warnings so five entities do not enter
together at time zero. Use each type's fixed base speed in this slice. When
concurrency is full or no fair entry is available, consume that scheduling
opportunity without queueing it; never release missed spawns later as a burst.

The first failing test is `lib/game-engine/runtime.test.ts` named `enforces one
global active-plus-warning cap across pooled hazard types`. It fails because
runtime applies `maxActive` independently per spawner. Add focused tests for the
three interim preset caps, inactive-member selection, warning reservations,
type weighting, staggered first warnings, collision/exit reuse, skipped-spawn
behavior, no backlog burst, retry, and deterministic replay. Do not add
per-activation speed variation in H3B. Classify the existing preview/play path
as Zone 3 and add a focused Playwright test proving a generated Normal game can
render two simultaneous pooled hazards, warnings, collision, and retry before
H3B merges.

### H3C: Deterministic per-activation speed variation

On every activation, calculate effective speed from the type's base speed,
seeded per-spawn variation, and the existing difficulty speed multiplier. H4D
adds explicit speed tuning after this behavior is reviewed. Store the result in
runtime state for that activation. Enforce the final vector magnitude inside
H1's inclusive 30 through 500 pixels-per-second safety bounds after composing
the H3C inputs by reusing H1's enforcement path; H4D must reuse it again after
adding explicit tuning. Two instances of the same type may therefore move at
different speeds, and types may have different base speeds. The speed remains
stable until that instance collides or exits; its next activation may receive
another deterministic value.

Let `v` be the validated `speedVariation` from 0 through 0.25 and let the
existing deterministic scheduler PRNG produce one activation sample `u` in the
half-open interval `[0, 1)`. The variation factor is
`1 - v + (2 * v * u)`, so speed is sampled symmetrically from the inclusive
lower bound `baseSpeed * (1 - v)` toward the exclusive upper bound
`baseSpeed * (1 + v)`. When `v` is zero, the factor is exactly 1.0 and the PRNG
sample must not affect speed. Compose this factor with difficulty and later
H4D tuning, then apply H1's final vector-magnitude enforcement. Tests may inject
`u = 0` and the largest representable sample below 1 to prove endpoint behavior;
no implementation may sample from only the faster or slower half.

The first failing test is `lib/game-engine/runtime.test.ts` named `assigns
deterministic per-activation speeds to pooled hazards`. It fails because motion
uses one document-fixed speed for every activation. Add focused tests for the
0 through 0.25 variation bounds, same-type differences, different type base
speeds, stable active speed, deterministic replay, retry, and final H1 vector
speed bounds, including a 500 px/s base at hard difficulty with maximum seeded
variation. Do not change allocation or global concurrency behavior in H3C.

### H4A: Five difficulty levels

Expand difficulty to `very-easy`, `easy`, `normal`, `hard`, and `very-hard`.
Use these initial baselines, subject only to H14 play-test corrections recorded
in the Decision Log: speed multipliers 0.7, 0.85, 1.0, 1.25, and 1.5;
spawn-rate multipliers 0.65, 0.8, 1.0, 1.25, and 1.5; and default concurrency
1, 1, 2, 3, and 5. Normal remains the starter default. The `easy`, `normal`,
and `hard` speed/frequency pairs intentionally retain the current repository
values so legacy documents preserve their effective behavior without hidden
compatibility overrides.

Do not introduce the hazard-tuning object or any future-axis field in H4A. H4B,
H4C, H4D, and H4E add concurrency, frequency, speed, and motion representation
only when each slice also adds its operation and runtime consumption. Difficulty
operations update only the difficulty object and otherwise preserve the
normalized document structurally; every later axis slice adds a regression that
difficulty changes preserve the field introduced by that slice.

Add only the closed document/domain operations that set an exact difficulty or
move one level harder or easier. An increment at a boundary is a safe no-op
with server-owned `already at minimum` or `already at maximum` guidance. An
exact invalid difficulty fails validation rather than being silently clamped.
Keep operation log payloads categorical and numeric, without raw prompt text
beyond existing consent rules.

The first failing test is `lib/game-engine/operations.test.ts` named `moves
through five difficulty levels without rewriting the game document`. It fails
because the current contract accepts only three presets. Add table-driven tests
for all five levels, boundary increments, inverse easier/harder behavior,
preservation of the existing non-difficulty document, the normal default,
age-policy baselines, and normalization of older three-level documents. Do not
add a tuning object or concurrency, frequency, speed, movement, or spawn-weight
operations in H4A.

### H4B: Independent hazard-concurrency operations

Introduce the bounded hazard-tuning object with only optional integer
`maxConcurrent` from 1 through 5; do not predeclare any other tuning axis. Add
closed document/domain operations that set exact maximum concurrency or
increment it by one. Valid document values are integers from 1 through 5, but
the operation's effective maximum for a particular game is the smaller of five
and that document's validated static pool capacity. An increment that would
cross the effective maximum lands exactly on it; a subsequent increment in the
same direction is a safe no-op with server-owned `already at maximum for this
game` guidance. An exact request above the effective maximum also makes no
document change and returns that guidance rather than clamping or reporting a
successful invisible edit. Minimum-bound behavior uses `already at minimum`.
Other invalid exact values fail validation rather than being silently clamped.
Operations do not expand the static pool, cannot activate a sixth instance,
and must preserve difficulty, the H3A spawn weights, and every existing
document field. Difficulty operations from H4A must preserve `maxConcurrent`.
Keep operation log payloads categorical and numeric, without raw prompt text
beyond existing consent rules.

When no explicit `tuning.maxConcurrent` exists, a relative operation starts
from the effective difficulty baseline, capped by validated pool capacity, and
persists the one-step result as the explicit value. It never assumes an absent
override means one. Thus `add more hazards` on a Hard five-slot game moves from
three to four rather than from one to two; the same rule applies in both
directions and at every difficulty baseline.

Update the H3B scheduler in this slice to consume explicit concurrency before
falling back to the difficulty baseline, always capped by validated pool
capacity. The persisted value and runtime reservation cap must therefore agree
on the same frame and after retry.

The first failing test is `lib/game-engine/operations.test.ts` named `changes
hazard concurrency without changing other tuning axes`. It fails because no
concurrency operation exists. Add table-driven tests for exact values,
increments, both global boundaries, a smaller pool-capacity boundary, exact
requests above that effective maximum, boundary guidance, inverse steps, every
difficulty baseline with no explicit override, preservation of existing fields,
and a difficulty change preserving `maxConcurrent`. Do not add frequency,
speed, movement, or spawn-weight operations or fields in H4B. Add focused
runtime tests proving explicit concurrency changes the
active-plus-warning reservation cap, respects pool capacity, and survives
retry.

### H4C: Independent hazard-frequency operations

Extend the H4B tuning object with only optional `frequencyMultiplier`. Add
closed document/domain operations that set or increment the global hazard
frequency multiplier. Exact values are within 0.5 through 2.0 and must be on a
one-decimal grid; reject values such as 1.95 rather than storing hidden
precision or silently quantizing them. Relative changes use a server-owned 0.1
additive step and round to one decimal place after every operation. A step that
would cross a bound lands exactly on that bound; a subsequent step in the same
direction is a safe no-op with the corresponding bound guidance. One inverse
step restores the prior value unless the preceding step was already a boundary
no-op. Frequency operations preserve every other difficulty and tuning field.
Keep operation logs numeric and categorical without raw prompt text beyond
existing consent rules.

When no explicit frequency exists, a relative operation starts from neutral
1.0 and persists the one-step result. Difficulty operations from H4A and
concurrency operations from H4B must preserve `frequencyMultiplier`; frequency
operations preserve difficulty and `maxConcurrent`. Do not predeclare speed or
movement fields.

Update the H3B scheduler in this slice to compose the difficulty spawn-rate
baseline with explicit frequency when calculating every next-spawn interval.
An accepted change must affect subsequent scheduling without changing an
already active hazard, creating backlog, or breaking deterministic replay.

The first failing test is `lib/game-engine/operations.test.ts` named `changes
hazard frequency without changing other tuning axes`. It fails because no
frequency operation exists. Add table-driven tests for the one-decimal grid,
exact values, increments, both boundaries, boundary guidance, inverse steps,
invalid precision, the absent 1.0 baseline, preservation of difficulty and
`maxConcurrent`, and a difficulty change preserving frequency. Do not add
speed, movement, or spawn-weight operations or fields in H4C. Add focused
runtime tests
proving frequency shortens or lengthens subsequent deterministic spawn
intervals, creates no backlog burst, and survives retry.

### H4D: Independent global and named hazard-speed operations

Extend the H4C tuning object with optional `globalSpeedMultiplier` and a
per-type entry containing only optional `speedMultiplier`; do not add motion
fields. Add closed document/domain operations that set or increment either the global
hazard speed multiplier or one existing named type's speed multiplier. Exact
values are within 0.5 through 2.0 and must be on a one-decimal grid. Relative
changes use a server-owned 0.1 additive step, round to one decimal place after
every operation, land exactly on a crossed bound, and produce server-owned
bound guidance only for a subsequent same-direction no-op. One inverse step
restores the prior value unless the preceding step was a boundary no-op.
Reject invalid precision and unknown named types rather than silently changing
another target.

For a relative global edit with no explicit global multiplier, start from the
neutral value 1.0 and persist the one-step result. For a relative named edit
with no named override, start from that type's currently effective explicit
baseline: the global multiplier when present, otherwise neutral 1.0. Persist
the one-step result as the new named override. Thus global 1.2 followed by
`make the icicles slower` stores named 1.1, not 0.9. Subsequent named steps use
the named value, and later global edits do not rewrite it.

Compose the difficulty baseline with exactly one explicit speed multiplier:
use a type's named multiplier when present, otherwise use the global multiplier,
then apply H3C seeded variation. Named and global multipliers are alternatives,
not multiplicative layers. Clamp final effective vector speed to H1's 30 through
500 pixels-per-second safety bounds. The child-facing response says when that
hard bound limited the request. A named operation changes only its target; a
global operation does not rewrite named overrides. Preserve every other
difficulty and tuning field, and keep operation logs numeric and categorical
without raw prompt text beyond existing consent rules.

Difficulty, concurrency, and frequency operations from H4A-H4C must preserve
the speed fields introduced here. Speed operations preserve difficulty,
`maxConcurrent`, `frequencyMultiplier`, and H3A spawn weights.

The first failing test is `lib/game-engine/operations.test.ts` named `changes
one named hazard speed without changing other types or axes`. It fails because
no named speed operation exists. Add table-driven tests for global and named
targets, target lookup, the one-decimal grid, exact values, increments, both
boundaries, boundary guidance, inverse steps, effective-speed composition,
final safety clamping, deterministic replay, named-over-global precedence, and
preservation of all earlier fields, including a difficulty change preserving
global and named speed. Include global 1.2 with named 0.8 and
prove the named type uses 0.8 rather than 0.96. Do not add movement or
spawn-weight operations in H4D. Include relative transitions from absent global
and named overrides, especially inherited global 1.2 to named 1.1 and its
inverse.

### H4E: Independent global and named hazard-movement operations

Extend the H4D tuning object with optional `movementVariety` and optional
`motionProfiles` inside an existing per-type entry. Adding named motion must
merge with, not overwrite, that entry's speed multiplier. Add closed
document/domain operations that set global movement variety to
`straight-only`, `mixed`, or `varied`, or set one existing named type's motion
to a validated non-empty subset of its configured profiles. `straight-only`
selects only `straight`. `mixed` deterministically selects at most two
configured profiles and includes the H3A-required `straight`. `varied` allows
the complete configured profile set. A named type's explicit subset takes
precedence for that type; global variety controls types without a named motion
override. Reject unknown named types, empty subsets, and profiles the type does
not configure. Global changes do not rewrite named overrides, and named changes
do not alter the global choice or other types. Preserve difficulty and every
non-motion tuning field. Keep operation logs categorical without raw prompt
text beyond existing consent rules.

Difficulty, concurrency, frequency, and speed operations from H4A-H4D must
preserve the motion fields introduced here. Movement operations preserve every
earlier field, including global and same-entry named speed.

Update H1 motion runtime in this slice to derive each activation's eligible
profile set from named override precedence and then global variety. Profile
selection remains seeded and deterministic. An accepted change affects future
activations, never rewrites an active hazard's current path mid-flight, and
survives retry deterministically.

The first failing test is `lib/game-engine/operations.test.ts` named `changes
one named hazard motion profile without changing global variety or other
types`. It fails because no named motion operation exists. Add table-driven
tests for all three global choices, deterministic mixed selection, named
precedence, target lookup, subset validation, and preservation of unrelated
fields, including difficulty changes preserving motion and named motion
preserving a same-type speed override. Natural-language Chatty mappings are out
of scope until H11, and
spawn-weight operations remain out of scope until H12. Add focused runtime
tests proving each global variety changes eligible future profiles, named
precedence affects only that type, active paths remain stable, and replay is
deterministic after retry.

### H4F: Atomic expected-version document persistence

Make document persistence an atomic compare-and-swap. Add a narrowly scoped
database migration that requires the expected current document-version ID when
saving a new version and updates current state only when it still matches. The
load contract must return that opaque server-owned version ID alongside the
normalized document so authorized callers can submit it back; it must not infer
the expected ID from client document metadata. A concurrent winner causes the
stale request to make no write and return bounded retry guidance. Do not silently
overwrite or automatically replay an edit against changed state. Preserve
existing ownership/RLS checks and append-only version history.

Migrate every production save caller in H4F; do not leave a legacy no-precondition
fallback. Direct editor saves and Pixi Chatty requests carry the opaque version
ID associated with the document state the user edited. Key-door repair carries
the ID it loaded. Image-preview tokens bind the version ID used to create the
preview, and acceptance submits that ID. Restore compares against the current
head being replaced, not the historical target version. Existing-project saves
must provide an expected ID; only a genuinely absent document root may use the
explicit initial-save precondition, and the RPC must atomically prove that
absence. Starter creation uses that initial-save path until H5A replaces the
whole creation transaction. Any missing, malformed, mismatched, or stale
precondition makes no write and returns bounded guidance. Update all associated
action arguments, signed state, client state, fixtures, and tests in this slice
so the integration branch has no broken or unprotected save path.

Classify this persistence behavior as Zone 2. The first failing test is
`lib/game-engine/saveDocument.test.ts` named `allows exactly one save from two
requests with the same expected version`. It fails because
`save_game_document_version` accepts no expected version and serializes both
writes as successful new versions. Use the real local Supabase stack and issue
two concurrent saves for one owned project's same loaded version ID. Prove
exactly one succeeds, the loser gets bounded stale-version guidance, only one
new history row exists, and current state points to the winner. Add focused
initial-save, stale-version, ownership, retry-after-reload, and history
regressions. Add focused direct-save, Pixi Chatty, key-door repair,
image-acceptance, restore, and starter-creation tests proving each caller passes
its original expected version and rejects a stale one without a write. Do not
add age lookup or modify client-document policy in H4F.

### H4G: Authoritative age-fit document guard

Before applying any hazard operation, load the active child profile through the
existing authenticated server path and derive a closed age-fit edit policy.
Never accept age from the provider, client, request payload, or saved game. For
the 5–7 band, preserve the existing young arcade difficulty object, maximum
concurrency 1, omitted explicit frequency/global-or-named speed overrides, and
`straight-only` global movement with no named motion override. Also preserve
player-control speed exactly 220 and the generator-applied young catch/avoid
transform and explicit-collider geometry. Existing
difficulty and spawn-rate commands and all later concurrency, frequency, speed,
or motion requests are safe no-ops, as is any existing player-speed operation,
with child-facing adjustment guidance that
does not expose policy internals. Missing or malformed required child profile
data fails closed. Older supported bands retain normal bounded operations.

Treat the client-supplied `GameDocument` as an edit proposal, never the
authoritative pre-edit state. Before invoking the Pixi Chatty provider, load the
current saved Pixi document for the authenticated project and active child and
verify its version and ownership. Pass only that normalized server-owned
document to the provider; never disclose client-injected document fields or let
them influence operation selection. Apply the accepted operation to that same
server-owned document, then reapply and validate the complete young profile
immediately before every save. For 5–7 this final
check proves the exact young difficulty object, concurrency 1,
`straight-only`, no named motion override, and no explicit global/named speed
or frequency override, player speed 220, and protected catch/avoid geometry even
when the requested operation itself is allowed. A
stale, tampered, missing, or mismatched client document cannot replace server
state.

Centralize the final authenticated age-policy reapplication in one shared save
policy beneath every user-triggered document persistence path, whether the
candidate document came from the client, a provider-assisted edit, or
server-loaded version history. This includes `sendPixiChattyMessage`, the public
direct `saveGameDocument` path, `acceptPixiChattyImagePreview` through its
persistence helper, and `restoreGameDocumentVersionForUser`. The shared boundary
must resolve the project owner and active child through server-owned state,
derive the age band, reapply the complete 5–7 profile, validate the resulting
document, and only then enter the expected-version save. No action or helper may
call lower-level persistence with an unenforced document. Image-preview
acceptance may apply the authorized asset result, and restore may load an
authorized historical version, but neither can preserve or introduce
concurrency, difficulty, frequency, speed, motion, player-control speed, or
catch/avoid geometry that violates the young profile.

Make protected geometry reapplication idempotent. For an existing game, match
player, catch, and avoid entities by their stable server-owned IDs and copy the
protected player speed, transform size, and explicit collider size or radius
from the current normalized server-owned document, rather than multiplying an
already scaled proposal again. Reject missing or role-mismatched protected
entities. For an initial starter save, require the server-owned builder output
to have already applied `YOUNG_ARCADE_AGE_FIT_PROFILE` exactly once; validate
player speed 220 and transform/collider alignment without scaling again. Later
server-owned type addition remains rejected by this boundary until H13 extends
it with the narrowly scoped trusted-baseline protocol defined in that slice. A
restore may retain authorized
historical content, but protected geometry always comes from the current
compliant head, never the historical candidate.

Use H4F's atomic expected-version save for every path in this slice. A
concurrent winner causes a stale action to make no write and return bounded
retry guidance; do not silently overwrite or automatically replay a
model-selected operation against changed state.

Implement one exhaustive server-owned operation-policy boundary. H7-H13 add
their new operations to that classification and retain focused 5–7 regressions.
Type identity and multi-type spawn-weight changes may remain available because
the young runtime allows only one straight, young-speed hazard at a time; a
one-type abundance request maps to blocked concurrency. Keep logs categorical
and pseudonymized without age, birth date, profile content, or raw prompt text.

Classify this authenticated guard as Zone 4. The first failing test is
`app/(app)/games/[id]/actions.test.ts` named `rejects a tampered Pixi document
and preserves the server-owned young arcade profile`. It fails because
`sendPixiChattyMessage` applies an operation to the client-provided document
without loading age or authoritative saved state. Use real local Supabase for
project/document, parent, active-child, and age-band lookup; mock only Pixi
provider mapping. Submit concurrency 5 and varied motion with an otherwise
allowed catch/avoid label edit, then prove the label changes while the saved
document retains the complete young profile. Add existing player-speed,
difficulty, and spawn-rate rejection, version mismatch,
provider-input capture proving no client field is sent, stale-version handling,
missing-profile fail-closed, older-band pass-through, direct-save tampering,
image-preview acceptance tampering, a noncompliant historical-version restore,
pseudonymized logging, component, and Playwright regressions before H4G merges.
The direct-save, image-acceptance, and restore regressions must query the real
saved document afterward and prove difficulty/tuning, player speed 220, catch
and avoid transform sizes, and rectangle/circle collider geometry were restored
while the otherwise authorized edit or historical content was retained. Include
an idempotence regression proving repeated guarded saves do not rescale geometry.

### H5A: Transactional starter creation persistence

Add one narrow Supabase migration for a transactional RPC that creates the
project row and initial validated document version in one transaction. It
accepts only authenticated server-owned fields, preserves
existing account, child, pseudonym, ownership, and RLS boundaries, exposes no
prompt or secret, and rolls back every row on failure. Route the existing
verified starter-confirmation persistence through this RPC; do not change
semantic classification, supported families, hazard count, provider behavior,
or prompt-requested tuning in H5A.

Classify this behavior as Zone 2. The first failing test is
`app/(app)/my-games/actions.test.ts` named `rolls back starter creation when the
initial document insert fails`. It fails because no transactional creation RPC
exists and current starter creation inserts the project before saving its
document. Against the real local Supabase stack, invoke the new RPC directly
with an otherwise valid owned project payload and a null `p_document`; the
version table's non-null constraint must fail after the attempted project step,
and the transaction must leave no project, document root, or version. The
application path must validate its document before calling this RPC, so null is
only a database rollback probe. Add focused application success, ownership,
consent-loss-before-transaction, and duplicate-confirmation regressions. This
persistence-only slice does not update working features.

### H5B: Semantic arcade family routing

Replace the single supported semantic intent with a strict discriminated union
while retaining exactly one hazard description. Shared slots are theme,
environment, player, and hazard. `family: "dodge_collect"` requires exactly one
`collectible` positive-object slot and forbids `catchObject`;
`family: "catch_avoid"` requires exactly one `catchObject` slot and forbids
`collectible`. Both positive-object slots use the existing bounded
`SemanticDescription` shape. Unknown, missing, cross-family, or simultaneous
positive slots fail validation. Classification may not infer a family from a
chosen asset or template after semantic validation.

Map `collectible` only to the dodge/collect positive role and `catchObject` only
to the catch/avoid positive role. Route the validated single-hazard intent
through the existing resolver, preview, signed confirmation, and H5A
transactional persistence path, preserving the family and positive slot end to
end. Keep catch/avoid and dodge/collect as the only eligible semantic families;
soft shooter, maze, runner, unsupported mechanics, unsafe input, and
non-consented input do not enter this path. Do not add arrays, multiple hazard
types, a completeness provider pass, or requested tuning in H5B.

Classify the visible family route as Zone 3. The first failing test is
`tests/e2e/new-game.spec.ts` named `creates a default single-hazard catch avoid
starter`. It fails because the semantic action supports only dodge/collect.
Add focused union validation for both discriminants, each required positive
slot, forbidden cross-family and simultaneous slots, signed-token family
mismatch, resolver role mapping, and a catch/avoid prompt-to-preview-to-confirm
Playwright journey plus a dodge/collect non-regression. Update working features.

### H5C: Default semantic multi-hazard creation

Replace H5B's single hazard description in each supported semantic arcade intent
with a bounded non-empty hazard array of at most three entries. Provider output
contains only the existing safe semantic description. After strict validation,
server code assigns a stable local key. The provider may not supply tuning,
pixel speeds, weights, asset IDs, URLs, entry coordinates, seeds, or arbitrary
paths. H5C carries no prompt-requested tuning; it activates the resulting plan
with server-owned Normal defaults for older supported ages and the existing
authoritative young-age defaults for 5–7.

Preserve H5B's strict family discriminant and positive-object rules while
changing only its hazard field to the bounded array. Multi-hazard validation
must not weaken family selection or allow cross-family positive slots.

Extend strict unknown-field, length, count, URL/ID/document, and output-safety
validation to every hazard entry. Require a bounded integer
`requestedHazardCount` in provider output. First canonicalize and merge exact
repeated descriptions, preserving one stable type with multiple requested
instances. A supported response is valid only when the count equals this
normalized distinct-type length and is at most three; never compare it to the
raw pre-normalization array length. Four or more distinct requested hazards
must use `supportDisposition: "unsupported"` with `reasonCode:
"too_many_hazard_types"` and no hazard array. Keep the existing schema-valid but
policy-unsafe repair path bounded to codes and paths. Recheck consent before a
repair provider call. A fourth hazard returns server-owned guidance that the
current game supports up to three distinct hazard types, creates no resolved
plan, and is not silently dropped.

Extend rather than replace the current declined-intent union. Preserve the
existing `unsupported` results for `ambiguous_request` and
`unsupported_mechanic` and the existing `blocked_for_safety` result for
`unsafe_content`, adding only the new discriminated `too_many_hazard_types`
variant. Safety-blocked output must continue through the existing dedicated
encrypted safety-event logging path; it must never be flattened into generic
invalid, unsupported, or repair guidance. H5D inherits this complete declined
union unchanged.

Do not trust `requestedHazardCount` as independent proof of completeness. After
a supported result passes schema and output-safety validation, make one bounded
consent-gated semantic completeness call with only the original prompt and the
validated semantic intent—never the catalog, assets, IDs, or document. Its
closed result is `complete` or `incomplete` with reason
`omitted_hazard_type`, `merged_distinct_hazard_types`, or
`too_many_hazard_types`. Invalid verifier output, lost consent, any incomplete
result, or verifier failure returns bounded server-owned guidance and creates
no resolved plan. The verifier cannot add or rewrite intent; a complete result
only authorizes the already validated intent to continue.

Batch every validated hazard asset query with the existing environment,
player, and discriminated collectible or catch-object query. Map `collectible`
only to the dodge/collect positive role and `catchObject` only to the
catch/avoid positive role. Canonicalize and merge exact repeated hazard
descriptions before issuing any asset query; do not resolve or copy an asset for
an entry that normalization discards. Resolve each remaining hazard through hard
role, provenance, usage, animation, and style filters before semantic ranking.
Prefer a coherent pack across the complete set, but never use one asset for a
semantically unrelated type solely for pack coherence. Distinct normalized
hazard types must resolve to distinct asset IDs. Do not merge merely similar
requested concepts such as `snowballs` and `snow clumps`. A low-confidence
required hazard returns the existing prompt-free categorical failure without
an internal resolved plan.

Keep semantic eligibility limited to the accepted catch/avoid and
dodge/collect capability sets; add regressions proving soft shooter, maze,
runner, unsupported mechanics, unsafe input, and non-consented input do not
enter this provider path. Return a bounded server-owned plan containing
validated semantic identities and resolved server-owned asset selections, then
route it through the existing starter action. Generate the discriminated
dodge/collect or catch/avoid document with the reviewed pool/runtime defaults,
retain family and positive-object slot through preview and signed confirmation,
and reject mismatched tokens. Recheck consent at confirmation and persist only
after the full manifest and document validate.

Use H5A's reviewed transactional RPC for confirmation persistence without
modifying its migration or database contract.

Classify H5C's live journey as Zone 3. The first failing test is
`tests/e2e/new-game.spec.ts` named `creates a default multi-hazard catch avoid
starter`. It fails because H5B supports both families with only one hazard. Add
a focused semantic-intent red named `validates bounded multi-hazard
plans for dodge collect and catch avoid`, then add
corpus cases for one type/many instances, multiple types, repeated wording,
reversed clauses, misspellings, a forbidden fourth type, unsafe content, and
model-invented mechanics across both families. Add exact tests for each
array-count rule and non-regression tests proving H5B's discriminants and
positive slots remain unchanged.
Include a four-item prompt whose malformed provider
response reports `requestedHazardCount: 4` but returns a supported three-entry
array; validation must fail closed with no resolved plan. Also test a
self-consistent but truncated result reporting count three and returning three
hazards for a four-hazard prompt; the independent completeness pass must return
`too_many_hazard_types` and prevent a resolved plan. Add resolver tests proving
all validated types receive distinct safe assets and no catalog ID or internal
plan leaks catalog IDs. Prove collectible and catch-object queries retain their
correct server-owned roles. Add a default catch/avoid prompt-to-preview-to-
confirm Playwright journey plus a dodge/collect routing regression. Add a Zone
4 consent-loss regression and reuse H5A's Zone 2 transactional tests against
real local Supabase; mock only external provider/resolver I/O. Query afterward
to prove no project or version survives a consent or semantic-
constraint failure. Add non-regressions for both existing unsupported reason
codes and for `blocked_for_safety`, proving the latter still calls
`logStarterPromptSafetyEvent` and never produces a plan or generic invalid-output
result. Do not add prompt-requested tuning in H5C.

### H5D: Requested age-safe multi-hazard starter tuning

Extend the H5C hazard entry with optional bounded speed and motion hints. Speed
hints are qualitative `slow`, `normal`, or `fast`; motion hints use only H1
profile names. The provider may interpret "slow snowballs and fast weaving
icicles" into those enums but may not supply pixel speeds, weights, asset IDs,
URLs, entry coordinates, seeds, or arbitrary paths. Map speed hints to
server-owned multipliers 0.8, 1.0, and 1.2 against the family base speed. A
motion hint sets that type's explicit profile subset; an absent hint uses the
new document's `mixed` default.

Add an optional closed starter-tuning object for prompt-wide intent. It may
contain one of the five difficulty labels, integer `maxConcurrent` from one
through five, frequency `sparse`, `normal`, or `frequent`, global speed `slow`,
`normal`, or `fast`, and movement variety `straight-only`, `mixed`, or
`varied`. Map frequency to server-owned explicit multipliers 0.8, 1.0, and 1.2
and global speed to 0.8, 1.0, and 1.2. A per-type speed or motion hint takes
precedence for that type; otherwise the global hint applies. Speed precedence
uses H4D's named-or-global rule, so `fast` globally plus `slow` snowballs stores
1.2 globally and 0.8 for snowballs, whose effective explicit multiplier is 0.8,
not 0.96. This lets prompts
such as "a very hard game with five snowballs spawning often" carry difficulty,
density, and frequency into the initial document without permitting arbitrary
numbers or operations.

Age-fit is authoritative over requested tuning. For the existing 5–7 age band,
apply the young profile after semantic interpretation: write the existing
arcade difficulty result `{ preset: "easy", speedMultiplier: 0.75,
spawnRateMultiplier: 0.8 }`, maximum concurrency 1, and movement
`straight-only`. The 0.75 value is the final age-policy speed in the arcade
difficulty object; it is not an editable hazard-tuning multiplier, does not
compose with the new easy baseline, and is not subject to H4C/H4D's one-decimal
hazard-tuning grid. Omit global and per-type speed/frequency tuning overrides
for this age band and ignore conflicting faster/more-varied hints while
retaining the safe semantic hazard identities and existing hitbox/player-speed
adjustments. The preview may say the game was adjusted to fit the age band but
must not expose policy internals. Older supported age bands may receive
validated requested tuning within the normal bounds.

Extend H5C's live discriminated route and signed plan with validated tuning;
do not create a second planner or persistence path. Prepare the tuned document
in memory and pass it through H5A's transactional RPC and H5C's same consent
recheck and token-family validation. Phase 2 S6 consumes this accepted contract
rather than reimplementing it.

Classify the user-visible journey as Zone 3. The first failing test is
`tests/e2e/new-game.spec.ts` named `creates a tuned multi-hazard starter while
preserving authoritative age fit`. It fails because H5C's live plan carries no
tuning. Add focused schema, interpreter, generation,
action, signed-token, confirmation, and atomicity tests for global and per-type
tuning precedence. Add a 5–7 regression where a prompt asks for very-hard
difficulty, five concurrent snowballs, frequent spawns, and varied fast motion;
the confirmed document must retain exactly the young difficulty object,
concurrency 1, and `straight-only` movement with no explicit speed/frequency
tuning overrides. Add the
prompt-to-preview-to-confirm Playwright golden path here: enter a safe tuned
multi-hazard prompt, observe every requested hazard label in preview, confirm,
and open a saved game with distinct types and bounded tuning. Use catch/avoid as
the anchor path and add a dodge/collect routing regression; assert each preview
uses its correct positive-object language and confirmed builder.

Add real-local-Supabase regressions proving tuned confirmation uses the same
Zone 4 consent boundary established by H5C and Zone 2 transactional boundary
established by H5A. H5D
must not merge if those regressions or the tuned browser journey fail.

### H7: Chatty general difficulty

H7 extends H4G's exhaustive age-fit operation-policy boundary with its new
difficulty requests. It does not reload age independently or reimplement the
guard. H8-H13 follow the same rule and keep their focused 5–7 regressions.

Extend Chatty's closed provider schema and deterministic fake mapper only for
general difficulty. Map "make it harder" and "make it easier" to one-level
changes and exact supported labels to exact difficulty operations. At either
endpoint, return server-owned no-op guidance rather than claiming a change.
Preserve every explicit concurrency, frequency, speed, motion, and type-weight
override.

The first failing test is `lib/game-engine/domainOperations.test.ts` named
`maps relative Chatty difficulty without erasing explicit hazard tuning`. It
fails because Chatty currently accepts only the old three exact presets. Add
focused provider, fake-mapper, conversion, reply, logging, component regression,
and Playwright coverage for this behavior only. Add an authenticated action
regression proving a 5–7 harder request leaves the complete young profile
unchanged and returns bounded guidance; a missing child profile must also fail
closed.

### H8: Chatty simultaneous density

Map "add more hazards" to one higher explicit simultaneous-concurrency value
without changing difficulty, frequency, speed, movement, type count, or type
weights. Stop at the smaller of five and the current document's validated pool
capacity. At that effective maximum, return server-owned `already at maximum
for this game` guidance with no document change. Do not treat "spawn more
hazards" as density language and do not expand a legacy pool in this slice.

The first failing test is `lib/game-engine/domainOperations.test.ts` named
`maps add more hazards to concurrency only`. It fails because Chatty has no
hazard-concurrency domain request. Add focused provider, fake-mapper,
conversion, five-member and legacy one-member boundary replies, logging,
component regression, and Playwright coverage for this behavior only. Add a
5–7 regression proving the five-member pool remains capped at one active hazard
with no document change.

### H9: Chatty spawn frequency

Map "spawn more hazards" and "spawn hazards more often" to an additive 0.1
frequency-multiplier step without changing concurrency, difficulty, speed,
movement, type count, or weights. Map the corresponding less-often/slower-spawn
language to a negative 0.1 step. Round to one decimal, land exactly on the 0.5
or 2.0 bound when a step would cross it, and return an explanatory no-op only
when already at the requested bound.

The first failing test is `lib/game-engine/domainOperations.test.ts` named
`maps spawn more hazards to frequency only`. It fails because the existing
spawn-rate operation is not distinguished from the new hazard-density intent.
Add focused provider, fake-mapper, conversion, boundary-reply, logging,
component regression, and Playwright coverage for this behavior only. Add a
5–7 regression proving more-often and less-often requests preserve the young
frequency policy and create no explicit frequency override.

### H10: Chatty global and named-type speed

Map "make hazards faster" or slower to an additive positive or negative 0.1
step on the global explicit speed multiplier. Map an unambiguous named request
such as "make the icicles slower" to the same 0.1 step on only that validated
existing type. Round to one decimal, land exactly on the 0.5 or 2.0 bound when
a step would cross it, and return an explanatory no-op only when already at the
requested bound. Ambiguous pronouns or unknown names ask for a type rather than
guessing. Inherit H4D's absent-override baselines: global starts at 1.0, while a
new named override starts from the inherited global value when present and 1.0
otherwise.

The first failing test is `lib/game-engine/domainOperations.test.ts` named
`maps a named hazard speed request to only that type`. It fails because Chatty
has no validated hazard-type lookup or per-type speed request. Add focused
global and named provider/fake mapping, lookup, conversion, reply, logging,
component regression, and Playwright coverage as one speed behavior. Add 5–7
global and named regressions proving faster/slower requests preserve the final
0.75 age-policy speed and create no explicit speed override.

### H11: Chatty global and named-type motion

Map "make movement less predictable" to one higher closed global movement
variety, never unseeded randomness. Map an unambiguous named request such as
"make the snowballs zigzag" to that type's validated weave profile subset.
Unknown or ambiguous targets ask for clarification, and bounds return an
explanatory no-op.

The first failing test is `lib/game-engine/domainOperations.test.ts` named
`maps a named hazard motion request to only that type`. It fails because Chatty
has no closed movement-variety or named-profile request. Add focused global and
named provider/fake mapping, lookup, conversion, reply, logging, component
regression, and Playwright coverage as one motion behavior. Add 5–7 global and
named regressions proving varied/weave requests preserve `straight-only` with
no named motion override.

### H12: Chatty same-type abundance

Map "add more snowballs" according to the current type count. In a one-type
game, increase explicit concurrency by one up to the smaller of pool capacity
and five, and do not change the meaningless sole-type weight. In a multi-type
game, increase only the named type's integer spawn weight by one up to five and
do not change concurrency. Every accepted operation is therefore observable as
either another possible same-type instance or a higher relative selection
share. The operation never creates a new type, changes frequency, or changes
general difficulty. Unknown or ambiguous names ask for clarification; return
an explanatory no-op when the applicable concurrency or weight is already at
its maximum.

The first failing test is `lib/game-engine/domainOperations.test.ts` named
`maps add more of a named hazard to its weight without adding a type`. It fails
because Chatty has no existing-type abundance request. Add focused provider,
fake-mapper, lookup, conversion, boundary-reply, logging, component regression,
and Playwright coverage for this behavior only. Add 5–7 regressions proving a
one-type request cannot raise concurrency, while a multi-type weight change
still preserves every young-profile cap.

### H13: Chatty distinct-type addition

Add a closed operation for adding one distinct hazard type from one to three
short safe descriptive terms. The model supplies no IDs or URLs. Server code
uses the shared semantic asset resolver, rechecks consent where external
embedding is required, applies the starter confidence and manifest-copying
boundaries, assigns server-owned identity, and rebalances the static pool. A
fourth type receives server-owned guidance and no document change. Hazard-type
removal stays out of scope.

Exclude every asset ID already used by a configured hazard type before ranking
the new request. The added type must resolve to a distinct server-owned asset;
when no confident distinct candidate remains, return bounded guidance and leave
the document, manifest, and pool unchanged rather than duplicating existing art.

Resolve assets, prepare the rebalanced pool and manifest, validate the complete
document, and persist it atomically. Any provider, consent, confidence, copying,
validation, or save failure leaves the saved game unchanged. Child-facing
replies may name the visible result but never catalogs, packs, IDs, seeds, or
policy internals.

H13 owns the only extension that may admit a protected entity ID absent from the
current saved document. After the authenticated H13 action accepts the closed
add-type operation and server code has resolved and copied the asset, that same
server code must assign the entity ID and role, build its pool member, apply the
active young profile's geometry scale exactly once when required, normalize its
transform and explicit collider, and capture those resulting protected fields
as an in-process trusted baseline. Neither the provider nor any client payload,
signed token, or persisted candidate document may supply or alter this baseline.
Pass it directly from the H13 server builder to the shared H4G save policy; the
policy may admit a new protected ID only when its role, transform, and collider
exactly match that baseline and the accepted operation is H13's server-owned
type addition. All other new IDs remain fail-closed. After the atomic save, the
new entity is part of the authoritative current head and later guarded saves use
the ordinary current-document copy rule. Direct save, image acceptance,
restore, and every non-H13 caller remain unable to authorize a new protected
ID. Do not add this authorization surface in H4G before H13 has its live caller.

Classify persistence atomicity as Zone 2. The first failing test is
`lib/chatty/hazardTypeAddition.test.ts` named `leaves the saved document and
manifest unchanged when hazard type addition fails`. It uses the real local
Supabase stack, queries the saved game after resolver, consent, copying,
validation, and persistence failure points, and never mocks the database. Mock
only external provider/resolver I/O needed to select each failure point. Add
supplemental provider, safety, action-boundary, logging, component, and
Playwright tests for the successful behavior and bounded guidance. Add a 5–7
success regression proving the rebalanced document retains the exact young
difficulty object, concurrency 1, `straight-only` movement, and no explicit
frequency or speed override. Start that regression from a persisted legacy
young game with one hazard type and one pool member, add a distinct second type,
and prove the new member is admitted with the expected once-scaled transform and
collider geometry. Repeat a guarded save to prove the new geometry is
idempotent. Also submit forged client/provider IDs and forged trusted-baseline
fields and prove each attempt makes no document, manifest, or pool write.

### H14: Integration, balancing, and manual gate

Build deterministic E2E fixtures for a catch/avoid game and a dodge/collect
game with three types and five pooled instances. Exercise top, left, and right
entry; straight, diagonal, weave, and horizontal sweep; distinct base speeds;
same-type per-instance variation; warnings; collision; life loss; scoring;
timer completion where applicable; retry; and Chatty edits. Assert observable
behavior and bounded document state, not frame-exact private scheduler
implementation. Keep exact coordinates, seeded sequences, velocities, and
timing assertions in focused runtime tests; Playwright proves that multiple
types, warnings, contacts, and independent edits are visibly observable.
Include an authenticated 5–7 combined journey that attempts every capped
Chatty command family and proves the young profile never changes.

Run a balancing matrix across five difficulty levels in the 640 by 480 starter
world. Verify warnings remain at least 300 ms, hazards begin completely
off-screen, no bottom entry occurs, no activation overlaps the player's current
bounds, every accepted entry preserves the 750 ms projected reaction margin,
one collision window removes at most one life, warning bounds do not overlap,
no path becomes permanently trapped on-screen, missed spawns do not burst, and
effective vector speed never exceeds validation bounds. Record any baseline
changes with evidence in the Decision Log.

Update `docs/product/working-features.md`, the Phase 1 and Phase 2 ExecPlans,
and `docs/Planning/README.md`. Create
`docs/Planning/ARCADE_HAZARD_VARIETY_PHASE_1_5_MANUAL_TEST_RUNBOOK.md` with local
setup, at least twelve creation/customization prompts, expected document and
visual outcomes, five-level comparisons, and the exact screenshots/diagnostics
Tony should provide for a mismatch.

Before H14's local verification and review, fetch and safely incorporate latest
`origin/main` in the H14 worktree. Resolve any integration conflicts there and
include them in H14's failing-test evidence where behavior changes. Run complete
integration verification and the required local `code-reviewer` against that
reconciled state. After local and GitHub review, squash-merge H14 into the
integration branch, update draft PR #255, and complete its latest-head reviewer
cycle. Leave the PR open and unmerged. Stop before Phase 2 and wait for Tony's
explicit manual acceptance.

## Concrete Steps

Do not implement H0 until both entry gates are checked and PR #261's external
activation condition in `Progress` is true.
When authorized, work from the repository root and create H0 from the latest
integration branch:

    git fetch origin
    git worktree add ../future-maker-h0 -b chore/playwright-configurable-port origin/feat/ai-first-semantic-starters

After H0 is reviewed and merged, create H1 from the updated integration branch.

Before production code in every slice, record the required behavior, TDD zone,
test level, named first failing test, why it fails, out-of-scope work, and likely
files. Run the named test and preserve its genuine failure output. If it fails
for another reason, stop and update this plan before implementation.

After the focused red/green/refactor loop, run from that slice's worktree:

    npm test -- --run --maxWorkers=2
    npm run lint
    npx tsc --noEmit

H1-H5D and H7-H14 also run their relevant browser journeys with
`PLAYWRIGHT_PORT=3013 npm run test:e2e -- <spec and filters>` after H0 makes the
configuration port-aware. On PowerShell set `PLAYWRIGHT_PORT=3013` for the
process environment before invoking the same npm command. Before each
non-documentation commit, invoke the local `code-reviewer`, triage every
finding, and rerun affected tests. Push the slice, open its PR to
`feat/ai-first-semantic-starters`, poll checks and every review thread/reaction,
fix actionable findings, and restart the reviewer window after every follow-up
push. Squash-merge only after the required review signal. Update this plan with
branch, commit, PR, test output, decisions, and recovery information before
starting the next slice.

## Validation and Acceptance

Automated acceptance requires all focused tests and the full repository test,
lint, and typecheck gates to pass after every slice. H5A requires its real-local-
Supabase transactional tests; H5B requires the single-hazard family golden path;
H5C requires the default multi-hazard golden path and consent-loss regression;
and H5D requires the tuned golden path. H7-H13 each require their focused Chatty
browser journey on port 3013. H14 requires all New Game and Pixi Chatty browser
coverage and the complete five-level balancing matrix.

The human-visible acceptance scenarios are:

- A prompt asking for snow clumps, icicles, and falling branches produces three
  visibly distinct hazard types from coherent compatible assets.
- At Normal difficulty, two hazards may be visible simultaneously; at Very
  Hard, up to five may be visible, subject to warning reservations.
- Two snow clumps active together can travel at different seeded speeds, while
  icicles retain a different type-level base speed.
- Hazards enter from fully outside the top, left, or right edge. None enter from
  below, appear directly inside the playfield, or activate on the player.
- Straight, diagonal, weave, and horizontal-sweep movement are visible and
  replay deterministically from the same document and input sequence.
- "Spawn hazards more often" changes frequency without changing concurrency,
  type count, or difficulty label.
- "Add more hazards" changes concurrency without adding a type or changing
  frequency.
- "Make the game harder" moves one of five levels without erasing explicit
  frequency, concurrency, speed, or motion choices.
- "Make the icicles slower" changes only the named type. "Make movement less
  predictable" expands the bounded profile mix without enabling random,
  homing, bouncing, or bottom-entry behavior.
- A fourth type, sixth concurrent instance, unsafe request, revoked consent,
  low-confidence asset, invalid provider output, or tampered signed token fails
  closed with server-owned guidance and no partial project persistence.
- Simultaneous contacts remove at most one life during each 750 ms protection
  window, while non-colliding hazards remain active.
- A side-entry path that cannot provide 750 ms of projected visible travel to
  the player's current bounds is replaced or deferred, never spawned anyway.

Phase 1.5 is complete only when H0, H1-H5D, and H7-H14, including H3A-H3C and
H4A-H4G, are reviewed and merged into `feat/ai-first-semantic-starters`, the
branch contains latest `main`, all gates
pass, PR #255 is reviewed at its latest head and remains open/unmerged, the
manual runbook is checked in, and Tony explicitly accepts the observed result.

## Idempotence and Recovery

All seeded scheduling must be idempotent: the same normalized document, runtime
start state, delta sequence, and player inputs produce the same hazard choices
and motion. Re-running generated semantic index work without catalog or model
changes must produce no diff. Provider failures, invalid outputs, consent loss,
low confidence, and document-validation failures must return without partially
inserting a project or partially modifying a saved document.

Never recover by resetting hard, force-pushing, discarding another worktree's
changes, or weakening safety and validation. Preserve a failed slice branch and
record the exact failing command, last green commit, and changed files in
`Progress`. A future agent should fetch the recorded branch, inspect `git
status`, and resume from the failing test. If a shared published integration
branch cannot be rebased without history rewriting, merge latest `origin/main`
non-destructively and rerun both sides' focused tests.

Legacy one-hazard documents use one lightweight additive normalization adapter
to one type, one pool instance, straight top-entry behavior, and their prior
effective speed/frequency. Do not add a database migration or generalized
version framework. If the adapter cannot preserve a fixture or local game's
behavior, record the discovery and update that non-production document or
fixture explicitly rather than silently guessing.

## Interfaces and Dependencies

The exact TypeScript names may adapt during red/green work, but the information
and trust boundaries must remain equivalent to these shapes:

    type HazardEntryEdge = "top" | "left" | "right";
    type HazardMotionProfile =
      | "straight"
      | "diagonal"
      | "weave"
      | "horizontal-sweep";

    type ArcadeHazardType = {
      id: string;
      label: string;
      baseSpeed: number;
      speedVariation: number;
      spawnWeight: number;
      allowedEntries: HazardEntryEdge[];
      motionProfiles: HazardMotionProfile[];
    };

    type ArcadeHazardPoolMember = {
      entityId: string;
      hazardTypeId: string;
    };

    type ArcadeHazardTypeTuning = {
      speedMultiplier?: number; // 0.5 through 2.0, one decimal place
      spawnWeight?: number; // integer 1 through 5
      motionProfiles?: HazardMotionProfile[]; // non-empty validated subset
    };

    type ArcadeHazardConfiguration = {
      seed: string;
      poolCapacity: number; // integer 1 through 5
      types: ArcadeHazardType[];
      pool: ArcadeHazardPoolMember[];
      tuning?: {
        maxConcurrent?: number; // integer 1 through 5
        frequencyMultiplier?: number; // 0.5 through 2.0, one decimal place
        globalSpeedMultiplier?: number; // 0.5 through 2.0, one decimal place
        movementVariety?: "straight-only" | "mixed" | "varied";
        types?: Record<string, ArcadeHazardTypeTuning>;
      };
    };

    type SemanticHazardRequest = SemanticDescription;

    type TunedSemanticHazardRequest = SemanticHazardRequest & {
      speedHint?: "slow" | "normal" | "fast";
      motionHint?: HazardMotionProfile;
    };

    type SemanticStarterHazardTuning = {
      difficulty?: "very-easy" | "easy" | "normal" | "hard" | "very-hard";
      maxConcurrent?: 1 | 2 | 3 | 4 | 5;
      frequency?: "sparse" | "normal" | "frequent";
      globalSpeed?: "slow" | "normal" | "fast";
      movementVariety?: "straight-only" | "mixed" | "varied";
    };

    type SemanticHazardFamilySlots =
      | {
          family: "dodge_collect";
          collectible: SemanticDescription;
          catchObject?: never;
        }
      | {
          family: "catch_avoid";
          catchObject: SemanticDescription;
          collectible?: never;
        };

    type SemanticHazardSharedFields = {
      schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
      supportDisposition: "supported";
      suggestedGameName: string;
      childFacingSummary: string;
      theme: SemanticDescription;
      environment: SemanticDescription;
      player: SemanticDescription;
    };

    type SupportedSemanticHazardPlan = SemanticHazardSharedFields &
      SemanticHazardFamilySlots & {
        requestedHazardCount: 1 | 2 | 3; // normalized distinct descriptions
        hazards: SemanticHazardRequest[];
      };

    type TooManyHazardTypesSemanticIntent = {
      schemaVersion: typeof SEMANTIC_STARTER_INTENT_SCHEMA_VERSION;
      supportDisposition: "unsupported";
      family: null;
      suggestedGameName: null;
      childFacingSummary: string;
      reasonCode: "too_many_hazard_types";
      requestedHazardCount: number; // bounded integer 4 through 12
    };

    // Reuse the current two types unchanged; do not narrow their reason codes.
    type SemanticHazardDeclinedResult =
      | UnsupportedSemanticIntent // ambiguous_request | unsupported_mechanic
      | SafetyBlockedSemanticIntent // unsafe_content
      | TooManyHazardTypesSemanticIntent;

    // H5C default multi-hazard contract; H5B established the family union.
    type SemanticHazardPlanProviderResult =
      | SupportedSemanticHazardPlan
      | SemanticHazardDeclinedResult;

    // H5D final tuned provider contract.
    type SemanticHazardProviderResult =
      | (Omit<SupportedSemanticHazardPlan, "hazards"> & {
          hazards: TunedSemanticHazardRequest[];
          tuning?: SemanticStarterHazardTuning;
        })
      | SemanticHazardDeclinedResult;

    type SemanticHazardCompletenessResult =
      | { disposition: "complete" }
      | {
          disposition: "incomplete";
          reason:
            | "omitted_hazard_type"
            | "merged_distinct_hazard_types"
            | "too_many_hazard_types";
        };

Do not let the model populate `id`, numeric speed, variation, weight, entry
coordinates, seeds, asset IDs, or document operations. The model returns only
validated semantic descriptions and closed qualitative hints. Server code
creates IDs, numeric profiles, scheduling configuration, asset references, and
the complete game document.

Do not add a database, pgvector, physics, pathfinding, or random-number package.
Reuse the current server-only embedding client and generated catalog index. The
model never receives the catalog. Preserve the existing fake providers for
deterministic tests and extend them only with bounded fixtures.

## Artifacts and Notes

The predecessor is
`docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_1_EXEC_PLAN.md`. Phase 2
is `docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_2_EXEC_PLAN.md` and
must remain gated until this plan's manual acceptance. Historical starter plans
under `docs/Planning/archive/starter-creation/` are evidence, not executable
alternatives.

The target integration branch is `feat/ai-first-semantic-starters`, and its
open final PR is #255 targeting `main`. This plan does not authorize merging
that PR, deploying production Vercel or Supabase, changing external accounts or
secrets, or starting Phase 2.

H0 local evidence on `chore/playwright-configurable-port`:

    Red: playwright.config.test.ts received http://localhost:3000 when
    http://localhost:3013 was expected.
    Green: 1 focused file passed; 6 tests passed.
    Full suite: 82 files passed; 940 tests passed.
    Lint: exit 0.
    Typecheck: exit 0.
    Local code-reviewer: No findings.

The full-suite command scopes `FMS_FAKE_IMAGE_GENERATION=0` to Vitest because
the local file is configured for manual fake-image runs. The gitignored file
and its values are never committed or printed. The reviewer noted that H0 tests
configuration output rather than booting a real server; the accepted plan
deliberately assigns that integration proof to H1's port-3013 browser journey.

Revision note (2026-07-25): Initial Phase 1.5 plan authored from Tony's product
decisions. It adds bounded multi-type and multi-instance hazards, five
difficulty levels, independent tuning, per-instance speed variation, and
top/left/right off-screen motion while explicitly deferring bottom entry and
unbounded movement.

Revision note (2026-07-25): Completeness-review recommendations approved by
Tony. Added 750 ms hit protection and projected entry reaction time, concrete
motion and tuning bounds, no-backlog scheduling, exact boundary responses,
server-owned type identity, distinct asset requirements, atomic persistence,
scoped routing regressions, lightweight legacy adaptation, and
deterministic-test ownership. Phase 1 S5 is manually accepted; Phase 1.5
implementation remained pending the separate ExecPlan acceptance gate at this
checkpoint.

Revision note (2026-07-25): Tony accepted the finalized Phase 1.5 ExecPlan and
authorized autonomous implementation through its final integration slice. The
final H14 manual gate remains a hard stop before Phase 2 S6.

Revision note (2026-07-25): PR #261 review defined H3B's interim concurrency,
required a separate tested Playwright-port slice, assigned working-features
updates to every serial user-visible slice, and split Chatty customization into
H7-H13. Final integration is now H14; product scope and Tony's authorization
are unchanged.

Revision note (2026-07-25): Latest-head PR #261 review split the former H4 into
H4A five-level difficulty, H4B concurrency, H4C frequency, H4D speed, and H4E
motion. Each operation family now has one behavior, red test, branch, PR, and
review boundary; product scope and the H14 manual gate are unchanged.

Revision note (2026-07-25): Latest-head PR #261 review bounded H4B and H8 by
each document's actual static pool capacity. Concurrency edits can no longer
report success when runtime cannot display another simultaneous hazard; new
Phase 1.5 starters retain their five-member pool and full density range.

Revision note (2026-07-25): Latest-head PR #261 review extended authoritative
5–7 age fit through Chatty. H4G now introduces an authenticated, exhaustive edit
policy; H8-H13 add focused regressions so no later command can raise density,
frequency, speed, or motion beyond the young profile.

Revision note (2026-07-25): Latest-head PR #261 review assigned runtime
consumption and focused runtime tests to H4B-H4E. It also split the former H5
into separately reviewed persistence, family, default multi-hazard, and tuning
behavior with age-safe precedence and browser proof.

Revision note (2026-07-25): Latest-head PR #261 review defined catch/avoid as an
explicit semantic family with a required `catchObject` slot, distinct from
dodge/collect's `collectible`. H5B owns family routing, H5C requires the Zone 4
consent regression, and H5A requires Zone 2 atomic-persistence tests against
real local Supabase.

Revision note (2026-07-25): Latest-head PR #261 review authorized one narrow
H5A transactional creation RPC so project and initial version cannot diverge.
H5C now merges exact repeated hazard descriptions before distinct count
validation and before issuing any asset query.

Revision note (2026-07-25): Latest-head PR #261 review moved the minimum live,
default, age-safe multi-hazard route into H5C so no unused production planner
lands; H5D adds only requested tuning. H3B now requires focused Zone 3 Playwright
proof before pooled scheduling merges.

Revision note (2026-07-25): Latest-head PR #261 review moved Playwright port
isolation to prerequisite H0 so every browser-tested slice can use port 3013.
H1 now starts with a Zone 3 warning/entry journey instead of relying only on
runtime and render tests.

Revision note (2026-07-25): Latest-head PR #261 review defined speed precedence
as difficulty times named-or-global times seeded variation, attached PR #261's
external activation condition to H0 consistently, and assigned live multi-type
generation to H5C rather than H5D.

Revision note (2026-07-25): Latest-head PR #261 review added prerequisite H4G
so existing and future Chatty edits cannot overwrite a young profile before
H5C/H5D land. H3A now requires every type to configure `straight`, guaranteeing
the `straight-only` policy always has a valid motion path.

Revision note (2026-07-25): Latest-head PR #261 review hardened H4G against
client-document tampering. The Pixi action must load server-owned saved state,
reapply the complete young profile before every save, and prove the boundary in
a real-Supabase action test.

Revision note (2026-07-25): Latest-head PR #261 review now requires H4G to pass
only the ownership-checked saved document to the external provider and to save
with an atomic expected-version compare-and-swap. H1 defines `straight` as the
inward normal for top, left, or right so young side-entry types remain playable.

Revision note (2026-07-25): Latest-head PR #261 review moved final 30–500 px/s
vector-magnitude enforcement into H1 so every independently merged intermediate
state satisfies the safety contract; H3C and H4D reuse the same enforcement.
H4F and H5A now explicitly lock their own migration and generated database-type
files while active; H4G consumes H4F's persistence contract.

Revision note (2026-07-25): Latest-head PR #261 review requires H1 to recheck
the 750 ms reaction margin when each warning expires, makes relative concurrency
start from the effective difficulty baseline when no override exists, and moves
latest-main reconciliation into H14 before its verification and review gates.

Revision note (2026-07-25): Latest-head PR #261 review expanded H4G from the
Chatty action to every client-document persistence boundary. Direct saves and
image-preview acceptance must resolve server-owned age, reapply the full young
profile, validate, and use expected-version persistence.

Revision note (2026-07-25): Latest-head PR #261 review split atomic
expected-version persistence into Zone 2 slice H4F with a real-Supabase
concurrency red. The authoritative age-policy behavior is now H4G and consumes
H4F's reviewed save contract.

Revision note (2026-07-25): Latest-head PR #261 review added historical-version
restore to H4G's centralized authenticated save policy. A 5–7 restore retains
authorized historical content but reapplies and validates every current young
profile constraint before H4F persistence.

Revision note (2026-07-25): Latest-head PR #261 review split the former H5
bundle into H5A transactional persistence, H5B single-hazard family routing,
H5C default multi-hazard creation, and H5D requested tuning, each with its own
zone, red, branch, PR, and review. H6 is explicitly retired; the defined
customization slices remain H7-H13.

Revision note (2026-07-25): Latest-head PR #261 review requires H4F to migrate
every save caller and its expected-version state in the same CAS slice. Direct,
Chatty, repair, image, restore, and starter saves have no unprotected fallback;
H4G later adds age policy without repairing persistence rollout gaps.

Revision note (2026-07-25): Latest-head PR #261 review removed the undefined
starter creation-success event from H5A. The RPC atomically creates only the
project and initial document version, and its Zone 2 rollback test uses a null
document to trigger the version table's existing non-null constraint.

Revision note (2026-07-25): Latest-head PR #261 review defined relative speed
baselines for H4D and H10. An absent global override starts at neutral 1.0; an
absent named override starts from the inherited global value or neutral 1.0 and
then materializes its one-step named value.

Revision note (2026-07-25): Latest-head PR #261 review removed unobservable
future-axis fields from H4A. H4A adds only five-level difficulty; H4B, H4C, H4D,
and H4E introduce concurrency, frequency, speed, and movement fields only when
the same slice adds their operation and runtime proof.

Revision note (2026-07-25): Latest-head PR #261 review defined H3C variation as
`1 - v + 2vu` for deterministic `u` in `[0, 1)`. It also corrected the final
interfaces to retain full `SemanticDescription` retrieval signals and shared
supported-intent fields and to name global speed `globalSpeedMultiplier`.

Revision note (2026-07-25): Latest-head PR #261 review expanded H4G's complete
5–7 profile beyond difficulty and tuning. Guarded saves restore player speed
220 and current server-owned catch/avoid transform and collider geometry
idempotently, including direct, image-acceptance, and restore paths.

Revision note (2026-07-25): Latest-head PR #261 review identified the boundary
between H4G's fail-closed protected-ID policy and H13's requirement to add a new
hazard pool member. H13 now owns a narrow in-process trusted baseline built only
from the server-resolved entity after one age-profile scaling pass; all other
callers and all provider/client-supplied new IDs remain rejected, with persisted
legacy-young-game, idempotence, forgery, and atomic no-write regressions required.

Revision note (2026-07-25): Latest-head PR #261 review caught an unsafe narrowing
in the illustrative H5C/H5D provider unions. They now reuse the existing
unsupported and safety-blocked intent variants unchanged and add the hazard-count
decline as a third variant, with a regression that preserves dedicated encrypted
safety-event logging for `unsafe_content`.

Revision note (2026-07-25): PR #261 passed latest-head review and merged into the
integration branch, opening H0. H0 now has genuine port-override red/green
evidence and green local full gates; the living plan records the local fake-image
test-mode interaction and leaves review, PR, and merge accurately pending.

Revision note (2026-07-26): H3A implementation established the bounded type and
static-pool contract, five-member starter output, weighted allocation, and the
single-member legacy adapter. Local review enforced the already locked slice
boundary by removing every future tuning field; H4B-H4E remain the sole owners
of concurrency, frequency, speed, and movement overrides and their invariants.

Revision note (2026-07-28): PR #286 completed latest-head review and merged the
H14 automated integration evidence and manual runbook into the integration
branch. This checkpoint records that merge and the measured retrospective while
leaving H14 and the manual gate unchecked until PR #255 completes its own
latest-head review and Tony explicitly accepts the manual results.

Revision note (2026-07-28): PR #255's first full Phase 1.5 review identified an
existing E2E semantic-completeness switch missing from the two canonical
environment inventories. The follow-up documents that switch without changing
provider, Playwright, prompt-routing, or production behavior. Required local
review returned no findings, and the exact-worktree full suite, lint, typecheck,
format, and inventory checks pass; H14 remains open for the follow-up and final
exact-head review.

Revision note (2026-07-28): PR #288 passed latest-head review and merged the
environment-inventory correction as `d678344`; PR #255 then reported no issues
on that integration head. The final planning checkpoint intentionally leaves
H14 pending until its merge creates the terminal integration head and PR #255
reviews that exact head. That reviewer result must be recorded on PR #255
without another repository push; Tony's separate manual gate remains unchecked.

Revision note (2026-07-28): PR #255's review of terminal checkpoint `ac769ca`
identified a production-provider response shape already observed in the Phase 1
interpreter: Claude can wrap an otherwise valid completeness result in one
whole-response `json` fence. The bounded follow-up accepts only that complete
wrapper, continues to reject surrounding prose, and does not change prompt
vocabulary, routing, safety policy, or fake-provider behavior. Its genuine unit
red returned `invalid_output` for the fenced complete result; the focused green
passes all 9 completeness tests. The unchanged action suite passes 69/69 after
an initial load-related timeout, the two-worker full suite passes 88 files and
1,519 tests, lint and typecheck pass, and required local review reports no
findings. Merging and reviewing the follow-up will create one new frozen
integration head for PR #255; H14 and Tony's manual gate remain unchecked until
that exact-head review completes.

Revision note (2026-07-29): PR #290 merged the bounded completeness-response
correction as `dd0a6ba`, and PR #255's exact-head review reported no major
issues with every thread resolved. Tony then accepted the Phase 1.5 manual
result and explicitly authorized autonomous Phase 2 S6-S9 implementation.
