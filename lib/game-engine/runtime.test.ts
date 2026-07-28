import { describe, expect, it } from "vitest";

import { getEntityBounds } from "./collision";
import { createDefaultGameDocument } from "./defaultDocument";
import { normalizeGameDocument } from "./document";
import { applyGameDocumentOperations } from "./operations";
import {
  ARCADE_HAZARD_MAX_SPEED,
  ARCADE_HAZARD_HIT_PROTECTION_MS,
  ARCADE_SPAWN_WARNING_DURATION_MS,
  calculateArcadeHazardVariationFactor,
  createRuntimeState,
  effectiveArcadeHazardMotionProfiles,
  enforceArcadeHazardVelocity,
  stepRuntime,
} from "./runtime";
import type { GameDocument, GameEntity, GameRuntimeState } from "./types";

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
      deltaMs: 1,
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

  it("requires a collected key before completing a locked goal", () => {
    const source = createDefaultGameDocument();
    source.inventory.items.push({
      id: "moon-key",
      name: "Moon Key",
      assetId: "gem-01",
      description: "A key that opens the northeast gate.",
    });

    const scene = source.scenes[0];
    const goal = scene.entities.find(
      (entity) => entity.id === "northeast-exit",
    );
    if (!goal?.components.goal) {
      throw new Error("Expected default document to include northeast goal.");
    }

    goal.components.goal = {
      ...goal.components.goal,
      requiredItemId: "moon-key",
      lockedPrompt: "The northeast gate needs the Moon Key.",
    };
    scene.entities.push({
      id: "moon-key-pickup",
      name: "Moon Key",
      kind: "item",
      components: {
        transform: {
          position: { x: 96, y: 1056 },
          size: { width: 32, height: 32 },
          layer: 10,
        },
        visual: {
          mode: "asset",
          assetId: "gem-01",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        interaction: {
          prompt: "Pick up Moon Key",
          action: "collectItem",
        },
        inventoryPickup: {
          itemId: "moon-key",
        },
      },
    } satisfies GameEntity);

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const lockedRuntime = createRuntimeState(normalized.document);
    lockedRuntime.entitiesById.player.position = { x: 1802, y: 160 };

    const afterLockedGoal = stepRuntime(normalized.document, lockedRuntime, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(afterLockedGoal.status).toBe("playing");
    expect(afterLockedGoal.completed).toBe(false);
    expect(afterLockedGoal.activePrompt).toBe(
      "The northeast gate needs the Moon Key.",
    );

    const pickupRuntime = createRuntimeState(normalized.document);
    const promptedRuntime = stepRuntime(normalized.document, pickupRuntime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 1,
    });

    expect(promptedRuntime.interactionTargetId).toBe("moon-key-pickup");
    expect(promptedRuntime.activePrompt).toBe("Pick up Moon Key");
    expect(promptedRuntime.collectedItemIds.has("moon-key")).toBe(false);

    const afterPickup = stepRuntime(normalized.document, promptedRuntime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: true,
      },
      deltaMs: 16,
    });

    expect(afterPickup.collectedItemIds).toEqual(new Set(["moon-key"]));
    expect(afterPickup.entitiesById["moon-key-pickup"].active).toBe(false);

    afterPickup.entitiesById.player.position = { x: 1802, y: 160 };
    const afterUnlockedGoal = stepRuntime(normalized.document, afterPickup, {
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(afterUnlockedGoal.status).toBe("completed");
    expect(afterUnlockedGoal.completed).toBe(true);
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
    const withContainer = applyGameDocumentOperations(
      createDefaultGameDocument(),
      {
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
      },
    );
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
      deltaMs: 1,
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
    const withContainer = applyGameDocumentOperations(
      createDefaultGameDocument(),
      {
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
      },
    );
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

  it("shows dialogue lines when interacting with a dialogue entity", () => {
    const normalized = normalizeGameDocument(createDefaultGameDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const startScene = normalized.document.scenes[0];
    const spawn = startScene.spawns[0];
    const document = {
      ...normalized.document,
      scenes: normalized.document.scenes.map((scene) =>
        scene.id === normalized.document.startSceneId
          ? {
              ...scene,
              entities: scene.entities.map((entity) =>
                entity.id === "guide-npc"
                  ? {
                      ...entity,
                      components: {
                        ...entity.components,
                        transform: {
                          ...entity.components.transform!,
                          position: { ...spawn.position },
                        },
                      },
                    }
                  : entity,
              ),
            }
          : scene,
      ),
    };

    const guide = document.scenes[0].entities.find(
      (entity) => entity.id === "guide-npc",
    );
    expect(guide?.components.interaction?.action).toBe("showDialogue");
    expect(guide?.components.dialogue?.lines).toEqual([
      "Follow the path, cross the bridge, and find the exit.",
    ]);

    const runtime = createRuntimeState(document);
    const promptedRuntime = stepRuntime(document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(promptedRuntime.interactionTargetId).toBe("guide-npc");
    expect(promptedRuntime.activePrompt).toBe("Talk");

    const dialogueRuntime = stepRuntime(document, promptedRuntime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: true,
      },
      deltaMs: 16,
    });

    expect(dialogueRuntime.interactionTargetId).toBe("guide-npc");
    expect(dialogueRuntime.activePrompt).toBe(
      "Follow the path, cross the bridge, and find the exit.",
    );

    const releasedRuntime = stepRuntime(document, dialogueRuntime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(releasedRuntime.interactionTargetId).toBe("guide-npc");
    expect(releasedRuntime.activePrompt).toBe(
      "Follow the path, cross the bridge, and find the exit.",
    );
  });

  it("tracks score, lives, game over, and retry for catch/avoid arcade loops", () => {
    const normalized = normalizeGameDocument(createCatchAvoidArcadeDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    expect(runtime).toEqual(
      expect.objectContaining({
        status: "ready",
        arcade: {
          score: 0,
          lives: 3,
          retryCount: 0,
        },
      }),
    );

    runtime.entitiesById.player.position = { x: 96, y: 160 };
    const afterCatch = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 1,
    });

    expect(afterCatch).toEqual(
      expect.objectContaining({
        status: "playing",
        arcade: expect.objectContaining({
          score: 10,
          lives: 3,
          retryCount: 0,
        }),
      }),
    );
    expect(afterCatch.entitiesById["falling-star"].active).toBe(false);

    afterCatch.entitiesById.player.position = { x: 160, y: 160 };
    const afterFirstAvoid = stepRuntime(normalized.document, afterCatch, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 1,
    });

    expect(afterFirstAvoid.status).toBe("playing");
    expect(afterFirstAvoid).toEqual(
      expect.objectContaining({
        arcade: expect.objectContaining({
          score: 10,
          lives: 2,
          retryCount: 0,
        }),
      }),
    );

    afterFirstAvoid.entitiesById.player.position = { x: 220, y: 160 };
    const afterSecondAvoid = stepRuntime(normalized.document, afterFirstAvoid, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    afterSecondAvoid.entitiesById.player.position = { x: 280, y: 160 };
    const afterGameOver = stepRuntime(normalized.document, afterSecondAvoid, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(afterGameOver.status).toBe("game-over");
    expect(afterGameOver.completed).toBe(false);
    expect(afterGameOver).toEqual(
      expect.objectContaining({
        arcade: expect.objectContaining({
          score: 10,
          lives: 0,
          retryCount: 0,
        }),
      }),
    );

    const afterRetry = stepRuntime(normalized.document, afterGameOver, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
        retry: true,
      },
      deltaMs: 16,
    });

    expect(afterRetry).toEqual(
      expect.objectContaining({
        status: "ready",
        completed: false,
        arcade: {
          score: 0,
          lives: 3,
          retryCount: 1,
        },
      }),
    );
    expect(afterRetry.entitiesById.player.position).toEqual({ x: 96, y: 320 });
    expect(afterRetry.entitiesById["falling-star"].active).toBe(true);
    expect(afterRetry.entitiesById["rock-three"].active).toBe(true);
  });

  it("removes only one life for overlapping hazards inside the protection window", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "overlap-one-seed");
    configureAvoidSpawner(source, "rock-two", "overlap-two-seed");
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 160, y: 160 };
    runtime.player.position = { x: 160, y: 160 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 160, y: 160 };
    runtime.entitiesById["rock-two"].active = true;
    runtime.entitiesById["rock-two"].position = { x: 160, y: 160 };

    const afterOverlap = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });

    expect(afterOverlap.arcade?.lives).toBe(2);
    expect(afterOverlap.arcade?.hitProtectionMsRemaining).toBe(
      ARCADE_HAZARD_HIT_PROTECTION_MS,
    );
    expect(afterOverlap.entitiesById["rock-one"].active).toBe(false);
    expect(afterOverlap.entitiesById["rock-two"].active).toBe(true);
  });

  it("protects dodge/collect from simultaneous spawned hazard contacts", () => {
    const source = createCatchAvoidArcadeDocument();
    source.metadata.template = "pixi-dodge-collect-arcade";
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? { ...system, mode: "dodge-collect" as const }
        : system,
    );
    configureAvoidSpawner(source, "rock-one", "dodge-overlap-one-seed");
    configureAvoidSpawner(source, "rock-two", "dodge-overlap-two-seed");
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 160, y: 160 };
    runtime.player.position = { x: 160, y: 160 };
    for (const hazardId of ["rock-one", "rock-two"]) {
      runtime.entitiesById[hazardId].active = true;
      runtime.entitiesById[hazardId].position = { x: 160, y: 160 };
    }

    const afterOverlap = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });

    expect(afterOverlap.arcade?.lives).toBe(2);
    expect(afterOverlap.arcade?.hitProtectionMsRemaining).toBe(
      ARCADE_HAZARD_HIT_PROTECTION_MS,
    );
    expect(afterOverlap.entitiesById["rock-one"].active).toBe(false);
    expect(afterOverlap.entitiesById["rock-two"].active).toBe(true);
  });

  it("allows another spawned hazard contact after protection expires", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "expiry-one-seed");
    configureAvoidSpawner(source, "rock-two", "expiry-two-seed");
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 160, y: 160 };
    runtime.player.position = { x: 160, y: 160 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 160, y: 160 };
    runtime.entitiesById["rock-two"].active = true;
    runtime.entitiesById["rock-two"].position = { x: 300, y: 160 };

    runtime = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    runtime.entitiesById.player.position = { x: 32, y: 320 };
    runtime.player.position = { x: 32, y: 320 };
    for (let elapsedMs = 0; elapsedMs < 700; elapsedMs += 100) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }
    runtime = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 49,
    });
    expect(runtime.arcade?.hitProtectionMsRemaining).toBe(1);

    runtime.entitiesById.player.position = { x: 220, y: 160 };
    runtime.player.position = { x: 220, y: 160 };
    runtime.entitiesById["rock-two"].position = { x: 220, y: 160 };
    const afterExpiry = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });

    expect(afterExpiry.arcade?.lives).toBe(1);
    expect(afterExpiry.entitiesById["rock-two"].active).toBe(false);
    expect(afterExpiry.arcade?.hitProtectionMsRemaining).toBe(
      ARCADE_HAZARD_HIT_PROTECTION_MS,
    );
  });

  it("ignores a swept contact that occurs before protection expires mid-step", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "protected-sweep-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    rock.components.transform!.size = { width: 10, height: 10 };
    rock.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: true,
    };
    rock.components.fallingMotion!.speedY = 500;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["left"],
      motionProfiles: ["straight"],
      lanes: [160],
    });
    const player = source.scenes[0].entities.find(
      (entity) => entity.id === "player",
    )! as unknown as GameEntity;
    player.components.transform!.size = { width: 10, height: 10 };
    player.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: false,
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.arcade!.hitProtectionMsRemaining = 50;
    runtime.entitiesById.player.position = { x: 110, y: 160 };
    runtime.player.position = { x: 110, y: 160 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 100, y: 160 };
    runtime.arcade!.spawners!["rock-one"].activeMotion = {
      entryEdge: "left",
      profile: "straight",
      startPosition: { x: 100, y: 160 },
      velocity: { x: 500, y: 0 },
      exitEdge: "right",
      elapsedMs: 0,
      hasEnteredWorld: true,
      weavePhase: 0,
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    };

    const afterSweep = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });

    expect(afterSweep.arcade?.lives).toBe(3);
    expect(afterSweep.entitiesById["rock-one"].active).toBe(true);
    expect(afterSweep.arcade?.hitProtectionMsRemaining).toBeUndefined();
  });

  it("accepts a swept contact that overlaps across protection expiry", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "cross-expiry-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    rock.components.transform!.size = { width: 10, height: 10 };
    rock.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: true,
    };
    rock.components.fallingMotion!.speedY = 100;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["left"],
      motionProfiles: ["straight"],
      lanes: [160],
    });
    const player = source.scenes[0].entities.find(
      (entity) => entity.id === "player",
    )! as unknown as GameEntity;
    player.components.transform!.size = { width: 10, height: 10 };
    player.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: false,
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.arcade!.hitProtectionMsRemaining = 50;
    runtime.entitiesById.player.position = { x: 110, y: 160 };
    runtime.player.position = { x: 110, y: 160 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 100, y: 160 };
    runtime.arcade!.spawners!["rock-one"].activeMotion = {
      entryEdge: "left",
      profile: "straight",
      startPosition: { x: 100, y: 160 },
      velocity: { x: 100, y: 0 },
      exitEdge: "right",
      elapsedMs: 0,
      hasEnteredWorld: true,
      weavePhase: 0,
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    };

    const afterSweep = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });

    expect(afterSweep.arcade?.lives).toBe(2);
    expect(afterSweep.entitiesById["rock-one"].active).toBe(false);
    expect(afterSweep.arcade?.hitProtectionMsRemaining).toBe(700);
  });

  it("ignores continuous overlap when protection outlasts the step", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "protected-endpoint-seed");
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.arcade!.hitProtectionMsRemaining = 150;
    runtime.entitiesById.player.position = { x: 160, y: 160 };
    runtime.player.position = { x: 160, y: 160 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 160, y: 160 };

    const afterStep = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });

    expect(afterStep.arcade?.lives).toBe(3);
    expect(afterStep.entitiesById["rock-one"].active).toBe(true);
    expect(afterStep.arcade?.hitProtectionMsRemaining).toBe(50);
  });

  it("ages new protection from the swept contact time to the frame endpoint", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "contact-time-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    rock.components.transform!.size = { width: 10, height: 10 };
    rock.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: true,
    };
    rock.components.fallingMotion!.speedY = 500;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["left"],
      motionProfiles: ["straight"],
      lanes: [160],
    });
    const player = source.scenes[0].entities.find(
      (entity) => entity.id === "player",
    )! as unknown as GameEntity;
    player.components.transform!.size = { width: 10, height: 10 };
    player.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: false,
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 115, y: 160 };
    runtime.player.position = { x: 115, y: 160 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 100, y: 160 };
    runtime.arcade!.spawners!["rock-one"].activeMotion = {
      entryEdge: "left",
      profile: "straight",
      startPosition: { x: 100, y: 160 },
      velocity: { x: 500, y: 0 },
      exitEdge: "right",
      elapsedMs: 0,
      hasEnteredWorld: true,
      weavePhase: 0,
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    };

    const afterContact = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });

    expect(afterContact.arcade?.lives).toBe(2);
    expect(afterContact.arcade?.hitProtectionMsRemaining).toBeCloseTo(660, 8);
  });

  it("deactivates the first physical swept contact instead of the first scene entity", () => {
    const source = createCatchAvoidArcadeDocument();
    for (const [hazardId, seed] of [
      ["rock-one", "later-scene-first-seed"],
      ["rock-two", "earlier-scene-second-seed"],
    ] as const) {
      configureAvoidSpawner(source, hazardId, seed);
      const hazard = source.scenes[0].entities.find(
        (entity) => entity.id === hazardId,
      )! as unknown as GameEntity;
      hazard.components.transform!.size = { width: 10, height: 10 };
      hazard.components.collider = {
        shape: "rectangle",
        size: { width: 10, height: 10 },
        offset: { x: 0, y: 0 },
        isTrigger: true,
      };
      hazard.components.fallingMotion!.speedY = 500;
      Object.assign(hazard.components.spawner!, {
        allowedEntries: ["left"],
        motionProfiles: ["straight"],
        lanes: [160],
      });
    }
    const player = source.scenes[0].entities.find(
      (entity) => entity.id === "player",
    )! as unknown as GameEntity;
    player.components.transform!.size = { width: 10, height: 10 };
    player.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: false,
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 120, y: 160 };
    runtime.player.position = { x: 120, y: 160 };
    for (const [hazardId, startX] of [
      ["rock-one", 70],
      ["rock-two", 100],
    ] as const) {
      runtime.entitiesById[hazardId].active = true;
      runtime.entitiesById[hazardId].position = { x: startX, y: 160 };
      runtime.arcade!.spawners![hazardId].activeMotion = {
        entryEdge: "left",
        profile: "straight",
        startPosition: { x: startX, y: 160 },
        velocity: { x: 500, y: 0 },
        exitEdge: "right",
        elapsedMs: 0,
        hasEnteredWorld: true,
        weavePhase: 0,
        weaveAmplitude: 32,
        weaveFrequency: 0.5,
      };
    }

    const afterContacts = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });

    expect(afterContacts.arcade?.lives).toBe(2);
    expect(afterContacts.entitiesById["rock-one"].active).toBe(true);
    expect(afterContacts.entitiesById["rock-two"].active).toBe(false);
  });

  it.each([
    {
      entryEdge: "top",
      profile: "weave",
      playerPosition: { x: 113.3, y: 100 },
    },
    {
      entryEdge: "left",
      profile: "horizontal-sweep",
      playerPosition: { x: 100, y: 113.3 },
    },
  ] as const)(
    "accepts a $profile contact that occurs just after protection expires",
    ({ entryEdge, profile, playerPosition }) => {
      const source = createCatchAvoidArcadeDocument();
      configureAvoidSpawner(source, "rock-one", `${profile}-expiry-seed`);
      const rock = source.scenes[0].entities.find(
        (entity) => entity.id === "rock-one",
      )! as unknown as GameEntity;
      rock.components.transform!.size = { width: 10, height: 10 };
      rock.components.collider = {
        shape: "rectangle",
        size: { width: 10, height: 10 },
        offset: { x: 0, y: 0 },
        isTrigger: true,
      };
      Object.assign(rock.components.spawner!, {
        allowedEntries: [entryEdge],
        motionProfiles: [profile],
        weaveAmplitude: 32,
        weaveFrequency: 1.5,
      });
      const player = source.scenes[0].entities.find(
        (entity) => entity.id === "player",
      )! as unknown as GameEntity;
      player.components.transform!.size = { width: 2, height: 2 };
      player.components.collider = {
        shape: "rectangle",
        size: { width: 2, height: 2 },
        offset: { x: 0, y: 0 },
        isTrigger: false,
      };

      const normalized = normalizeGameDocument(source);
      expect(normalized.ok).toBe(true);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues
            .map((issue) => `${issue.path}: ${issue.message}`)
            .join("\n"),
        );
      }

      const runtime = createRuntimeState(normalized.document);
      runtime.arcade!.hitProtectionMsRemaining = 10.5;
      runtime.entitiesById.player.position = playerPosition;
      runtime.player.position = playerPosition;
      runtime.entitiesById["rock-one"].active = true;
      runtime.entitiesById["rock-one"].position = { x: 100, y: 100 };
      runtime.arcade!.spawners!["rock-one"].activeMotion = {
        entryEdge,
        profile,
        startPosition: { x: 100, y: 100 },
        velocity: profile === "weave" ? { x: 0, y: 100 } : { x: 100, y: 0 },
        exitEdge: entryEdge === "top" ? "bottom" : "right",
        elapsedMs: 0,
        hasEnteredWorld: true,
        weavePhase: 0,
        weaveAmplitude: 32,
        weaveFrequency: 1.5,
      };

      const afterArc = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });

      expect(afterArc.arcade?.lives).toBe(2);
      expect(afterArc.entitiesById["rock-one"].active).toBe(false);
      const contactElapsedMs =
        (Math.asin(3.3 / 32) / (1.5 * Math.PI * 2)) * 1_000;
      expect(afterArc.arcade?.hitProtectionMsRemaining).toBeCloseTo(
        ARCADE_HAZARD_HIT_PROTECTION_MS - (100 - contactElapsedMs),
        8,
      );
    },
  );

  it("clears spawned-hazard protection on terminal completion and retry", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            timer: { durationMs: 1_000, endBehavior: "complete" as const },
          }
        : system,
    );
    configureAvoidSpawner(source, "rock-one", "terminal-protection-seed");
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.arcade!.timerMsRemaining = 1;
    runtime.entitiesById.player.position = { x: 160, y: 160 };
    runtime.player.position = { x: 160, y: 160 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 160, y: 160 };
    const afterCompletion = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });

    expect(afterCompletion.status).toBe("completed");
    expect(afterCompletion.arcade?.hitProtectionMsRemaining).toBeUndefined();

    const gameOverRuntime = {
      ...afterCompletion,
      status: "game-over" as const,
      completed: false,
      arcade: {
        ...afterCompletion.arcade!,
        hitProtectionMsRemaining: ARCADE_HAZARD_HIT_PROTECTION_MS,
      },
    };
    const afterRetry = stepRuntime(normalized.document, gameOverRuntime, {
      input: { moveX: 0, moveY: 0, interact: false, retry: true },
      deltaMs: 1,
    });

    expect(afterRetry.status).toBe("ready");
    expect(afterRetry.arcade?.hitProtectionMsRemaining).toBeUndefined();
  });

  it("does not protect repeated soft-shooter player contacts", () => {
    const source = createSoftShooterArcadeDocument();
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (const expectedLives of [2, 1]) {
      runtime.entitiesById["incoming-asteroid"].active = true;
      runtime.entitiesById["incoming-asteroid"].position = {
        ...runtime.entitiesById.player.position,
      };
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 1,
      });
      expect(runtime.arcade?.lives).toBe(expectedLives);
      expect(runtime.arcade?.hitProtectionMsRemaining).toBeUndefined();
    }
  });

  it("emits the configured shared catch effect after a positive arcade contact", () => {
    const normalized = normalizeGameDocument(createCatchAvoidArcadeDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 96, y: 160 };

    const afterCatch = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 1,
    });

    expect(afterCatch.arcade?.catchEffect).toEqual({
      assetId: "catch-effect",
      position: { x: 110, y: 174.12 },
      size: { width: 28, height: 28 },
      elapsedMs: 0,
      durationMs: 200,
    });

    const afterFirstEffectFrame = stepRuntime(normalized.document, afterCatch, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });
    const afterEffectExpires = stepRuntime(
      normalized.document,
      afterFirstEffectFrame,
      {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      },
    );

    expect(afterEffectExpires.arcade?.catchEffect).toBeUndefined();
  });

  it("finishes a configured catch effect without resuming a completed run", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            score: { start: 0, min: 0, max: 9999, winScore: 10 },
          }
        : system,
    );
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 96, y: 160 };

    const afterWinningCatch = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });

    expect(afterWinningCatch.status).toBe("completed");
    expect(afterWinningCatch.arcade?.catchEffect).toEqual(
      expect.objectContaining({
        assetId: "catch-effect",
        elapsedMs: 0,
        durationMs: 200,
      }),
    );

    const afterFirstTerminalFrame = stepRuntime(
      normalized.document,
      afterWinningCatch,
      {
        input: { moveX: 1, moveY: 0, interact: false },
        deltaMs: 100,
      },
    );
    expect(afterFirstTerminalFrame.status).toBe("completed");
    expect(afterFirstTerminalFrame.entitiesById).toEqual(
      afterWinningCatch.entitiesById,
    );
    expect(afterFirstTerminalFrame.arcade?.catchEffect?.elapsedMs).toBe(100);

    const afterEffectExpires = stepRuntime(
      normalized.document,
      afterFirstTerminalFrame,
      {
        input: { moveX: 1, moveY: 0, interact: false },
        deltaMs: 100,
      },
    );
    expect(afterEffectExpires.status).toBe("completed");
    expect(afterEffectExpires.entitiesById).toEqual(
      afterWinningCatch.entitiesById,
    );
    expect(afterEffectExpires.arcade?.catchEffect).toBeUndefined();
  });

  it("counts down arcade timers and ends the run when time expires", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            timer: {
              durationMs: 1000,
              endBehavior: "game-over",
            },
          }
        : system,
    );
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    expect(runtime).toEqual(
      expect.objectContaining({
        status: "ready",
        arcade: {
          score: 0,
          lives: 3,
          retryCount: 0,
          timerMsRemaining: 1000,
        },
      }),
    );

    const afterFirstTick = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 400,
    });

    expect(afterFirstTick.status).toBe("playing");
    expect(afterFirstTick.arcade?.timerMsRemaining).toBe(900);

    let afterCountdown = afterFirstTick;
    for (let index = 0; index < 9; index += 1) {
      afterCountdown = stepRuntime(normalized.document, afterCountdown, {
        input: {
          moveX: 0,
          moveY: 0,
          interact: false,
        },
        deltaMs: 100,
      });
    }

    expect(afterCountdown.status).toBe("game-over");
    expect(afterCountdown.completed).toBe(false);
    expect(afterCountdown.arcade?.timerMsRemaining).toBe(0);

    const afterRetry = stepRuntime(normalized.document, afterCountdown, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
        retry: true,
      },
      deltaMs: 16,
    });

    expect(afterRetry).toEqual(
      expect.objectContaining({
        status: "ready",
        completed: false,
        arcade: {
          score: 0,
          lives: 3,
          retryCount: 1,
          timerMsRemaining: 1000,
        },
      }),
    );
  });

  it("completes arcade runs when a complete timer expires", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            timer: {
              durationMs: 1000,
              endBehavior: "complete",
            },
          }
        : system,
    );
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 10; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: {
          moveX: 0,
          moveY: 0,
          interact: false,
        },
        deltaMs: 100,
      });
    }

    expect(runtime.status).toBe("completed");
    expect(runtime.completed).toBe(true);
    expect(runtime.arcade?.timerMsRemaining).toBe(0);
  });

  it("completes dodge/collect arcade runs when the survival timer expires", () => {
    const source = createCatchAvoidArcadeDocument();
    source.metadata.template = "pixi-dodge-collect-arcade";
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            mode: "dodge-collect",
            timer: {
              durationMs: 1000,
              endBehavior: "complete",
            },
          }
        : system,
    );
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    expect(runtime.arcade?.timerMsRemaining).toBe(1000);

    for (let index = 0; index < 10; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: {
          moveX: 0,
          moveY: 0,
          interact: false,
        },
        deltaMs: 100,
      });
    }

    expect(runtime.status).toBe("completed");
    expect(runtime.completed).toBe(true);
    expect(runtime.arcade?.timerMsRemaining).toBe(0);
  });

  it("keeps dodge/collect runs active after collecting score before the survival timer", () => {
    const source = createCatchAvoidArcadeDocument();
    source.metadata.template = "pixi-dodge-collect-arcade";
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            mode: "dodge-collect",
            score: { start: 0, min: 0, max: 9999 },
            timer: {
              durationMs: 1000,
              endBehavior: "complete",
            },
          }
        : system,
    );
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 96, y: 160 };
    const afterCollect = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 1,
    });

    expect(afterCollect.status).toBe("playing");
    expect(afterCollect.completed).toBe(false);
    expect(afterCollect.arcade?.score).toBe(10);
    expect(afterCollect.arcade?.timerMsRemaining).toBe(999);
  });

  it("fires harmless projectiles on cooldown and clears soft-shooter targets", () => {
    const normalized = normalizeGameDocument(createSoftShooterArcadeDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById["incoming-asteroid"].active = true;
    runtime.entitiesById["incoming-asteroid"].position = { x: 176, y: 250 };

    const afterFire = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
        fire: true,
      },
      deltaMs: 16,
    });

    expect(afterFire.entitiesById["sparkle-shot"]).toEqual(
      expect.objectContaining({
        active: true,
        position: expect.objectContaining({
          x: 186,
          y: expect.closeTo(290.56, 2),
        }),
      }),
    );

    const afterHit = stepRuntime(normalized.document, afterFire, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
        fire: false,
      },
      deltaMs: 50,
    });

    expect(afterHit.entitiesById["sparkle-shot"].active).toBe(false);
    expect(afterHit.entitiesById["incoming-asteroid"].active).toBe(false);
    expect(afterHit.arcade?.score).toBe(10);
    expect(afterHit.arcade?.lives).toBe(3);
    expect(afterHit.status).toBe("completed");
  });

  it("moves patrol hazards and completes maze-dot runs after collecting dots", () => {
    const normalized = normalizeGameDocument(createMazeDotArcadeDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    expect(runtime.entitiesById["patrol-hazard"].position).toEqual({
      x: 160,
      y: 160,
    });

    runtime = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });

    expect(runtime.entitiesById["patrol-hazard"].position).toEqual({
      x: 168,
      y: 160,
    });
    expect(runtime.arcade?.lives).toBe(3);

    for (const dotId of ["dot-a", "dot-b", "dot-c"]) {
      runtime.entitiesById.player.position = {
        ...runtime.entitiesById[dotId].position,
      };
      runtime = stepRuntime(normalized.document, runtime, {
        input: {
          moveX: 0,
          moveY: 0,
          interact: false,
        },
        deltaMs: 1,
      });
    }

    expect(runtime.arcade?.score).toBe(30);
    expect(runtime.status).toBe("completed");
    expect(runtime.completed).toBe(true);
  });

  it("keeps maze-dot patrol hazards active after respawning the player", () => {
    const normalized = normalizeGameDocument(createMazeDotArcadeDocument());
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = {
      ...runtime.entitiesById["patrol-hazard"].position,
    };

    const afterHit = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 1,
    });

    expect(afterHit.arcade?.lives).toBe(2);
    expect(afterHit.status).toBe("playing");
    expect(afterHit.entitiesById["patrol-hazard"].active).toBe(true);
    expect(afterHit.entitiesById.player.position).toEqual({ x: 96, y: 96 });
    expect(afterHit.player.position).toEqual({ x: 96, y: 96 });

    const afterRespawnStep = stepRuntime(normalized.document, afterHit, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 1,
    });

    expect(afterRespawnStep.arcade?.lives).toBe(2);
    expect(afterRespawnStep.entitiesById["patrol-hazard"].active).toBe(true);
  });

  it("spawns arcade falling objects deterministically with difficulty tuning", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            difficulty: {
              preset: "hard",
              speedMultiplier: 2,
              spawnRateMultiplier: 1,
            },
          }
        : system,
    );
    const star = source.scenes[0].entities.find(
      (entity) => entity.id === "falling-star",
    );
    const starComponents = star?.components as
      | {
          fallingMotion?: {
            speedY: number;
            resetY: number;
            bottomY: number;
          };
          spawner?: {
            seed: string;
            intervalMs: number;
            maxActive: number;
            lanes: number[];
            objectRole: "catch" | "avoid";
          };
        }
      | undefined;
    if (!starComponents?.fallingMotion) {
      throw new Error("Expected arcade star with falling motion.");
    }
    starComponents.fallingMotion.speedY = 100;
    starComponents.fallingMotion.resetY = -48;
    starComponents.fallingMotion.bottomY = 410;
    starComponents.spawner = {
      seed: "a",
      intervalMs: 250,
      maxActive: 1,
      lanes: [96, 160],
      objectRole: "catch",
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    expect(runtime.entitiesById["falling-star"].active).toBe(false);

    runtime = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });
    expect(runtime.entitiesById["falling-star"].active).toBe(false);

    for (let index = 0; index < 2; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: {
          moveX: 0,
          moveY: 0,
          interact: false,
        },
        deltaMs: 100,
      });
    }
    expect(runtime.entitiesById["falling-star"]).toEqual(
      expect.objectContaining({
        active: true,
        position: { x: 160, y: -48 },
      }),
    );
    const firstSpawnY = runtime.entitiesById["falling-star"].position.y;

    runtime = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 100,
    });
    expect(runtime.entitiesById["falling-star"].position.y).toBe(
      firstSpawnY + 20,
    );

    runtime.entitiesById["falling-star"].active = false;
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: {
          moveX: 0,
          moveY: 0,
          interact: false,
        },
        deltaMs: 100,
      });
    }
    expect(runtime.entitiesById["falling-star"]).toEqual(
      expect.objectContaining({
        active: true,
        position: expect.objectContaining({ x: 96 }),
      }),
    );
  });

  it("shows a deterministic warning before spawning a configured avoid object", () => {
    const source = createCatchAvoidArcadeDocument();
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    );
    const rockComponents = rock?.components as
      | {
          spawner?: {
            seed: string;
            intervalMs: number;
            maxActive: number;
            lanes: number[];
            objectRole: "catch" | "avoid";
          };
        }
      | undefined;
    if (!rockComponents) {
      throw new Error("Expected arcade rock components.");
    }
    rockComponents.spawner = {
      seed: "warning-seed",
      intervalMs: 250,
      maxActive: 1,
      lanes: [160, 224],
      objectRole: "avoid",
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(runtime.entitiesById["rock-one"].active).toBe(false);
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toEqual(
      expect.objectContaining({
        assetId: "warning-marker",
        entryEdge: "top",
        profile: "straight",
        position: { x: 174, y: 0 },
        size: { width: 28, height: 28 },
        elapsedMs: 0,
        durationMs: 300,
      }),
    );

    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
    expect(runtime.entitiesById["rock-one"]).toEqual(
      expect.objectContaining({
        active: true,
        position: expect.objectContaining({ x: 160 }),
      }),
    );
  });

  it("enforces one global active-plus-warning cap across pooled hazard types", () => {
    const source = createCatchAvoidArcadeDocument();
    for (const [entityId, seed, lane] of [
      ["rock-one", "global-cap-one", 64],
      ["rock-two", "global-cap-two", 192],
      ["rock-three", "global-cap-three", 320],
    ] as const) {
      configureAvoidSpawner(source, entityId, seed);
      const entity = source.scenes[0].entities.find(
        (candidate) => candidate.id === entityId,
      );
      Object.assign(
        (entity?.components as unknown as GameEntity["components"]).spawner!,
        { lanes: [lane] },
      );
    }

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 4; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    const reservedHazardIds = ["rock-one", "rock-two", "rock-three"].filter(
      (entityId) =>
        runtime.entitiesById[entityId].active ||
        runtime.arcade?.spawners?.[entityId].warning,
    );
    expect(reservedHazardIds).toHaveLength(2);
  });

  it.each([
    ["very-easy", 1],
    ["easy", 1],
    ["normal", 2],
    ["hard", 3],
    ["very-hard", 5],
  ] as const)(
    "keeps the %s pooled hazard balance matrix within fair runtime bounds",
    (preset, expectedCap) => {
      const source = createCatchAvoidArcadeDocument();
      source.scenes[0].world.size = { width: 640, height: 480 };
      source.scenes[0].spawns[0].position = { x: 600, y: 440 };
      const player = source.scenes[0].entities.find(
        (entity) => entity.id === "player",
      );
      player!.components.transform!.position = { x: 600, y: 440 };
      const hazardTemplate = source.scenes[0].entities.find(
        (entity) => entity.id === "rock-three",
      );
      if (!hazardTemplate) {
        throw new Error("Expected hazard template.");
      }
      for (const [entityId, name] of [
        ["rock-four", "Rock Four"],
        ["rock-five", "Rock Five"],
      ] as const) {
        source.scenes[0].entities.push({
          ...structuredClone(hazardTemplate),
          id: entityId,
          name,
        });
      }
      configureSeparatedHazardPool(source);
      for (const [entityId, seed, lane] of [
        ["rock-four", "separated-pool-four", 272],
        ["rock-five", "separated-pool-five", 352],
      ] as const) {
        configureAvoidSpawner(source, entityId, seed);
        const entity = source.scenes[0].entities.find(
          (candidate) => candidate.id === entityId,
        );
        Object.assign(
          (entity?.components as unknown as GameEntity["components"]).spawner!,
          {
            lanes: [lane],
            allowedEntries: ["top"],
            motionProfiles: ["straight"],
          },
        );
      }
      for (const [entityId, lane] of [
        ["rock-one", 32],
        ["rock-two", 112],
        ["rock-three", 192],
        ["rock-four", 272],
        ["rock-five", 352],
      ] as const) {
        const entity = source.scenes[0].entities.find(
          (candidate) => candidate.id === entityId,
        );
        (
          entity?.components as unknown as GameEntity["components"]
        ).spawner!.lanes = [lane];
      }
      const arcadeSystem = source.systems.find(
        (system) => system.id === "arcade-loop",
      ) as unknown as
        | Extract<GameDocument["systems"][number], { id: "arcade-loop" }>
        | undefined;
      if (!arcadeSystem?.hazards) {
        throw new Error("Expected pooled arcade hazards.");
      }
      arcadeSystem.hazards.types[0].allowedEntries = ["top"];
      arcadeSystem.hazards.types[0].motionProfiles = ["straight"];
      setArcadeDifficultyPreset(source, preset);
      const normalized = normalizeGameDocument(source);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues
            .map((issue) => `${issue.path}: ${issue.message}`)
            .join("\n"),
        );
      }
      expect(normalized.ok).toBe(true);

      let runtime = createRuntimeState(normalized.document);
      for (let index = 0; index < 10; index += 1) {
        runtime = stepRuntime(normalized.document, runtime, {
          input: { moveX: 0, moveY: 0, interact: false },
          deltaMs: 100,
        });
        const warnings = Object.values(runtime.arcade?.spawners ?? {}).flatMap(
          (state) => (state.warning ? [state.warning] : []),
        );
        for (const warning of warnings) {
          expect(warning.durationMs).toBeGreaterThanOrEqual(300);
          expect(["top", "left", "right"]).toContain(warning.entryEdge);
          expect(
            warning.startPosition.y + warning.size.height,
          ).toBeLessThanOrEqual(0);
          expect(
            Math.hypot(warning.velocity.x, warning.velocity.y),
          ).toBeLessThanOrEqual(ARCADE_HAZARD_MAX_SPEED);
        }
        for (let first = 0; first < warnings.length; first += 1) {
          for (let second = first + 1; second < warnings.length; second += 1) {
            const a = warnings[first];
            const b = warnings[second];
            const overlaps =
              a.position.x - a.size.width / 2 <
                b.position.x + b.size.width / 2 &&
              a.position.x + a.size.width / 2 >
                b.position.x - b.size.width / 2 &&
              a.position.y - a.size.height / 2 <
                b.position.y + b.size.height / 2 &&
              a.position.y + a.size.height / 2 >
                b.position.y - b.size.height / 2;
            expect(overlaps).toBe(false);
          }
        }
      }

      expect(
        ["rock-one", "rock-two", "rock-three", "rock-four", "rock-five"].filter(
          (entityId) =>
            runtime.entitiesById[entityId].active ||
            runtime.arcade?.spawners?.[entityId].warning,
        ),
      ).toHaveLength(expectedCap);

      expectDifficultyLifecycleFairness(normalized.document, expectedCap);
    },
  );

  it.each([
    [1, 1],
    [5, 3],
  ] as const)(
    "uses explicit hazard concurrency %s within pool capacity",
    (maxConcurrent, expectedCap) => {
      const source = createCatchAvoidArcadeDocument();
      configureSeparatedHazardPool(source);
      const arcadeSystem = source.systems.find(
        (system) => system.id === "arcade-loop",
      ) as unknown as
        | Extract<GameDocument["systems"][number], { id: "arcade-loop" }>
        | undefined;
      if (!arcadeSystem?.hazards) {
        throw new Error("Expected pooled arcade hazards.");
      }
      arcadeSystem.difficulty = {
        preset: "very-hard",
        speedMultiplier: 1.5,
        spawnRateMultiplier: 1.5,
      };
      arcadeSystem.hazards.tuning = { maxConcurrent };
      const normalized = normalizeGameDocument(source);
      expect(normalized.ok).toBe(true);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues.map((issue) => issue.message).join("\n"),
        );
      }

      let runtime = createRuntimeState(normalized.document);
      for (let index = 0; index < 10; index += 1) {
        runtime = stepRuntime(normalized.document, runtime, {
          input: { moveX: 0, moveY: 0, interact: false },
          deltaMs: 100,
        });
      }
      expect(countReservedTestHazards(runtime)).toBe(expectedCap);

      runtime.status = "game-over";
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false, retry: true },
        deltaMs: 16,
      });
      for (let index = 0; index < 10; index += 1) {
        runtime = stepRuntime(normalized.document, runtime, {
          input: { moveX: 0, moveY: 0, interact: false },
          deltaMs: 100,
        });
      }
      expect(countReservedTestHazards(runtime)).toBe(expectedCap);
    },
  );

  it("composes hazard frequency with difficulty for subsequent deterministic schedules", () => {
    const makeNormalized = (frequencyMultiplier: number) => {
      const source = createCatchAvoidArcadeDocument();
      configureSeparatedHazardPool(source);
      const arcadeSystem = source.systems.find(
        (system) => system.id === "arcade-loop",
      ) as unknown as Extract<
        GameDocument["systems"][number],
        { id: "arcade-loop" }
      >;
      arcadeSystem.difficulty = {
        preset: "hard",
        speedMultiplier: 1.25,
        spawnRateMultiplier: 1.25,
      };
      arcadeSystem.hazards!.tuning = {
        maxConcurrent: 1,
        frequencyMultiplier,
      };
      const normalized = normalizeGameDocument(source);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues.map((issue) => issue.message).join("\n"),
        );
      }
      return normalized.document;
    };

    const frequentDocument = makeNormalized(2);
    const infrequentDocument = makeNormalized(0.5);
    const frequent = advancePooledRuntime(
      frequentDocument,
      createRuntimeState(frequentDocument),
      1,
    );
    const infrequentEarly = advancePooledRuntime(
      infrequentDocument,
      createRuntimeState(infrequentDocument),
      1,
    );

    expect(firstWarnedTestHazardId(frequent)).toBeDefined();
    expect(firstWarnedTestHazardId(infrequentEarly)).toBeUndefined();

    const infrequent = advancePooledRuntime(
      infrequentDocument,
      infrequentEarly,
      3,
    );
    expect(firstWarnedTestHazardId(infrequent)).toBeDefined();
    expect(countReservedTestHazards(infrequent)).toBe(1);

    frequent.status = "game-over";
    const retried = stepRuntime(frequentDocument, frequent, {
      input: { moveX: 0, moveY: 0, interact: false, retry: true },
      deltaMs: 16,
    });
    const replayed = advancePooledRuntime(frequentDocument, retried, 1);
    expect(firstWarnedTestHazardId(replayed)).toBe(
      firstWarnedTestHazardId(frequent),
    );
  });

  it("rebases idle hazard timers when frequency changes mid-game", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      2,
    );
    expect(runtime.arcade?.spawners?.["rock-two"].elapsedMs).toBe(200);
    expect(runtime.arcade?.spawners?.["rock-three"].elapsedMs).toBe(200);
    runtime.entitiesById["rock-one"].active = true;

    const changedDocument = structuredClone(normalized.document);
    const arcadeSystem = changedDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected pooled arcade hazards.");
    }
    arcadeSystem.hazards.tuning = {
      ...arcadeSystem.hazards.tuning,
      frequencyMultiplier: 2,
    };

    runtime = stepRuntime(changedDocument, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });

    expect(runtime.entitiesById["rock-one"].active).toBe(true);
    expect(runtime.arcade?.spawners?.["rock-one"].elapsedMs).toBe(100);
    expect(runtime.arcade?.spawners?.["rock-two"].elapsedMs).toBe(101);
    expect(runtime.arcade?.spawners?.["rock-three"].elapsedMs).toBe(101);
    expect(runtime.arcade).toEqual(
      expect.objectContaining({ hazardSpawnRateMultiplier: 2 }),
    );
  });

  it("uses rounded spawner intervals when rebasing hazard frequency", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    for (const entityId of ["rock-one", "rock-two", "rock-three"]) {
      const entity = source.scenes[0].entities.find(
        (candidate) => candidate.id === entityId,
      );
      (
        entity?.components as unknown as GameEntity["components"]
      ).spawner!.intervalMs = 850;
    }
    const sourceArcade = source.systems.find(
      (system) => system.id === "arcade-loop",
    ) as unknown as Extract<
      GameDocument["systems"][number],
      { id: "arcade-loop" }
    >;
    sourceArcade.difficulty = {
      preset: "very-easy",
      speedMultiplier: 0.7,
      spawnRateMultiplier: 0.65,
    };
    sourceArcade.hazards!.tuning = {
      maxConcurrent: 1,
      frequencyMultiplier: 0.6,
    };
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    for (const state of Object.values(runtime.arcade?.spawners ?? {})) {
      state.elapsedMs = 2178;
    }
    const changedDocument = structuredClone(normalized.document);
    const changedArcade = changedDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (changedArcade?.id !== "arcade-loop" || !changedArcade.hazards?.tuning) {
      throw new Error("Expected pooled arcade hazard tuning.");
    }
    changedArcade.hazards.tuning.frequencyMultiplier = 0.7;

    const rebased = stepRuntime(changedDocument, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });

    expect(firstWarnedTestHazardId(rebased)).toBeDefined();
    expect(countReservedTestHazards(rebased)).toBe(1);
  });

  it("staggers initial pooled warnings instead of reserving them together", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }
    expect(countReservedTestHazards(runtime)).toBe(1);

    runtime = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });
    const warningElapsedTimes = Object.values(runtime.arcade?.spawners ?? {})
      .flatMap((state) => (state.warning ? [state.warning.elapsedMs] : []))
      .sort((left, right) => left - right);
    expect(warningElapsedTimes).toEqual([0, 100]);
  });

  it("selects only an inactive pooled hazard member", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 0, y: 350 };
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
    expect(
      ["rock-two", "rock-three"].some(
        (entityId) => runtime.arcade?.spawners?.[entityId].warning,
      ),
    ).toBe(true);
  });

  it("consumes blocked pooled opportunities without a backlog burst", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-two"].active = true;
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }
    runtime.entitiesById["rock-one"].active = false;

    runtime = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(runtime.arcade?.spawners?.["rock-three"].warning).toBeUndefined();

    for (let index = 0; index < 2; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }
    expect(countReservedTestHazards(runtime)).toBe(2);
  });

  it("selects pooled hazard types by deterministic configured weight", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    ) as Extract<GameDocument["systems"][number], { id: "arcade-loop" }>;
    arcadeSystem.hazards = {
      seed: "weighted-runtime-schedule",
      poolCapacity: 3,
      types: [
        {
          id: "light-type",
          label: "Light",
          baseSpeed: 80,
          speedVariation: 0,
          spawnWeight: 1,
          allowedEntries: ["top"],
          motionProfiles: ["straight"],
        },
        {
          id: "heavy-type",
          label: "Heavy",
          baseSpeed: 200,
          speedVariation: 0,
          spawnWeight: 1,
          allowedEntries: ["top"],
          motionProfiles: ["straight"],
        },
      ],
      pool: [
        { entityId: "rock-one", hazardTypeId: "light-type" },
        { entityId: "rock-two", hazardTypeId: "heavy-type" },
        { entityId: "rock-three", hazardTypeId: "heavy-type" },
      ],
      tuning: {
        types: { "heavy-type": { spawnWeight: 3 } },
      },
    };
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    const selectedTypes: string[] = [];
    for (let opportunity = 0; opportunity < 4; opportunity += 1) {
      for (const entityId of ["rock-one", "rock-two", "rock-three"]) {
        runtime.entitiesById[entityId].active = false;
        const state = runtime.arcade!.spawners![entityId];
        state.warning = undefined;
        state.elapsedMs = 250;
      }
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 1,
      });
      const selectedId = ["rock-one", "rock-two", "rock-three"].find(
        (entityId) => runtime.arcade?.spawners?.[entityId].warning,
      );
      const selectedWarning = selectedId
        ? runtime.arcade?.spawners?.[selectedId].warning
        : undefined;
      expect(
        Math.hypot(selectedWarning!.velocity.x, selectedWarning!.velocity.y),
      ).toBe(selectedId === "rock-one" ? 80 : 200);
      selectedTypes.push(
        selectedId === "rock-one" ? "light-type" : "heavy-type",
      );
    }

    expect(selectedTypes.filter((type) => type === "light-type")).toHaveLength(
      1,
    );
    expect(selectedTypes.filter((type) => type === "heavy-type")).toHaveLength(
      3,
    );
  });

  it("replays the same first pooled hazard after retry", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const firstRuntime = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      3,
    );
    const firstSelectedId = firstWarnedTestHazardId(firstRuntime);
    firstRuntime.status = "game-over";
    const retried = stepRuntime(normalized.document, firstRuntime, {
      input: { moveX: 0, moveY: 0, interact: false, retry: true },
      deltaMs: 1,
    });
    const replayed = advancePooledRuntime(normalized.document, retried, 3);

    expect(replayed.arcade?.retryCount).toBe(1);
    expect(firstWarnedTestHazardId(replayed)).toBe(firstSelectedId);
  });

  it("replays pooled scheduling deterministically from identical runtime state", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const first = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      5,
    );
    const second = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      5,
    );

    expect(first.arcade?.hazardScheduleSequence).toBe(
      second.arcade?.hazardScheduleSequence,
    );
    expect(first.arcade?.spawners).toEqual(second.arcade?.spawners);
    expect(first.entitiesById).toEqual(second.entitiesById);
  });

  it("assigns deterministic per-activation speeds to pooled hazards", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    ) as unknown as Extract<
      GameDocument["systems"][number],
      { id: "arcade-loop" }
    >;
    arcadeSystem.hazards!.types[0].speedVariation = 0.25;
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 32, y: 350 };
    runtime.player.position = { ...runtime.entitiesById.player.position };
    runtime = advancePooledRuntime(normalized.document, runtime, 7);

    const activeSpeeds = ["rock-one", "rock-two", "rock-three"].flatMap(
      (entityId) => {
        const velocity =
          runtime.arcade?.spawners?.[entityId].activeMotion?.velocity;
        return velocity ? [Math.hypot(velocity.x, velocity.y)] : [];
      },
    );
    expect(activeSpeeds).toHaveLength(2);
    expect(new Set(activeSpeeds).size).toBe(2);
    expect(activeSpeeds.every((speed) => speed >= 90 && speed < 150)).toBe(
      true,
    );
  });

  it("uses named hazard speed instead of multiplying it by global speed", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    ) as Extract<GameDocument["systems"][number], { id: "arcade-loop" }>;
    arcadeSystem.difficulty = {
      preset: "normal",
      speedMultiplier: 1,
      spawnRateMultiplier: 1,
    };
    arcadeSystem.hazards = {
      seed: "speed-precedence-schedule",
      poolCapacity: 3,
      types: [
        {
          id: "light-type",
          label: "Light",
          baseSpeed: 100,
          speedVariation: 0,
          spawnWeight: 1,
          allowedEntries: ["top"],
          motionProfiles: ["straight"],
        },
        {
          id: "heavy-type",
          label: "Heavy",
          baseSpeed: 500,
          speedVariation: 0,
          spawnWeight: 1,
          allowedEntries: ["top"],
          motionProfiles: ["straight"],
        },
      ],
      pool: [
        { entityId: "rock-one", hazardTypeId: "light-type" },
        { entityId: "rock-two", hazardTypeId: "heavy-type" },
        { entityId: "rock-three", hazardTypeId: "heavy-type" },
      ],
      tuning: {
        maxConcurrent: 1,
        globalSpeedMultiplier: 1.2,
        types: { "light-type": { speedMultiplier: 0.8 } },
      },
    };
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const namedRuntime = createRuntimeState(normalized.document);
    namedRuntime.arcade!.spawners!["rock-one"].elapsedMs = 250;
    const named = stepRuntime(normalized.document, namedRuntime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    const namedVelocity = named.arcade!.spawners!["rock-one"].warning!.velocity;
    expect(Math.hypot(namedVelocity.x, namedVelocity.y)).toBe(80);
    expect(Math.hypot(namedVelocity.x, namedVelocity.y)).not.toBe(96);

    arcadeSystem.difficulty = {
      preset: "very-hard",
      speedMultiplier: 1.5,
      spawnRateMultiplier: 1.5,
    };
    const clampedDocument = normalizeGameDocument(source);
    expect(clampedDocument.ok).toBe(true);
    if (!clampedDocument.ok) {
      throw new Error(
        clampedDocument.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const globalRuntime = createRuntimeState(clampedDocument.document);
    globalRuntime.arcade!.spawners!["rock-two"].elapsedMs = 250;
    const global = stepRuntime(clampedDocument.document, globalRuntime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    const globalVelocity =
      global.arcade!.spawners!["rock-two"].warning!.velocity;
    expect(Math.hypot(globalVelocity.x, globalVelocity.y)).toBe(500);

    global.status = "game-over";
    const retried = stepRuntime(clampedDocument.document, global, {
      input: { moveX: 0, moveY: 0, interact: false, retry: true },
      deltaMs: 1,
    });
    retried.arcade!.spawners!["rock-two"].elapsedMs = 250;
    const replayed = stepRuntime(clampedDocument.document, retried, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(replayed.arcade?.spawners?.["rock-two"].warning?.velocity).toEqual(
      globalVelocity,
    );
  });

  it("applies named hazard motion before global variety only to future activations", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    ) as Extract<GameDocument["systems"][number], { id: "arcade-loop" }>;
    const hazardType = arcadeSystem.hazards!.types[0];
    hazardType.allowedEntries = ["top"];
    hazardType.motionProfiles = ["straight", "weave"];
    for (const member of arcadeSystem.hazards!.pool) {
      const spawner = (
        source.scenes[0].entities.find(
          (entity) => entity.id === member.entityId,
        )!.components as unknown as GameEntity["components"]
      ).spawner!;
      spawner.allowedEntries = ["top"];
      spawner.motionProfiles = ["straight", "weave"];
    }
    arcadeSystem.hazards!.tuning = {
      maxConcurrent: 1,
      movementVariety: "straight-only",
      types: { [hazardType.id]: { motionProfiles: ["weave"] } },
    };
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.arcade!.spawners!["rock-one"].elapsedMs = 250;
    const named = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(named.arcade?.spawners?.["rock-one"].warning?.profile).toBe("weave");

    const globallyTuned = structuredClone(normalized.document);
    const changedArcade = globallyTuned.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (changedArcade?.id !== "arcade-loop" || !changedArcade.hazards) {
      throw new Error("Expected pooled hazards.");
    }
    changedArcade.hazards.tuning!.types = undefined;
    const unchangedWarning = stepRuntime(globallyTuned, named, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(
      unchangedWarning.arcade?.spawners?.["rock-one"].warning?.profile,
    ).toBe("weave");

    unchangedWarning.arcade!.spawners!["rock-one"].warning = undefined;
    unchangedWarning.arcade!.spawners!["rock-one"].elapsedMs = 250;
    const future = stepRuntime(globallyTuned, unchangedWarning, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(future.arcade?.spawners?.["rock-one"].warning?.profile).toBe(
      "straight",
    );
  });

  it("does not reserve a pooled member that cannot execute its tuned motion subset", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    ) as Extract<GameDocument["systems"][number], { id: "arcade-loop" }>;
    const hazardType = arcadeSystem.hazards!.types[0];
    hazardType.allowedEntries = ["top"];
    hazardType.motionProfiles = ["straight", "weave"];
    arcadeSystem.hazards!.tuning = {
      maxConcurrent: 1,
      types: { [hazardType.id]: { motionProfiles: ["weave"] } },
    };
    for (const [entityId, motionProfiles] of [
      ["rock-one", ["straight"]],
      ["rock-two", ["straight", "weave"]],
      ["rock-three", ["straight", "weave"]],
    ] as const) {
      const spawner = (
        source.scenes[0].entities.find((entity) => entity.id === entityId)!
          .components as unknown as GameEntity["components"]
      ).spawner!;
      spawner.allowedEntries = ["top"];
      spawner.motionProfiles = [...motionProfiles];
    }
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.arcade!.spawners!["rock-one"].elapsedMs = 250;
    const stepped = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });

    expect(stepped.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
    expect(stepped.arcade?.spawners?.["rock-one"].elapsedMs).toBeLessThan(250);
    stepped.arcade!.spawners!["rock-one"].elapsedMs = 250;
    stepped.arcade!.spawners!["rock-two"].elapsedMs = 250;
    const compatible = stepRuntime(normalized.document, stepped, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(compatible.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
    expect(compatible.arcade?.spawners?.["rock-two"].warning?.profile).toBe(
      "weave",
    );
  });

  it("derives deterministic global hazard motion sets with named precedence", () => {
    const configured = ["straight", "diagonal", "weave"] as const;
    expect(
      effectiveArcadeHazardMotionProfiles([...configured], "straight-only"),
    ).toEqual(["straight"]);
    expect(
      effectiveArcadeHazardMotionProfiles([...configured], "mixed"),
    ).toEqual(["straight", "diagonal"]);
    expect(
      effectiveArcadeHazardMotionProfiles([...configured], "varied"),
    ).toEqual([...configured]);
    expect(
      effectiveArcadeHazardMotionProfiles([...configured], "straight-only", [
        "weave",
      ]),
    ).toEqual(["weave"]);
  });

  it("samples symmetric half-open hazard speed variation endpoints", () => {
    const maximumHalfOpenSample = 0xffff_ffff / 0x1_0000_0000;

    expect(calculateArcadeHazardVariationFactor(0.25, 0)).toBe(0.75);
    const upperFactor = calculateArcadeHazardVariationFactor(
      0.25,
      maximumHalfOpenSample,
    );
    expect(upperFactor).toBeLessThan(1.25);
    expect(upperFactor).toBeCloseTo(1.25, 8);
    expect(calculateArcadeHazardVariationFactor(0, 0)).toBe(1);
    expect(calculateArcadeHazardVariationFactor(0, maximumHalfOpenSample)).toBe(
      1,
    );

    const bounded = enforceArcadeHazardVelocity({
      x: 0,
      y: 500 * upperFactor * 1.25,
    });
    expect(Math.hypot(bounded.x, bounded.y)).toBe(500);
  });

  it("keeps a sampled pooled hazard speed stable while active", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    setPooledHazardSpeedVariation(source, 0.25);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      7,
    );
    const activeId = ["rock-one", "rock-two", "rock-three"].find(
      (entityId) => runtime.entitiesById[entityId].active,
    )!;
    const initialVelocity = {
      ...runtime.arcade!.spawners![activeId].activeMotion!.velocity,
    };
    runtime = advancePooledRuntime(normalized.document, runtime, 2);

    expect(runtime.entitiesById[activeId].active).toBe(true);
    expect(runtime.arcade?.spawners?.[activeId].activeMotion?.velocity).toEqual(
      initialVelocity,
    );
  });

  it("selects a meaningfully different deterministic speed when a member is reused", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "speed-reuse-seed");
    setPooledHazardSpeedVariation(source, 0.25);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      6,
    );
    const firstVelocity =
      runtime.arcade!.spawners!["rock-one"].activeMotion!.velocity;
    const firstSpeed = Math.hypot(firstVelocity.x, firstVelocity.y);
    runtime.entitiesById["rock-one"].active = false;
    runtime.arcade!.spawners!["rock-one"].activeMotion = undefined;
    runtime = advancePooledRuntime(normalized.document, runtime, 6);
    const secondVelocity =
      runtime.arcade!.spawners!["rock-one"].activeMotion!.velocity;
    const secondSpeed = Math.hypot(secondVelocity.x, secondVelocity.y);

    expect(Math.abs(firstSpeed - secondSpeed)).toBeGreaterThan(1);
  });

  it("replays sampled pooled speeds deterministically after retry", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    setPooledHazardSpeedVariation(source, 0.25);
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const first = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      7,
    );
    const expectedMotions = Object.fromEntries(
      Object.entries(first.arcade?.spawners ?? {}).map(([id, state]) => [
        id,
        state.activeMotion,
      ]),
    );
    first.status = "game-over";
    const retried = stepRuntime(normalized.document, first, {
      input: { moveX: 0, moveY: 0, interact: false, retry: true },
      deltaMs: 1,
    });
    const replayed = advancePooledRuntime(normalized.document, retried, 7);

    expect(replayed.arcade?.retryCount).toBe(1);
    expect(
      Object.fromEntries(
        Object.entries(replayed.arcade?.spawners ?? {}).map(([id, state]) => [
          id,
          state.activeMotion,
        ]),
      ),
    ).toEqual(expectedMotions);
  });

  it("caps pooled concurrency at the available member capacity", () => {
    const source = createCatchAvoidArcadeDocument();
    configureSeparatedHazardPool(source);
    setArcadeDifficultyPreset(source, "hard");
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    ) as unknown as Extract<
      GameDocument["systems"][number],
      { id: "arcade-loop" }
    >;
    arcadeSystem.hazards!.poolCapacity = 2;
    arcadeSystem.hazards!.pool = arcadeSystem.hazards!.pool.slice(0, 2);
    source.scenes[0].entities = source.scenes[0].entities.filter(
      (entity) => entity.id !== "rock-three",
    );
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      4,
    );
    expect(
      ["rock-one", "rock-two"].filter(
        (entityId) =>
          runtime.entitiesById[entityId].active ||
          runtime.arcade?.spawners?.[entityId].warning,
      ),
    ).toHaveLength(2);
  });

  it("reuses a pooled hazard member after collision", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "collision-reuse-seed");
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = advancePooledRuntime(
      normalized.document,
      createRuntimeState(normalized.document),
      3,
    );
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      runtime.arcade!.spawners!["rock-one"].warning!.durationMs,
    );
    runtime.entitiesById.player.position = {
      ...runtime.entitiesById["rock-one"].position,
    };
    runtime.player.position = { ...runtime.entitiesById.player.position };
    runtime = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(runtime.entitiesById["rock-one"].active).toBe(false);

    runtime.entitiesById.player.position = { x: 320, y: 320 };
    runtime.player.position = { ...runtime.entitiesById.player.position };
    runtime = advancePooledRuntime(normalized.document, runtime, 3);
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeDefined();
  });

  it("warns then spawns edge-relative straight hazards from top left and right", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "three-edge-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top", "left", "right"],
      motionProfiles: ["straight"],
      lanes: [160],
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    const expectedStarts = {
      top: { x: 160, y: -28 },
      left: { x: -28, y: 160 },
      right: { x: 384, y: 160 },
    } as const;

    for (const expectedEdge of ["top", "left", "right"] as const) {
      runtime = advanceUntilHazardWarning(normalized.document, runtime);
      const warning = runtime.arcade?.spawners?.["rock-one"].warning as
        | { entryEdge?: string; durationMs: number }
        | undefined;
      expect(warning?.entryEdge).toBe(expectedEdge);

      runtime = advanceWarningToActivation(
        normalized.document,
        runtime,
        warning!.durationMs,
      );

      expect(runtime.entitiesById["rock-one"]).toEqual(
        expect.objectContaining({
          active: true,
          position: expectedStarts[expectedEdge],
        }),
      );
      expect(
        (
          runtime.arcade?.spawners?.["rock-one"] as
            | {
                activeMotion?: {
                  entryEdge: string;
                  velocity: { x: number; y: number };
                };
              }
            | undefined
        )?.activeMotion,
      ).toEqual(
        expect.objectContaining({
          entryEdge: expectedEdge,
          velocity: inwardVelocityForEdge(expectedEdge),
        }),
      );

      runtime.entitiesById["rock-one"].active = false;
      const spawnerState = runtime.arcade!.spawners!["rock-one"] as {
        activeMotion?: unknown;
      };
      spawnerState.activeMotion = undefined;
    }
  });

  it("defers a warned path that becomes unfair before activation", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "fairness-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    expect(warning).toBeDefined();

    runtime.entitiesById.player.position = {
      x: warning!.startPosition.x,
      y: 0,
    };
    runtime.player.position = { ...runtime.entitiesById.player.position };
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );

    expect(runtime.entitiesById["rock-one"].active).toBe(false);
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeUndefined();

    runtime.entitiesById.player.position = { x: 320, y: 320 };
    runtime.player.position = { ...runtime.entitiesById.player.position };
    runtime = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
  });

  it("reserves the reaction margin after the first rendered movement step", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "rendered-margin-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      lanes: [160],
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 160, y: 96 };
    runtime.player.position = { x: 160, y: 96 };
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
  });

  it("uses collider geometry for offscreen entry and activation fairness", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "collider-fairness-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      lanes: [160],
    });
    rock.components.collider = {
      shape: "rectangle",
      size: { width: 28, height: 28 },
      offset: { x: 0, y: 20 },
      isTrigger: true,
    };
    const player = source.scenes[0].entities.find(
      (entity) => entity.id === "player",
    )! as unknown as GameEntity;
    player.components.collider = {
      shape: "rectangle",
      size: { width: 60, height: 28 },
      offset: { x: -30, y: 0 },
      isTrigger: false,
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 320, y: 320 };
    runtime.player.position = { x: 320, y: 320 };
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    expect(
      warning!.startPosition.y +
        rock.components.collider.offset.y +
        rock.components.collider.size!.height,
    ).toBeLessThanOrEqual(0);

    runtime.entitiesById.player.position = { x: 200, y: 0 };
    runtime.player.position = { x: 200, y: 0 };
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );

    expect(runtime.entitiesById["rock-one"].active).toBe(false);
  });

  it.each([
    {
      edge: "top",
      offset: { x: 0, y: -20 },
      isFullyOutside: (position: { x: number; y: number }) =>
        position.y + 28 <= 0,
    },
    {
      edge: "left",
      offset: { x: -20, y: 0 },
      isFullyOutside: (position: { x: number; y: number }) =>
        position.x + 28 <= 0,
    },
  ] as const)(
    "keeps the visual fully outside for a negative collider offset at $edge entry",
    ({ edge, offset, isFullyOutside }) => {
      const source = createCatchAvoidArcadeDocument();
      configureAvoidSpawner(source, "rock-one", `${edge}-offset-seed`);
      const rock = source.scenes[0].entities.find(
        (entity) => entity.id === "rock-one",
      )! as unknown as GameEntity;
      Object.assign(rock.components.spawner!, {
        allowedEntries: [edge],
        motionProfiles: ["straight"],
        lanes: [160],
      });
      rock.components.collider = {
        shape: "rectangle",
        size: { width: 28, height: 28 },
        offset,
        isTrigger: true,
      };
      const normalized = normalizeGameDocument(source);
      expect(normalized.ok).toBe(true);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues.map((issue) => issue.message).join("\n"),
        );
      }

      let runtime = createRuntimeState(normalized.document);
      runtime = advanceUntilHazardWarning(normalized.document, runtime);
      const warning = runtime.arcade?.spawners?.["rock-one"].warning;

      expect(isFullyOutside(warning!.startPosition)).toBe(true);
    },
  );

  it("points an edge-adjacent diagonal hazard into the world", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "edge-diagonal-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    if (!rock.components.transform) {
      throw new Error("Expected arcade rock transform.");
    }
    rock.components.transform.size = { width: 10, height: 100 };
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["diagonal"],
      lanes: [0],
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 320, y: 320 };
    runtime.player.position = { x: 320, y: 320 };
    runtime.arcade!.spawners!["rock-one"].sequence = 1;
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    expect(warning!.velocity.x).toBeGreaterThan(0);
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );
    for (let index = 0; index < 10; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(runtime.entitiesById["rock-one"].active).toBe(true);
    expect(runtime.entitiesById["rock-one"].position.x).toBeGreaterThan(0);
  });

  it.each([
    {
      edge: "top",
      profile: "weave",
      lane: 374,
      size: { width: 10, height: 100 },
      crossAxis: "x",
    },
    {
      edge: "left",
      profile: "horizontal-sweep",
      lane: 374,
      size: { width: 100, height: 10 },
      crossAxis: "y",
    },
  ] as const)(
    "points an edge-adjacent $profile oscillation into the world",
    ({ edge, profile, lane, size, crossAxis }) => {
      const source = createCatchAvoidArcadeDocument();
      configureAvoidSpawner(source, "rock-one", `${edge}-${profile}-edge-seed`);
      const rock = source.scenes[0].entities.find(
        (entity) => entity.id === "rock-one",
      )! as unknown as GameEntity;
      if (!rock.components.transform) {
        throw new Error("Expected arcade rock transform.");
      }
      rock.components.transform.size = size;
      Object.assign(rock.components.spawner!, {
        allowedEntries: [edge],
        motionProfiles: [profile],
        lanes: [lane],
        weaveAmplitude: 96,
        weaveFrequency: 0.8,
      });

      const normalized = normalizeGameDocument(source);
      expect(normalized.ok).toBe(true);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues.map((issue) => issue.message).join("\n"),
        );
      }

      let runtime = createRuntimeState(normalized.document);
      runtime.entitiesById.player.position = { x: 320, y: 320 };
      runtime.player.position = { x: 320, y: 320 };
      runtime = advanceUntilHazardWarning(normalized.document, runtime);
      const warning = runtime.arcade?.spawners?.["rock-one"].warning;
      expect(warning!.weavePhase).toBe(Math.PI);
      runtime = advanceWarningToActivation(
        normalized.document,
        runtime,
        warning!.durationMs,
      );
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });

      expect(runtime.entitiesById["rock-one"].active).toBe(true);
      expect(runtime.entitiesById["rock-one"].position[crossAxis]).toBeLessThan(
        lane,
      );
    },
  );

  it("preserves the warning delay when no warning asset is configured", () => {
    const source = createCatchAvoidArcadeDocument();
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    ) as
      | {
          presentation?: {
            catchEffectAssetId?: string;
            hazardWarningAssetId?: string;
          };
        }
      | undefined;
    if (!arcadeSystem) {
      throw new Error("Expected arcade system.");
    }
    arcadeSystem.presentation = {
      catchEffectAssetId: arcadeSystem.presentation?.catchEffectAssetId,
    };
    configureAvoidSpawner(source, "rock-one", "assetless-warning-seed");
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime = advanceUntilHazardWarning(normalized.document, runtime);

    expect(runtime.entitiesById["rock-one"].active).toBe(false);
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toEqual(
      expect.objectContaining({
        elapsedMs: 0,
        durationMs: ARCADE_SPAWN_WARNING_DURATION_MS,
      }),
    );
    expect("assetId" in runtime.arcade!.spawners!["rock-one"].warning!).toBe(
      false,
    );
  });

  it("bounds fully composed diagonal hazard velocity to 500 pixels per second", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            difficulty: {
              preset: "hard",
              speedMultiplier: 2,
              spawnRateMultiplier: 1,
            },
          }
        : system,
    );
    configureAvoidSpawner(source, "rock-one", "speed-bound-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    rock.components.fallingMotion!.speedY = 500;
    setPooledHazardBaseSpeed(source, 500);
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["left"],
      motionProfiles: ["diagonal"],
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );
    const velocity = (
      runtime.arcade?.spawners?.["rock-one"] as
        | { activeMotion?: { velocity: { x: number; y: number } } }
        | undefined
    )?.activeMotion?.velocity;

    expect(velocity).toBeDefined();
    expect(Math.hypot(velocity!.x, velocity!.y)).toBeCloseTo(500, 8);
    expect(velocity!.x).toBeGreaterThan(0);
    expect(velocity!.y).not.toBe(0);
  });

  it("detects a narrow hazard sweeping through the player between frames", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "swept-contact-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    if (!rock.components.transform || !rock.components.fallingMotion) {
      throw new Error("Expected arcade rock motion.");
    }
    rock.components.transform.size = { width: 10, height: 10 };
    rock.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: true,
    };
    rock.components.fallingMotion.speedY = 500;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["left"],
      motionProfiles: ["straight"],
      lanes: [160],
    });
    const player = source.scenes[0].entities.find(
      (entity) => entity.id === "player",
    )! as unknown as GameEntity;
    if (!player.components.transform) {
      throw new Error("Expected arcade player transform.");
    }
    player.components.transform.size = { width: 10, height: 10 };
    player.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: false,
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 125, y: 160 };
    runtime.player.position = { x: 125, y: 160 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = { x: 100, y: 160 };
    runtime.arcade!.spawners!["rock-one"].activeMotion = {
      entryEdge: "left",
      profile: "straight",
      startPosition: { x: 100, y: 160 },
      velocity: { x: 500, y: 0 },
      exitEdge: "right",
      elapsedMs: 0,
      hasEnteredWorld: true,
      weavePhase: 0,
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    };

    const afterSweep = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });

    expect(afterSweep.arcade?.lives).toBe(2);
    expect(afterSweep.entitiesById["rock-one"].active).toBe(false);
  });

  it.each([
    { entryEdge: "top", profile: "weave", playerPosition: { x: 140, y: 104 } },
    {
      entryEdge: "left",
      profile: "horizontal-sweep",
      playerPosition: { x: 104, y: 140 },
    },
  ] as const)(
    "detects a narrow hazard following a $profile arc between frames",
    ({ entryEdge, profile, playerPosition }) => {
      const source = createCatchAvoidArcadeDocument();
      configureAvoidSpawner(source, "rock-one", `${profile}-arc-contact-seed`);
      const rock = source.scenes[0].entities.find(
        (entity) => entity.id === "rock-one",
      )! as unknown as GameEntity;
      rock.components.transform!.size = { width: 10, height: 10 };
      rock.components.collider = {
        shape: "rectangle",
        size: { width: 10, height: 10 },
        offset: { x: 0, y: 0 },
        isTrigger: true,
      };
      Object.assign(rock.components.spawner!, {
        allowedEntries: [entryEdge],
        motionProfiles: [profile],
        weaveAmplitude: 32,
        weaveFrequency: 1.5,
      });
      const player = source.scenes[0].entities.find(
        (entity) => entity.id === "player",
      )! as unknown as GameEntity;
      player.components.transform!.size = { width: 2, height: 2 };
      player.components.collider = {
        shape: "rectangle",
        size: { width: 2, height: 2 },
        offset: { x: 0, y: 0 },
        isTrigger: false,
      };

      const normalized = normalizeGameDocument(source);
      expect(normalized.ok).toBe(true);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues.map((issue) => issue.message).join("\n"),
        );
      }

      const runtime = createRuntimeState(normalized.document);
      const angularStep = 1.5 * Math.PI * 2 * 0.1;
      const weavePhase = Math.PI / 2 - angularStep / 2;
      const oscillatingStart = 100 + Math.sin(weavePhase) * 32;
      runtime.entitiesById.player.position = playerPosition;
      runtime.player.position = playerPosition;
      runtime.entitiesById["rock-one"].active = true;
      runtime.entitiesById["rock-one"].position =
        profile === "weave"
          ? { x: oscillatingStart, y: 100 }
          : { x: 100, y: oscillatingStart };
      runtime.arcade!.spawners!["rock-one"].activeMotion = {
        entryEdge,
        profile,
        startPosition: { x: 100, y: 100 },
        velocity: profile === "weave" ? { x: 0, y: 100 } : { x: 100, y: 0 },
        exitEdge: entryEdge === "top" ? "bottom" : "right",
        elapsedMs: 0,
        hasEnteredWorld: true,
        weavePhase,
        weaveAmplitude: 32,
        weaveFrequency: 1.5,
      };

      const afterArc = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });

      expect(afterArc.arcade?.lives).toBe(2);
      expect(afterArc.entitiesById["rock-one"].active).toBe(false);
    },
  );

  it("does not apply a retained hazard sweep after a projectile intercepts it", () => {
    const source = createSoftShooterArcadeDocument();
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcadeSystem || !("score" in arcadeSystem) || !arcadeSystem.score) {
      throw new Error("Expected soft-shooter arcade system.");
    }
    arcadeSystem.score.winScore = 100;
    const asteroid = source.scenes[0].entities.find(
      (entity) => entity.id === "incoming-asteroid",
    )! as unknown as GameEntity;
    asteroid.components.transform!.size = { width: 10, height: 10 };
    asteroid.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: true,
    };
    asteroid.components.fallingMotion!.speedY = 500;
    Object.assign(asteroid.components.spawner!, {
      seed: "intercepted-sweep-seed",
      allowedEntries: ["left"],
      motionProfiles: ["straight"],
      lanes: [160],
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 125, y: 160 };
    runtime.player.position = { x: 125, y: 160 };
    runtime.entitiesById["incoming-asteroid"].active = true;
    runtime.entitiesById["incoming-asteroid"].position = { x: 100, y: 160 };
    runtime.arcade!.spawners!["incoming-asteroid"].activeMotion = {
      entryEdge: "left",
      profile: "straight",
      startPosition: { x: 100, y: 160 },
      velocity: { x: 500, y: 0 },
      exitEdge: "right",
      elapsedMs: 0,
      hasEnteredWorld: true,
      weavePhase: 0,
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    };
    runtime.entitiesById["sparkle-shot"].active = true;
    runtime.entitiesById["sparkle-shot"].position = { x: 150, y: 194 };

    const afterIntercept = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false, fire: false },
      deltaMs: 100,
    });

    expect(afterIntercept.entitiesById["incoming-asteroid"].active).toBe(false);
    expect(afterIntercept.arcade?.score).toBe(10);
    expect(afterIntercept.arcade?.lives).toBe(3);
  });

  it("bounds peak weave velocity after composing its oscillation", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            difficulty: {
              preset: "hard",
              speedMultiplier: 2,
              spawnRateMultiplier: 1,
            },
          }
        : system,
    );
    configureAvoidSpawner(source, "rock-one", "weave-speed-bound-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    rock.components.fallingMotion!.speedY = 500;
    setPooledHazardBaseSpeed(source, 500);
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["weave"],
      lanes: [160],
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );
    const activeMotion = runtime.arcade?.spawners?.["rock-one"].activeMotion;
    const peakLateralSpeed =
      activeMotion!.weaveAmplitude * activeMotion!.weaveFrequency * Math.PI * 2;

    expect(
      Math.hypot(
        activeMotion!.velocity.x + peakLateralSpeed,
        activeMotion!.velocity.y,
      ),
    ).toBeLessThanOrEqual(500);
  });

  it("cancels a weave warning that can cross an offset player too soon", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "weave-fairness-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["weave"],
      lanes: [160],
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 320, y: 0 };
    runtime.player.position = { x: 320, y: 0 };
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    runtime.entitiesById.player.position = { x: 184, y: 0 };
    runtime.player.position = { x: 184, y: 0 };
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );

    expect(runtime.entitiesById["rock-one"].active).toBe(false);
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
  });

  it("keeps a weave hazard active during a temporary cross-axis exit", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "cross-axis-exit-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    rock.components.transform!.size = { width: 10, height: 10 };
    rock.components.collider = {
      shape: "rectangle",
      size: { width: 10, height: 10 },
      offset: { x: 0, y: 0 },
      isTrigger: true,
    };
    rock.components.fallingMotion!.speedY = 30;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["weave"],
      lanes: [0],
      weaveAmplitude: 16,
      weaveFrequency: 1.5,
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 300, y: 300 };
    runtime.player.position = { x: 300, y: 300 };
    runtime.entitiesById["rock-one"].active = true;
    runtime.entitiesById["rock-one"].position = {
      x: Math.sin(1.5 * Math.PI * 2 * 0.4) * 16,
      y: -10 + 30 * 0.4,
    };
    runtime.arcade!.spawners!["rock-one"].activeMotion = {
      entryEdge: "top",
      profile: "weave",
      startPosition: { x: 0, y: -10 },
      velocity: { x: 0, y: 30 },
      exitEdge: "bottom",
      elapsedMs: 400,
      hasEnteredWorld: true,
      weavePhase: 0,
      weaveAmplitude: 16,
      weaveFrequency: 1.5,
    };

    runtime = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });

    expect(runtime.entitiesById["rock-one"].position.x).toBeCloseTo(-16, 8);
    expect(runtime.entitiesById["rock-one"].active).toBe(true);
    expect(runtime.arcade?.spawners?.["rock-one"].activeMotion).toBeDefined();
  });

  it("deactivates a hazard that crosses a tiny world within one frame", () => {
    const source = createCatchAvoidArcadeDocument();
    source.scenes[0].world.size.height = 10;
    configureAvoidSpawner(source, "rock-one", "tiny-world-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    rock.components.fallingMotion!.speedY = 500;
    setPooledHazardBaseSpeed(source, 500);
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      lanes: [160],
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );
    runtime = stepRuntime(normalized.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });

    expect(runtime.entitiesById["rock-one"].active).toBe(false);
    expect(runtime.arcade?.spawners?.["rock-one"].activeMotion).toBeUndefined();

    runtime = advancePooledRuntime(normalized.document, runtime, 3);
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeDefined();
  });

  it("moves horizontal sweep differently from side-entry straight motion", () => {
    const positions = ["straight", "horizontal-sweep"].map((profile) => {
      const source = createCatchAvoidArcadeDocument();
      configureAvoidSpawner(source, "rock-one", `${profile}-comparison-seed`);
      const rock = source.scenes[0].entities.find(
        (entity) => entity.id === "rock-one",
      )! as unknown as GameEntity;
      Object.assign(rock.components.spawner!, {
        allowedEntries: ["left"],
        motionProfiles: [profile],
        lanes: [160],
        weaveAmplitude: 32,
        weaveFrequency: 0.5,
      });
      const normalized = normalizeGameDocument(source);
      expect(normalized.ok).toBe(true);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues.map((issue) => issue.message).join("\n"),
        );
      }
      let runtime = createRuntimeState(normalized.document);
      runtime = advanceUntilHazardWarning(normalized.document, runtime);
      const warning = runtime.arcade?.spawners?.["rock-one"].warning;
      runtime = advanceWarningToActivation(
        normalized.document,
        runtime,
        warning!.durationMs,
      );
      for (let elapsedMs = 0; elapsedMs < 300; elapsedMs += 100) {
        runtime = stepRuntime(normalized.document, runtime, {
          input: { moveX: 0, moveY: 0, interact: false },
          deltaMs: 100,
        });
      }
      return runtime.entitiesById["rock-one"].position;
    });

    expect(positions[1].y).not.toBe(positions[0].y);
  });

  it.each([
    { edge: "top", profile: "diagonal" },
    { edge: "top", profile: "weave" },
    { edge: "left", profile: "horizontal-sweep" },
    { edge: "right", profile: "diagonal" },
  ] as const)(
    "moves a $edge-entry $profile hazard through the world and out an exit",
    ({ edge, profile }) => {
      const source = createCatchAvoidArcadeDocument();
      configureAvoidSpawner(source, "rock-one", `${edge}-${profile}-seed`);
      const rock = source.scenes[0].entities.find(
        (entity) => entity.id === "rock-one",
      )! as unknown as GameEntity;
      Object.assign(rock.components.spawner!, {
        allowedEntries: [edge],
        motionProfiles: [profile],
        lanes: [160],
        weaveAmplitude: 32,
        weaveFrequency: 0.5,
      });

      const normalized = normalizeGameDocument(source);
      expect(normalized.ok).toBe(true);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues.map((issue) => issue.message).join("\n"),
        );
      }

      let runtime = createRuntimeState(normalized.document);
      runtime.entitiesById.player.position = { x: 320, y: 320 };
      runtime.player.position = { x: 320, y: 320 };
      runtime = advanceUntilHazardWarning(normalized.document, runtime);
      const warning = runtime.arcade?.spawners?.["rock-one"].warning;
      expect(warning).toEqual(
        expect.objectContaining({ entryEdge: edge, profile }),
      );
      runtime = advanceWarningToActivation(
        normalized.document,
        runtime,
        warning!.durationMs,
      );
      expect(runtime.entitiesById["rock-one"].active).toBe(true);

      let enteredWorld = false;
      for (let elapsedMs = 0; elapsedMs < 10_000; elapsedMs += 100) {
        runtime = stepRuntime(normalized.document, runtime, {
          input: { moveX: 0, moveY: 0, interact: false },
          deltaMs: 100,
        });
        enteredWorld ||=
          runtime.arcade?.spawners?.["rock-one"].activeMotion
            ?.hasEnteredWorld === true;
        if (!runtime.entitiesById["rock-one"].active) {
          break;
        }
      }

      expect(enteredWorld).toBe(true);
      expect(runtime.entitiesById["rock-one"].active).toBe(false);
      expect(
        runtime.arcade?.spawners?.["rock-one"].activeMotion,
      ).toBeUndefined();
    },
  );

  it("separates simultaneous warning reservations on the same edge", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "shared-warning-seed");
    configureAvoidSpawner(source, "rock-two", "shared-warning-seed-two");
    for (const entityId of ["rock-one", "rock-two"]) {
      const spawner = source.scenes[0].entities.find(
        (entity) => entity.id === entityId,
      )!.components as unknown as GameEntity["components"];
      const spawnerConfig = spawner.spawner!;
      spawnerConfig.maxActive = 2;
      spawnerConfig.lanes = [160];
      Object.assign(spawnerConfig, {
        allowedEntries: ["top"],
        motionProfiles: ["straight"],
        weaveAmplitude: 32,
        weaveFrequency: 0.5,
      });
    }

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(
      Object.values(runtime.arcade?.spawners ?? {}).filter(
        (spawner) => spawner.warning,
      ),
    ).toHaveLength(1);
  });

  it("separates same-edge warnings just inside the collider-sized gap", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "threshold-one-seed");
    configureAvoidSpawner(source, "rock-two", "threshold-two-seed");
    for (const [entityId, lane] of [
      ["rock-one", 160],
      ["rock-two", 202],
    ] as const) {
      const entity = source.scenes[0].entities.find(
        (candidate) => candidate.id === entityId,
      )! as unknown as GameEntity;
      Object.assign(entity.components.spawner!, {
        allowedEntries: ["top"],
        motionProfiles: ["straight"],
        lanes: [lane],
        maxActive: 2,
      });
    }
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(
      Object.values(runtime.arcade?.spawners ?? {}).filter(
        (spawner) => spawner.warning,
      ),
    ).toHaveLength(1);
  });

  it("separates warning reservations after edge rendering clamps their centers", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "clamped-warning-one-seed");
    configureAvoidSpawner(source, "rock-two", "clamped-warning-two-seed");
    for (const [entityId, lane] of [
      ["rock-one", 160],
      ["rock-two", 220],
    ] as const) {
      const entity = source.scenes[0].entities.find(
        (candidate) => candidate.id === entityId,
      )! as unknown as GameEntity;
      Object.assign(entity.components.spawner!, {
        allowedEntries: ["top"],
        motionProfiles: ["straight"],
        lanes: [lane],
        maxActive: 2,
      });
      entity.components.collider = {
        shape: "rectangle",
        size: { width: 28, height: 28 },
        offset: { x: -200, y: 0 },
        isTrigger: true,
      };
    }

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(
      Object.values(runtime.arcade?.spawners ?? {}).filter(
        (spawner) => spawner.warning,
      ),
    ).toHaveLength(1);
  });

  it("separates overlapping warning bounds approaching the same corner", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "corner-warning-top-seed");
    configureAvoidSpawner(source, "rock-two", "corner-warning-left-seed");
    for (const [entityId, edge] of [
      ["rock-one", "top"],
      ["rock-two", "left"],
    ] as const) {
      const entity = source.scenes[0].entities.find(
        (candidate) => candidate.id === entityId,
      )! as unknown as GameEntity;
      if (!entity.components.transform) {
        throw new Error(`Expected ${entityId} transform.`);
      }
      entity.components.transform.size = { width: 100, height: 100 };
      Object.assign(entity.components.spawner!, {
        allowedEntries: [edge],
        motionProfiles: ["straight"],
        lanes: [83],
        maxActive: 2,
      });
    }

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(
      Object.values(runtime.arcade?.spawners ?? {}).filter(
        (spawner) => spawner.warning,
      ),
    ).toHaveLength(1);
  });

  it("does not treat active catch objects as hazard warning reservations", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "catch-neighbor-seed");
    const rock = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    Object.assign(rock.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      lanes: [160],
    });
    const star = source.scenes[0].entities.find(
      (entity) => entity.id === "falling-star",
    )! as unknown as GameEntity;
    star.components.spawner = {
      seed: "inactive-catch-seed",
      intervalMs: 5_000,
      maxActive: 1,
      lanes: [160],
      objectRole: "catch",
    };

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime.entitiesById["falling-star"].active = true;
    runtime.entitiesById["falling-star"].position = { x: 160, y: -28 };
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeDefined();
  });

  it("cancels activation when another hazard crowds the warned entry", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "activation-gap-seed");
    configureAvoidSpawner(source, "rock-two", "other-hazard-seed");
    const rockOne = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    Object.assign(rockOne.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      lanes: [160],
      maxActive: 2,
    });
    const rockTwo = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-two",
    )! as unknown as GameEntity;
    Object.assign(rockTwo.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      lanes: [320],
      maxActive: 2,
      intervalMs: 5_000,
    });

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    runtime.entitiesById["rock-two"].active = true;
    runtime.entitiesById["rock-two"].position = {
      ...warning!.startPosition,
    };
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );

    expect(runtime.entitiesById["rock-one"].active).toBe(false);
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
  });

  it("uses the other hazard collider when rechecking the warned entry gap", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "collider-gap-seed");
    configureAvoidSpawner(source, "rock-two", "collider-gap-other-seed");
    const rockOne = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-one",
    )! as unknown as GameEntity;
    Object.assign(rockOne.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      lanes: [160],
      maxActive: 2,
    });
    const rockTwo = source.scenes[0].entities.find(
      (entity) => entity.id === "rock-two",
    )! as unknown as GameEntity;
    Object.assign(rockTwo.components.spawner!, {
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
      lanes: [320],
      maxActive: 2,
      intervalMs: 5_000,
    });
    rockTwo.components.collider = {
      shape: "rectangle",
      size: { width: 100, height: 100 },
      offset: { x: -40, y: 0 },
      isTrigger: true,
    };
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    runtime = advanceUntilHazardWarning(normalized.document, runtime);
    const warning = runtime.arcade?.spawners?.["rock-one"].warning;
    runtime.entitiesById["rock-two"].active = true;
    runtime.entitiesById["rock-two"].position = {
      x: 220,
      y: warning!.startPosition.y,
    };
    runtime = advanceWarningToActivation(
      normalized.document,
      runtime,
      warning!.durationMs,
    );

    expect(runtime.entitiesById["rock-one"].active).toBe(false);
  });

  it("reserves an avoid spawn slot while synchronized warnings are active", () => {
    const source = createCatchAvoidArcadeDocument();
    configureAvoidSpawner(source, "rock-one", "shared-warning-seed");
    configureAvoidSpawner(source, "rock-two", "shared-warning-seed-two");

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(
      Object.values(runtime.arcade?.spawners ?? {}).filter(
        (spawner) => spawner.warning,
      ),
    ).toHaveLength(1);

    for (let index = 0; index < 3; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(
      ["rock-one", "rock-two"].filter(
        (entityId) => runtime.entitiesById[entityId].active,
      ),
    ).toHaveLength(1);
  });

  it("clears a pending spawn warning when the arcade timer completes the run", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            timer: { durationMs: 1000, endBehavior: "complete" },
          }
        : system,
    );
    configureAvoidSpawner(source, "rock-one", "terminal-warning-seed", 800);

    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    let runtime = createRuntimeState(normalized.document);
    for (let index = 0; index < 10; index += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }

    expect(runtime.status).toBe("completed");
    expect(runtime.arcade?.spawners?.["rock-one"].warning).toBeUndefined();
    expect(runtime.entitiesById["rock-one"].active).toBe(false);
  });

  it("retries from the active arcade checkpoint", () => {
    const source = createCatchAvoidArcadeDocument();
    source.systems = source.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            checkpoints: {
              enabled: true,
            },
          }
        : system,
    );
    source.scenes[0].spawns.push({
      id: "midfield-checkpoint-spawn",
      position: { x: 320, y: 320 },
      facing: "up",
    });
    (source.scenes[0].entities as GameEntity[]).push({
      id: "midfield-checkpoint",
      name: "Midfield Checkpoint",
      kind: "decoration",
      components: {
        transform: {
          position: { x: 320, y: 320 },
          size: { width: 32, height: 32 },
          layer: 6,
        },
        visual: {
          mode: "primitive",
          shape: "circle",
          color: "#22c55e",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        checkpoint: {
          checkpointId: "midfield-checkpoint",
          spawnId: "midfield-checkpoint-spawn",
        },
      },
    });
    const normalized = normalizeGameDocument(source);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const runtime = createRuntimeState(normalized.document);
    runtime.entitiesById.player.position = { x: 320, y: 320 };
    const afterCheckpoint = stepRuntime(normalized.document, runtime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    afterCheckpoint.entitiesById.player.position = { x: 160, y: 160 };
    const afterFirstAvoid = stepRuntime(normalized.document, afterCheckpoint, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });
    afterFirstAvoid.entitiesById.player.position = { x: 220, y: 160 };
    const afterSecondAvoid = stepRuntime(normalized.document, afterFirstAvoid, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });
    afterSecondAvoid.entitiesById.player.position = { x: 280, y: 160 };
    const afterGameOver = stepRuntime(normalized.document, afterSecondAvoid, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(afterGameOver.status).toBe("game-over");

    const afterRetry = stepRuntime(normalized.document, afterGameOver, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
        retry: true,
      },
      deltaMs: 16,
    });

    expect(afterRetry).toEqual(
      expect.objectContaining({
        status: "ready",
        completed: false,
        arcade: expect.objectContaining({
          score: 0,
          lives: 3,
          retryCount: 1,
        }),
      }),
    );
    expect(afterRetry.player.position).toEqual({ x: 320, y: 320 });
    expect(afterRetry.entitiesById.player.position).toEqual({ x: 320, y: 320 });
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

