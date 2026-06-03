import type { GameDocumentIssue, GameDocumentOperationEnvelope } from "./types";

export type PixiChattyValidationFeedback = {
  title: string;
  message: string;
  suggestions: string[];
  repair?: {
    type: "missing-key-for-goal";
    label: string;
    proposal?: GameDocumentOperationEnvelope;
  };
};

export const PIXI_CHATTY_INVALID_EDIT_FEEDBACK: PixiChattyValidationFeedback = {
  title: "That change did not fit this game.",
  message:
    "Try a smaller change like changing the player, adding a treasure, or adding a forest path.",
  suggestions: [
    "Make the player faster.",
    "Add a treasure chest with a gem.",
  ],
};

const PIXI_CHATTY_KEY_DOOR_ITEM_SOURCE_FEEDBACK: PixiChattyValidationFeedback =
  {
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
  };

export const pixiChattyValidationFeedbackForIssues = (
  issues: readonly GameDocumentIssue[],
): PixiChattyValidationFeedback =>
  issues.some(isMissingKeyDoorItemSourceIssue)
    ? PIXI_CHATTY_KEY_DOOR_ITEM_SOURCE_FEEDBACK
    : PIXI_CHATTY_INVALID_EDIT_FEEDBACK;

const isMissingKeyDoorItemSourceIssue = (issue: GameDocumentIssue): boolean =>
  issue.code === "missing_required_item_source" &&
  issue.path.includes(".components.goal.requiredItemId");
