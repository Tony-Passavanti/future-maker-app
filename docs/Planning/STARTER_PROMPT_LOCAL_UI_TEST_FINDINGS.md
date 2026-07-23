# Starter Prompt Local UI Test Findings

## Test context

- Date: July 12, 2026
- Environment: locally running application at `http://localhost:3000`
- Branch: `feat/llm-interpreted-creation`
- Commit: `2905858`
- Test method: authenticated browser interaction through the New Game flow

## Prompt tested

> Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.

## Result

**Failed: the application did not create a game or return a starter plan.**

The prompt was accepted by the New Game UI and processed through the AI routing flow. The modal remained open after processing, the game library stayed at three projects, and no new project was created.

## Observed UI response

The UI returned:

- Support level: `supported_with_constraints`
- Category: `arcade-action`
- Safety: `allowed`
- Selected template: `pixi-catch-avoid-arcade`
- Capabilities:
  - `arcade-catch-avoid-loop`
  - `pixi-basic-collection`
  - `pixi-basic-movement`
  - `pixi-bundled-asset-library`
  - `pixi-top-down-adventure-shell`

The user-facing message was:

> I understood this as a small catch/avoid arcade game, but I could not prepare the starter plan. Please try again.

No actionable starter-plan card or game-creation action was presented.

## Local interaction metadata

The latest matching `ai_interaction` event recorded:

```json
{
  "response_disposition": "unsupported",
  "starter_planner": {
    "reason": "invalid_planner_output",
    "status": "invalid_output",
    "routing_status": "attempted_invalid_output"
  }
}
```

The browser console contained no errors or warnings during the run.

## Findings

1. The classifier recognized the requested catch/avoid arcade behavior.
2. The router selected the intended `pixi-catch-avoid-arcade` template.
3. The input safety check allowed the prompt.
4. The failure occurred after routing, when the planner response was classified as invalid output.
5. This specific run did **not** record `attempted_unsafe_output`; therefore it does not demonstrate that the field-aware constraint safety change is the active failure point.
6. The adapter rejected the planner output before the post-planner safety gate, but this run did not record the exact invalid-output stage. The end-to-end regression therefore remains unresolved in the locally running app.

## Conclusion

The protected rocket prompt still cannot create a game end to end. Routing is correct, but the planner result is rejected as `invalid_planner_output`, causing the flow to fall back to `supported_with_constraints` without creating a project.