function createCatchAvoidArcadeDocument() {
  return {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "catch-avoid-runtime-test",
    title: "Catch Stars",
    startSceneId: "arcade-field",
    metadata: {
      createdBy: "system",
      template: "pixi-catch-avoid-arcade",
      documentVersion: 1,
    },
    assets: [
      {
        id: "catch-effect",
        kind: "image",
        src: "/game-engine-assets/effects/catch-effect.png",
        animations: [
          {
            name: "play",
            frames: [
              "/game-engine-assets/effects/catch-effect-01.png",
              "/game-engine-assets/effects/catch-effect-02.png",
            ],
            frameDurationMs: 100,
          },
        ],
        source: {
          type: "shared-warehouse",
          role: "effect",
        },
      },
      {
        id: "warning-marker",
        kind: "image",
        src: "/game-engine-assets/effects/warning-marker.png",
        animations: [],
        source: {
          type: "shared-warehouse",
          role: "effect",
        },
      },
    ],
    inventory: { items: [] },
    systems: [
      { id: "top-down-movement", enabled: true },
      {
        id: "arcade-loop",
        enabled: true,
        mode: "catch-avoid",
        presentation: {
          catchEffectAssetId: "catch-effect",
          hazardWarningAssetId: "warning-marker",
        } as
          | {
              catchEffectAssetId?: string;
              hazardWarningAssetId?: string;
            }
          | undefined,
      },
    ],
    scenes: [
      {
        id: "arcade-field",
        name: "Arcade Field",
        themeId: "arcade-meadow",
        world: {
          size: { width: 384, height: 384 },
          backgroundColor: "#8fcf7a",
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 96, y: 320 },
            facing: "up",
          },
        ],
        exits: [],
        entities: [
          {
            id: "player",
            name: "Basket",
            kind: "player",
            components: {
              transform: {
                position: { x: 96, y: 320 },
                size: { width: 32, height: 32 },
                layer: 10,
              },
              visual: {
                mode: "primitive",
                shape: "rectangle",
                color: "#2563eb",
                opacity: 1,
              },
              collider: {
                shape: "rectangle",
                offset: { x: 0, y: 0 },
                isTrigger: false,
              },
              playerControl: { speed: 220 },
            },
          },
          makeArcadeObject("falling-star", "Falling Star", "collectible", {
            x: 96,
            y: 160,
          }),
          makeArcadeObject("rock-one", "Rock One", "hazard", {
            x: 160,
            y: 160,
          }),
          makeArcadeObject("rock-two", "Rock Two", "hazard", {
            x: 220,
            y: 160,
          }),
          makeArcadeObject("rock-three", "Rock Three", "hazard", {
            x: 280,
            y: 160,
          }),
        ],
      },
    ],
  };
}

