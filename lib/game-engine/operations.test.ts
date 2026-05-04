import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { applyGameDocumentOperation } from "./operations";

describe("V1 game document operations", () => {
  it("updates an entity property without mutating the source document", () => {
    const source = createDefaultGameDocument();

    const result = applyGameDocumentOperation(source, {
      type: "renameEntity",
      entityId: "player",
      name: "Captain Nova",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const originalPlayer = source.scenes[0].entities.find(
      (entity) => entity.id === "player",
    );
    const updatedPlayer = result.document.scenes[0].entities.find(
      (entity) => entity.id === "player",
    );

    expect(originalPlayer?.name).toBe("Nova");
    expect(updatedPlayer?.name).toBe("Captain Nova");
    expect(result.document).not.toBe(source);
    expect(result.document.scenes[0].entities[0]).not.toBe(
      source.scenes[0].entities[0],
    );
  });

  it("copies move entity position payloads into the returned document", () => {
    const source = createDefaultGameDocument();
    const operation = {
      type: "moveEntity" as const,
      entityId: "player",
      position: { x: 240, y: 180 },
    };

    const result = applyGameDocumentOperation(source, operation);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    operation.position.x = 999;
    operation.position.y = 999;

    const updatedPlayer = result.document.scenes[0].entities.find(
      (entity) => entity.id === "player",
    );

    expect(updatedPlayer?.components.transform?.position).toEqual({
      x: 240,
      y: 180,
    });
  });

  it("rejects invalid entity ids", () => {
    const result = applyGameDocumentOperation(createDefaultGameDocument(), {
      type: "renameEntity",
      entityId: "missing-player",
      name: "Captain Nova",
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected missing entity ids to be invalid.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_reference",
          path: "entityId",
        }),
      ]),
    );
  });

  it("rejects invalid asset ids", () => {
    const result = applyGameDocumentOperation(createDefaultGameDocument(), {
      type: "changeEntityAsset",
      entityId: "player",
      assetId: "missing-player-sprite",
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected missing asset ids to be invalid.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_reference",
          path: "assetId",
        }),
      ]),
    );
  });

  it("rejects invalid component payloads", () => {
    const result = applyGameDocumentOperation(createDefaultGameDocument(), {
      type: "changeEntityColor",
      entityId: "player",
      color: "blue",
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected invalid colors to be invalid.");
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
});
