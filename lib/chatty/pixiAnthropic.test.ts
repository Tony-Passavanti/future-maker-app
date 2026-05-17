import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";

import {
  fakePixiChattyModelClient,
  PIXI_CHATTY_OPERATION_TOOL_SCHEMA,
} from "./pixiAnthropic";

describe("fakePixiChattyModelClient", () => {
  it("maps a jump-height request to a Pixi domain operation", async () => {
    const result = await fakePixiChattyModelClient({
      prompt: "Make the character jump higher.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I made the character jump higher.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "make-player-jump-higher" }],
      },
    });
  });

  it.each([
    ["Make the character move faster.", "make-player-move-faster"],
    [
      "Add a treasure chest to the game that has a gem inside.",
      "add-treasure-chest-containing-gem",
    ],
    [
      "Add a new level that looks like a night time forest.",
      "add-night-forest-scene",
    ],
  ])("maps %s to a bounded Pixi domain operation", async (prompt, type) => {
    const result = await fakePixiChattyModelClient({
      prompt,
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual(
      expect.objectContaining({
        kind: "operations",
        envelope: {
          schemaVersion: 1,
          operations: [expect.objectContaining({ type })],
        },
      }),
    );
  });

  it("returns a friendly decline for unsupported code requests", async () => {
    const result = await fakePixiChattyModelClient({
      prompt: "Write custom JavaScript code for the chest.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("uses a closed Pixi operation tool schema", () => {
    expect(PIXI_CHATTY_OPERATION_TOOL_SCHEMA.additionalProperties).toBe(false);
    expect(
      PIXI_CHATTY_OPERATION_TOOL_SCHEMA.properties.operations.items.oneOf.every(
        (operationSchema) => operationSchema.additionalProperties === false,
      ),
    ).toBe(true);
  });
});