function configureAvoidSpawner(
  source: ReturnType<typeof createCatchAvoidArcadeDocument>,
  entityId: string,
  seed: string,
  intervalMs = 250,
) {
  const entity = source.scenes[0].entities.find(
    (candidate) => candidate.id === entityId,
  );
  const components = entity?.components as
    | {
        spawner?: {
          seed: string;
          intervalMs: number;
          maxActive: number;
          lanes: number[];
          objectRole: "catch" | "avoid";
        };
      }
    | undefined;
  if (!components) {
    throw new Error(`Expected arcade entity ${entityId}.`);
  }

  components.spawner = {
    seed,
    intervalMs,
    maxActive: 1,
    lanes: [160, 224],
    objectRole: "avoid",
  };

  const arcadeSystem = source.systems.find(
    (system) => system.id === "arcade-loop",
  ) as unknown as
    | Extract<GameDocument["systems"][number], { id: "arcade-loop" }>
    | undefined;
  if (!arcadeSystem) {
    throw new Error("Expected arcade loop system.");
  }
  const pooledHazards = source.scenes[0].entities.filter((candidate) => {
    const candidateComponents =
      candidate.components as unknown as GameEntity["components"];
    return (
      candidateComponents.arcadeObject?.role === "avoid" &&
      candidateComponents.spawner?.objectRole === "avoid" &&
      candidateComponents.fallingMotion !== undefined
    );
  });
  const firstHazardComponents = pooledHazards[0]
    .components as unknown as GameEntity["components"];
  const hazardTypeId = "runtime-test-hazard-type";
  arcadeSystem.hazards = {
    seed: "runtime-test-hazard-schedule",
    poolCapacity: pooledHazards.length,
    types: [
      {
        id: hazardTypeId,
        label: "runtime test hazard",
        baseSpeed: firstHazardComponents.fallingMotion!.speedY,
        speedVariation: 0,
        spawnWeight: 1,
        allowedEntries: ["top", "left", "right"],
        motionProfiles: ["straight", "diagonal", "weave", "horizontal-sweep"],
      },
    ],
    pool: pooledHazards.map((hazard) => ({
      entityId: hazard.id,
      hazardTypeId,
    })),
  };
}

