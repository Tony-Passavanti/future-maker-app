# AI-First Semantic Starter Creation, Phase 1: Dodge/Collect Vertical Slice (S1-S5)

This ExecPlan is a living document. The sections `Progress`, `Surprises &
Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be updated as
work proceeds. Maintain it in accordance with `docs/development/PLANS.md`. Every
implementation slice still begins with the concise TDD slice plan required by
`AGENTS.md`.

## Purpose / Big Picture

Children should be able to describe a game naturally without knowing the exact
words hidden in a regular expression or asset tag. After this phase, a prompt
such as "Make a snowy mountain game where a sled courier collects lantern
tokens and dodges snow clumps" is interpreted as a dodge/collect game with a
snowy setting, courier player, lantern collectible, and snow hazard. The server
then finds the closest compatible and visually coherent assets in the shared
catalog and builds the game. Word order, reasonable synonyms, adjectives,
minor misspellings, and childlike grammar must not cause the request to fall
back to an unrelated theme.

This phase intentionally proves the new architecture with one complete game
family before other families move. Tony has authorized autonomous execution
through S5. After S5 is merged into the integration branch, Tony will manually
test dodge/collect. Work must then stop until he explicitly accepts the result.
After that acceptance, the linked Phase 1.5 hazard-variety plan at
`docs/Planning/ARCADE_HAZARD_VARIETY_PHASE_1_5_EXEC_PLAN.md` may begin when Tony
also accepts it. Phase 2 at
`docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_2_EXEC_PLAN.md` owns
S6-S9 and may not begin before Phase 1.5 implementation and manual acceptance.

## Progress

- [x] (2026-07-24) PR #254 merged into `main` as the shared-asset baseline.
- [x] (2026-07-24) Phase 1 plan authored on the integration branch.
- [x] (2026-07-24) Historical starter-creation plans moved under
      `docs/Planning/archive/starter-creation/` and indexed as non-executable.
- [x] (2026-07-24) S1 implemented locally on
      `feat/semantic-intent-contract`: the predicted missing-module red was
      captured, 12 focused contract tests passed, and the 75-file/838-test full
      suite, lint, and typecheck passed after local-review fixes. Final local
      review and GitHub review remain.
- [x] (2026-07-24) S1 PR #256 opened against the integration branch. GitHub
      review found that short catalog IDs embedded in prose escaped the first
      boundary implementation; the failing `gem-01` regression was captured,
      boundary-aware matching replaced the length heuristic, and focused/full
      tests, lint, and typecheck returned green. Follow-up review remains.
- [x] (2026-07-24) S1 PR #256's next review found that parseable document JSON
      could be hidden in a string slot. The predicted regression failed, the
      validator now rejects embedded parseable object/array payloads, including
      prose- and fence-wrapped JSON, without banning ordinary braces. Focused
      and full tests, lint, and typecheck returned green. Follow-up review
      remains.
- [x] (2026-07-24) S1 PR #256's subsequent review found that an already
      oversized provider string still entered deeper document scanning. A red
      regression proved the extra inspection, length failures now short-circuit,
      and 12 focused tests plus the 75-file/838-test full suite, lint, and
      typecheck passed. Follow-up review remains.
- [x] (2026-07-24) S1 PR #256's following review found the equivalent
      boundedness gap for oversized semantic arrays. A red regression captured
      the 17 unwanted per-entry issues, oversized lists now stop after their
      single `array-too-long` issue, and 13 focused tests plus the
      75-file/839-test full suite, lint, and typecheck passed. Follow-up review
      remains.
- [x] (2026-07-24) S1 PR #256's next review found two remaining malformed-model
      boundaries: non-HTTP URL schemes and unbounded unknown-field diagnostics.
      Two genuine red regressions captured both gaps; generic `scheme://`
      references are now forbidden and unknown-field reporting stops after
      eight entries. Fifteen focused tests plus the 75-file/841-test full suite,
      lint, and typecheck passed. Follow-up review remains.
- [x] (2026-07-24) S1 PR #256's subsequent URL review supplied non-slash
      schemes (`javascript:`, `mailto:`, and `blob:`) that escaped the generic
      `scheme://` check. The expanded regression failed, the boundary now
      rejects a scheme token whose colon is immediately followed by content
      while preserving ordinary `label: description` prose, and all 15 focused
      tests plus the 75-file/841-test full suite, lint, and typecheck passed.
      One initial full-suite run had a transient Supabase insert response in an
      unrelated rename test; that test and the complete suite passed on rerun.
      Follow-up review remains.
- [x] (2026-07-24) Local review of that URL follow-up identified spaced
      non-slash forms such as `javascript: alert(1)`. The genuine red was
      captured, known `blob`, `data`, `file`, `javascript`, and `mailto`
      schemes are now rejected even with post-colon whitespace, and all 15
      focused tests plus the 75-file/841-test full suite, lint, and typecheck
      passed. Follow-up review remains.
- [x] (2026-07-24) S1 PR #256's next review found `Object.keys` still
      materialized every unknown key before the diagnostic loop stopped. A
      genuine red Proxy regression proved descriptor inspection continued past
      the cap; validation now iterates own enumerable keys and exits after eight
      unknown fields without allocating a key array. Sixteen focused tests plus
      the 75-file/842-test full suite, lint, and typecheck passed. One initial
      full run hit an unrelated transient Supabase seed response; the focused
      test and full rerun passed. Follow-up review remains.
- [x] (2026-07-24) Local review found inherited enumerable keys could still be
      traversed without bound because only own unknown fields advanced the cap.
      A genuine red custom-prototype Proxy regression captured the traversal;
      total candidate inspection now stops at the schema key count plus eight.
      Seventeen focused tests plus the 75-file/843-test full suite, lint, and
      typecheck passed. Follow-up review remains.
- [x] (2026-07-24) Local re-review found host matching lacked a right token
      boundary and could reject valid hosts as prefixes of longer identifier or
      version text. Genuine red suffix regressions were captured, named and IP
      host matches now require a complete host/port/path token, and all 15
      focused tests plus the 75-file/841-test full suite, lint, and typecheck
      passed. Follow-up review remains.
- [x] (2026-07-24) S1 PR #256's next review found scheme-less resource forms
      such as `custom-player.png` and `www.example.com/player.png`. The genuine
      red was captured, filename- and `www`-shaped references are now rejected,
      and all 15 focused tests plus the 75-file/841-test full suite, lint, and
      typecheck passed. Follow-up review remains.
- [x] (2026-07-24) Local review extended scheme-less URL coverage to bare
      hosts and host paths such as `example.com/player` and
      `cdn.example.net/assets/player`. The genuine red was captured, bounded
      hostname-shaped references are now rejected, and all 15 focused tests
      plus the 75-file/841-test full suite, lint, and typecheck passed. One
      initial full run had another unrelated transient Supabase response in a
      restore-document test; its focused rerun and the complete rerun passed.
      Follow-up review remains.
- [x] (2026-07-24) Local re-review found that scheme-less IPv4 and bracketed
      IPv6 host paths escaped alphabetic-host detection. The genuine red was
      captured for loopback examples, bounded IP-host patterns were added, and
      all 15 focused tests plus the 75-file/841-test full suite, lint, and
      typecheck passed. Follow-up review remains.
- [x] (2026-07-24) Local re-review found `_` and `-` were incorrectly treated
      as punctuation before embedded IP/scheme-like identifier text. Genuine
      red regressions captured `version_...` and `release-...` examples, those
      identifier characters are now excluded from token prefixes, and all 15
      focused tests plus the 75-file/841-test full suite, lint, and typecheck
      passed. Follow-up review remains.
- [x] (2026-07-24) Local re-review showed the raw IP shapes both over-rejected
      invalid version-like text and missed IPv4-mapped IPv6. Genuine red tests
      captured the false positives and mapped address. IP candidates now pass
      actual bounded IPv4-octet or URL IPv6 parsing before rejection, and all
      15 focused tests plus the 75-file/841-test full suite, lint, and typecheck
      passed. Follow-up review remains.
