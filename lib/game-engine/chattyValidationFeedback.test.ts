import { describe, expect, it } from "vitest";

import { pixiChattyValidationFeedbackForIssues } from "./chattyValidationFeedback";

describe("pixiChattyValidationFeedbackForIssues", () => {
  it("maps missing key-door item-source issues to child-safe feedback", () => {
    const feedback = pixiChattyValidationFeedbackForIssues([
      {
        path: "operations[0].document.scenes[0].entities[3].components.goal.requiredItemId",
        code: "missing_required_item_source",
        message:
          "Locked goals must have a pickup or container reward for the required item in the same scene.",
      },
    ]);

    expect(feedback).toEqual({
      title: "The locked gate needs a reachable key.",
      message:
        "The gate can only require a key if that key is placed in the same scene.",
      suggestions: [
        "Add one visible key pickup before locking the gate.",
        "Keep this key-door quest to one key and one gate.",
      ],
      repair: {
        type: "missing-key-for-goal",
        label: "Add visible key",
      },
    });
  });

  it("keeps generic guidance for other invalid edits", () => {
    const feedback = pixiChattyValidationFeedbackForIssues([
      {
        path: "operations[0].exitId",
        code: "invalid_domain_operation",
        message: "Domain operation requires an unconnected scene exit.",
      },
    ]);

    expect(feedback).toEqual({
      title: "That change did not fit this game.",
      message:
        "Try a smaller change like changing the player, adding a treasure, or adding a forest path.",
      suggestions: [
        "Make the player faster.",
        "Add a treasure chest with a gem.",
      ],
    });
  });
});