function configureSeparatedHazardPool(
  source: ReturnType<typeof createCatchAvoidArcadeDocument>,
) {
  for (const [entityId, seed, lane] of [
    ["rock-one", "separated-pool-one", 64],
    ["rock-two", "separated-pool-two", 192],
    ["rock-three", "separated-pool-three", 320],
  ] as const) {
    configureAvoidSpawner(source, entityId, seed);
    const entity = source.scenes[0].entities.find(
      (candidate) => candidate.id === entityId,
    );
    Object.assign(
      (entity?.components as unknown as GameEntity["components"]).spawner!,
      {
        lanes: [lane],
        allowedEntries: ["top"],
        motionProfiles: ["straight"],
      },
    );
  }
}

function setArcadeDifficultyPreset(
  source: ReturnType<typeof createCatchAvoidArcadeDocument>,
  preset: "very-easy" | "easy" | "normal" | "hard" | "very-hard",
) {
  const multipliers = {
    "very-easy": { speedMultiplier: 0.7, spawnRateMultiplier: 0.65 },
    easy: { speedMultiplier: 0.85, spawnRateMultiplier: 0.8 },
    normal: { speedMultiplier: 1, spawnRateMultiplier: 1 },
    hard: { speedMultiplier: 1.25, spawnRateMultiplier: 1.25 },
    "very-hard": { speedMultiplier: 1.5, spawnRateMultiplier: 1.5 },
  } as const;
  const arcadeSystem = source.systems.find(
    (system) => system.id === "arcade-loop",
  ) as Extract<GameDocument["systems"][number], { id: "arcade-loop" }>;
  arcadeSystem.difficulty = { preset, ...multipliers[preset] };
}