- [x] (2026-07-24) Local re-review found punctuation-wrapped scheme and IP
      references escaped start/whitespace-only boundaries. The genuine red was
      captured for parenthesized and `host=` examples, bounded non-identifier
      prefixes now admit punctuation while excluding IPv6-internal colons, and
      all 15 focused tests plus the 75-file/841-test full suite, lint, and
      typecheck passed. Follow-up review remains.
- [x] (2026-07-24) S1 PR #256 received the required reviewer `+1` on commit
      `156ce11`, then squash-merged into `feat/ai-first-semantic-starters` as
      `8059603`. Recovery point: S2 starts from that integration commit; PR #256
      and its resolved threads preserve the complete review trail.
- [x] S1: Add typed semantic-intent contracts and the evaluation corpus.
- [ ] (2026-07-24) S2 started on `feat/semantic-starter-interpreter`. Behavior:
      a safe consent-authorized free-form prompt is interpreted into a validated
      semantic intent before semantic regex routing. Zone 1, unit test. First
      red: `app/(app)/my-games/actions.unit.test.ts` — `returns a validated
dodge/collect semantic intent for the snowy sled-courier prompt`; it fails
      because the preview action has no semantic interpreter path. Embeddings,
      asset ranking, generated documents, other families, and boundary redesign
      are out of scope. Likely files are `semanticInterpreter*`, `actions.ts`,
      its unit test, and this plan.
- [x] (2026-07-24) S2 red captured: the snowy anchor returned the old bounded
      retry card instead of a semantic plan. The interpreter now parses and
      validates the S1 union, retries invalid output once with consent recheck,
      returns bounded invalid/unavailable results, and routes supported
      dodge/collect previews before deterministic semantic matching. The signed
      token carries the validated intent server-side; all semantic strings pass
      output safety again before preview and token acceptance. A no-consent
      regression proves no provider call occurs. Fifty-six focused tests plus
      the 76-file/849-test full suite, lint, and typecheck passed. Local review
      remains.
- [x] (2026-07-24) S2 local review found two P1 control-flow issues. A malicious
      provider safety-block summary reached child-visible/logged fields, and an
      `unsupported` semantic result fell through to deterministic or legacy AI
      routing. Genuine red regressions captured both. Safety blocks now use
      server-owned refusal copy, while unsupported is logged and returned as a
      terminal bounded decline after one provider call. Fifty-eight focused
      tests plus the 76-file/851-test full suite, lint, and typecheck passed.
      Local re-review returned no findings. PR creation and GitHub review remain.
- [x] (2026-07-24) S2 GitHub review on PR #257 found that a structurally valid
      supported intent rejected by the post-model safety boundary returned no
      child-visible retry guidance. A genuine red regression captured the null
      message. The unsafe-output branch now returns bounded server-owned retry
      copy without exposing provider text. The 59-test focused suite and the
      76-file/852-test full suite, lint, and typecheck passed. Fresh local and
      GitHub review remain before merge. The mandatory local follow-up review
      returned no findings.
- [x] (2026-07-24) S2 PR #257 received the required reviewer `+1` on follow-up
      commit `9a459fb`, with its finding resolved and no open threads, then
      squash-merged into `feat/ai-first-semantic-starters` as `b0b4874`.
      Recovery point: S3 starts from that integration commit; PR #257 preserves
      the complete test-first and review trail.
- [x] S2: Add the AI-first interpreter behind a strict server boundary.
- [ ] (2026-07-24) S3 started on `feat/semantic-asset-index`. Behavior: reject
      a semantic asset index whose catalog fingerprint does not match the
      current server-owned catalog. Zone 1, unit test. First red:
      `lib/game-engine/semantic-assets/embeddings.test.ts` — `rejects an index
generated from a different catalog fingerprint`; it fails because no
      semantic index metadata contract, loader, fingerprint validation, or
      embedding adapter exists. Ranking, selection, starter wiring,
      Supabase/pgvector, child-text persistence, new assets, and non-dodge game
      families are out of scope. Likely files are new semantic-assets modules,
      the generation script and artifact, package/environment documentation,
      tests, and this plan. S3 uses the accepted small server-only `fetch`
      adapter and adds no runtime package dependency.
- [x] (2026-07-24) S3 red captured: the named focused test could not import the
      missing semantic embedding module. The green path added strict index
      metadata/vector validation, bounded production and deterministic fake
      embedding clients, controlled catalog source text, content-addressed
      fingerprints, eligibility filtering, and incremental vector reuse. The
      first live 256-entry generation failed safely because its valid float
      response exceeded the initial 1 MB ceiling; a genuine regression test
      captured that failure, and the still-bounded 16 MB ceiling now admits the
      configured catalog batch. Generation then produced 256 validated
      `text-embedding-3-small` vectors at 1536 dimensions. A second run reported
      the artifact current and produced no diff. Fifteen focused tests, the
      79-file/867-test full suite, lint, and typecheck pass. Local review remains.
- [x] (2026-07-24) S3 local review found two P1 trust-boundary gaps and one P2
      resource-bound gap: production provider/index imports were not explicitly
      server-only, the loader trusted a matching top-level fingerprint without
      proving exact entry coverage and source hashes, and response size was
      checked only after buffering. Genuine red regressions captured missing
      server modules, forged coverage/hash metadata, and an oversized chunked
      response. Production imports now cross `server-only` modules, runtime and
      generator validation recompute exact catalog membership plus source
      hashes, and provider responses are byte-capped while streaming and
      cancelled on overflow. Eighteen focused tests and idempotent 256-entry
      regeneration pass. The 79-file/870-test full suite, lint, and typecheck
      also pass. Fresh local re-review returned no findings.
- [x] (2026-07-24) Before S3 push, the generated artifact was found to be
      review-hostile at roughly 396,000 pretty-printed lines. A genuine red
      serialization regression now requires deterministic compact JSON. The
      artifact remains a validated 256-entry/1536-dimension index but is one
      line and approximately 7.6 MB; a second generation is still idempotent.
      Nineteen focused tests plus the 79-file/871-test full suite, lint, and
      typecheck pass. Follow-up local review returned no findings before the
      local unpublished commit was amended.
- [x] (2026-07-24) S3 GitHub review on PR #258 found the runtime embedder used
      the 80-character synonym/qualifier bound for the main description even
      though S1 validates descriptions through 160 characters. Genuine red
      boundary regressions now prove 160 is accepted and 161 is rejected, with
      list text remaining capped at 80. Twenty focused tests, the 79-file/
      872-test full suite, lint, and typecheck pass. Fresh local and GitHub
      review remain before merge. The mandatory local follow-up review returned
      no findings.
- [x] (2026-07-24) S3 follow-up GitHub review found a normal Prettier run
      would expand the intentionally compact generated artifact. The genuine
      red `npx prettier --check` reported the artifact unformatted; after adding
      the exact generated path to `.prettierignore`, the same check passes and
      the artifact remains one line. The 79-file/872-test full suite, lint, and
      typecheck pass. Repository-wide `npm run format:check` still reports the
      pre-existing 140-file formatting baseline, but the generated artifact is
      absent from that warning list. Fresh local review returned no findings;
      GitHub follow-up review remains.
- [x] (2026-07-24) S3 PR #258 received the required reviewer `+1` on latest
      commit `bef7f77`, with all findings resolved, then squash-merged into
      `feat/ai-first-semantic-starters` as `f1cebd6`. Recovery point: S4 starts
      from that integration commit; PR #258 preserves the generator, artifact,
      trust-boundary, and review trail.
