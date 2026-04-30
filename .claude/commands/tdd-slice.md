---
description: Walk one slice through red → green → refactor with enforced evidence
---

Walk this slice through strict red → green → refactor. You must produce **tool-call evidence** at each step — not just claims. If the user passed arguments they describe the slice: $ARGUMENTS

## 1. Plan (state before any edits)

- **Behavior** (one sentence, single behavior, no "and"):
- **Zone** (1 pure logic / 2 DB / 3 UI / 4 auth — see `docs/development/tdd-rules.md`):
- **Test level** (unit / integration / E2E):
- **First failing test** (file path + test name):
- **Why it fails now** (which code path is missing):
- **Out of scope:**
- **Files likely to change:**

If the zone is exempt per `tdd-rules.md`, state which exemption applies and skip to step 3.

## 2. Red

- Write the test (Edit/Write tool).
- Run it (Bash: `npm test -- <path>` or the appropriate command for the test level).
- **Paste the failing output.** If it does not fail, or fails for a different reason than predicted, stop — your plan is wrong, return to step 1.

## 3. Green

- Write the minimum production code (Edit/Write tool). No extra abstractions. No unrelated cleanup.
- Run the same test (Bash).
- **Paste the passing output.** If other tests broke, fix them or stop and reassess.

## 4. Refactor (optional)

- Only if needed. Improve names or remove duplication. **No new behavior.**
- Re-run the test. **Paste passing output.**
- If nothing to refactor, state "N/A — no duplication or naming issue."

## 5. Verify

Run in parallel (single message, three Bash calls):

- `npm test`
- `npm run lint`
- `npx tsc --noEmit`

**Paste all three outputs.** Any failure blocks step 6.

## 6. Review

Before staging or committing, invoke the `code-reviewer` subagent with the
local diff and the original acceptance criteria. Documentation-only slices may
self-review only when they match the definition in
`docs/development/workflow.md`. State which you did and summarize the result.

## 7. Summarize

- Behavior added:
- Test added (file + name):
- Files changed:
- Verification results:
- Next slice, or "done":

Do not skip any section. If truly N/A, write "N/A — <reason>".