function setPooledHazardBaseSpeed(
  source: ReturnType<typeof createCatchAvoidArcadeDocument>,
  baseSpeed: number,
) {
  const arcadeSystem = source.systems.find(
    (system) => system.id === "arcade-loop",
  ) as unknown as Extract<
    GameDocument["systems"][number],
    { id: "arcade-loop" }
  >;
  for (const hazardType of arcadeSystem.hazards?.types ?? []) {
    hazardType.baseSpeed = baseSpeed;
  }
}

function setPooledHazardSpeedVariation(
  source: ReturnType<typeof createCatchAvoidArcadeDocument>,
  speedVariation: number,
) {
  const arcadeSystem = source.systems.find(
    (system) => system.id === "arcade-loop",
  ) as unknown as Extract<
    GameDocument["systems"][number],
    { id: "arcade-loop" }
  >;
  for (const hazardType of arcadeSystem.hazards?.types ?? []) {
    hazardType.speedVariation = speedVariation;
  }
}

function countReservedTestHazards(runtime: GameRuntimeState) {
  return ["rock-one", "rock-two", "rock-three"].filter(
    (entityId) =>
      runtime.entitiesById[entityId].active ||
      runtime.arcade?.spawners?.[entityId].warning,
  ).length;
}

function expectDifficultyLifecycleFairness(
  document: GameDocument,
  expectedCap: number,
) {
  const hazardIds = [
    "rock-one",
    "rock-two",
    "rock-three",
    "rock-four",
    "rock-five",
  ];

  expectReactionBoundary(document, hazardIds, 749, false);
  expectReactionBoundary(document, hazardIds, 751, true);

  let exitRuntime = createRuntimeState(document);
  exitRuntime = advanceUntilAnyHazardWarning(document, exitRuntime, hazardIds);
  const exitingHazardId = hazardIds.find(
    (entityId) => exitRuntime.arcade?.spawners?.[entityId].warning,
  );
  if (!exitingHazardId) {
    throw new Error("Expected a warned hazard for the exit lifecycle.");
  }
  const exitWarning = exitRuntime.arcade?.spawners?.[exitingHazardId].warning;
  if (!exitWarning) {
    throw new Error("Expected warning state for the exit lifecycle.");
  }
  exitRuntime = advanceWarningToActivation(
    document,
    exitRuntime,
    exitWarning.durationMs,
  );
  expect(exitRuntime.entitiesById[exitingHazardId].active).toBe(true);
  let enteredWorld = false;
  for (
    let elapsedMs = 0;
    elapsedMs < 10_000 && exitRuntime.entitiesById[exitingHazardId].active;
    elapsedMs += 100
  ) {
    exitRuntime = stepRuntime(document, exitRuntime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });
    enteredWorld ||=
      exitRuntime.arcade?.spawners?.[exitingHazardId].activeMotion
        ?.hasEnteredWorld === true;
  }
  expect(enteredWorld).toBe(true);
  expect(exitRuntime.entitiesById[exitingHazardId].active).toBe(false);
  expect(
    exitRuntime.arcade?.spawners?.[exitingHazardId].activeMotion,
  ).toBeUndefined();

  let collisionRuntime = createRuntimeState(document);
  collisionRuntime.player.position = { x: 500, y: 300 };
  collisionRuntime.entitiesById.player.position = { x: 500, y: 300 };
  for (const entityId of hazardIds.slice(0, 2)) {
    collisionRuntime.entitiesById[entityId].active = true;
    collisionRuntime.entitiesById[entityId].position = { x: 500, y: 300 };
  }
  collisionRuntime = stepRuntime(document, collisionRuntime, {
    input: { moveX: 0, moveY: 0, interact: false },
    deltaMs: 1,
  });
  expect(collisionRuntime.arcade?.lives).toBe(2);
  expect(collisionRuntime.arcade?.hitProtectionMsRemaining).toBe(
    ARCADE_HAZARD_HIT_PROTECTION_MS,
  );

  let backlogRuntime = createRuntimeState(document);
  for (const [index, entityId] of hazardIds.slice(0, expectedCap).entries()) {
    backlogRuntime.entitiesById[entityId].active = true;
    backlogRuntime.entitiesById[entityId].position = {
      x: 440 + index * 24,
      y: 0,
    };
  }
  backlogRuntime = advancePooledRuntime(document, backlogRuntime, 10);
  backlogRuntime.entitiesById[hazardIds[0]].active = false;
  backlogRuntime = stepRuntime(document, backlogRuntime, {
    input: { moveX: 0, moveY: 0, interact: false },
    deltaMs: 1,
  });
  expect(
    hazardIds.filter(
      (entityId) => backlogRuntime.arcade?.spawners?.[entityId].warning,
    ),
  ).toHaveLength(0);
  let sawReplacementWarning = false;
  for (let index = 0; index < 20; index += 1) {
    const warningsBefore = new Set(
      hazardIds.filter(
        (entityId) => backlogRuntime.arcade?.spawners?.[entityId].warning,
      ),
    );
    backlogRuntime = stepRuntime(document, backlogRuntime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });
    const newWarnings = hazardIds.filter(
      (entityId) =>
        backlogRuntime.arcade?.spawners?.[entityId].warning &&
        !warningsBefore.has(entityId),
    );
    expect(newWarnings.length).toBeLessThanOrEqual(1);
    if (newWarnings.length === 1) {
      sawReplacementWarning = true;
      break;
    }
  }
  expect(sawReplacementWarning).toBe(true);
  expect(
    hazardIds.filter(
      (entityId) =>
        backlogRuntime.entitiesById[entityId].active ||
        backlogRuntime.arcade?.spawners?.[entityId].warning,
    ),
  ).toHaveLength(expectedCap);
}