- [x] S3: Add the generated semantic asset index and embedding adapter.
- [x] (2026-07-24) S4 implemented locally on
      `feat/semantic-asset-resolver`. Behavior:
      compatible semantic candidates resolve to one coherent snowy
      dodge/collect asset set. Zone 1, unit test. First red:
      `lib/game-engine/semantic-assets/resolveAssetSet.test.ts` — `selects a
coherent snowy set for semantically described dodge/collect slots`; it
      fails because S3 provides vectors but no hard-filtered joint resolver,
      confidence, diagnostics, or fallback contract. Starter/action wiring,
      persistence, UI/E2E, new art, other families, and remote vector storage
      are out of scope. Likely files are a new resolver and tests under
      `semantic-assets/`, a narrow `sharedAssetSelection.ts` adaptation only if
      required, and both ExecPlans.
- [x] (2026-07-24) S4 red captured the missing `resolveAssetSet` module. Green
      adds hard role/style/usage/animation filters; hybrid alias, morphology,
      vector, and theme scoring; joint pack-coherent selection; explicit
      per-role thresholds; null safe fallback; score-component diagnostics;
      and stable ID tie-breaking. Local review found and resolved three issues:
      low-confidence pack displacement, diagnostics without a server-only
      boundary, and non-finite cosine overflow. Their regressions bring the
      focused suite to 10 tests, including the accepted snowy catalog IDs. Full
      verification passes 80 files / 882 tests, lint, and typecheck. Fresh
      local review returned no findings; the PR reviewer loop remains.
- [x] (2026-07-24) S4 GitHub review on PR #259 found vector-only synonym
      confidence was calibrated to identical vectors and `-ies` morphology did
      not restore `y`. Both findings were reproduced with failing tests, then
      fixed with explicit per-role thresholds calibrated to a cosine-0.8 match
      and `berries`/`berry` normalization. Focused coverage is now 11 tests;
      follow-up local review returned no findings. The first full rerun had an
      unrelated consent-insert upstream failure in `imagePreview.test.ts`; its
      focused retry passed, followed by a clean 80-file / 883-test full run.
      Lint and typecheck pass. Follow-up GitHub review remains.
- [x] (2026-07-24) S4 follow-up GitHub review found top-six per-slot pruning
      could hide a coherent pack. A failing seventh-ranked-pack regression now
      keeps each globally shortlisted pack's best representative. Local review
      then found the resulting search needed an explicit growth bound. A
      failing 30-pack regression led to a deterministic top-ten coherent-pack
      shortlist plus six per-slot leaders, capping joint search at 16 candidates
      per slot / 65,536 combinations. Focused coverage passes 13 tests; full
      verification passes 80 files / 885 tests, lint, and typecheck. Fresh
      local review returned no findings; latest-push GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found e-ending inflections such
      as `prizes`/`prize` lost lexical overlap. A failing regression led to
      bounded morphology variants that preserve terminal `e`. Local review
      then found symmetric expansion could turn controlled catalog noun `seed`
      into request token `see`; a failing non-match regression made expansion
      directional from request to catalog and tightened short `-ed` handling.
      Focused coverage passes 15 tests. One full run had an unrelated upstream
      event-insert failure in `sessionDetail.test.ts`; its focused retry passed,
      followed by a clean 80-file / 887-test run. Lint and typecheck pass; fresh
      local review returned no findings. Latest-push GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found a fixed ten-pack shortlist
      could still omit an eleventh-ranked partial-coherence winner. Two failing
      regressions led to an exact optimizer over the 15 set partitions of four
      slots. It evaluates every pack's best candidate per required slot with
      work linear in pack count, eliminating both arbitrary pack cutoffs and
      Cartesian growth. Focused coverage passes 16 tests, including 30-pack
      scale and eleventh-pack correctness. Fresh local review returned no
      findings. Repeated full runs encountered unrelated upstream setup-write
      failures in `restoreDocument.test.ts` and `sendMessage.test.ts`; the
      focused retry passed, then the complete suite passed 80 files / 888 tests
      with two workers. Lint and typecheck pass. Latest-push GitHub review
      remains.
- [x] (2026-07-24) S4 latest-push GitHub review found orthogonal cosine was
      shifted from zero to `0.5`, allowing weak generic lexical overlap to look
      confident. A failing orthogonal-vector/one-of-three-token regression led
      to cosine clamped directly to `[0, 1]` and thresholds recalibrated so a
      cosine-0.8 synonym remains confident while exact aliases still dominate.
      Focused coverage passes 17 tests; full verification passes 80 files / 889
      tests with two workers, lint, and typecheck. Fresh local review returned
      no findings. Latest-push GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found joining theme synonyms
      diluted exact alternatives. A failing `winter`/`snowy`/`icy` near-tie
      regression led theme descriptions, synonyms, and visual qualifiers to be
      scored independently with maximum affinity. Focused coverage passes 18
      tests; full verification passes 80 files / 890 tests with two workers,
      lint, and typecheck. Fresh local review returned no findings. Latest-push
      GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found singular requests did not
      match safe plural catalog aliases. The first fix reproduced and covered
      `garden lane`/`garden lanes`; local review then caught ambiguous terminal
      `s` words such as `new`/`news`. A second failing regression led to weighted
      request-token coverage: catalog-side noun-plural normalization is weak
      evidence that requires contextual support, while request-side inflection
      remains full evidence and reverse catalog verb expansion stays forbidden.
      Focused coverage passes 20 tests; full verification passes 80 files / 892
      tests with two workers, lint, and typecheck. Fresh local review returned
      no findings. Latest-push GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found generic role labels could
      supply false lexical confidence, including plural forms such as
      `backgrounds`, `players`, `prizes`, and `hazards`. Singular and plural
      failing regressions led semantic tokenization to remove the bounded
      server-owned role vocabulary after safe noun-form normalization. Focused
      coverage passes 22 tests; full verification passes 80 files / 894 tests
      with two workers, lint, and typecheck. Fresh local review returned no
      findings; latest-push GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found the inverse ambiguity:
      request-side `news` could normalize to controlled alias `new` at full
      weight. A failing `garden news`/`garden new` regression led the bounded
      noun normalizer to preserve the known non-plural token `news` in both
      directions. Focused coverage passes 23 tests; full verification passes
      80 files / 895 tests with two workers, lint, and typecheck. Fresh local
      review returned no findings; follow-up GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found unconditional dropped-`e`
      derivation made bakery `icing` an exact lexical match for unrelated
      `ice`. The first failing regression removed that form, then local review
      caught the valid contextual `garden gliding`/`garden glide` case. A second
      failing regression led dropped-`e` `-ing` matches to contribute only weak
      evidence: insufficient alone, but usable when another meaningful token
      agrees. Focused coverage passes 25 tests. The first full run had an
      unrelated upstream child-insert failure in `actions.test.ts`; its focused
      retry passed, followed by a clean 80-file / 897-test run with two workers.
      Lint and typecheck pass; fresh local review returned no findings.
      Follow-up GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found catalog-wide metadata
      such as `arcade`, `overhead`, and `child-safe` could survive role-label
      filtering and make generic requests look asset-specific. A failing
      `arcade player` regression led those bounded server-owned metadata tokens
      to be excluded from lexical evidence alongside role boilerplate. Focused
      coverage passes 26 tests; full verification passes 80 files / 898 tests
      with two workers, lint, and typecheck. Fresh local review returned no
      findings; follow-up GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found role-wide procedural
      metadata remained: every eligible hazard carries `avoid`, making that
      generic description an exact lexical match. The first failing regression
      tried catalog-frequency exclusion; local review proved that would both
      erase meaningful shared themes such as `snow` and miss a lone candidate.
      Two failing regressions replaced it with structured per-slot procedural
      vocabulary (`catcher`, collect/score/target terms, and `avoid`) while
      preserving shared semantic themes. Focused coverage passes 28 tests; full
      verification passes 80 files / 900 tests with two workers, lint, and
      typecheck. Fresh local review returned no findings; follow-up GitHub
      review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found eight player records use
      generic `main object` metadata, allowing `main character` to retain an
      exact `main` token after boilerplate filtering. A failing regression added
      `main` to the structured player procedural vocabulary. Focused coverage
      passes 29 tests; full verification passes 80 files / 901 tests with two
      workers, lint, and typecheck. Fresh local review returned no findings;
      follow-up GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found a generic description
      such as `environment with obstacles` could reduce to connective `with`
      and exactly match unrelated catalog text. A failing regression introduced
      a bounded lexical stopword set; local review then found representative
      conjunctions and spatial prepositions still exposed the same path. A
      seven-case failing matrix (`but`, `near`, `over`, `under`, `around`,
      `through`, `between`) expanded the bounded function-word vocabulary.
      Focused coverage passes 37 tests; full verification passes 80 files / 909
      tests with two workers, lint, and typecheck. Fresh local review returned
      no findings; follow-up GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found standalone negation could
      remain after role/function-word filtering: `background with no obstacles`
      reduced to `no` and matched unrelated `no text` metadata. The first
      three-case failing matrix filtered `no`, `not`, and `never`; local review
      then caught that deleting negation inverted `no snow` into positive
      `snow`. Two more failing regressions led negated request phrases to
      contribute no lexical evidence, while catalog text remains intact.
      Local review then caught the mirror case: positive `readable text` matched
      the current catalog-shaped phrase `no readable text`. Its failing
      regression first made whole negated phrases ineligible; latest-push
      GitHub review then caught that this also discarded affirmative context in
      `tidy bakery counters with no readable labels`. A final failing regression
      scopes negation conservatively: meaningful tokens before the first
      negation remain, while the negation and suffix provide no lexical
      evidence. Local review then found `without` still inverted request and
      catalog meanings because it remained a connective; request- and
      candidate-side failing regressions moved it into the negation-boundary
      set. Focused coverage passes 46 tests. The first full run had an unrelated
      Supabase fixture failure in `projectsRls.test.ts`; its focused retry
      passed, followed by a clean 80-file / 918-test run with two workers. Lint
      and typecheck pass; fresh local review returned no findings. Follow-up
      GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found current catalog alias
      `leaf` did not match child wording `leaves`. A failing regression extended
      noun normalization with `-ves` candidates; local review then proved the
      generic rule could invent `cafe` from `caves`. A second failing regression
      replaced suffix guessing with an explicit `leaves` to `leaf` irregular
      noun map. Focused coverage passes 48 tests; full verification passes 80
      files / 920 tests with two workers, lint, and typecheck. Fresh local
      review returned no findings; follow-up GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found past-tense doubled
      consonants were not collapsed, so actual catalog alias `star page` did not
      match `starred page` without vector help. A failing regression applied the
      existing bounded doubled-consonant rule to `-ed` stems. Focused coverage
      passes 49 tests; full verification passes 80 files / 921 tests with two
      workers, lint, and typecheck. Fresh local review returned no findings;
      follow-up GitHub review remains.
