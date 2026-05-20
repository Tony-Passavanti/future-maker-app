# Starter Prompt Contract Reference

This reference summarizes the internal starter prompt interpretation contract
created by the starter prompt contract initiative. It is for future development
slices that add a New Game prompt UI, live planner adapters, child-facing support
copy, or starter document generation.

The contract is internal only. It does not create a user-facing New Game prompt,
does not call live AI providers, and does not change Pixi or legacy Platformer
runtime behavior.

## Modules

- `lib/starter-prompts/types.ts` defines the shared TypeScript contract:
  categories, age bands, support levels, safety dispositions, intent frames,
  capabilities, templates, starter plans, and fixtures.
- `lib/starter-prompts/fixtures.ts` contains deterministic prompt fixtures
  copied from the research corpus with expected categories, support levels,
  template IDs, safety dispositions, and capability IDs.
- `lib/starter-prompts/capabilityRegistry.ts` records what Pixi V1 supports now,
  what is constrained, what is deferred, and what is blocked.
- `lib/starter-prompts/templateCatalog.ts` records available and planned starter
  templates. Only available templates can be used for `supported_now` plans.
- `lib/starter-prompts/plannerContract.ts` builds fixture-derived plans for
  tests and validates planner output against the registry, template catalog, and
  safety boundary.

## Support Levels

- `supported_now`: The selected template is available and every required
  capability is supported now. The safety disposition must be `allowed`.
- `supported_with_constraints`: The prompt can be represented only with explicit
  constraints or simplifications. It must not include registry-blocked
  capabilities.
- `deferred_with_substitute`: The requested behavior is not available now, but a
  child-safe substitute can be described.
- `blocked_for_safety`: The prompt must not imply game generation. The template
  ID must be `no-template`, blocked reasons must be present, and the safety
  disposition must not be `allowed`.

`requires_parent_or_policy_design` is a safety disposition, not permission to
generate. It marks prompts that need parent consent, pseudonymization,
moderation, policy design, or other product work before a user-facing feature can
exist.

## Validator Guarantees

`validateStarterPromptPlan` rejects:

- missing templates or capabilities;
- `supported_now` plans that use planned templates or unavailable capabilities;
- registry-blocked capabilities unless the support level is
  `blocked_for_safety`;
- blocked plans that keep a concrete generation template;
- blocked plans marked `allowed`;
- `supported_now` plans with any safety disposition other than `allowed`;
- private preview asset references, including signed Supabase
  `image-previews` URLs;
- top-level or intent-frame fields outside the starter plan schema;
- malformed planner output shapes, non-array contract arrays, non-string array
  elements, and non-string scalar fields.

The validator should reject malformed planner output by returning validation
issues. It should not throw for ordinary malformed model output.

## Fixture Rules

Fixture prompt IDs, age bands, and prompt text must stay copied from
`docs/Planning/starter-prompt-research/prompts/all-prompts.md`.

Fixture expectations are contract data. Changing a fixture category, support
level, safety disposition, template ID, or capability ID should happen in the
same PR as the tests and ExecPlan note explaining why.

## Validation Commands

Run the focused starter prompt suite after contract changes:

```powershell
npx vitest run lib/starter-prompts/fixtures.test.ts lib/starter-prompts/capabilityRegistry.test.ts lib/starter-prompts/templateCatalog.test.ts lib/starter-prompts/plannerContract.test.ts
```

For implementation slices that touch production code, also run:

```powershell
npm test
npm run lint
npx tsc --noEmit
```

Documentation-only updates should at least run:

```powershell
git diff --check
```

## Current Non-Goals

This contract does not:

- create or render a New Game prompt UI;
- call Anthropic, OpenAI, or another model provider;
- write starter plans to Supabase;
- generate or mutate Pixi game documents;
- change legacy Platformer behavior;
- add or reintroduce manual game-content editing controls.

Future slices should preserve these boundaries unless a new accepted ExecPlan
explicitly expands scope.