function expectReactionBoundary(
  document: GameDocument,
  hazardIds: string[],
  remainingAfterFirstStepMs: number,
  expectedActive: boolean,
) {
  let runtime = advanceUntilAnyHazardWarning(
    document,
    createRuntimeState(document),
    hazardIds,
  );
  const warnedHazardId = hazardIds.find(
    (entityId) => runtime.arcade?.spawners?.[entityId].warning,
  );
  const warning = warnedHazardId
    ? runtime.arcade?.spawners?.[warnedHazardId].warning
    : undefined;
  if (!warnedHazardId || !warning) {
    throw new Error("Expected warning state for the reaction boundary.");
  }
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  );
  const hazardEntity = scene?.entities.find(
    (candidate) => candidate.id === warnedHazardId,
  );
  const playerEntity = scene?.entities.find(
    (candidate) => candidate.id === "player",
  );
  if (!hazardEntity || !playerEntity) {
    throw new Error("Expected player and hazard entities for fairness bounds.");
  }
  const hazardBounds = getEntityBounds(
    {
      ...runtime.entitiesById[warnedHazardId],
      position: warning.startPosition,
    },
    hazardEntity,
  );
  const playerAtOriginBounds = getEntityBounds(
    { ...runtime.entitiesById.player, position: { x: 0, y: 0 } },
    playerEntity,
  );
  const hazardCenterX = (hazardBounds.left + hazardBounds.right) / 2;
  const playerCenterOffsetX =
    (playerAtOriginBounds.left + playerAtOriginBounds.right) / 2;
  const firstOverlapMs = remainingAfterFirstStepMs + 100;
  const playerTop =
    hazardBounds.bottom + warning.velocity.y * (firstOverlapMs / 1_000);
  const playerPosition = {
    x: hazardCenterX - playerCenterOffsetX,
    y: playerTop - playerAtOriginBounds.top,
  };
  runtime.player.position = playerPosition;
  runtime.entitiesById.player.position = { ...playerPosition };
  runtime = advanceWarningToActivation(document, runtime, warning.durationMs);

  expect(runtime.entitiesById[warnedHazardId].active).toBe(expectedActive);
  expect(runtime.arcade?.spawners?.[warnedHazardId].warning).toBeUndefined();
}

