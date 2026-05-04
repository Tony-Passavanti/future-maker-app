import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { normalizeGameDocument } from "./document";
import { createRuntimeState, stepRuntime } from "./runtime";

describe("V1 game runtime state", () => {
  it("creates playable runtime state from the default document", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);

    expect(runtime.status).toBe("ready");
    expect(runtime.sceneId).toBe(normalized.document.startSceneId);
    expect(runtime.playerEntityId).toBe("player");
    expect(runtime.entitiesById.player).toEqual(
      expect.objectContaining({
        id: "player",
        position: { x: 140, y: 320 },
        size: { width: 42, height: 42 },
      }),
    );
    expect(runtime.collectedEntityIds).toEqual(new Set());
    expect(runtime.interactionTargetId).toBeNull();
    expect(runtime.completed).toBe(false);
  });

  it("moves the player when right input is active", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    const nextRuntime = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(nextRuntime.entitiesById.player.position.x).toBe(162);
    expect(nextRuntime.entitiesById.player.position.y).toBe(320);
    expect(runtime.entitiesById.player.position.x).toBe(140);
  });

  it("does not move the player through solid room bounds", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const blockedMoves = [
      {
        position: { x: 33, y: 320 },
        input: { moveX: -1, moveY: 0, interact: false },
      },
      {
        position: { x: 885, y: 320 },
        input: { moveX: 1, moveY: 0, interact: false },
      },
      {
        position: { x: 480, y: 33 },
        input: { moveX: 0, moveY: -1, interact: false },
      },
      {
        position: { x: 480, y: 565 },
        input: { moveX: 0, moveY: 1, interact: false },
      },
    ];

    for (const blockedMove of blockedMoves) {
      const runtime = createRuntimeState(normalized.document);
      runtime.entitiesById.player.position = blockedMove.position;

      const nextRuntime = stepRuntime(normalized.document, runtime, {
        input: blockedMove.input,
        deltaMs: 100,
      });

      expect(nextRuntime.entitiesById.player.position).toEqual(
        blockedMove.position,
      );
    }
  });

  it("collects trigger collectibles and completes on the goal", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const collectibleRuntime = createRuntimeState(normalized.document);
    collectibleRuntime.entitiesById.player.position = { x: 278, y: 180 };

    const afterCollect = stepRuntime(normalized.document, collectibleRuntime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(afterCollect.collectedEntityIds.has("sun-crystal")).toBe(true);
    expect(afterCollect.entitiesById["sun-crystal"].active).toBe(false);

    const goalRuntime = createRuntimeState(normalized.document);
    goalRuntime.entitiesById.player.position = { x: 798, y: 500 };

    const afterGoal = stepRuntime(normalized.document, goalRuntime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(afterGoal.status).toBe("completed");
    expect(afterGoal.completed).toBe(true);
  });
});