- [x] (2026-07-24) S4 latest-push GitHub review found resolver compatibility did
      not enforce optional `batchId` and `licenseType`, allowing an alternate
      catalog entry without provenance into ranking. The existing hard-filter
      test failed after adding an unprovenanced exact match; non-empty batch and
      license metadata are now required before ranking. Focused coverage remains
      49 tests; full verification passes 80 files / 921 tests with two workers,
      lint, and typecheck. Fresh local review returned no findings; follow-up
      GitHub review remains.
- [x] (2026-07-24) S4 PR #259 received the required latest-head reviewer
      `+1`, with no unresolved threads, and squash-merged into
      `feat/ai-first-semantic-starters` as `a0f4510`. Recovery point: S5 starts
      from that integration commit; PR #259 preserves the complete resolver
      calibration and review trail.
- [x] S4: Add the compatible, coherent hybrid asset resolver.
- [x] (2026-07-24) S5 started on
      `feat/semantic-dodge-collect-integration`. Behavior: confirming a safe,
      consented dodge/collect proposal builds the saved game from the four
      semantically resolved asset roles. Zone 1, integration test. First red:
      `lib/starter-prompts/semanticDodgeCollectGeneration.server.test.ts` â€”
      `builds the snowy sled-courier document from fake semantic embeddings`;
      it failed because no orchestration path embedded the interpreted slots,
      resolved all four roles, and supplied those choices to the document
      builder. Other game families, new catalog assets, safety-policy changes,
      and S6+ are out of scope. Likely files were semantic generation and
      tests, starter generation, the confirm action and tests, focused E2E,
      working-features documentation, and both ExecPlans.
- [x] (2026-07-24) S5 local implementation connects the validated signed
      dodge/collect intent to runtime embeddings, the generated server-owned
      index, the exact S4 resolver, and the existing manifest-copying builder.
      All four required slots must be confident; provider/index/selection
      failures return before project insertion. The final generated document
      is normalized before the project write and is normalized again at the
      existing save boundary. The anchor integration test uses a fake
      interpreter and fake embedder while the focused Playwright test exercises
      preview, confirmation, persistence, and rendering with deterministic
      server test providers. Focused unit/integration coverage passes 125
      tests; the full suite passes 81 files / 922 tests; lint and typecheck
      pass; the focused Playwright test passes 1/1. The first browser attempt
      hit a worktree-only Turbopack external-junction error; the documented
      Webpack dev mode on port 3011 passed without changing the app path.
      Local review found that the first tests only proved unordered manifest
      membership and that an accidental formatting pass added unrelated churn.
      The churn was removed, and both integration and E2E coverage now assert
      background/player/catch/avoid entity-to-catalog assignments directly.
      Focused re-review passed 56 tests and returned no findings; the complete
      81-file / 922-test suite and focused Playwright test passed again.
- [x] (2026-07-24) S5 commit `8e55837` was pushed and opened as PR #260
      targeting `feat/ai-first-semantic-starters`. Recovery point: resume from
      that PR/branch and complete its required checks and latest-push reviewer
      cycle before squash-merging into the integration branch.
- [x] (2026-07-24) PR #260 review found the globally enabled snowy E2E fake
      intercepted every non-snowy starter prompt before its established test
      route. A genuine red changed the existing laundry-castle fake-planner
      action test to run under the snowy fixture and reproduced bounded retry
      output instead of a plan. The fixture gate now enables semantic routing
      only for the anchor prompt and preserves prior routing for every other
      E2E prompt. The red test, the 56-test focused suite, lint, and typecheck
      pass. All 11 tests in `tests/e2e/new-game.spec.ts` pass under the shared
      fake-provider configuration, including the role-aware snowy anchor.
      The 81-file / 922-test full suite also passes, and fresh local review
      returned no findings. Latest-push GitHub review remains before merge.
- [x] (2026-07-24) PR #260 follow-up review found expected low-confidence
      resolver outcomes were collapsed into a generic service failure. A
      genuine confirmation red required bounded server-owned rewording guidance
      and reproduced the generic error. Low confidence now returns
      `needs_new_prompt` with the existing plan classification and writes only
      the categorical `{ status: "low_confidence" }` operator breadcrumb;
      invalid runtime requests remain server errors. The regression proves the
      breadcrumb contains no prompt text. The focused 56-test suite, lint, and
      typecheck pass; the 81-file / 922-test full suite also passes. Fresh local
      review returned no findings; latest-push GitHub review remains.
- [x] (2026-07-24) PR #260 received the required reviewer `+1` on latest commit
      `7d7bc15`, with both review findings resolved and no open threads, then
      squash-merged into `feat/ai-first-semantic-starters` as `1b9a14f`.
      Recovery point: the integration branch contains S1-S5 and PR #260
      preserves the complete implementation and review trail.
- [x] (2026-07-24) The integration branch fetched current `origin/main` at
      `bc9a5a8`; that commit is already its exact merge base and ancestor, so no
      merge or history rewrite was required. Integration verification passes
      81 files / 922 tests, lint, and typecheck. The full 11-journey
      `new-game.spec.ts` run passed 10 journeys; its first cold Webpack compile
      exceeded an existing 15-second redirect timeout, and the same warmed test
      immediately passed 1/1. The semantic anchor passed in the full run.