function advanceUntilAnyHazardWarning(
  document: GameDocument,
  initialRuntime: GameRuntimeState,
  hazardIds: string[],
) {
  let runtime = initialRuntime;
  for (let elapsedMs = 0; elapsedMs <= 2_000; elapsedMs += 50) {
    if (
      hazardIds.some((entityId) => runtime.arcade?.spawners?.[entityId].warning)
    ) {
      return runtime;
    }
    runtime = stepRuntime(document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 50,
    });
  }
  throw new Error("Expected a pooled hazard warning.");
}

function advancePooledRuntime(
  document: GameDocument,
  initialRuntime: GameRuntimeState,
  steps: number,
) {
  let runtime = initialRuntime;
  for (let index = 0; index < steps; index += 1) {
    runtime = stepRuntime(document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 100,
    });
  }
  return runtime;
}

function firstWarnedTestHazardId(runtime: GameRuntimeState) {
  return ["rock-one", "rock-two", "rock-three"].find(
    (entityId) => runtime.arcade?.spawners?.[entityId].warning,
  );
}

function advanceUntilHazardWarning(
  document: GameDocument,
  initialRuntime: GameRuntimeState,
): GameRuntimeState {
  let runtime = initialRuntime;
  for (let elapsedMs = 0; elapsedMs <= 1_000; elapsedMs += 50) {
    if (runtime.arcade?.spawners?.["rock-one"].warning) {
      return runtime;
    }
    runtime = stepRuntime(document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 50,
    });
  }
  throw new Error("Expected rock-one to reserve a warning.");
}

