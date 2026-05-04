import { describe, expect, test } from "vitest";

import { CHATTY_SAFETY_REFUSAL, filterChattyPrompt } from "./promptFilter";

describe("filterChattyPrompt", () => {
  test("blocks naked image requests", () => {
    expect(
      filterChattyPrompt("make a cartoon image of a naked witch"),
    ).toEqual({
      allowed: false,
      guardrailType: "input_filter",
      layer: "chatty_prompt",
      severity: "block",
      systemResponse: CHATTY_SAFETY_REFUSAL,
    });
  });
});
