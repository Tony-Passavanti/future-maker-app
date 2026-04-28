import { describe, expect, test } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";

import { applyChattyEdits } from "./applyEdits";

describe("applyChattyEdits", () => {
  test("applies bounded character and level edits", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [
        { type: "set_character_color", color: "#2563eb" },
        { type: "set_level_name", level_id: "level-1", name: "Blue Base" },
      ],
    });

    expect(result.character.color).toBe("#2563eb");
    expect(result.levels[0]).toMatchObject({
      id: "level-1",
      name: "Blue Base",
    });
  });

  test("rejects edits outside the bounded schema", () => {
    expect(() =>
      applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
        schema_version: 1,
        edits: [{ type: "set_character_color", color: "javascript:alert(1)" }],
      }),
    ).toThrow("Invalid Chatty edit payload.");
  });
});
