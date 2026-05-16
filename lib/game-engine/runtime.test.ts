import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { normalizeGameDocument } from "./document";
import { applyGameDocumentOperations } from "./operations";
import { createRuntimeState, stepRuntime } from "./runtime";

describe("V1 game runtime state", () => {
  it("starts the player at the scene spawn", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const document = {
      ...normalized.document,
      scenes: normalized.document.scenes.map((scene) =>
        scene.id === normalized.document.startSceneId
          ? {
              ...scene,
              spawns: [
                {
                  ...scene.spawns[0],
                  position: { x: 320, y: 352 },
                  facing: "left" as const,
                },
              ],
              entities: scene.entities.map((entity) =>
                entity.id === "player"
                  ? {
                      ...entity,
                      components: {
                        ...entity.components,
                        transform: {
                          ...entity.components.transform!,
                          position: { x: 640, y: 640 },
                        },
                      },
                    }
                  : entity,
              ),
            }
          : scene,
      ),
    };

    const runtime = createRuntimeState(document);

    expect(runtime.player).toEqual({
      position: { x: 320, y: 352 },
      facing: "left",
      animationState: "idle",
      animationElapsedMs: 0,
      jumpElapsedMs: 0,
    });
    expect(runtime.entitiesById.player.position).toEqual({ x: 320, y: 352 });
    expect(runtime.openedInteractionIds).toEqual(new Set());
    expect(runtime.collectedItemIds).toEqual(new Set());
    expect(runtime.activePrompt).toBeNull();
  });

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
        position: { x: 96, y: 1056 },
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

    expect(nextRuntime.entitiesById.player.position.x).toBe(118);
    expect(nextRuntime.entitiesById.player.position.y).toBe(1056);
    expect(runtime.entitiesById.player.position.x).toBe(96);
  });

  it("uses jump input to enter the player jump state", () => {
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
        moveX: 0,
        moveY: 0,
        interact: false,
        jump: true,
      },
      deltaMs: 100,
    });

    expect(nextRuntime.player.animationState).toBe("jump");
    expect(nextRuntime.player.jumpElapsedMs).toBe(100);
  });

  it("tracks diagonal facing and elapsed animation time while walking", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    const firstStep = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 1,
        moveY: 1,
        interact: false,
      },
      deltaMs: 100,
    });
    const secondStep = stepRuntime(normalized.document, firstStep, {
      input: {
        moveX: 1,
        moveY: 1,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(firstStep.player.facing).toBe("down-right");
    expect(firstStep.player.animationState).toBe("walk");
    expect(firstStep.player.animationElapsedMs).toBe(0);
    expect(secondStep.player.facing).toBe("down-right");
    expect(secondStep.player.animationState).toBe("walk");
    expect(secondStep.player.animationElapsedMs).toBe(100);
  });

  it("transitions from ready to playing after a valid step", () => {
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
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(nextRuntime.status).toBe("playing");
    expect(nextRuntime.completed).toBe(false);
  });

  it("keeps completed runtime state completed on later steps", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.status = "completed";
    runtime.completed = true;

    const nextRuntime = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(nextRuntime.status).toBe("completed");
    expect(nextRuntime.completed).toBe(true);
    expect(nextRuntime.entitiesById.player.position).toEqual({
      x: 96,
      y: 1056,
    });
  });

  it("does not move the player through blocked terrain bounds", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const blockedMoves = [
      {
        position: { x: 65, y: 1056 },
        input: { moveX: -1, moveY: 0, interact: false },
      },
      {
        position: { x: 1813, y: 1056 },
        input: { moveX: 1, moveY: 0, interact: false },
      },
      {
        position: { x: 960, y: 65 },
        input: { moveX: 0, moveY: -1, interact: false },
      },
      {
        position: { x: 960, y: 1173 },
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

  it("blocks movement using scene terrain rules", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const document = {
      ...normalized.document,
      scenes: normalized.document.scenes.map((scene) => ({
        ...scene,
        entities: scene.entities.filter(
          (entity) =>
            !entity.id.startsWith("blocked-boundary") &&
            !entity.id.startsWith("creek"),
        ),
      })),
    };
    const runtime = createRuntimeState(document);
    runtime.entitiesById.player.position = { x: 918, y: 96 };

    const nextRuntime = stepRuntime(document, runtime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(nextRuntime.entitiesById.player.position.x).toBe(918);
  });

  it("slides along the open axis when diagonal movement hits blocked terrain", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 65, y: 1056 };

    const nextRuntime = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: -1,
        moveY: -1,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(nextRuntime.entitiesById.player.position.x).toBe(65);
    expect(nextRuntime.entitiesById.player.position.y).toBeLessThan(1056);
  });

  it("does not tunnel through thin solid colliders", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const document = {
      ...normalized.document,
      scenes: normalized.document.scenes.map((scene) =>
        scene.id === normalized.document.startSceneId
          ? {
              ...scene,
              spawns: [
                {
                  ...scene.spawns[0],
                  position: { x: 100, y: 100 },
                },
              ],
              entities: [
                ...scene.entities.map((entity) =>
                  entity.id === "player"
                    ? {
                        ...entity,
                        components: {
                          ...entity.components,
                          transform: {
                            ...entity.components.transform!,
                            position: { x: 100, y: 100 },
                            size: { width: 0.25, height: 0.25 },
                          },
                          playerControl: {
                            ...entity.components.playerControl!,
                            speed: 300,
                          },
                        },
                      }
                    : entity,
                ),
                {
                  id: "thin-wall",
                  name: "Thin Wall",
                  kind: "solid" as const,
                  components: {
                    transform: {
                      position: { x: 115.5, y: 96 },
                      size: { width: 0.1, height: 20 },
                      layer: 1,
                    },
                    visual: {
                      mode: "primitive" as const,
                      shape: "rectangle" as const,
                      color: "#334155",
                      opacity: 1,
                    },
                    collider: {
                      shape: "rectangle" as const,
                      isTrigger: false,
                      offset: { x: 0, y: 0 },
                    },
                    solid: {
                      blocksMovement: true as const,
                    },
                  },
                },
              ],
            }
          : scene,
      ),
    };
    const runtime = createRuntimeState(document);

    const nextRuntime = stepRuntime(document, runtime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(nextRuntime.entitiesById.player.position.x).toBeLessThan(115.5);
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
    collectibleRuntime.entitiesById.player.position = { x: 278, y: 960 };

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
    goalRuntime.entitiesById.player.position = { x: 1802, y: 160 };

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

  it("clears an active jump when the player completes the game", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 1802, y: 160 };
    runtime.player.animationState = "jump";
    runtime.player.jumpElapsedMs = 100;

    const afterGoal = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
        jump: true,
      },
      deltaMs: 100,
    });

    expect(afterGoal.status).toBe("completed");
    expect(afterGoal.completed).toBe(true);
    expect(afterGoal.player.animationState).toBe("idle");
    expect(afterGoal.player.jumpElapsedMs).toBe(0);
  });

  it("opens a chest once and collects its reward", () => {
    const withContainer = applyGameDocumentOperations(createDefaultGameDocument(), {
      schemaVersion: 1,
      operations: [
        {
          type: "add-container",
          sceneId: "forest-crossing",
          entityId: "runtime-test-chest",
          closedAssetId: "hero-sprite",
          openAssetId: "hero-sprite",
          position: { x: 96, y: 1056 },
          prompt: "Open Chest",
          rewardItemIds: ["gem-01"],
        },
      ],
    });
    expect(withContainer.ok).toBe(true);
    if (!withContainer.ok) {
      throw new Error(
        withContainer.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(withContainer.document);
    const promptedRuntime = stepRuntime(withContainer.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(promptedRuntime.interactionTargetId).toBe("runtime-test-chest");
    expect(promptedRuntime.activePrompt).toBe("Open Chest");
    expect(promptedRuntime.openedInteractionIds.has("runtime-test-chest")).toBe(
      false,
    );
    expect(promptedRuntime.collectedItemIds.has("gem-01")).toBe(false);

    const openedRuntime = stepRuntime(withContainer.document, promptedRuntime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: true,
      },
      deltaMs: 16,
    });

    expect(openedRuntime.interactionTargetId).toBeNull();
    expect(openedRuntime.activePrompt).toBeNull();
    expect(openedRuntime.openedInteractionIds.has("runtime-test-chest")).toBe(
      true,
    );
    expect(openedRuntime.collectedItemIds).toEqual(new Set(["gem-01"]));

    const reopenedRuntime = stepRuntime(withContainer.document, openedRuntime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: true,
      },
      deltaMs: 16,
    });

    expect(reopenedRuntime.openedInteractionIds).toEqual(
      new Set(["runtime-test-chest"]),
    );
    expect(reopenedRuntime.collectedItemIds).toEqual(new Set(["gem-01"]));
  });

  it("does not open container data without an open-container interaction", () => {
    const withContainer = applyGameDocumentOperations(createDefaultGameDocument(), {
      schemaVersion: 1,
      operations: [
        {
          type: "add-container",
          sceneId: "forest-crossing",
          entityId: "dialogue-container",
          closedAssetId: "hero-sprite",
          openAssetId: "hero-sprite",
          position: { x: 96, y: 1056 },
          prompt: "Talk",
          rewardItemIds: ["gem-01"],
        },
      ],
    });
    expect(withContainer.ok).toBe(true);
    if (!withContainer.ok) {
      throw new Error(
        withContainer.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const dialogueContainer = withContainer.document.scenes[0].entities.find(
      (entity) => entity.id === "dialogue-container",
    );
    if (!dialogueContainer?.components.interaction) {
      throw new Error("Expected dialogue-container to have an interaction.");
    }
    dialogueContainer.components.interaction.action = "showDialogue";

    const runtime = createRuntimeState(withContainer.document);
    const nextRuntime = stepRuntime(withContainer.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: true,
      },
      deltaMs: 16,
    });

    expect(nextRuntime.interactionTargetId).toBe("dialogue-container");
    expect(nextRuntime.activePrompt).toBe("Talk");
    expect(nextRuntime.openedInteractionIds.has("dialogue-container")).toBe(
      false,
    );
    expect(nextRuntime.collectedItemIds.has("gem-01")).toBe(false);
  });

  it("restarts the player when touching a trigger hazard", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const hazardDocument = {
      ...normalized.document,
      scenes: normalized.document.scenes.map((scene) =>
        scene.id === normalized.document.startSceneId
          ? {
              ...scene,
              spawns: [
                {
                  ...scene.spawns[0],
                  position: { x: 144, y: 144 },
                  facing: "up" as const,
                },
              ],
              entities: [
                ...scene.entities,
                {
                  id: "spark-hazard",
                  name: "Spark Hazard",
                  kind: "hazard" as const,
                  components: {
                    transform: {
                      position: { x: 272, y: 320 },
                      size: { width: 40, height: 40 },
                      layer: 1,
                    },
                    visual: {
                      mode: "primitive" as const,
                      shape: "rectangle" as const,
                      color: "#ef4444",
                      opacity: 1,
                    },
                    collider: {
                      shape: "rectangle" as const,
                      isTrigger: true,
                      offset: { x: 0, y: 0 },
                    },
                    hazard: {
                      effect: "restart" as const,
                    },
                  },
                },
              ],
            }
          : scene,
      ),
    };
    const runtime = createRuntimeState(hazardDocument);
    runtime.status = "playing";
    runtime.entitiesById.player.position = { x: 250, y: 320 };

    const nextRuntime = stepRuntime(hazardDocument, runtime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(nextRuntime.status).toBe("ready");
    expect(nextRuntime.completed).toBe(false);
    expect(nextRuntime.entitiesById.player.position).toEqual({
      x: 144,
      y: 144,
    });
    expect(nextRuntime.player.position).toEqual({ x: 144, y: 144 });
    expect(nextRuntime.player.facing).toBe("up");
    expect(nextRuntime.player.animationState).toBe("idle");
  });

  it("transitions through a connected exit into the target scene", () => {
    const result = applyGameDocumentOperations(createDefaultGameDocument(), {
      schemaVersion: 1,
      operations: [
        {
          type: "add-scene-from-template",
          sceneId: "night-forest",
          name: "Night Forest",
          themeId: "night-forest",
          sourceSceneId: "forest-crossing",
        },
        {
          type: "connect-scenes",
          fromSceneId: "forest-crossing",
          exitId: "northeast-exit",
          toSceneId: "night-forest",
          targetSpawnId: "player-start",
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const runtime = createRuntimeState(result.document);
    runtime.entitiesById.player.position = { x: 1824, y: 160 };
    runtime.player.position = { x: 1824, y: 160 };

    const nextRuntime = stepRuntime(result.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(nextRuntime.sceneId).toBe("night-forest");
    expect(nextRuntime.playerEntityId).toBe("night-forest-player");
    expect(nextRuntime.player.position).toEqual({ x: 96, y: 1056 });
    expect(nextRuntime.entitiesById["night-forest-player"].position).toEqual({
      x: 96,
      y: 1056,
    });
    expect(nextRuntime.status).toBe("playing");
    expect(nextRuntime.completed).toBe(false);
  });

  it("transitions through a connected goal into the configured target spawn", () => {
    const result = applyGameDocumentOperations(createDefaultGameDocument(), {
      schemaVersion: 1,
      operations: [
        {
          type: "add-scene-from-template",
          sceneId: "night-forest",
          name: "Night Forest",
          themeId: "night-forest",
          sourceSceneId: "forest-crossing",
        },
        {
          type: "connect-scenes",
          fromSceneId: "forest-crossing",
          exitId: "northeast-exit",
          toSceneId: "night-forest",
          targetSpawnId: "player-start",
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const targetScene = result.document.scenes.find(
      (scene) => scene.id === "night-forest",
    );
    targetScene?.spawns.push({
      id: "alternate-start",
      position: { x: 320, y: 384 },
      facing: "left",
    });
    const goal = result.document.scenes[0].entities.find(
      (entity) => entity.id === "northeast-exit",
    );
    if (!goal?.components.goal) {
      throw new Error("Expected northeast-exit to include goal data.");
    }
    goal.components.goal.targetSpawnId = "alternate-start";
    result.document.scenes[0].exits = [];

    const runtime = createRuntimeState(result.document);
    runtime.entitiesById.player.position = { x: 1824, y: 160 };
    runtime.player.position = { x: 1824, y: 160 };

    const nextRuntime = stepRuntime(result.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(nextRuntime.sceneId).toBe("night-forest");
    expect(nextRuntime.player.position).toEqual({ x: 320, y: 384 });
    expect(nextRuntime.player.facing).toBe("left");
  });
});
