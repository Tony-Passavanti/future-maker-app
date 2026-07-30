import { describe, expect, it } from "vitest";

import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import { createDefaultGameDocument } from "./defaultDocument";
import {
  applyGameDocumentOperation,
  applyGameDocumentOperations,
} from "./operations";
import type { GameDocumentOperation, HazardMotionProfile } from "./types";

describe("V1 game document operations", () => {
  it("updates player move speed without mutating the original document", () => {
    const source = createDefaultGameDocument();

    const result = applyGameDocumentOperation(source, {
      type: "set-player-move-speed",
      speed: 12,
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

    expect(originalPlayer?.components.playerControl?.speed).toBe(220);
    expect(updatedPlayer?.components.playerControl?.speed).toBe(12);
    expect(result.document).not.toBe(source);
  });

  it("applies container reward operations atomically", () => {
    const source = createDefaultGameDocument();

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "add-inventory-item",
          itemId: "moon-key",
          name: "Moon Key",
          assetId: "gem-01",
        },
        {
          type: "add-container",
          sceneId: "forest-crossing",
          entityId: "moon-chest",
          closedAssetId: "hero-sprite",
          openAssetId: "hero-sprite",
          position: { x: 480, y: 960 },
          prompt: "Press Enter to Open",
          rewardItemIds: ["moon-key"],
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const scene = result.document.scenes.find(
      (candidate) => candidate.id === "forest-crossing",
    );
    const chest = scene?.entities.find((entity) => entity.id === "moon-chest");

    expect(source.inventory.items).not.toContainEqual(
      expect.objectContaining({ id: "moon-key" }),
    );
    expect(result.document.inventory.items).toContainEqual(
      expect.objectContaining({ id: "moon-key", assetId: "gem-01" }),
    );
    expect(chest).toMatchObject({
      kind: "container",
      components: {
        interaction: {
          prompt: "Press Enter to Open",
          action: "openContainer",
        },
        container: {
          closedAssetId: "hero-sprite",
          openAssetId: "hero-sprite",
          rewardItemIds: ["moon-key"],
        },
      },
    });
  });

  it("adds an inventory pickup and item-gates a goal atomically", () => {
    const source = createDefaultGameDocument();

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "add-inventory-item",
          itemId: "moon-key",
          name: "Moon Key",
          assetId: "gem-01",
        },
        {
          type: "add-inventory-pickup",
          sceneId: "forest-crossing",
          entityId: "moon-key-pickup",
          itemId: "moon-key",
          position: { x: 96, y: 1056 },
          prompt: "Pick up Moon Key",
        },
        {
          type: "set-goal-required-item",
          sceneId: "forest-crossing",
          entityId: "northeast-exit",
          requiredItemId: "moon-key",
          lockedPrompt: "The northeast gate needs the Moon Key.",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const scene = result.document.scenes.find(
      (candidate) => candidate.id === "forest-crossing",
    );
    const pickup = scene?.entities.find(
      (entity) => entity.id === "moon-key-pickup",
    );
    const goal = scene?.entities.find(
      (entity) => entity.id === "northeast-exit",
    );

    expect(source.inventory.items).not.toContainEqual(
      expect.objectContaining({ id: "moon-key" }),
    );
    expect(pickup).toMatchObject({
      kind: "item",
      components: {
        interaction: {
          prompt: "Pick up Moon Key",
          action: "collectItem",
        },
        inventoryPickup: {
          itemId: "moon-key",
        },
      },
    });
    expect(goal?.components.goal).toMatchObject({
      requiredItemId: "moon-key",
      lockedPrompt: "The northeast gate needs the Moon Key.",
    });
  });

  it("repairs an item-gated goal by adding a same-scene key pickup", () => {
    const source = createDefaultGameDocument();
    source.inventory.items.push({
      id: "moon-key",
      name: "Moon Key",
      assetId: "gem-01",
    });
    const goal = source.scenes[0].entities.find(
      (entity) => entity.id === "northeast-exit",
    );
    if (!goal?.components.goal) {
      throw new Error("Default document is missing the northeast goal.");
    }
    goal.components.goal = {
      ...goal.components.goal,
      requiredItemId: "moon-key",
      lockedPrompt: "The northeast gate needs the Moon Key.",
    };

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "repair-missing-key-for-goal",
          sceneId: "forest-crossing",
          entityId: "northeast-exit",
          pickupEntityId: "moon-key-pickup",
          position: { x: 96, y: 1056 },
          prompt: "Pick up Moon Key",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const repairedScene = result.document.scenes.find(
      (scene) => scene.id === "forest-crossing",
    );
    const pickup = repairedScene?.entities.find(
      (entity) => entity.id === "moon-key-pickup",
    );

    expect(pickup).toMatchObject({
      kind: "item",
      components: {
        interaction: {
          prompt: "Pick up Moon Key",
          action: "collectItem",
        },
        inventoryPickup: {
          itemId: "moon-key",
        },
      },
    });
    expect(source.scenes[0].entities).not.toContainEqual(
      expect.objectContaining({ id: "moon-key-pickup" }),
    );
    expect(result.summary).toEqual([
      "Repaired key source for goal northeast-exit.",
    ]);
  });

  it("repairs a missing goal key item by adding the item and pickup", () => {
    const source = createDefaultGameDocument();
    const goal = source.scenes[0].entities.find(
      (entity) => entity.id === "northeast-exit",
    );
    if (!goal?.components.goal) {
      throw new Error("Default document is missing the northeast goal.");
    }
    goal.components.goal = {
      ...goal.components.goal,
      requiredItemId: "moon-key",
      lockedPrompt: "The northeast gate needs the Moon Key.",
    };

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "repair-missing-key-for-goal",
          sceneId: "forest-crossing",
          entityId: "northeast-exit",
          pickupEntityId: "moon-key-pickup",
          position: { x: 96, y: 1056 },
          prompt: "Pick up Moon Key",
          itemName: "Moon Key",
          assetId: "gem-01",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.document.inventory.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "moon-key",
          name: "Moon Key",
          assetId: "gem-01",
        }),
      ]),
    );
    expect(result.document.scenes[0].entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "moon-key-pickup",
          components: expect.objectContaining({
            inventoryPickup: { itemId: "moon-key" },
          }),
        }),
      ]),
    );
  });

  it("repairs a missing key item without duplicating an existing pickup", () => {
    const source = createDefaultGameDocument();
    const goal = source.scenes[0].entities.find(
      (entity) => entity.id === "northeast-exit",
    );
    if (!goal?.components.goal) {
      throw new Error("Default document is missing the northeast goal.");
    }
    goal.components.goal = {
      ...goal.components.goal,
      requiredItemId: "moon-key",
      lockedPrompt: "The northeast gate needs the Moon Key.",
    };
    source.scenes[0].entities.push({
      id: "existing-moon-key-pickup",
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
    });

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "repair-missing-key-for-goal",
          sceneId: "forest-crossing",
          entityId: "northeast-exit",
          itemName: "Moon Key",
          assetId: "gem-01",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.document.inventory.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "moon-key",
          name: "Moon Key",
        }),
      ]),
    );
    expect(
      result.document.scenes[0].entities.filter(
        (entity) => entity.components.inventoryPickup?.itemId === "moon-key",
      ),
    ).toHaveLength(1);
  });

  it("repairs a proposed key-gated goal by setting the gate and adding a key pickup", () => {
    const source = createDefaultGameDocument();
    source.inventory.items.push({
      id: "moon-key",
      name: "Moon Key",
      assetId: "gem-01",
    });

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "repair-missing-key-for-goal",
          sceneId: "forest-crossing",
          entityId: "northeast-exit",
          requiredItemId: "moon-key",
          lockedPrompt: "The locked gate needs the Moon Key.",
          successPrompt: "You opened the locked gate.",
          visualAssetId: "signpost-01",
          pickupEntityId: "moon-key-pickup",
          position: { x: 96, y: 1056 },
          prompt: "Pick up Moon Key",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const goal = result.document.scenes[0].entities.find(
      (entity) => entity.id === "northeast-exit",
    );
    expect(goal?.components.goal).toMatchObject({
      requiredItemId: "moon-key",
      lockedPrompt: "The locked gate needs the Moon Key.",
      successPrompt: "You opened the locked gate.",
    });
    expect(result.document.scenes[0].entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "moon-key-pickup",
          components: expect.objectContaining({
            inventoryPickup: { itemId: "moon-key" },
          }),
        }),
      ]),
    );
  });

  it("rejects a proposed key-gated repair when the key is already reachable", () => {
    const source = createDefaultGameDocument();

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "repair-missing-key-for-goal",
          sceneId: "forest-crossing",
          entityId: "northeast-exit",
          requiredItemId: "gem-01",
          lockedPrompt: "The locked gate needs the Gem.",
          successPrompt: "You opened the locked gate.",
          visualAssetId: "signpost-01",
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected reachable key repair proposal to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "operations[0].requiredItemId",
          code: "invalid_value",
        }),
      ]),
    );
  });

  it("leaves the source document unchanged when an operation envelope fails", () => {
    const source = createDefaultGameDocument();

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "add-inventory-item",
          itemId: "ghost-key",
          name: "Ghost Key",
          assetId: "missing-asset",
        },
        {
          type: "set-scene-theme",
          sceneId: "forest-crossing",
          themeId: "night-forest",
        },
      ],
    });

    expect(result.ok).toBe(false);
    expect(source.inventory.items).not.toContainEqual(
      expect.objectContaining({ id: "ghost-key" }),
    );
    expect(source.scenes[0].themeId).toBe("day-forest");
  });

  it("sets arcade lives without removing arcade object components", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = applyGameDocumentOperation(outcome.document, {
      type: "set-arcade-lives",
      lives: 5,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const sourceArcadeSystem = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const updatedArcadeSystem = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(sourceArcadeSystem?.id).toBe("arcade-loop");
    expect(updatedArcadeSystem?.id).toBe("arcade-loop");
    if (
      sourceArcadeSystem?.id !== "arcade-loop" ||
      updatedArcadeSystem?.id !== "arcade-loop"
    ) {
      throw new Error("Expected arcade systems.");
    }

    expect(sourceArcadeSystem.lives).toEqual({ start: 3, min: 0, max: 3 });
    expect(updatedArcadeSystem.lives).toEqual({ start: 5, min: 0, max: 5 });
    expect(result.summary).toEqual(["Set arcade lives to 5."]);
    expect(
      result.document.scenes[0].entities.find(
        (entity) => entity.id === "falling-star",
      )?.components,
    ).toEqual(
      expect.objectContaining({
        arcadeObject: expect.objectContaining({ role: "catch" }),
        fallingMotion: expect.objectContaining({ speedY: 120 }),
      }),
    );
  });

  it("preserves projectile motion components when applying document operations", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Bubble Patrol",
      prompt:
        "Create an arcade shooter where a spaceship shoots paint blobs at asteroids and saves stars.",
      ageBand: "11-13",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected soft-shooter starter prompt creation.");
    }

    const result = applyGameDocumentOperation(outcome.document, {
      type: "set-arcade-lives",
      lives: 4,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const sourceProjectile = outcome.document.scenes[0].entities.find(
      (entity) => entity.id === "sparkle-shot",
    )?.components.projectileMotion;
    const updatedProjectile = result.document.scenes[0].entities.find(
      (entity) => entity.id === "sparkle-shot",
    )?.components.projectileMotion;

    expect(updatedProjectile).toEqual({
      speedY: -340,
      cooldownMs: 350,
      spawnOffset: { x: 14, y: -20 },
      maxActive: 1,
      targetRole: "avoid",
    });
    expect(updatedProjectile?.spawnOffset).not.toBe(
      sourceProjectile?.spawnOffset,
    );
  });

  it("preserves patrol motion components when applying document operations", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Tiny Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "5-7",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected maze/dot starter prompt creation.");
    }

    const result = applyGameDocumentOperation(outcome.document, {
      type: "set-arcade-lives",
      lives: 4,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(
      result.document.scenes[0].entities.find(
        (entity) => entity.id === "patrol-hazard",
      )?.components.patrolMotion,
    ).toEqual({
      axis: "horizontal",
      speed: 80,
      min: 256,
      max: 320,
    });
  });

  it("sets arcade timers without removing arcade loop fields", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = applyGameDocumentOperation(outcome.document, {
      type: "set-arcade-timer",
      durationSeconds: 45,
      endBehavior: "game-over",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const updatedArcadeSystem = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(updatedArcadeSystem?.id).toBe("arcade-loop");
    if (updatedArcadeSystem?.id !== "arcade-loop") {
      throw new Error("Expected arcade system.");
    }

    expect(updatedArcadeSystem.score).toEqual({
      start: 0,
      min: 0,
      max: 9999,
      winScore: 50,
    });
    expect(updatedArcadeSystem.lives).toEqual({ start: 3, min: 0, max: 3 });
    expect(updatedArcadeSystem.timer).toEqual({
      durationMs: 45000,
      endBehavior: "game-over",
    });
    expect(result.summary).toEqual(["Set arcade timer to 45 seconds."]);
  });

  it("sets a validated arcade presentation after copying selected assets", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "sunburst-catch-effect-01",
        },
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "storm-warning-marker-01",
        },
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "score-sun-icon-01",
        },
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "timer-hourglass-icon-01",
        },
        {
          type: "set-arcade-presentation",
          presentation: {
            catchEffectAssetId: "sunburst-catch-effect-01",
            hazardWarningAssetId: "storm-warning-marker-01",
            scoreIconAssetId: "score-sun-icon-01",
            timerIconAssetId: "timer-hourglass-icon-01",
          },
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      result.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        presentation: {
          catchEffectAssetId: "sunburst-catch-effect-01",
          hazardWarningAssetId: "storm-warning-marker-01",
          scoreIconAssetId: "score-sun-icon-01",
          timerIconAssetId: "timer-hourglass-icon-01",
        },
      }),
    );
    expect(result.summary?.at(-1)).toBe("Set arcade presentation.");
  });

  it("replaces presentation assets without pruning shared container references", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const copiedContainerAssets = applyGameDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "copy-shared-catalog-asset",
            catalogEntryId: "tree-large-01",
          },
        ],
      },
    );
    expect(copiedContainerAssets.ok).toBe(true);
    if (!copiedContainerAssets.ok) {
      throw new Error(
        copiedContainerAssets.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const source = structuredClone(copiedContainerAssets.document);
    source.scenes[0].entities.push({
      id: "shared-tree-container",
      name: "Shared tree container",
      kind: "container",
      components: {
        transform: {
          position: { x: 500, y: 300 },
          size: { width: 48, height: 48 },
          layer: 10,
        },
        visual: {
          mode: "primitive",
          shape: "rectangle",
          color: "#166534",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        interaction: {
          prompt: "Open tree",
          action: "openContainer",
        },
        container: {
          closedAssetId: "tree-large-base-01",
          openAssetId: "tree-large-canopy-01",
          rewardItemIds: [],
        },
      },
    });

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "recycle-spark-effect-01",
        },
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "drop-zone-warning-marker-01",
        },
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "recycle-score-icon-01",
        },
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "shield-badge-icon-01",
        },
        {
          type: "set-arcade-presentation",
          presentation: {
            catchEffectAssetId: "recycle-spark-effect-01",
            hazardWarningAssetId: "drop-zone-warning-marker-01",
            scoreIconAssetId: "recycle-score-icon-01",
            livesIconAssetId: "shield-badge-icon-01",
          },
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const assetIds = result.document.assets.map((asset) => asset.id);
    expect(assetIds).toEqual(
      expect.arrayContaining(["tree-large-base-01", "tree-large-canopy-01"]),
    );
    expect(assetIds).not.toEqual(
      expect.arrayContaining([
        "sunburst-catch-effect-01",
        "storm-warning-marker-01",
        "score-sun-icon-01",
        "timer-hourglass-icon-01",
      ]),
    );
  });

  it("sets arcade difficulty and spawn rate without removing arcade loop fields", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        {
          type: "set-arcade-difficulty",
          preset: "hard",
        },
        {
          type: "set-arcade-spawn-rate",
          spawnRateMultiplier: 1.5,
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const updatedArcadeSystem = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(updatedArcadeSystem?.id).toBe("arcade-loop");
    if (updatedArcadeSystem?.id !== "arcade-loop") {
      throw new Error("Expected arcade system.");
    }

    expect(updatedArcadeSystem.difficulty).toEqual({
      preset: "hard",
      speedMultiplier: 1.25,
      spawnRateMultiplier: 1.5,
    });
    expect(updatedArcadeSystem.score).toEqual({
      start: 0,
      min: 0,
      max: 9999,
      winScore: 50,
    });
    expect(
      result.document.scenes[0].entities.find(
        (entity) => entity.id === "falling-star",
      )?.components.spawner,
    ).toEqual(
      expect.objectContaining({
        intervalMs: 900,
        objectRole: "catch",
      }),
    );
    expect(result.summary).toEqual([
      "Set arcade difficulty to hard.",
      "Set arcade spawn rate to 1.5.",
    ]);
  });

  it("reports an exact difficulty reset when the preset multipliers have drifted", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const drifted = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        { type: "set-arcade-difficulty", preset: "hard" },
        { type: "set-arcade-spawn-rate", spawnRateMultiplier: 1.5 },
      ],
    });
    expect(drifted.ok).toBe(true);
    if (!drifted.ok) {
      throw new Error(drifted.issues.map((issue) => issue.message).join("\n"));
    }

    const reset = applyGameDocumentOperation(drifted.document, {
      type: "set-arcade-difficulty",
      preset: "hard",
    });

    expect(reset).toEqual(
      expect.objectContaining({
        ok: true,
        summary: ["Set arcade difficulty to hard."],
      }),
    );
    if (!reset.ok) {
      throw new Error(reset.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      reset.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "hard",
          speedMultiplier: 1.25,
          spawnRateMultiplier: 1.25,
        },
      }),
    );
  });

  it("moves through five difficulty levels without rewriting the game document", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const normalized = applyGameDocumentOperation(outcome.document, {
      type: "set-arcade-difficulty",
      preset: "normal",
    });
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const result = applyGameDocumentOperation(normalized.document, {
      type: "set-arcade-difficulty",
      preset: "very-easy",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const beforeWithoutDifficulty = structuredClone(normalized.document);
    const afterWithoutDifficulty = structuredClone(result.document);
    const beforeArcade = beforeWithoutDifficulty.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const afterArcade = afterWithoutDifficulty.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (
      beforeArcade?.id !== "arcade-loop" ||
      afterArcade?.id !== "arcade-loop"
    ) {
      throw new Error("Expected arcade systems.");
    }
    delete beforeArcade.difficulty;
    delete afterArcade.difficulty;

    expect(afterWithoutDifficulty).toEqual(beforeWithoutDifficulty);
    expect(
      result.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "very-easy",
          speedMultiplier: 0.7,
          spawnRateMultiplier: 0.65,
        },
      }),
    );

    const expectedLevels = [
      ["very-easy", 0.7, 0.65],
      ["easy", 0.85, 0.8],
      ["normal", 1, 1],
      ["hard", 1.25, 1.25],
      ["very-hard", 1.5, 1.5],
    ] as const;
    let current = normalized.document;
    for (const [
      preset,
      speedMultiplier,
      spawnRateMultiplier,
    ] of expectedLevels) {
      const exact = applyGameDocumentOperation(current, {
        type: "set-arcade-difficulty",
        preset,
      });
      expect(exact.ok).toBe(true);
      if (!exact.ok) {
        throw new Error(exact.issues.map((issue) => issue.message).join("\n"));
      }
      expect(
        exact.document.systems.find((system) => system.id === "arcade-loop"),
      ).toEqual(
        expect.objectContaining({
          difficulty: { preset, speedMultiplier, spawnRateMultiplier },
        }),
      );
      current = exact.document;
    }

    const maximum = applyGameDocumentOperation(current, {
      type: "change-arcade-difficulty",
      direction: "harder",
    });
    expect(maximum).toEqual(
      expect.objectContaining({
        ok: true,
        document: current,
        summary: ["Arcade difficulty is already at maximum."],
      }),
    );
    if (!maximum.ok) {
      throw new Error(maximum.issues.map((issue) => issue.message).join("\n"));
    }

    for (const [preset] of [...expectedLevels].reverse().slice(1)) {
      const easier = applyGameDocumentOperation(current, {
        type: "change-arcade-difficulty",
        direction: "easier",
      });
      expect(easier.ok).toBe(true);
      if (!easier.ok) {
        throw new Error(easier.issues.map((issue) => issue.message).join("\n"));
      }
      expect(
        easier.document.systems.find((system) => system.id === "arcade-loop"),
      ).toEqual(
        expect.objectContaining({
          difficulty: expect.objectContaining({ preset }),
        }),
      );
      current = easier.document;
    }

    const minimum = applyGameDocumentOperation(current, {
      type: "change-arcade-difficulty",
      direction: "easier",
    });
    expect(minimum).toEqual(
      expect.objectContaining({
        ok: true,
        document: current,
        summary: ["Arcade difficulty is already at minimum."],
      }),
    );

    const harder = applyGameDocumentOperation(current, {
      type: "change-arcade-difficulty",
      direction: "harder",
    });
    expect(harder.ok).toBe(true);
    if (!harder.ok) {
      throw new Error(harder.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      harder.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        difficulty: expect.objectContaining({ preset: "easy" }),
      }),
    );
    const inverse = applyGameDocumentOperation(harder.document, {
      type: "change-arcade-difficulty",
      direction: "easier",
    });
    expect(inverse).toEqual(
      expect.objectContaining({ ok: true, document: current }),
    );

    const invalid = applyGameDocumentOperation(current, {
      type: "set-arcade-difficulty",
      preset: "impossible",
    } as never);
    expect(invalid).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({ path: "preset", code: "invalid_value" }),
        ]),
      }),
    );

    const invalidDirection = applyGameDocumentOperation(current, {
      type: "change-arcade-difficulty",
      direction: "sideways",
    } as never);
    expect(invalidDirection).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({ path: "direction", code: "invalid_value" }),
        ]),
      }),
    );
  });

  it("changes hazard concurrency without changing other tuning axes", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const normalized = applyGameDocumentOperation(outcome.document, {
      type: "set-arcade-difficulty",
      preset: "normal",
    });
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const result = applyGameDocumentOperation(normalized.document, {
      type: "set-arcade-hazard-concurrency",
      maxConcurrent: 4,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      result.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 4,
            movementVariety: "straight-only",
          },
        }),
      }),
    );

    const beforeWithoutTuning = structuredClone(normalized.document);
    const afterWithoutTuning = structuredClone(result.document);
    const beforeHazards = beforeWithoutTuning.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const afterHazards = afterWithoutTuning.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (
      beforeHazards?.id !== "arcade-loop" ||
      afterHazards?.id !== "arcade-loop"
    ) {
      throw new Error("Expected arcade systems.");
    }
    delete beforeHazards.hazards?.tuning;
    delete afterHazards.hazards?.tuning;
    expect(afterWithoutTuning).toEqual(beforeWithoutTuning);

    const difficultyChange = applyGameDocumentOperation(result.document, {
      type: "set-arcade-difficulty",
      preset: "very-hard",
    });
    expect(difficultyChange.ok).toBe(true);
    if (!difficultyChange.ok) {
      throw new Error(
        difficultyChange.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      difficultyChange.document.systems.find(
        (system) => system.id === "arcade-loop",
      ),
    ).toEqual(
      expect.objectContaining({
        difficulty: expect.objectContaining({ preset: "very-hard" }),
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 4,
            movementVariety: "straight-only",
          },
        }),
      }),
    );

    const baselines = [
      ["very-easy", 1],
      ["easy", 1],
      ["normal", 2],
      ["hard", 3],
      ["very-hard", 5],
    ] as const;
    for (const [preset, baseline] of baselines) {
      const difficulty = applyGameDocumentOperation(normalized.document, {
        type: "set-arcade-difficulty",
        preset,
      });
      expect(difficulty.ok).toBe(true);
      if (!difficulty.ok) {
        throw new Error(
          difficulty.issues.map((issue) => issue.message).join("\n"),
        );
      }
      const direction = baseline === 5 ? "decrease" : "increase";
      const relative = applyGameDocumentOperation(difficulty.document, {
        type: "change-arcade-hazard-concurrency",
        direction,
      });
      expect(relative.ok).toBe(true);
      if (!relative.ok) {
        throw new Error(
          relative.issues.map((issue) => issue.message).join("\n"),
        );
      }
      expect(
        relative.document.systems.find((system) => system.id === "arcade-loop"),
      ).toEqual(
        expect.objectContaining({
          hazards: expect.objectContaining({
            tuning: {
              maxConcurrent: baseline === 5 ? 4 : baseline + 1,
              movementVariety: "straight-only",
            },
          }),
        }),
      );
      const inverse = applyGameDocumentOperation(relative.document, {
        type: "change-arcade-hazard-concurrency",
        direction: direction === "increase" ? "decrease" : "increase",
      });
      expect(inverse.ok).toBe(true);
      if (!inverse.ok) {
        throw new Error(
          inverse.issues.map((issue) => issue.message).join("\n"),
        );
      }
      expect(
        inverse.document.systems.find((system) => system.id === "arcade-loop"),
      ).toEqual(
        expect.objectContaining({
          hazards: expect.objectContaining({
            tuning: {
              maxConcurrent: baseline,
              movementVariety: "straight-only",
            },
          }),
        }),
      );
      if (baseline === 1 || baseline === 5) {
        const boundary = applyGameDocumentOperation(difficulty.document, {
          type: "change-arcade-hazard-concurrency",
          direction: baseline === 1 ? "decrease" : "increase",
        });
        expect(boundary).toEqual(
          expect.objectContaining({
            ok: true,
            document: difficulty.document,
            summary: [
              baseline === 1
                ? "Arcade hazard concurrency is already at minimum."
                : "Arcade hazard concurrency is already at maximum for this game.",
            ],
          }),
        );
      }
    }

    const atMinimum = applyGameDocumentOperation(normalized.document, {
      type: "change-arcade-hazard-concurrency",
      direction: "decrease",
    });
    expect(atMinimum.ok).toBe(true);
    if (!atMinimum.ok) {
      throw new Error(
        atMinimum.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const minimum = applyGameDocumentOperation(atMinimum.document, {
      type: "change-arcade-hazard-concurrency",
      direction: "decrease",
    });
    expect(minimum).toEqual(
      expect.objectContaining({
        ok: true,
        document: atMinimum.document,
        summary: ["Arcade hazard concurrency is already at minimum."],
      }),
    );

    const maximum = applyGameDocumentOperation(difficultyChange.document, {
      type: "change-arcade-hazard-concurrency",
      direction: "increase",
    });
    expect(maximum.ok).toBe(true);
    if (!maximum.ok) {
      throw new Error(maximum.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      maximum.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: { maxConcurrent: 5, movementVariety: "straight-only" },
        }),
      }),
    );
    const maximumAgain = applyGameDocumentOperation(maximum.document, {
      type: "change-arcade-hazard-concurrency",
      direction: "increase",
    });
    expect(maximumAgain).toEqual(
      expect.objectContaining({
        ok: true,
        document: maximum.document,
        summary: [
          "Arcade hazard concurrency is already at maximum for this game.",
        ],
      }),
    );

    const smallPool = structuredClone(normalized.document);
    const smallPoolArcade = smallPool.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (smallPoolArcade?.id !== "arcade-loop" || !smallPoolArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const removedIds = new Set(
      smallPoolArcade.hazards.pool.slice(2).map((member) => member.entityId),
    );
    smallPoolArcade.hazards.pool = smallPoolArcade.hazards.pool.slice(0, 2);
    smallPoolArcade.hazards.poolCapacity = 2;
    smallPoolArcade.hazards.tuning = {
      ...smallPoolArcade.hazards.tuning,
      maxConcurrent: 3,
    };
    for (const scene of smallPool.scenes) {
      scene.entities = scene.entities.filter(
        (entity) => !removedIds.has(entity.id),
      );
    }
    const abovePool = applyGameDocumentOperation(smallPool, {
      type: "set-arcade-hazard-concurrency",
      maxConcurrent: 3,
    });
    expect(abovePool).toEqual(
      expect.objectContaining({
        ok: true,
        document: smallPool,
        summary: [
          "Arcade hazard concurrency is already at maximum for this game.",
        ],
      }),
    );
    const poolBoundary = applyGameDocumentOperation(smallPool, {
      type: "change-arcade-hazard-concurrency",
      direction: "increase",
    });
    expect(poolBoundary).toEqual(
      expect.objectContaining({
        ok: true,
        document: smallPool,
        summary: [
          "Arcade hazard concurrency is already at maximum for this game.",
        ],
      }),
    );
    const belowPoolBoundary = applyGameDocumentOperation(smallPool, {
      type: "change-arcade-hazard-concurrency",
      direction: "decrease",
    });
    expect(belowPoolBoundary.ok).toBe(true);
    if (!belowPoolBoundary.ok) {
      throw new Error(
        belowPoolBoundary.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      belowPoolBoundary.document.systems.find(
        (system) => system.id === "arcade-loop",
      ),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: { maxConcurrent: 1, movementVariety: "straight-only" },
        }),
      }),
    );

    for (const maxConcurrent of [0, 6, 1.5]) {
      const invalid = applyGameDocumentOperation(normalized.document, {
        type: "set-arcade-hazard-concurrency",
        maxConcurrent,
      });
      expect(invalid.ok).toBe(false);
    }
    const invalidDirection = applyGameDocumentOperation(normalized.document, {
      type: "change-arcade-hazard-concurrency",
      direction: "sideways",
    } as never);
    expect(invalidDirection.ok).toBe(false);
  });

  it("treats repeated exact hazard concurrency as unchanged", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const first = applyGameDocumentOperation(outcome.document, {
      type: "set-arcade-hazard-concurrency",
      maxConcurrent: 3,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      throw new Error(first.issues.map((issue) => issue.message).join("\n"));
    }

    const repeated = applyGameDocumentOperation(first.document, {
      type: "set-arcade-hazard-concurrency",
      maxConcurrent: 3,
    });

    expect(repeated).toEqual(
      expect.objectContaining({
        ok: true,
        changed: false,
        document: first.document,
        summary: ["Arcade hazard concurrency is already 3."],
      }),
    );
  });

  it("changes hazard frequency without changing other tuning axes", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const withConcurrency = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [{ type: "set-arcade-hazard-concurrency", maxConcurrent: 3 }],
    });
    expect(withConcurrency.ok).toBe(true);
    if (!withConcurrency.ok) {
      throw new Error(
        withConcurrency.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const result = applyGameDocumentOperation(withConcurrency.document, {
      type: "set-arcade-hazard-frequency",
      frequencyMultiplier: 1.5,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      result.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 3,
            frequencyMultiplier: 1.5,
            movementVariety: "straight-only",
          },
        }),
      }),
    );

    const difficultyChange = applyGameDocumentOperation(result.document, {
      type: "set-arcade-difficulty",
      preset: "very-hard",
    });
    expect(difficultyChange.ok).toBe(true);
    if (!difficultyChange.ok) {
      throw new Error(
        difficultyChange.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      difficultyChange.document.systems.find(
        (system) => system.id === "arcade-loop",
      ),
    ).toEqual(
      expect.objectContaining({
        difficulty: expect.objectContaining({ preset: "very-hard" }),
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 3,
            frequencyMultiplier: 1.5,
            movementVariety: "straight-only",
          },
        }),
      }),
    );

    const increased = applyGameDocumentOperation(withConcurrency.document, {
      type: "change-arcade-hazard-frequency",
      direction: "increase",
    });
    expect(increased.ok).toBe(true);
    if (!increased.ok) {
      throw new Error(
        increased.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      increased.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 3,
            frequencyMultiplier: 1.1,
            movementVariety: "straight-only",
          },
        }),
      }),
    );
    const restored = applyGameDocumentOperation(increased.document, {
      type: "change-arcade-hazard-frequency",
      direction: "decrease",
    });
    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      throw new Error(restored.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      restored.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 3,
            frequencyMultiplier: 1,
            movementVariety: "straight-only",
          },
        }),
      }),
    );

    for (const [adjacent, boundary, direction, guidance] of [
      [0.6, 0.5, "decrease", "Arcade hazard frequency is already at minimum."],
      [1.9, 2, "increase", "Arcade hazard frequency is already at maximum."],
    ] as const) {
      const beforeBoundary = applyGameDocumentOperation(
        withConcurrency.document,
        {
          type: "set-arcade-hazard-frequency",
          frequencyMultiplier: adjacent,
        },
      );
      expect(beforeBoundary.ok).toBe(true);
      if (!beforeBoundary.ok) {
        throw new Error(
          beforeBoundary.issues.map((issue) => issue.message).join("\n"),
        );
      }
      const atBoundary = applyGameDocumentOperation(beforeBoundary.document, {
        type: "change-arcade-hazard-frequency",
        direction,
      });
      expect(atBoundary.ok).toBe(true);
      if (!atBoundary.ok) {
        throw new Error(
          atBoundary.issues.map((issue) => issue.message).join("\n"),
        );
      }
      expect(
        atBoundary.document.systems.find(
          (system) => system.id === "arcade-loop",
        ),
      ).toEqual(
        expect.objectContaining({
          hazards: expect.objectContaining({
            tuning: {
              maxConcurrent: 3,
              frequencyMultiplier: boundary,
              movementVariety: "straight-only",
            },
          }),
        }),
      );
      const noOp = applyGameDocumentOperation(atBoundary.document, {
        type: "change-arcade-hazard-frequency",
        direction,
      });
      expect(noOp).toEqual(
        expect.objectContaining({
          ok: true,
          changed: false,
          document: atBoundary.document,
          summary: [guidance],
        }),
      );
    }

    for (const frequencyMultiplier of [0.4, 2.1, 1.95]) {
      const invalid = applyGameDocumentOperation(withConcurrency.document, {
        type: "set-arcade-hazard-frequency",
        frequencyMultiplier,
      });
      expect(invalid.ok).toBe(false);
    }
    const invalidDirection = applyGameDocumentOperation(
      withConcurrency.document,
      {
        type: "change-arcade-hazard-frequency",
        direction: "sideways",
      } as never,
    );
    expect(invalidDirection).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            path: "direction",
            message:
              "Operation hazard frequency direction must be increase or decrease.",
          }),
        ]),
      }),
    );
  });

  it("changes one named hazard speed without changing other types or axes", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const configured = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        { type: "set-arcade-hazard-concurrency", maxConcurrent: 3 },
        { type: "set-arcade-hazard-frequency", frequencyMultiplier: 1.4 },
      ],
    });
    expect(configured.ok).toBe(true);
    if (!configured.ok) {
      throw new Error(
        configured.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const arcadeSystem = configured.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const targetTypeId = arcadeSystem.hazards.types[0].id;
    const originalTypes = structuredClone(arcadeSystem.hazards.types);

    const result = applyGameDocumentOperation(configured.document, {
      type: "set-arcade-hazard-type-speed",
      hazardTypeId: targetTypeId,
      speedMultiplier: 0.8,
    } as never);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const changedArcade = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(changedArcade).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          types: originalTypes,
          tuning: {
            maxConcurrent: 3,
            frequencyMultiplier: 1.4,
            movementVariety: "straight-only",
            types: {
              [targetTypeId]: { speedMultiplier: 0.8 },
            },
          },
        }),
      }),
    );

    const withGlobal = applyGameDocumentOperation(configured.document, {
      type: "set-arcade-hazard-global-speed",
      speedMultiplier: 1.2,
    });
    expect(withGlobal.ok).toBe(true);
    if (!withGlobal.ok) {
      throw new Error(
        withGlobal.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const namedFromGlobal = applyGameDocumentOperation(withGlobal.document, {
      type: "change-arcade-hazard-type-speed",
      hazardTypeId: targetTypeId,
      direction: "decrease",
    });
    expect(namedFromGlobal.ok).toBe(true);
    if (!namedFromGlobal.ok) {
      throw new Error(
        namedFromGlobal.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      namedFromGlobal.document.systems.find(
        (system) => system.id === "arcade-loop",
      ),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 3,
            frequencyMultiplier: 1.4,
            globalSpeedMultiplier: 1.2,
            movementVariety: "straight-only",
            types: { [targetTypeId]: { speedMultiplier: 1.1 } },
          },
        }),
      }),
    );
    const namedInverse = applyGameDocumentOperation(namedFromGlobal.document, {
      type: "change-arcade-hazard-type-speed",
      hazardTypeId: targetTypeId,
      direction: "increase",
    });
    expect(namedInverse.ok).toBe(true);
    if (!namedInverse.ok) {
      throw new Error(
        namedInverse.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      namedInverse.document.systems.find(
        (system) => system.id === "arcade-loop",
      ),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: expect.objectContaining({
            globalSpeedMultiplier: 1.2,
            types: { [targetTypeId]: { speedMultiplier: 1.2 } },
          }),
        }),
      }),
    );

    const globalRelative = applyGameDocumentOperation(configured.document, {
      type: "change-arcade-hazard-global-speed",
      direction: "increase",
    });
    expect(globalRelative.ok).toBe(true);
    if (!globalRelative.ok) {
      throw new Error(
        globalRelative.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      globalRelative.document.systems.find(
        (system) => system.id === "arcade-loop",
      ),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: expect.objectContaining({ globalSpeedMultiplier: 1.1 }),
        }),
      }),
    );

    const exactNamed = applyGameDocumentOperation(withGlobal.document, {
      type: "set-arcade-hazard-type-speed",
      hazardTypeId: targetTypeId,
      speedMultiplier: 0.8,
    });
    expect(exactNamed.ok).toBe(true);
    if (!exactNamed.ok) {
      throw new Error(
        exactNamed.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const changedGlobal = applyGameDocumentOperation(exactNamed.document, {
      type: "set-arcade-hazard-global-speed",
      speedMultiplier: 1.5,
    });
    expect(changedGlobal.ok).toBe(true);
    if (!changedGlobal.ok) {
      throw new Error(
        changedGlobal.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const changedDifficulty = applyGameDocumentOperation(
      changedGlobal.document,
      {
        type: "set-arcade-difficulty",
        preset: "very-hard",
      },
    );
    expect(changedDifficulty.ok).toBe(true);
    if (!changedDifficulty.ok) {
      throw new Error(
        changedDifficulty.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      changedDifficulty.document.systems.find(
        (system) => system.id === "arcade-loop",
      ),
    ).toEqual(
      expect.objectContaining({
        difficulty: expect.objectContaining({ preset: "very-hard" }),
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 3,
            frequencyMultiplier: 1.4,
            globalSpeedMultiplier: 1.5,
            movementVariety: "straight-only",
            types: { [targetTypeId]: { speedMultiplier: 0.8 } },
          },
        }),
      }),
    );

    const earlierAxisChanges = applyGameDocumentOperations(
      changedDifficulty.document,
      {
        schemaVersion: 1,
        operations: [
          { type: "set-arcade-hazard-concurrency", maxConcurrent: 4 },
          { type: "set-arcade-hazard-frequency", frequencyMultiplier: 1.5 },
        ],
      },
    );
    expect(earlierAxisChanges.ok).toBe(true);
    if (!earlierAxisChanges.ok) {
      throw new Error(
        earlierAxisChanges.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      earlierAxisChanges.document.systems.find(
        (system) => system.id === "arcade-loop",
      ),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: {
            maxConcurrent: 4,
            frequencyMultiplier: 1.5,
            globalSpeedMultiplier: 1.5,
            movementVariety: "straight-only",
            types: { [targetTypeId]: { speedMultiplier: 0.8 } },
          },
        }),
      }),
    );

    for (const [operationType, target] of [
      ["change-arcade-hazard-global-speed", {}],
      ["change-arcade-hazard-type-speed", { hazardTypeId: targetTypeId }],
    ] as const) {
      for (const [adjacent, boundary, direction, guidance] of [
        [0.6, 0.5, "decrease", "minimum"],
        [1.9, 2, "increase", "maximum"],
      ] as const) {
        const exactType = operationType.includes("type")
          ? "set-arcade-hazard-type-speed"
          : "set-arcade-hazard-global-speed";
        const beforeBoundary = applyGameDocumentOperation(configured.document, {
          type: exactType,
          ...target,
          speedMultiplier: adjacent,
        } as GameDocumentOperation);
        expect(beforeBoundary.ok).toBe(true);
        if (!beforeBoundary.ok) {
          throw new Error(
            beforeBoundary.issues.map((issue) => issue.message).join("\n"),
          );
        }
        const atBoundary = applyGameDocumentOperation(beforeBoundary.document, {
          type: operationType,
          ...target,
          direction,
        } as GameDocumentOperation);
        expect(atBoundary.ok).toBe(true);
        if (!atBoundary.ok) {
          throw new Error(
            atBoundary.issues.map((issue) => issue.message).join("\n"),
          );
        }
        const noOp = applyGameDocumentOperation(atBoundary.document, {
          type: operationType,
          ...target,
          direction,
        } as GameDocumentOperation);
        expect(noOp).toEqual(
          expect.objectContaining({
            ok: true,
            changed: false,
            document: atBoundary.document,
            summary: [expect.stringContaining(guidance)],
          }),
        );
        const tuning = (
          noOp.ok
            ? noOp.document.systems.find(
                (system) => system.id === "arcade-loop",
              )
            : undefined
        )?.hazards?.tuning;
        expect(
          operationType.includes("type")
            ? tuning?.types?.[targetTypeId]?.speedMultiplier
            : tuning?.globalSpeedMultiplier,
        ).toBe(boundary);
      }
    }

    for (const speedMultiplier of [0.4, 2.1, 1.95]) {
      expect(
        applyGameDocumentOperation(configured.document, {
          type: "set-arcade-hazard-global-speed",
          speedMultiplier,
        }).ok,
      ).toBe(false);
    }
    expect(
      applyGameDocumentOperation(configured.document, {
        type: "set-arcade-hazard-type-speed",
        hazardTypeId: "missing-hazard-type",
        speedMultiplier: 1.2,
      }).ok,
    ).toBe(false);

    const clampSource = structuredClone(configured.document);
    const clampArcade = clampSource.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (clampArcade?.id !== "arcade-loop" || !clampArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    clampArcade.difficulty = {
      preset: "very-hard",
      speedMultiplier: 1.5,
      spawnRateMultiplier: 1.5,
    };
    clampArcade.hazards.types[0].baseSpeed = 500;
    clampArcade.hazards.types[0].speedVariation = 0.25;
    const clamped = applyGameDocumentOperation(clampSource, {
      type: "set-arcade-hazard-global-speed",
      speedMultiplier: 2,
    });
    expect(clamped).toEqual(
      expect.objectContaining({
        ok: true,
        summary: [expect.stringContaining("limited to the safe maximum")],
      }),
    );

    const oscillatingClampSource = structuredClone(configured.document);
    const oscillatingArcade = oscillatingClampSource.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (oscillatingArcade?.id !== "arcade-loop" || !oscillatingArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    oscillatingArcade.difficulty = {
      preset: "very-hard",
      speedMultiplier: 1.5,
      spawnRateMultiplier: 1.5,
    };
    oscillatingArcade.hazards.types[0].baseSpeed = 330;
    oscillatingArcade.hazards.types[0].speedVariation = 0;
    const oscillatingTypeId = oscillatingArcade.hazards.types[0].id;
    oscillatingArcade.hazards.tuning = {
      types: { [oscillatingTypeId]: { motionProfiles: ["weave"] } },
    };
    const oscillatingMemberIds = new Set(
      oscillatingArcade.hazards.pool
        .filter((member) => member.hazardTypeId === oscillatingTypeId)
        .map((member) => member.entityId),
    );
    for (const scene of oscillatingClampSource.scenes) {
      for (const entity of scene.entities) {
        if (oscillatingMemberIds.has(entity.id) && entity.components.spawner) {
          entity.components.spawner.motionProfiles = ["weave"];
          entity.components.spawner.weaveAmplitude = 32;
          entity.components.spawner.weaveFrequency = 0.5;
        }
      }
    }
    const oscillatingClamped = applyGameDocumentOperation(
      oscillatingClampSource,
      {
        type: "set-arcade-hazard-global-speed",
        speedMultiplier: 1,
      },
    );
    expect(oscillatingClamped).toEqual(
      expect.objectContaining({
        ok: true,
        changed: false,
        summary: [
          expect.stringMatching(/already.*limited to the safe maximum/i),
        ],
      }),
    );
    if (!oscillatingClamped.ok) {
      throw new Error(
        oscillatingClamped.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const namedConfigured = applyGameDocumentOperation(
      oscillatingClamped.document,
      {
        type: "set-arcade-hazard-type-speed",
        hazardTypeId: oscillatingTypeId,
        speedMultiplier: 1,
      },
    );
    expect(namedConfigured.ok).toBe(true);
    if (!namedConfigured.ok) {
      throw new Error(
        namedConfigured.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(
      applyGameDocumentOperation(namedConfigured.document, {
        type: "set-arcade-hazard-type-speed",
        hazardTypeId: oscillatingTypeId,
        speedMultiplier: 1,
      }),
    ).toEqual(
      expect.objectContaining({
        ok: true,
        changed: false,
        summary: [
          expect.stringMatching(/already.*limited to the safe maximum/i),
        ],
      }),
    );
  });

  it("treats repeated exact hazard tuning setters as no-ops", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcadeSystem = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const hazardTypeId = arcadeSystem.hazards.types[0].id;
    const setters: GameDocumentOperation[] = [
      {
        type: "set-arcade-hazard-frequency",
        frequencyMultiplier: 1.4,
      },
      {
        type: "set-arcade-hazard-global-speed",
        speedMultiplier: 1.2,
      },
      {
        type: "set-arcade-hazard-type-speed",
        hazardTypeId,
        speedMultiplier: 0.8,
      },
      {
        type: "set-arcade-hazard-movement-variety",
        movementVariety: "straight-only",
      },
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId,
        motionProfiles: ["straight"],
      },
    ];

    for (const setter of setters) {
      const configured = applyGameDocumentOperation(outcome.document, setter);
      expect(configured.ok).toBe(true);
      if (!configured.ok) {
        throw new Error(
          configured.issues.map((issue) => issue.message).join("\n"),
        );
      }

      const repeated = applyGameDocumentOperation(configured.document, setter);
      expect(repeated).toEqual(
        expect.objectContaining({
          ok: true,
          changed: false,
          document: configured.document,
          summary: [expect.stringContaining("already")],
        }),
      );
    }

    for (const defaultSetter of [
      {
        type: "set-arcade-hazard-frequency",
        frequencyMultiplier: 1,
      },
      {
        type: "set-arcade-hazard-global-speed",
        speedMultiplier: 1,
      },
    ] as const satisfies readonly GameDocumentOperation[]) {
      const unchangedDefault = applyGameDocumentOperation(
        outcome.document,
        defaultSetter,
      );
      expect(unchangedDefault).toEqual(
        expect.objectContaining({
          ok: true,
          changed: false,
          summary: [expect.stringContaining("already")],
        }),
      );
      if (!unchangedDefault.ok) {
        throw new Error(
          unchangedDefault.issues.map((issue) => issue.message).join("\n"),
        );
      }
      const unchangedArcade = unchangedDefault.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      expect(
        defaultSetter.type === "set-arcade-hazard-frequency"
          ? unchangedArcade?.hazards?.tuning?.frequencyMultiplier
          : unchangedArcade?.hazards?.tuning?.globalSpeedMultiplier,
      ).toBeUndefined();
    }
  });

  it("changes one named hazard motion profile without changing global variety or other types", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const document = structuredClone(outcome.document);
    const arcadeSystem = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const targetType = arcadeSystem.hazards.types[0];
    const otherType = {
      ...structuredClone(targetType),
      id: "snow-clump",
      label: "Snow clump",
      motionProfiles: ["straight", "diagonal"] as HazardMotionProfile[],
    };
    arcadeSystem.hazards.types.push(otherType);
    arcadeSystem.hazards.pool[1].hazardTypeId = otherType.id;
    arcadeSystem.hazards.tuning = {
      movementVariety: "mixed",
      types: {
        [targetType.id]: { speedMultiplier: 0.8 },
        [otherType.id]: { motionProfiles: ["straight"] },
      },
    };
    const targetMember = arcadeSystem.hazards.pool.find(
      (member) => member.hazardTypeId === targetType.id,
    );
    const targetSpawner = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === targetMember?.entityId)
      ?.components.spawner;
    if (!targetSpawner) {
      throw new Error("Expected target hazard spawner.");
    }
    targetSpawner.motionProfiles = ["straight", "diagonal", "weave"];

    const result = applyGameDocumentOperation(document, {
      type: "set-arcade-hazard-type-motion",
      hazardTypeId: targetType.id,
      motionProfiles: ["straight", "weave"],
    } as never);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      result.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: {
            movementVariety: "mixed",
            types: {
              [targetType.id]: {
                speedMultiplier: 0.8,
                motionProfiles: ["straight", "weave"],
              },
              [otherType.id]: { motionProfiles: ["straight"] },
            },
          },
        }),
      }),
    );

    const global = applyGameDocumentOperation(result.document, {
      type: "set-arcade-hazard-movement-variety",
      movementVariety: "varied",
    });
    expect(global.ok).toBe(true);
    if (!global.ok) {
      throw new Error(global.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      global.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        hazards: expect.objectContaining({
          tuning: expect.objectContaining({
            movementVariety: "varied",
            types: expect.objectContaining({
              [targetType.id]: {
                speedMultiplier: 0.8,
                motionProfiles: ["straight", "weave"],
              },
            }),
          }),
        }),
      }),
    );

    for (const motionProfiles of [[], ["teleport"]]) {
      const invalid = applyGameDocumentOperation(document, {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: targetType.id,
        motionProfiles,
      } as GameDocumentOperation);
      expect(invalid.ok).toBe(false);
    }
    const unknownType = applyGameDocumentOperation(document, {
      type: "set-arcade-hazard-type-motion",
      hazardTypeId: "missing-type",
      motionProfiles: ["straight"],
    });
    expect(unknownType.ok).toBe(false);

    const incompatible = structuredClone(document);
    const incompatibleArcade = incompatible.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (
      incompatibleArcade?.id !== "arcade-loop" ||
      !incompatibleArcade.hazards
    ) {
      throw new Error("Expected configured hazards.");
    }
    for (const member of incompatibleArcade.hazards.pool.filter(
      (candidate) => candidate.hazardTypeId === targetType.id,
    )) {
      const spawner = incompatible.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.id === member.entityId)?.components.spawner;
      if (spawner) {
        spawner.motionProfiles = ["diagonal"];
      }
    }
    const unspawnable = applyGameDocumentOperation(incompatible, {
      type: "set-arcade-hazard-movement-variety",
      movementVariety: "straight-only",
    });
    expect(unspawnable).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: expect.stringContaining("compatible pool member"),
          }),
        ]),
      }),
    );

    const partiallySpawnable = structuredClone(document);
    const partialArcade = partiallySpawnable.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (partialArcade?.id !== "arcade-loop" || !partialArcade.hazards) {
      throw new Error("Expected configured hazards.");
    }
    for (const member of partialArcade.hazards.pool.filter(
      (candidate) => candidate.hazardTypeId === targetType.id,
    )) {
      const spawner = partiallySpawnable.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.id === member.entityId)?.components.spawner;
      if (spawner) {
        spawner.motionProfiles = ["straight"];
      }
    }
    expect(
      applyGameDocumentOperation(partiallySpawnable, {
        type: "set-arcade-hazard-movement-variety",
        movementVariety: "varied",
      }),
    ).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: expect.stringContaining("every effective profile"),
          }),
        ]),
      }),
    );
  });

  it("uses tuned motion profiles for hazard speed clamp guidance", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const document = structuredClone(outcome.document);
    const arcadeSystem = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured hazards.");
    }
    const targetType = arcadeSystem.hazards.types[0];
    targetType.baseSpeed = 495;
    targetType.speedVariation = 0;
    targetType.motionProfiles = ["straight", "weave"];
    arcadeSystem.hazards.tuning = { movementVariety: "straight-only" };
    for (const member of arcadeSystem.hazards.pool) {
      const spawner = document.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.id === member.entityId)?.components.spawner;
      if (spawner) {
        spawner.motionProfiles = ["straight", "weave"];
        spawner.allowedEntries = ["top"];
        spawner.weaveAmplitude = 32;
        spawner.weaveFrequency = 0.5;
      }
    }

    const result = applyGameDocumentOperation(document, {
      type: "set-arcade-hazard-global-speed",
      speedMultiplier: 1,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.summary?.join(" ")).not.toContain(
      "limited to the safe maximum",
    );
    expect(result.authoritativeSummary).toBeUndefined();
  });

  it("reports speed clamp guidance from the final composed envelope state", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const source = structuredClone(outcome.document);
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    arcadeSystem.hazards.types[0].baseSpeed = 200;
    arcadeSystem.hazards.types[0].speedVariation = 0.25;

    const introduced = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "set-arcade-hazard-global-speed",
          speedMultiplier: 2,
        },
        { type: "set-arcade-difficulty", preset: "very-hard" },
      ],
    });
    expect(introduced).toEqual(
      expect.objectContaining({
        ok: true,
        authoritativeSummary: true,
        summary: expect.arrayContaining([
          expect.stringContaining("limited to the safe maximum"),
        ]),
      }),
    );

    const initiallyHard = structuredClone(source);
    const initiallyHardArcade = initiallyHard.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (initiallyHardArcade?.id !== "arcade-loop") {
      throw new Error("Expected configured arcade system.");
    }
    initiallyHardArcade.difficulty = {
      preset: "very-hard",
      speedMultiplier: 1.5,
      spawnRateMultiplier: 1.5,
    };
    const removed = applyGameDocumentOperations(initiallyHard, {
      schemaVersion: 1,
      operations: [
        {
          type: "set-arcade-hazard-global-speed",
          speedMultiplier: 2,
        },
        { type: "set-arcade-difficulty", preset: "very-easy" },
      ],
    });
    expect(removed).toEqual(expect.objectContaining({ ok: true }));
    if (!removed.ok) {
      throw new Error(removed.issues.map((issue) => issue.message).join("\n"));
    }
    expect(removed.authoritativeSummary).toBeUndefined();
    expect(removed.summary?.join(" ")).not.toContain(
      "limited to the safe maximum",
    );

    const overriddenSource = structuredClone(source);
    const overriddenArcade = overriddenSource.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (overriddenArcade?.id !== "arcade-loop" || !overriddenArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const overriddenTypeId = overriddenArcade.hazards.types[0].id;
    overriddenArcade.hazards.types[0].speedVariation = 0;
    overriddenArcade.hazards.tuning = {
      ...overriddenArcade.hazards.tuning,
      types: {
        [overriddenTypeId]: { speedMultiplier: 2 },
      },
    };
    const overridden = applyGameDocumentOperations(overriddenSource, {
      schemaVersion: 1,
      operations: [
        {
          type: "set-arcade-hazard-global-speed",
          speedMultiplier: 1.2,
        },
        { type: "set-arcade-difficulty", preset: "very-hard" },
      ],
    });
    expect(overridden).toEqual(
      expect.objectContaining({
        ok: true,
        authoritativeSummary: true,
        summary: expect.arrayContaining([
          expect.stringContaining("limited to the safe maximum"),
        ]),
      }),
    );

    const relativelyOverriddenSource = structuredClone(source);
    const relativelyOverriddenArcade = relativelyOverriddenSource.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (
      relativelyOverriddenArcade?.id !== "arcade-loop" ||
      !relativelyOverriddenArcade.hazards
    ) {
      throw new Error("Expected configured arcade hazards.");
    }
    const relativelyOverriddenTypeId =
      relativelyOverriddenArcade.hazards.types[0].id;
    relativelyOverriddenArcade.hazards.types[0].baseSpeed = 220;
    relativelyOverriddenArcade.hazards.types[0].speedVariation = 0;
    relativelyOverriddenArcade.hazards.tuning = {
      ...relativelyOverriddenArcade.hazards.tuning,
      types: {
        [relativelyOverriddenTypeId]: { speedMultiplier: 2 },
      },
    };
    const relativelyOverridden = applyGameDocumentOperations(
      relativelyOverriddenSource,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-global-speed",
            speedMultiplier: 1.2,
          },
          { type: "change-arcade-difficulty", direction: "harder" },
        ],
      },
    );
    expect(relativelyOverridden).toEqual(
      expect.objectContaining({
        ok: true,
        authoritativeSummary: true,
        summary: expect.arrayContaining([
          expect.stringContaining("limited to the safe maximum"),
        ]),
      }),
    );

    const noOpDifficultySource = structuredClone(relativelyOverriddenSource);
    const noOpDifficultyArcade = noOpDifficultySource.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (noOpDifficultyArcade?.id !== "arcade-loop") {
      throw new Error("Expected configured arcade system.");
    }
    noOpDifficultyArcade.difficulty = {
      preset: "very-hard",
      speedMultiplier: 1.5,
      spawnRateMultiplier: 1.5,
    };
    for (const difficultyOperation of [
      { type: "change-arcade-difficulty", direction: "harder" },
      { type: "set-arcade-difficulty", preset: "very-hard" },
    ] as const) {
      const noOpDifficulty = applyGameDocumentOperations(noOpDifficultySource, {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-global-speed",
            speedMultiplier: 1.2,
          },
          difficultyOperation,
        ],
      });
      expect(noOpDifficulty).toEqual(expect.objectContaining({ ok: true }));
      if (!noOpDifficulty.ok) {
        throw new Error(
          noOpDifficulty.issues.map((issue) => issue.message).join("\n"),
        );
      }
      expect(noOpDifficulty.authoritativeSummary).toBeUndefined();
      expect(noOpDifficulty.summary?.join(" ")).not.toContain(
        "limited to the safe maximum",
      );
    }

    const roundTripDifficulty = applyGameDocumentOperations(
      noOpDifficultySource,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-global-speed",
            speedMultiplier: 1.2,
          },
          { type: "change-arcade-difficulty", direction: "easier" },
          { type: "change-arcade-difficulty", direction: "harder" },
        ],
      },
    );
    expect(roundTripDifficulty).toEqual(expect.objectContaining({ ok: true }));
    if (!roundTripDifficulty.ok) {
      throw new Error(
        roundTripDifficulty.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(roundTripDifficulty.authoritativeSummary).toBeUndefined();
    expect(roundTripDifficulty.summary?.join(" ")).not.toContain(
      "limited to the safe maximum",
    );

    const standaloneDifficultySource = structuredClone(noOpDifficultySource);
    const standaloneDifficultyArcade = standaloneDifficultySource.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (standaloneDifficultyArcade?.id !== "arcade-loop") {
      throw new Error("Expected configured arcade system.");
    }
    standaloneDifficultyArcade.difficulty = {
      preset: "very-easy",
      speedMultiplier: 0.7,
      spawnRateMultiplier: 0.65,
    };
    const standaloneDifficulty = applyGameDocumentOperations(
      standaloneDifficultySource,
      {
        schemaVersion: 1,
        operations: [{ type: "set-arcade-difficulty", preset: "very-hard" }],
      },
    );
    expect(standaloneDifficulty).toEqual(
      expect.objectContaining({
        ok: true,
        authoritativeSummary: true,
        summary: expect.arrayContaining([
          expect.stringContaining("limited to the safe maximum"),
        ]),
      }),
    );
  });

  it("reports both minimum and maximum speed clamps from one global edit", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const source = structuredClone(outcome.document);
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    arcadeSystem.difficulty = {
      preset: "very-hard",
      speedMultiplier: 1.5,
      spawnRateMultiplier: 1.5,
    };
    arcadeSystem.hazards.types[0].baseSpeed = 500;
    arcadeSystem.hazards.types[0].speedVariation = 0.25;
    arcadeSystem.hazards.types.push({
      ...structuredClone(arcadeSystem.hazards.types[0]),
      id: "slow-hazard-type",
      label: "Slow Hazards",
      baseSpeed: 30,
    });
    arcadeSystem.hazards.pool[1].hazardTypeId = "slow-hazard-type";

    const result = applyGameDocumentOperation(source, {
      type: "set-arcade-hazard-global-speed",
      speedMultiplier: 0.8,
    });

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        authoritativeSummary: true,
        summary: [expect.stringContaining("limited to the safe maximum")],
      }),
    );
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.summary?.join(" ")).toContain("limited to the safe minimum");
  });

  it("keeps global scope distinct from a hazard type whose id is global", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const source = structuredClone(outcome.document);
    const arcadeSystem = source.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const originalTypeId = arcadeSystem.hazards.types[0].id;
    arcadeSystem.hazards.types[0] = {
      ...arcadeSystem.hazards.types[0],
      id: "global",
      baseSpeed: 30,
      speedVariation: 0,
    };
    for (const member of arcadeSystem.hazards.pool) {
      if (member.hazardTypeId === originalTypeId) {
        member.hazardTypeId = "global";
      }
    }
    arcadeSystem.hazards.types.push({
      ...structuredClone(arcadeSystem.hazards.types[0]),
      id: "fast-hazard-type",
      label: "Fast Hazards",
      baseSpeed: 500,
    });
    arcadeSystem.hazards.pool[1].hazardTypeId = "fast-hazard-type";

    const result = applyGameDocumentOperations(source, {
      schemaVersion: 1,
      operations: [
        {
          type: "set-arcade-hazard-type-speed",
          hazardTypeId: "global",
          speedMultiplier: 0.8,
        },
        {
          type: "set-arcade-hazard-global-speed",
          speedMultiplier: 2,
        },
      ],
    });

    expect(result).toEqual(expect.objectContaining({ ok: true }));
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.summary?.join(" ")).toContain("limited to the safe maximum");
    expect(result.summary?.join(" ")).toContain("limited to the safe minimum");
  });

  it("rejects named hazard speed edits on non-arcade documents without throwing", () => {
    for (const operation of [
      {
        type: "set-arcade-hazard-type-speed",
        hazardTypeId: "missing-hazard-type",
        speedMultiplier: 1.2,
      },
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: "missing-hazard-type",
        direction: "increase",
      },
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: "missing-hazard-type",
        motionProfiles: ["straight"],
      },
    ] satisfies GameDocumentOperation[]) {
      const result = applyGameDocumentOperation(
        createDefaultGameDocument(),
        operation,
      );
      expect(result).toEqual(
        expect.objectContaining({
          ok: false,
          issues: expect.arrayContaining([
            expect.objectContaining({
              message: "Operation requires an enabled arcade loop system.",
            }),
          ]),
        }),
      );
    }
  });

  it("adds arcade checkpoints and enables checkpoint retry support", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = applyGameDocumentOperation(outcome.document, {
      type: "add-arcade-checkpoint",
      sceneId: "arcade-field",
      checkpointId: "arcade-checkpoint-01",
      spawnId: "arcade-checkpoint-spawn-01",
      position: { x: 300, y: 320 },
      size: { width: 40, height: 40 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          checkpoints: { enabled: true },
        }),
      ]),
    );
    expect(result.document.scenes[0].spawns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-checkpoint-spawn-01",
          position: { x: 300, y: 320 },
        }),
      ]),
    );
    expect(result.document.scenes[0].entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-checkpoint-01",
          components: expect.objectContaining({
            checkpoint: {
              checkpointId: "arcade-checkpoint-01",
              spawnId: "arcade-checkpoint-spawn-01",
            },
          }),
        }),
      ]),
    );
    expect(result.summary).toEqual([
      "Added arcade checkpoint arcade-checkpoint-01.",
    ]);
  });

  it("sets bounded dialogue lines on an existing guide", () => {
    const source = createDefaultGameDocument();
    const result = applyGameDocumentOperation(source, {
      type: "set-dialogue-lines",
      sceneId: "forest-crossing",
      entityId: "guide-npc",
      lines: ["Look for the Silver Key.", "Bring it back to the gate."],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      result.document.scenes[0].entities.find(
        (entity) => entity.id === "guide-npc",
      )?.components.dialogue?.lines,
    ).toEqual(["Look for the Silver Key.", "Bring it back to the gate."]);
    expect(
      source.scenes[0].entities.find((entity) => entity.id === "guide-npc")
        ?.components.dialogue?.lines,
    ).toEqual(["Follow the path, cross the bridge, and find the exit."]);
    expect(result.summary).toEqual(["Set dialogue lines for guide-npc."]);
  });

  it("rejects unsafe dialogue support text without mutating the source", () => {
    const source = createDefaultGameDocument();
    const result = applyGameDocumentOperation(source, {
      type: "set-dialogue-lines",
      sceneId: "forest-crossing",
      entityId: "guide-npc",
      lines: ["Visit https://example.com for the key."],
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected unsafe support text to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "unsafe_support_text",
          path: "lines[0]",
        }),
      ]),
    );
    expect(
      source.scenes[0].entities.find((entity) => entity.id === "guide-npc")
        ?.components.dialogue?.lines,
    ).toEqual(["Follow the path, cross the bridge, and find the exit."]);
  });

  it("rejects duplicate arcade checkpoint ids with checkpoint feedback", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = applyGameDocumentOperation(outcome.document, {
      type: "add-arcade-checkpoint",
      sceneId: "arcade-field",
      checkpointId: "player",
      spawnId: "arcade-checkpoint-spawn-01",
      position: { x: 300, y: 320 },
      size: { width: 40, height: 40 },
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected duplicate checkpoint ids to be invalid.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "checkpointId",
          code: "duplicate_id",
          message: "Operation checkpointId must be unique.",
        }),
      ]),
    );
  });

  it("applies operations after normalizing older documents with missing new fields", () => {
    const source = createDefaultGameDocument();
    const legacyDocument = {
      ...source,
      inventory: undefined,
      scenes: source.scenes.map((scene) => ({
        ...scene,
        entities: scene.entities.filter(
          (entity) => entity.id !== "treasure-chest-01",
        ),
        spawns: undefined,
        exits: undefined,
      })),
    };

    const result = applyGameDocumentOperation(
      legacyDocument as unknown as Parameters<
        typeof applyGameDocumentOperation
      >[0],
      {
        type: "add-inventory-item",
        itemId: "legacy-gem",
        name: "Legacy Gem",
        assetId: "hero-sprite",
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(legacyDocument.inventory).toBeUndefined();
    expect(result.document.inventory.items).toContainEqual(
      expect.objectContaining({ id: "legacy-gem" }),
    );
    expect(result.document.scenes[0].spawns).toEqual([
      expect.objectContaining({ id: "player-start" }),
    ]);
  });

  it("adds and connects a scene from a template", () => {
    const source = createDefaultGameDocument();

    const result = applyGameDocumentOperations(source, {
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

    const addedScene = result.document.scenes.find(
      (scene) => scene.id === "night-forest",
    );
    const startScene = result.document.scenes.find(
      (scene) => scene.id === "forest-crossing",
    );

    expect(addedScene).toMatchObject({
      name: "Night Forest",
      themeId: "night-forest",
      world: expect.objectContaining({
        backgroundColor: "#26335f",
      }),
      spawns: [expect.objectContaining({ id: "player-start" })],
    });
    expect(addedScene?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "night-forest-player",
          kind: "player",
        }),
      ]),
    );
    expect(
      startScene?.exits.find((exit) => exit.id === "northeast-exit"),
    ).toMatchObject({
      targetSceneId: "night-forest",
      targetSpawnId: "player-start",
    });
    expect(
      startScene?.entities.find((entity) => entity.id === "northeast-exit")
        ?.components.goal,
    ).toMatchObject({
      targetSceneId: "night-forest",
      targetSpawnId: "player-start",
    });
  });

  it("sets scene theme, player jump height, and scene-scoped entity position", () => {
    const result = applyGameDocumentOperations(createDefaultGameDocument(), {
      schemaVersion: 1,
      operations: [
        {
          type: "set-scene-theme",
          sceneId: "forest-crossing",
          themeId: "night-forest",
        },
        {
          type: "set-player-jump-height",
          jumpVisualHeight: 96,
        },
        {
          type: "move-entity",
          sceneId: "forest-crossing",
          entityId: "signpost-01",
          position: { x: 840, y: 640 },
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const scene = result.document.scenes[0];
    const player = scene.entities.find((entity) => entity.id === "player");
    const signpost = scene.entities.find(
      (entity) => entity.id === "signpost-01",
    );

    expect(scene.themeId).toBe("night-forest");
    expect(player?.components.playerControl?.jumpVisualHeight).toBe(96);
    expect(signpost?.components.transform?.position).toEqual({
      x: 840,
      y: 640,
    });
  });

  it("keeps generated scene player copies in sync with player edits", () => {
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
          type: "set-player-move-speed",
          entityId: "player",
          speed: 320,
        },
        {
          type: "set-player-jump-height",
          entityId: "player",
          jumpVisualHeight: 128,
        },
        {
          type: "renameEntity",
          entityId: "player",
          name: "Captain Nova",
        },
        {
          type: "changeEntityColor",
          entityId: "player",
          color: "#f97316",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const players = result.document.scenes.flatMap((scene) =>
      scene.entities.filter((entity) => entity.kind === "player"),
    );

    expect(players).toHaveLength(2);
    expect(
      players.every(
        (player) =>
          player.name === "Captain Nova" &&
          player.components.playerControl?.speed === 320 &&
          player.components.playerControl?.jumpVisualHeight === 128,
      ),
    ).toBe(true);
    expect(
      players.every(
        (player) =>
          player.components.visual?.mode === "asset" &&
          player.components.visual.tint === "#f97316",
      ),
    ).toBe(true);
  });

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

  it("keeps explicit collider geometry aligned when a shared visual changes size", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "bubble-submarine-01",
        },
        {
          type: "changeEntityAsset",
          entityId: "player",
          assetId: "bubble-submarine-01",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const player = result.document.scenes[0].entities.find(
      (entity) => entity.id === "player",
    );
    expect(player?.components.transform?.size).toEqual({
      width: 72,
      height: 48,
    });
    expect(player?.components.collider).toMatchObject({
      shape: "rectangle",
      size: { width: 72, height: 48 },
    });
  });

  it("keeps an explicit circle collider aligned when a shared visual changes size", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Cloud Dodger",
      prompt:
        "make a game where a mini submarine dodges lightning seeds and collects cloud pearls",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "bakery-parade-mixing-bowl-catcher-01",
        },
        {
          type: "changeEntityAsset",
          entityId: "player",
          assetId: "bakery-parade-mixing-bowl-catcher-01",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const player = result.document.scenes[0].entities.find(
      (entity) => entity.id === "player",
    );
    expect(player?.components.transform?.size).toEqual({
      width: 72,
      height: 52,
    });
    expect(player?.components.collider).toMatchObject({
      shape: "circle",
      radius: 26,
    });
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