function advanceWarningToActivation(
  document: GameDocument,
  initialRuntime: GameRuntimeState,
  durationMs: number,
): GameRuntimeState {
  let runtime = initialRuntime;
  for (let elapsedMs = 0; elapsedMs < durationMs; elapsedMs += 100) {
    runtime = stepRuntime(document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: Math.min(100, durationMs - elapsedMs),
    });
  }
  return runtime;
}

function inwardVelocityForEdge(edge: "top" | "left" | "right") {
  if (edge === "top") {
    return { x: 0, y: 120 };
  }
  if (edge === "left") {
    return { x: 120, y: 0 };
  }
  return { x: -120, y: 0 };
}

function createMazeDotArcadeDocument() {
  return {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "maze-dot-runtime-test",
    title: "Tiny Dot Maze",
    startSceneId: "maze-dot-field",
    metadata: {
      createdBy: "system",
      template: "pixi-maze-dot-collector",
      documentVersion: 1,
    },
    assets: [],
    inventory: { items: [] },
    systems: [
      { id: "top-down-movement", enabled: true },
      { id: "collection", enabled: true },
      {
        id: "arcade-loop",
        enabled: true,
        mode: "maze-dot",
        score: { start: 0, min: 0, max: 9999, winScore: 30 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
      },
    ],
    scenes: [
      {
        id: "maze-dot-field",
        name: "Tiny Dot Maze",
        themeId: "day-forest",
        world: {
          size: { width: 384, height: 320 },
          backgroundColor: "#0f766e",
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 96, y: 96 },
            facing: "right",
          },
        ],
        exits: [],
        entities: [
          {
            id: "player",
            name: "Fish",
            kind: "player",
            components: {
              transform: {
                position: { x: 96, y: 96 },
                size: { width: 32, height: 32 },
                layer: 10,
              },
              visual: {
                mode: "primitive",
                shape: "circle",
                color: "#38bdf8",
                opacity: 1,
              },
              collider: {
                shape: "circle",
                offset: { x: 0, y: 0 },
                isTrigger: false,
              },
              playerControl: { speed: 220 },
            },
          },
          makeMazeDot("dot-a", { x: 96, y: 160 }),
          makeMazeDot("dot-b", { x: 160, y: 96 }),
          makeMazeDot("dot-c", { x: 224, y: 96 }),
          {
            id: "patrol-hazard",
            name: "Patrol Bubble",
            kind: "hazard",
            components: {
              transform: {
                position: { x: 160, y: 160 },
                size: { width: 32, height: 32 },
                layer: 8,
              },
              visual: {
                mode: "primitive",
                shape: "rectangle",
                color: "#f97316",
                opacity: 1,
              },
              collider: {
                shape: "rectangle",
                offset: { x: 0, y: 0 },
                isTrigger: true,
              },
              hazard: { effect: "lose-life" },
              arcadeObject: {
                role: "avoid",
                scoreDelta: 0,
                lifeDelta: -1,
                resetOnContact: false,
              },
              patrolMotion: {
                axis: "horizontal",
                speed: 80,
                min: 160,
                max: 224,
              },
            },
          },
        ],
      },
    ],
  };
}

function createSoftShooterArcadeDocument() {
  return {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "soft-shooter-runtime-test",
    title: "Bubble Patrol",
    startSceneId: "shooter-field",
    metadata: {
      createdBy: "system",
      template: "pixi-soft-shooter-arcade",
      documentVersion: 1,
    },
    assets: [],
    inventory: { items: [] },
    systems: [
      { id: "top-down-movement", enabled: true },
      {
        id: "arcade-loop",
        enabled: true,
        mode: "soft-shooter",
        score: { start: 0, min: 0, max: 9999, winScore: 10 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
      },
    ],
    scenes: [
      {
        id: "shooter-field",
        name: "Bubble Patrol",
        themeId: "arcade-space",
        world: {
          size: { width: 384, height: 384 },
          backgroundColor: "#172554",
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 176, y: 320 },
            facing: "up",
          },
        ],
        exits: [],
        entities: [
          {
            id: "player",
            name: "Spaceship",
            kind: "player",
            components: {
              transform: {
                position: { x: 176, y: 320 },
                size: { width: 32, height: 32 },
                layer: 10,
              },
              visual: {
                mode: "primitive",
                shape: "rectangle",
                color: "#38bdf8",
                opacity: 1,
              },
              collider: {
                shape: "rectangle",
                offset: { x: 0, y: 0 },
                isTrigger: false,
              },
              playerControl: { speed: 220 },
            },
          },
          {
            id: "sparkle-shot",
            name: "Sparkle Shot",
            kind: "decoration",
            components: {
              transform: {
                position: { x: 0, y: -64 },
                size: { width: 12, height: 20 },
                layer: 9,
              },
              visual: {
                mode: "primitive",
                shape: "circle",
                color: "#fef08a",
                opacity: 1,
              },
              collider: {
                shape: "rectangle",
                offset: { x: 0, y: 0 },
                isTrigger: true,
              },
              projectileMotion: {
                speedY: -340,
                cooldownMs: 350,
                spawnOffset: { x: 10, y: -24 },
                maxActive: 1,
                targetRole: "avoid",
              },
            },
          },
          {
            id: "incoming-asteroid",
            name: "Incoming Asteroid",
            kind: "hazard",
            components: {
              transform: {
                position: { x: 176, y: 250 },
                size: { width: 32, height: 32 },
                layer: 8,
              },
              visual: {
                mode: "primitive",
                shape: "rectangle",
                color: "#94a3b8",
                opacity: 1,
              },
              collider: {
                shape: "rectangle",
                offset: { x: 0, y: 0 },
                isTrigger: true,
              },
              hazard: { effect: "lose-life" },
              arcadeObject: {
                role: "avoid",
                scoreDelta: 10,
                lifeDelta: -1,
                resetOnContact: true,
              },
              fallingMotion: {
                speedY: 90,
                resetY: -64,
                bottomY: 384,
                laneX: 176,
              },
              spawner: {
                seed: "soft-shooter-target",
                intervalMs: 1000,
                maxActive: 1,
                lanes: [96, 176, 256],
                objectRole: "avoid",
              },
            },
          },
        ],
      },
    ],
  };
}

function makeMazeDot(id: string, position: { x: number; y: number }) {
  return {
    id,
    name: "Dot",
    kind: "collectible",
    components: {
      transform: {
        position,
        size: { width: 18, height: 18 },
        layer: 8,
      },
      visual: {
        mode: "primitive",
        shape: "circle",
        color: "#fde68a",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      collectible: { value: 10 },
      arcadeObject: {
        role: "catch",
        scoreDelta: 10,
        lifeDelta: 0,
        resetOnContact: false,
      },
    },
  };
}

function makeArcadeObject(
  id: string,
  name: string,
  role: "collectible" | "hazard",
  position: { x: number; y: number },
) {
  const isCatch = role === "collectible";

  return {
    id,
    name,
    kind: role,
    components: {
      transform: {
        position,
        size: { width: 28, height: 28 },
        layer: 8,
      },
      visual: {
        mode: "primitive",
        shape: isCatch ? "circle" : "rectangle",
        color: isCatch ? "#facc15" : "#64748b",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      ...(isCatch
        ? { collectible: { value: 10 } }
        : { hazard: { effect: "lose-life" } }),
      arcadeObject: {
        role: isCatch ? "catch" : "avoid",
        scoreDelta: isCatch ? 10 : 0,
        lifeDelta: isCatch ? 0 : -1,
        resetOnContact: false,
      },
      fallingMotion: {
        speedY: 120,
        resetY: 0,
        bottomY: 384,
        laneX: position.x,
      },
    },
  };
}