- [x] (2026-07-24) Added the Phase 1 manual test runbook at
      `docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_1_MANUAL_TEST_RUNBOOK.md`
      with local setup, the snowy anchor, nine varied prompts, per-role visual
      expectations, mechanics checks, and privacy-safe diagnostic instructions.
      Draft integration PR #255 update and latest-push review remain.
- [x] (2026-07-24) Draft PR #255 review found that the legacy pre-provider
      planner policy rejected the documented `jungle runner` character synonym
      before semantic interpretation. The first failing action regression
      reproduced `not_attempted_ineligible`. A narrowly scoped semantic input
      policy now permits `runner` only as the acting dodge/collect character;
      all other legacy restrictions remain. Three additional genuine failing
      regressions prove that an email-bearing runner prompt, `runner game`, and
      `endless runner` remain blocked before provider fetch. The signed-token
      revalidation path uses the same semantic source policy. Focused coverage
      passes 124 tests; full verification passes 81 files / 926 tests, lint,
      and typecheck. Local review raised and verified the privacy and
      runner-genre boundaries, then returned no findings. Latest-push PR #255
      GitHub review remains; the manual gate is unchanged and unchecked.
- [x] (2026-07-24) Draft PR #255 received the required reviewer `+1` on
      implementation commit `b456812`, with its runner-routing finding resolved
      and no open review threads. This evidence-only plan checkpoint is the
      final integration-branch change before manual testing; its latest-head
      reviewer cycle remains. PR #255 stays draft, open, and unmerged, and the
      manual gate remains unchanged and unchecked.
- [x] (2026-07-24) The evidence-only PR #255 review found the environment
      manifest still described `OPENAI_API_KEY` as an offline-index dependency,
      despite S5 using it to embed validated semantic asset queries at runtime.
      `.env.example` and `docs/development/env.md` now document both uses without
      exposing or changing any secret. Latest-push review remains; PR #255 and
      the manual gate remain open and unchecked.
- [x] (2026-07-24) PR #255 review found the Phase 1 dodge-only interpreter ran
      before deterministic classification, so a provider decline could intercept
      already-supported story, key-door, catch/avoid, soft-shooter, maze, and
      customization families. A genuine action red reproduced a fairy story
      returning `needs_new_prompt` after provider access. The action now computes
      the server-owned deterministic outcome first and attempts Phase 1 semantics
      only for a deterministic miss or an existing `pixi-dodge-collect-arcade`
      plan. The regression proves the story remains deterministic and never
      calls the provider; semantic anchor, safety, and unsupported-miss coverage
      remain green. The focused action suite passes 60 tests, the full suite
      passes 81 files / 927 tests with two workers, lint and typecheck pass, and
      all 11 New Game Playwright journeys pass. Final local review returned no
      findings. Latest-push PR #255 review remains; the manual gate is unchanged
      and unchecked.
- [x] (2026-07-24) PR #255 follow-up review found runtime confirmation issued
      four separate OpenAI embedding requests and the two semantic fake-provider
      switches were absent from the canonical environment manifests. A genuine
      orchestration red failed when the single-text embedding method was called.
      The four validated slot queries now use one `embedMany` request, with
      response count and vector dimensions validated before resolution; the
      snowy fake implements the same batch shape. `.env.example` and
      `docs/development/env.md` now list both fake switches as local E2E-only and
      production-unset. Focused coverage passes 12 tests; the full suite passes
      81 files / 927 tests with two workers; lint, typecheck, and the snowy
      browser journey pass. Local review returned no findings. Latest-push PR
      #255 review remains; the manual gate stays unchanged and unchecked.
- [x] (2026-07-24) PR #255 follow-up review found runner-as-character routing
      accepted finite verbs but rejected natural gerunds such as `runner
collecting ... and avoiding ...`. The existing action regression became a
      two-phrase matrix and failed on the gerund form before production changed.
      The bounded acting-character predicate now accepts corresponding
      collect/avoid gerunds while the privacy-sensitive, runner-game, and
      endless-runner exclusions remain green. Runner coverage passes 5 tests;
      the action suite passes 61 tests; the full suite passes 81 files / 928
      tests with two workers; lint and typecheck pass. Local review returned no
      findings. Latest-push PR #255 review remains; the manual gate stays
      unchanged and unchecked.
- [x] (2026-07-25) Manual anchor testing reproduced
      `attempted_invalid_output`. A direct sanitized provider reproduction
      showed Claude returned a contract-valid intent inside a whole-response
      `json` code fence on both attempts, so parsing failed before schema
      validation. A genuine unit red now covers that exact wrapper, plus a
      boundary regression that keeps fenced JSON surrounded by prose invalid.
      The parser unwraps only one entire-response `json` fence, retains the
      original response-size cap, and still applies the complete intent
      validator. The live anchor now returns a valid `dodge_collect` intent on
      attempt one. Focused coverage passes 18 tests; the full suite passes 81
      files / 930 tests with two workers; lint and typecheck pass. Local review
      returned no findings. Latest-push PR #255 review remains; the manual gate
      stays unchanged and unchecked pending Tony's retry.
- [x] (2026-07-25) The next manual anchor attempt reached strict schema
      validation but returned `attempted_unsafe_output`. A sanitized live
      reproduction showed the provider had invented unsupported `race` and
      `flying` mechanics in otherwise valid semantic fields. Two genuine reds
      proved that valid-but-policy-unsafe intent text stopped before the repair
      opportunity. The interpreter now accepts the existing server safety
      evaluator as a validation boundary, rechecks `ai_logging` consent, and
      retries once with only bounded `forbidden-content` codes and affected
      field paths. Rejected provider text is never echoed into the retry. A
      second unsafe response still fails closed as `attempted_unsafe_output`,
      and the server rechecks all returned fields before signing a plan. The
      provider contract also tells repair attempts not to invent mechanics.
      Two sanitized live anchor checks returned safe intent, including one that
      repaired successfully on attempt two. Focused interpreter and action
      coverage passes 71 tests; the full suite passes 81 files / 934 tests with
      two workers; lint and typecheck pass. Local and GitHub review remain. The
      manual gate stays unchanged and unchecked pending Tony's retry.
- [x] (2026-07-25) Manual product discussion identified a prerequisite before
      Phase 2: multiple hazard types and instances, independent speed/density/
      frequency/motion tuning, five difficulty levels, and fair top/left/right
      off-screen entry. The detailed gated continuation is
      `docs/Planning/ARCADE_HAZARD_VARIETY_PHASE_1_5_EXEC_PLAN.md`. This does not
      check or bypass the S5 manual gate.
- [x] S5: Route dodge/collect through the new pipeline, validate it end to end,
      update the integration PR, and publish the manual test runbook.
- [x] (2026-07-25) Manual gate: Tony accepted the S5 dodge/collect behavior
      after the live invalid-wrapper and unsafe-output repair fixes. Phase 1.5
      planning may now proceed, but H1 still requires acceptance of its own
      finalized ExecPlan.
- [x] (2026-07-28) Phase 1.5 implementation reached H14 integration after H13
      squash-merged as `900805e`. H14 adds the complete five-level runtime
      balance matrix, three-type/five-member catch/avoid and dodge/collect
      browser acceptance, an exhaustive protected-young Chatty journey, and
      `ARCADE_HAZARD_VARIETY_PHASE_1_5_MANUAL_TEST_RUNBOOK.md`. This checkpoint
      does not reopen Phase 1 or authorize Phase 2 S6; the Phase 1.5 review and
      manual gate remain authoritative.

## Parallelization Plan

