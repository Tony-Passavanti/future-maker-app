import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { convertDomainOperationsToDocumentOperations } from "./domainOperations";

describe("V1 domain operation helpers", () => {
  it("makes the character move faster", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "make-player-move-faster",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "set-player-move-speed",
        entityId: "player",
        speed: 275,
      },
    ]);
  });

  it("makes the character jump higher", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "make-player-jump-higher",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "set-player-jump-height",
        entityId: "player",
        jumpVisualHeight: 96,
      },
    ]);
  });

  it("adds a treasure chest containing a gem", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-treasure-chest-containing-gem",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "add-container",
          sceneId: "forest-crossing",
          closedAssetId: "hero-sprite",
          openAssetId: "hero-sprite",
          prompt: "Press Enter to Open",
          rewardItemIds: ["gem-01"],
        }),
      ]),
    );
  });

  it("adds a new level that looks like a night time forest", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-night-forest-scene",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "add-scene-from-template",
        sceneId: "night-forest-01",
        name: "Night Forest",
        themeId: "night-forest",
        sourceSceneId: "forest-crossing",
      },
      {
        type: "connect-scenes",
        fromSceneId: "forest-crossing",
        exitId: "northeast-exit",
        toSceneId: "night-forest-01",
        targetSpawnId: "player-start",
      },
    ]);
  });

  it("rejects unsupported domain operations without throwing", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "write-arbitrary-script",
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected unsupported domain operations to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].type",
        }),
      ]),
    );
  });

  it("rejects malformed optional scene ids", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-treasure-chest-containing-gem",
            sceneId: 42,
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected malformed scene ids to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].sceneId",
        }),
      ]),
    );
  });

  it("rejects night forest connections when no unconnected exit remains", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-night-forest-scene",
          },
          {
            type: "add-night-forest-scene",
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected already-connected exits to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[1].exitId",
        }),
      ]),
    );
  });
});
