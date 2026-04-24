Use $code-review.

Review the pull request represented by the current checkout. The workflow checks out the PR merge commit and fetches the base and head refs before this prompt runs.

Available environment variables:

- `PR_NUMBER`
- `PR_TITLE`
- `PR_BODY`
- `PR_BASE_REF`
- `PR_BASE_SHA`
- `PR_HEAD_SHA`

Use these commands as starting points:

```bash
git diff --stat "$PR_BASE_SHA...$PR_HEAD_SHA"
git diff "$PR_BASE_SHA...$PR_HEAD_SHA"
git log --oneline "$PR_BASE_SHA...$PR_HEAD_SHA"
```

Review only changes introduced by the PR. Apply the repository testing strategy from `docs/development/tdd-rules.md` before commenting on whether tests are missing, misplaced, or insufficient.