The integration branch is `feat/ai-first-semantic-starters`, based on the
latest `main` after PR #254. Each slice uses its own branch and worktree, opens
one PR targeting the integration branch, completes local TDD and code review,
then completes the GitHub reviewer loop before squash merge. Never merge the
integration branch into `main` without Tony's explicit approval.

The dependency graph is strictly `S1 -> S2 -> S3 -> S4 -> S5`. The slices are
serialized because each changes or consumes the same interpretation and
resolution contracts. Do not run parallel implementation agents against these
files. Use port 3011 for S5 browser validation so an existing developer server
on port 3000 can remain running.

S1 owns new files under `lib/starter-prompts/semanticIntent*` and its unit test
and fixture corpus. S2 owns the new interpreter module and the narrow routing
seam in `app/(app)/my-games/actions.ts`. S3 owns new files under
`lib/game-engine/semantic-assets/`, a catalog-index generation script, the
generated index, and environment documentation. S4 owns the new resolver and
its tests and may adapt `lib/game-engine/sharedAssetSelection.ts` without
changing other game families. S5 owns the dodge/collect integration in
`lib/starter-prompts/starterGeneration.ts`, its integration/E2E tests, and
`docs/product/working-features.md`.

The shared-risk locks are `app/(app)/my-games/actions.ts`,
`lib/starter-prompts/plannerContract.ts`,
`lib/starter-prompts/starterGeneration.ts`,
`lib/game-engine/sharedAssetSelection.ts`, `.env.example`, and
`docs/product/working-features.md`. Only the active serialized slice may edit a
locked file. Avoid database migrations, auth code, consent storage, safety-event
encryption, Chatty image generation, and non-dodge/collect template behavior.

Every slice runs its focused red/green test, `npm test`, `npm run lint`, and
`npx tsc --noEmit`. Run `npm run verify` when the repository script combines
the same gates. S5 additionally runs the relevant Playwright starter-creation
spec with the fake providers enabled. S5 owns the working-features update.

## Surprises & Discoveries

- The current deterministic matcher recognizes some concepts only in one word
  order. The anchor prompt says "collects ... and dodges ...", while an
  existing route expects the reverse order.
- The current AI dodge/collect fallback reduces the request to generic values
  such as `player` and `treasures`/`hazards`. The asset selector therefore
  cannot recover the child's snowy courier, lantern, or snow-clump meaning and
  correctly fails closed to generic visuals.
- The shared catalog is currently small enough to load a generated vector index
  in server memory. A database vector extension would add deployment and schema
  work without improving the first vertical slice.
- S1 needed separate `unsupported` and `blocked_for_safety` union members with
  no creation slots. This makes it structurally impossible for a validated
  safety block to carry player, environment, or asset-selection instructions.
- S1 local review found that generic code-keyword rejection would also reject
  ordinary phrases such as "class pet hamster" and that generic `asset_`
  detection missed real hyphenated catalog IDs. The validator now recognizes
  identifiers from the actual runtime and accepted batch catalogs plus asset
  paths, detects code-shaped syntax rather than isolated words or punctuation,
  and returns canonical retrieval text. Inferring identifier shape with a regex
  was insufficient because current IDs include numeric and nonnumeric forms.
- GitHub review then proved that even a real identifier set is insufficient if
  substring matching ignores short IDs. Catalog IDs are now matched at
  identifier-token boundaries regardless of length, including an embedded
  `gem-01` regression.
- The model-output boundary must also inspect string contents for parseable
  object or array JSON, including JSON wrapped in prose or Markdown fences.
  Strict object keys alone do not stop a model from placing document structure
  inside a nominally descriptive string.
- Untrusted strings that already exceed their field limit must not continue
  into catalog, code, or document-content inspection. Length rejection now
  short-circuits deeper work, bounding the cost of malicious provider output.
- Oversized provider arrays require the same treatment: reporting a bounded
  list violation and returning immediately avoids traversing arbitrary model
  output or accumulating an unbounded issue list.
- A URL boundary must reject generic `scheme://` references, not just HTTP,
  because model output can name server and local assets through schemes such as
  `s3`, `ftp`, or `file`. Unknown-field diagnostics are likewise capped at
  eight per object so malformed provider objects cannot create unbounded issue
  output.
- Generic scheme rejection also needs to cover URI forms without `//`, such as
  `mailto:`, `blob:`, and `javascript:`. Requiring content immediately after
  the colon distinguishes those references from ordinary descriptive prose
  such as `theme: snowy mountain adventure`.
- Known non-slash schemes may legally or operationally be interpreted after
  post-colon whitespace. Explicitly rejecting the small dangerous/resource
  scheme set closes that form without treating every `label: description`
  phrase as a URL.
- Resource references may omit a scheme entirely. Image-filename-shaped tokens
  and `www` domain forms must be rejected alongside explicit URIs before model
  descriptions become trusted retrieval text.
- Scheme-less URLs also need bounded hostname detection independent of a `www`
  prefix or image extension; otherwise ordinary bare domains and CDN paths can
  enter trusted semantic slots.
- Scheme-less resource hosts include IP literals as well as named domains.
  Bounded IPv4 and bracketed-IPv6 patterns close those references while the
  existing short-string limit bounds overall matching cost.
- IP-shaped text cannot be rejected solely by character shape: invalid dotted
  versions and bracketed labels are ordinary text, while mapped IPv6 contains
  dots. Bounded candidate extraction followed by IPv4-octet or URL IPv6
  parsing separates these cases.
- Scheme and host tokens may be wrapped in punctuation or assigned after `=`.
  Their left boundary therefore admits non-identifier punctuation but excludes
  dots and colons so internal IPv6 fragments do not become fake schemes or
  hosts.
- Underscores and hyphens are identifier/version separators rather than URL
  wrapper punctuation for this boundary. Excluding them avoids rejecting
  benign embedded IP- or scheme-shaped text while retaining `(` and `=` cases.
- Host matching needs a right boundary as well as a left boundary; otherwise a
  valid host prefix inside a longer underscore, hyphen, or dotted token becomes
  a false resource reference.
- Capping unknown-field diagnostics is insufficient if the validator first
  materializes every key. Bounded own-key iteration must stop inspection at the
  same cap to bound both diagnostics and enumeration work.
- Own-key filtering alone does not bound a polluted/custom prototype. Count all
  enumerated candidates against a limit derived from the finite schema plus the
  eight permitted diagnostics, including inherited candidates that are skipped.
- Existing planner tests own detailed classifier/planner call counts. Their
  test-only `FMS_FAKE_SEMANTIC_INTERPRETER=unsupported` mode bypasses the new
  route so those tests continue exercising the legacy fallback in isolation;
  the new anchor test clears it and exercises the production interpreter HTTP
  boundary. Runtime behavior has no default bypass.
- Model disposition does not authorize model-authored refusal text. Safety
  blocks use server-owned child-facing/logged copy, and a validated unsupported
  intent is terminal so deterministic or legacy model routes cannot override
  the interpreter or cause an additional provider disclosure.

Add new evidence here, especially measured resolver scores, false-positive
cases, provider latency, and prompts that expose missing contract fields.

## Decision Log

- Decision: Replace free-form deterministic semantic routing with an AI-first
  interpreter instead of preserving it as the preferred path. Reason: there is
  no production compatibility requirement, and regex vocabulary does not scale
  with natural child language or a growing catalog. Date: 2026-07-24.
- Decision: Keep deterministic pre-model safety screening, parent consent,
  pseudonymization, COPPA-gated raw-text handling, encrypted safety events,
  signed confirmation tokens, and server-owned document validation. Reason:
  pre-production status does not relax child-safety or privacy boundaries.
  Date: 2026-07-24.
- Decision: Use one structured interpreter call to classify the supported game
  family and extract its typed slots. Split classification and extraction only
  if evaluation evidence shows that one call is unreliable. Reason: a single
  bounded call avoids duplicated latency and contradictory outputs. Date:
  2026-07-24.
