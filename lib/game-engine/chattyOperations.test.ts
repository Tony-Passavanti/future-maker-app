import { describe, expect, it } from "vitest";

import { convertChattyEditsToDocumentOperations } from "./chattyOperations";
import { createDefaultGameDocument } from "./defaultDocument";

describe("V1 Chatty document operations", () => {
  it("converts a player color edit into a document operation", () => {
    const result = convertChattyEditsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schema_version: 1,
        edits: [
          {
            type: "changeEntityColor",
            target: "player",
            color: "#2563eb",
          },
        ],
      },
    );

    expect(result).toEqual({
      ok: true,
      operations: [
        {
          type: "changeEntityColor",
          entityId: "player",
          color: "#2563eb",
        },
      ],
    });
  });

  it("rejects invalid colors through document operation validation", () => {
    const result = convertChattyEditsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schema_version: 1,
        edits: [
          {
            type: "changeEntityColor",
            target: "player",
            color: "blue",
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected invalid colors to be rejected.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_color",
          path: "color",
        }),
      ]),
    );
  });

  it("rejects player edits when the start scene has no player", () => {
    const document = createDefaultGameDocument();
    document.scenes[0].entities = document.scenes[0].entities.filter(
      (entity) => entity.kind !== "player",
    );

    const result = convertChattyEditsToDocumentOperations(document, {
      schema_version: 1,
      edits: [
        {
          type: "changeEntityColor",
          target: "player",
          color: "#2563eb",
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected missing player targets to be rejected.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_value",
          path: "scenes[0].entities",
        }),
      ]),
    );
  });
});