- Decision: The model may return descriptive concepts but never asset IDs,
  asset URLs, arbitrary document JSON, or executable code. Reason: catalog
  eligibility and document construction remain trusted server responsibilities.
  Date: 2026-07-24.
- Decision: Generate catalog embeddings offline into a versioned local artifact
  and embed only validated short slot descriptions at runtime. Use the OpenAI
  embeddings endpoint through a small adapter with a fake implementation for
  tests. Reason: this is reproducible for the present catalog, avoids a
  premature pgvector migration, and avoids sending the entire original child
  prompt to a second provider. Official OpenAI guidance requires API keys to
  remain server-side; the adapter must never enter client bundles. Date:
  2026-07-24.
- Decision: Exact aliases are useful evidence inside retrieval, not a gate that
  bypasses AI interpretation. Reason: exact matches should improve ranking
  without making natural wording a correctness requirement. Date: 2026-07-24.
- Decision: Semantic descriptions use one required normalized description plus
  bounded synonym and visual-qualifier arrays. All union members reject unknown
  fields, and supported Phase 1 intents require theme, environment, player,
  collectible, and hazard slots. Reason: S2 needs enough descriptive evidence
  for retrieval without accepting catalog identifiers or arbitrary document
  structure. Date: 2026-07-24.
- Decision: The prior
  `docs/Planning/archive/starter-creation/SEMANTIC_ASSET_CACHE_EXEC_PLAN.md` is
  superseded rather than deleted. It addressed a Chatty catalog-offer
  experience and pgvector storage,
  not typed starter-game slots. Historical completed and diagnostic plans are
  retained as evidence. Date: 2026-07-24.

## Outcomes & Retrospective

Phase 1 S1-S5 completed and its repaired dodge/collect result received Tony's
manual acceptance on 2026-07-25. Phase 1.5 then completed and was manually
accepted on 2026-07-29. Phase 2 progress and final integration evidence are now
owned by
`docs/Planning/AI_FIRST_SEMANTIC_STARTER_CREATION_PHASE_2_EXEC_PLAN.md`; that
plan extends the same typed, consent-gated semantic architecture to all seven
available families while keeping the AI-disabled fallback unchanged.

## Context and Orientation

Starter creation begins in `app/(app)/my-games/actions.ts`. That server action
currently performs deterministic classification, may call an Anthropic
capability classifier and planner, validates the returned plan, signs a
confirmation token, and later persists a generated game. The existing model
boundary is implemented by `lib/starter-prompts/plannerAnthropic.ts`; its
validation types live in `lib/starter-prompts/plannerContract.ts`. Deterministic
generation and customization live in
`lib/starter-prompts/starterGeneration.ts` and
`lib/starter-prompts/applyPlanCustomizations.ts`.

Shared asset metadata is exposed by `lib/game-engine/assetCatalog.ts` and
`lib/game-engine/assets.ts`. `lib/game-engine/sharedAssetSelection.ts` currently
selects an eligible asset set and already embodies important boundaries:
assets have allowed gameplay roles, animation expectations, provenance, and
style/pack metadata. Preserve those hard constraints while replacing fragile
keyword routing with a richer resolver.

A semantic intent is a small validated object describing what the child meant.
It is not a game document. For dodge/collect, the object contains the family,
theme, environment, player, collectible, and hazard. Each descriptive slot has
a short normalized description plus optional synonyms or visual qualifiers. A
hybrid resolver is server code that ranks assets using several signals: hard
compatibility filters first, then aliases and tokens, vector similarity, and
pack coherence. A vector embedding is a numeric representation of text used to
compare meaning even when words differ. Pack coherence means preferring a set
of assets designed for the same visual theme rather than independently choosing
the highest score for every slot.

The anchor failure is:

    Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.

Its accepted interpretation is family `dodge_collect`, environment "snowy
mountain", player "sled courier", collectible "lantern token", and hazard
"snow clump". Acceptance does not require one exact asset ID. It requires a
coherent winter result in which the chosen player reads as a courier or winter
traveler, the positive item reads as a lantern or light token, the hazard reads
as snow or ice, and the background reads as snowy mountain terrain.

## Plan of Work

### S1: Typed intent contract and evaluation corpus

Create a discriminated union in `lib/starter-prompts/semanticIntent.ts`. The
common fields are a schema version, support disposition, family, suggested game
name, and child-facing summary. The supported dodge/collect variant adds typed
`theme`, `environment`, `player`, `collectible`, and `hazard` descriptions. Add
an unsupported variant with a bounded reason code, and add a safety-blocked
variant that cannot contain a creation payload. Write a hand-rolled or existing
repository-style validator that rejects unknown keys, blank descriptions,
oversized strings, unsupported families, URLs, asset IDs, and document/code
fields.

Create a table-driven corpus under
`lib/starter-prompts/semanticIntent.fixtures.ts` or a JSON fixture beside the
tests. It must cover the anchor prompt, reversed verb order, synonyms,
adjectives, singular/plural changes, misspellings, childlike grammar, unrelated
word collisions, unsupported mechanics, and unsafe requests. Expectations are
semantic predicates rather than one exact phrase. The first failing test is
`lib/starter-prompts/semanticIntent.test.ts` with the name `accepts a typed
dodge/collect intent without asset identifiers`; it fails because no typed
contract exists.

### S2: AI-first interpreter

Add `lib/starter-prompts/semanticInterpreter.ts` and an Anthropic-backed adapter
beside the existing planner provider. Its system prompt describes the supported
families and the exact JSON union, asks for literal visual descriptions, and
forbids IDs, URLs, code, and invented mechanics. Treat all provider output as
untrusted: parse JSON, validate through S1, retry once only for invalid output,
and otherwise return a bounded unavailable/unsupported result.

Change only the plan-preview route in `app/(app)/my-games/actions.ts` so that a
safe free-form request with `ai_logging` consent uses this interpreter before
any semantic template regex. Keep deterministic pre-model safety checks first.
If consent is absent, keep the existing consent-required behavior; do not send
text to a provider. Preserve privacy-safe diagnostic logging, and never log raw
slot text where raw prompt logging is prohibited. Use dependency injection so
unit tests supply a fake provider. The first failing test is in
`app/(app)/my-games/actions.unit.test.ts` and proves the anchor prompt returns a
validated dodge/collect intent even though its word order misses the old regex.

### S3: Semantic asset index

Create `lib/game-engine/semantic-assets/types.ts`, `embeddings.ts`, and a small
generated index loader. Add `scripts/generateSemanticAssetIndex.ts`. For each
eligible catalog entry, construct controlled text from its gameplay roles,
description, aliases, tags, animation capabilities, and pack/theme metadata.
Generate an embedding once and store the model identifier, dimensions, source
catalog fingerprint, normalized source text hash, and numeric vector in a
versioned JSON artifact under `lib/game-engine/semantic-assets/generated/`.
The script must update only changed entries and fail clearly without its
server-side key. It must never embed generated child assets or user text.

At runtime expose an adapter that embeds a validated short slot description.
Tests use a deterministic fake and do not require network access or secrets.
Reject a generated index whose catalog fingerprint, model, or dimensions do
not match expected metadata. Document the local generation command and key in
`docs/development/env.md` and `.env.example` without adding a real secret. The
first failing test is `lib/game-engine/semantic-assets/embeddings.test.ts` with
the name `rejects an index generated from a different catalog fingerprint`.

Do not add Supabase or pgvector in this phase. Keep the interface able to swap
the local nearest-neighbor scan for a remote store later without changing the
resolver contract.

### S4: Compatible and coherent hybrid resolver

Add a resolver in `lib/game-engine/semantic-assets/resolveAssetSet.ts`. It
receives typed slot descriptions and the server-owned catalog. For each slot it
first removes assets that are ineligible for the gameplay role, style,
provenance, or required animation. It then scores exact multiword aliases,
normalized token/morphological overlap, semantic vector similarity, and theme
or pack affinity. Resolve the set jointly so a coherent pack can beat a group
of slightly higher but visually unrelated per-slot scores. Record score
components in a server-only diagnostic object without exposing the catalog to
the child.

Use explicit per-role confidence thresholds and a deterministic fallback. A
low-confidence required slot must not silently masquerade as a confident match.
It may use the safe base asset with a diagnostic reason until a better catalog
entry exists. Add tests for role filtering, exact-alias preference, synonym
recovery, pack coherence, low confidence, and deterministic tie-breaking. The
first failing test is
`lib/game-engine/semantic-assets/resolveAssetSet.test.ts` with the name
`selects a coherent snowy set for semantically described dodge/collect slots`.

### S5: Dodge/collect integration and manual gate

Connect the validated dodge/collect intent to the resolver and the existing
server-owned document builder. Remove the old dodge/collect semantic regex from
the free-form route; retain only deterministic parsing used by explicit UI
choices or test fixtures if still necessary. Do not use generic
`requestedAssets: ["treasures", "hazards"]` as the asset-selection input. The
resolved background, player, collectible, and hazard must be copied through the
existing manifest-safe asset path and validated before persistence.

Add integration tests that run the anchor prompt through a fake interpreter and
fake embedder and inspect the resulting game document. Add E2E coverage for the
preview/confirm path and verify the game renders with a snowy coherent set.
Update `docs/product/working-features.md` to describe AI-first dodge/collect and
its current limitation to one family.

After the slice PR passes local review, required checks, and the GitHub reviewer
loop, squash-merge it into `feat/ai-first-semantic-starters`. Rebase or merge
the latest `main` into the integration branch using the repository's
non-destructive workflow, then update the draft integration PR to `main` and
complete the reviewer cycle there. Leave that PR open and unmerged. Give Tony
a short runbook containing setup, the anchor prompt, at least nine varied
dodge/collect prompts, expected semantic outcomes, and what diagnostic details
to report for a mismatch. Stop. Do not begin Phase 1.5 or S6 until Tony checks
the applicable manual and plan gates.

## Concrete Steps

Work from the repository root. Before each slice, update this Progress section
and state the `AGENTS.md` slice fields: one behavior, zone, test level, first
failing test, why it fails, out of scope, and likely files. Create a worktree
and branch from `feat/ai-first-semantic-starters`, for example:

    git fetch origin
    git worktree add ../future-maker-s1 -b feat/semantic-intent-contract origin/feat/ai-first-semantic-starters

Use `apply_patch` for edits. Run the named focused test before production code
and preserve its expected failure output in the slice notes. Then implement the
minimum green behavior and run:

    npm test
    npm run lint
    npx tsc --noEmit

For S5 also run the exact relevant Playwright file discovered with
`rg --files tests/e2e` and start the app on port 3011 if the test does not manage
its own server. Invoke the local `code-reviewer` subagent on every non-doc diff,
triage all findings, then commit with Conventional Commits, push, open the slice
PR against the integration branch, and complete the repository's GitHub
reviewer loop. Update this living plan after every stopping point.

## Validation and Acceptance

Automated acceptance requires all unit and integration tests, lint, and
typecheck to pass. The semantic corpus must demonstrate that meaning survives
word-order changes, synonyms, modifiers, misspellings, and childlike grammar.
Unsafe prompts must be blocked before model invocation. Requests without
`ai_logging` consent must not invoke either the interpreter or runtime embedder.
Invalid or malicious model output must not cross the validator. Asset tests
must prove hard role/style/animation/provenance filters happen before ranking.

The anchor prompt must produce a supported dodge/collect plan and a game with a
snowy environment, winter courier-like player, lantern/light collectible, and
snow/ice hazard. It must not produce the unrelated generic underwater/green
result that motivated this work. Exact IDs are not acceptance criteria unless
the prompt exactly names an asset alias.

Phase 1 is technically complete only after S5 is merged to the integration
branch, the draft integration PR has completed its current review cycle, and
Tony has a runnable manual-test guide. Authorization to start Phase 2 is a
separate product acceptance: Tony must explicitly say the dodge/collect result
is acceptable or specify changes that are completed and re-tested.

## Idempotence and Recovery

The catalog-index generator must be content-addressed: rerunning it without
catalog or model changes produces no diff. Keep the prior generated artifact
until a replacement validates completely, then replace it atomically through a
normal patch/commit. Never commit API keys. A failed provider call or stale
index returns a bounded retry/fallback result and must not partially persist a
project.

If a slice fails, leave its branch and worktree intact, record the failure and
last green command here, and resume from that branch. Do not reset or discard
work. Because slice PRs target the integration branch, later slices must branch
from the updated remote integration head after the previous squash merge.

## Interfaces and Dependencies

S1 should expose a versioned `SemanticStarterIntent` discriminated union and a
`validateSemanticStarterIntent(value: unknown)` result that contains either a
trusted intent or bounded validation diagnostics. The dodge/collect variant
must make `environment`, `player`, `collectible`, and `hazard` required.

S2 should expose an interpreter interface equivalent to:

    interface SemanticStarterInterpreter {
      interpret(input: { prompt: string; ageBand: string }): Promise<SemanticStarterIntent>;
    }

The concrete provider remains server-only. S3 should expose an `EmbeddingClient`
with production and fake implementations plus a read-only catalog vector index.
S4 should expose a resolver equivalent to:

    resolveSemanticAssetSet(input: {
      intent: DodgeCollectSemanticIntent;
      catalog: readonly SharedAssetCatalogEntry[];
      queryVectors: ReadonlyMap<SemanticSlotName, readonly number[]>;
    }): SemanticAssetResolution

The exact TypeScript spelling may adapt to existing catalog types, but the
trust boundary and required information may not be weakened. Reuse currently
installed dependencies where practical. Adding the official OpenAI SDK requires
an explicit package decision in the S3 slice plan; a small server-only `fetch`
adapter is acceptable if it follows existing provider patterns.

## Artifacts and Notes

PR #254 is the baseline and was squash-merged to `main` at commit
`bc9a5a841d292528c2dcbfc2cac995485a1982ef` on 2026-07-24. Historical context
is in
`docs/Planning/archive/starter-creation/SHARED_ASSET_AI_INTEGRATION_EXEC_PLAN.md`,
`docs/Planning/archive/starter-creation/LLM_INTERPRETED_CREATION_EXEC_PLAN.md`,
`docs/Planning/archive/starter-creation/STARTER_PROMPT_ROUTING_EXEC_PLAN.md`,
`docs/Planning/archive/starter-creation/STARTER_PLANNER_RELIABILITY_EXEC_PLAN.md`,
and
`docs/Planning/archive/starter-creation/STARTER_SAFE_MISS_CLASSIFIER_FOLLOWUP_EXEC_PLAN.md`.
They are
evidence, not active implementation instructions where they conflict with this
plan.

Revision note (2026-07-24): Initial plan split from the broader initiative at
Tony's request. It authorizes autonomous S1-S5 execution and establishes a hard
manual acceptance boundary before other game families.

Revision note (2026-07-24): Moved completed and superseded predecessor plans to
`docs/Planning/archive/starter-creation/`, added `docs/Planning/README.md` as the
status entry point, and updated all historical references. No implementation
scope or slice ordering changed.

Revision note (2026-07-25): Recorded the manual anchor's schema-valid but
policy-unsafe provider wording and the consent-rechecked bounded repair path.
This recovery change preserves the S5 safety boundary and leaves the manual
acceptance gate unchecked.

Revision note (2026-07-25): Linked the newly planned Phase 1.5 arcade hazard
variety prerequisite. The current S5 manual gate remains unchanged and must be
accepted before Phase 1.5 implementation begins.

Revision note (2026-07-25): Tony manually accepted the repaired S5
dodge/collect result. Phase 1 is complete at its product gate; authorization to
implement Phase 1.5 remains controlled by that plan's separate acceptance gate.
