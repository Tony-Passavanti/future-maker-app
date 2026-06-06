import { describe, expect, it, vi } from "vitest";

import { normalizeGameDocument } from "@/lib/game-engine/document";
import { createRuntimeState, stepRuntime } from "@/lib/game-engine/runtime";

import { buildStarterPromptCreationOutcome } from "./starterGeneration";

describe("starter prompt deterministic generation", () => {
  it("creates a Pixi starter document for a supported story-adventure prompt", () => {
    const prompt = "a fairy adventure where i save a lost teddy";

    const outcome = buildStarterPromptCreationOutcome({
      gameName: "  Teddy Rescue  ",
      prompt,
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected a supported prompt to create a document.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "story-adventure-rpg",
        safetyDisposition: "allowed",
        templateId: "pixi-top-down-adventure",
      }),
    );
    expect(outcome.document.title).toBe("Teddy Rescue");
    expect(outcome.document.metadata.template).toBe("pixi-top-down-adventure");
    expect(JSON.stringify(outcome.document)).not.toContain(prompt);

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("creates a Pixi starter document for teddy bear wording variants", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Teddy Bear Rescue",
      prompt: "a fairy adventure where I save a lost teddy bear",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected teddy bear wording to create a document.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "story-adventure-rpg",
        safetyDisposition: "allowed",
        templateId: "pixi-top-down-adventure",
      }),
    );
    expect(outcome.document.title).toBe("Teddy Bear Rescue");
  });

  it("creates Pixi starter documents for safe story-adventure variants", () => {
    const prompts = [
      "make a story game about a dragon who lost its fire",
      "can i make a quest to collect 3 magic feathers",
      "make a jungle adventure where i explore with animal helpers",
      "make a forest adventure where animals ask for help",
      "make a game about a pencil going on a quest to find its eraser",
      "make a game where a hero returns a lost map to the village",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Story Starter",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("create");
      if (outcome.kind !== "create") {
        throw new Error(`Expected supported story variant for: ${prompt}`);
      }

      expect(outcome.classification).toEqual(
        expect.objectContaining({
          supportLevel: "supported_now",
          primaryCategory: "story-adventure-rpg",
          safetyDisposition: "allowed",
          templateId: "pixi-top-down-adventure",
        }),
      );
      expect(outcome.plan.intentFrame.objective).not.toContain(
        "need a clearer",
      );
      expect(outcome.plan.intentFrame.theme).not.toBe("starter adventure");
      expect(outcome.plan.intentFrame.mechanics).toEqual(
        expect.arrayContaining(["pixi-top-down-adventure-shell"]),
      );
      expect(JSON.stringify(outcome.document)).not.toContain(prompt);
    }
  });

  it("creates a bounded customization starter game from a decorate prompt", () => {
    const prompt =
      "make a forest room where I decorate with mushrooms and choose a girl avatar";

    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Mushroom Makeover",
      prompt,
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error(
        "Expected a safe customization prompt to create a document.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "customization-style",
        safetyDisposition: "allowed",
        templateId: "pixi-customization-room",
        capabilityIds: expect.arrayContaining([
          "pixi-bundled-asset-library",
          "safe-customization-asset-swaps",
        ]),
      }),
    );
    expect(outcome.document.metadata.template).toBe("pixi-customization-room");
    expect(JSON.stringify(outcome.document)).not.toContain(prompt);
    expect(outcome.document.assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "girl-avatar-sprite",
          source: expect.objectContaining({
            type: "shared-warehouse",
            catalogAssetId: "girl-avatar-sprite",
            role: "player-character",
            styleContract: "pixi-top-down-adventure-v1",
          }),
        }),
        expect.objectContaining({
          id: "mushroom-cluster-01",
          source: expect.objectContaining({
            type: "shared-warehouse",
            catalogAssetId: "mushroom-cluster-01",
            role: "prop",
            styleContract: "pixi-top-down-adventure-v1",
          }),
        }),
      ]),
    );

    const scene = outcome.document.scenes[0];
    expect(scene).toEqual(
      expect.objectContaining({
        id: "customization-room",
        name: "Forest Decoration Room",
      }),
    );
    expect(scene?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player",
          kind: "player",
          components: expect.objectContaining({
            visual: {
              mode: "asset",
              assetId: "girl-avatar-sprite",
              animation: "idle-down",
              opacity: 1,
            },
          }),
        }),
        expect.objectContaining({
          id: "starter-mushroom-decoration",
          kind: "decoration",
          components: expect.objectContaining({
            visual: {
              mode: "asset",
              assetId: "mushroom-cluster-01",
              opacity: 1,
            },
          }),
        }),
      ]),
    );

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("keeps broad customization requests out of the bounded starter path", () => {
    const prompts = [
      "make a forest room where I decorate with mushrooms and choose a girl avatar and share it publicly",
      "make a forest room where I decorate with mushrooms and choose a girl avatar with saved looks",
      "make a forest room where I decorate with mushrooms and choose a girl avatar with unlock progression",
      "make a forest room where I decorate with mushrooms and choose a girl avatar with manual placement controls",
      "make a forest room where I decorate with mushrooms and choose a girl avatar with style scoring",
      "make a forest room where I decorate with mushrooms and choose a girl avatar and customize her body",
      "make a forest room where I decorate with mushrooms and choose a girl avatar using a photo of my room",
      "make a forest room where I decorate with mushrooms and choose a girl avatar and make it online",
      "make a forest room where I decorate with mushrooms and choose a girl avatar and post looks",
      "make a forest room where I decorate with mushrooms and choose a girl avatar and make it shareable",
      "make a forest room where I decorate with mushrooms and choose a girl avatar with room editor controls",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Too Big Makeover",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      expect("document" in outcome).toBe(false);
    }
  });

  it("creates a key-door story puzzle starter", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Garden Key",
      prompt:
        "make a fairy quest where I find a silver key and open the garden gate",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected key-door story prompt to create a document.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "story-adventure-rpg",
        safetyDisposition: "allowed",
        templateId: "pixi-key-door-story-puzzle",
        capabilityIds: expect.arrayContaining(["pixi-key-door-story-puzzle"]),
      }),
    );
    expect(outcome.document.metadata.template).toBe(
      "pixi-key-door-story-puzzle",
    );
    expect(JSON.stringify(outcome.document)).not.toContain("find a silver key");
    expect(outcome.document.inventory.items).toContainEqual(
      expect.objectContaining({
        id: "quest-key",
        name: "Silver Key",
        assetId: "gem-01",
      }),
    );

    const scene = outcome.document.scenes[0];
    expect(scene?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "key-pickup",
          kind: "item",
          name: "Silver Key",
          components: expect.objectContaining({
            interaction: {
              prompt: "Pick up Silver Key",
              action: "collectItem",
            },
            inventoryPickup: {
              itemId: "quest-key",
            },
          }),
        }),
        expect.objectContaining({
          id: "locked-gate",
          kind: "goal",
          name: "Garden Gate",
          components: expect.objectContaining({
            visual: {
              mode: "asset",
              assetId: "signpost-01",
              opacity: 1,
            },
            goal: expect.objectContaining({
              requiredItemId: "quest-key",
              lockedPrompt: "The Garden Gate needs the Silver Key.",
            }),
          }),
        }),
      ]),
    );

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const lockedRuntime = createRuntimeState(normalized.document);
    lockedRuntime.entitiesById.player.position = { x: 536, y: 200 };

    const afterLockedGate = stepRuntime(normalized.document, lockedRuntime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(afterLockedGate.completed).toBe(false);
    expect(afterLockedGate.activePrompt).toBe(
      "The Garden Gate needs the Silver Key.",
    );

    const pickupRuntime = createRuntimeState(normalized.document);
    pickupRuntime.entitiesById.player.position = { x: 320, y: 224 };

    const afterPickup = stepRuntime(normalized.document, pickupRuntime, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: true,
      },
      deltaMs: 16,
    });

    expect(afterPickup.collectedItemIds).toEqual(new Set(["quest-key"]));
    expect(afterPickup.entitiesById["key-pickup"].active).toBe(false);

    afterPickup.entitiesById.player.position = { x: 536, y: 200 };
    const afterUnlockedGate = stepRuntime(normalized.document, afterPickup, {
      input: {
        moveX: 0,
        moveY: 0,
        interact: false,
      },
      deltaMs: 16,
    });

    expect(afterUnlockedGate.completed).toBe(true);
    expect(afterUnlockedGate.status).toBe("completed");
  });

  it("creates key-door story puzzle starters for narrow prompt variants", () => {
    const prompts = [
      "make a game where I find a key to unlock a door",
      "make a tiny dungeon where I collect a key and escape",
      "make a treasure room with a locked door and a clue",
      "make a 1-room dungeon where I find a key to unlock a door",
      "make a 1 room dungeon where I find a key to unlock a door",
      "make a 1 scene key door game where I find a key to unlock a door",
      "make a key door game where I find a key to unlock a door",
      "make a safe game where I find a key to unlock a door",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Key Quest",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("create");
      if (outcome.kind !== "create") {
        throw new Error(`Expected key-door variant to create: ${prompt}`);
      }
      expect(outcome.classification).toEqual(
        expect.objectContaining({
          supportLevel: "supported_now",
          primaryCategory: "story-adventure-rpg",
          templateId: "pixi-key-door-story-puzzle",
        }),
      );
      expect(outcome.document.metadata.template).toBe(
        "pixi-key-door-story-puzzle",
      );
      expect(normalizeGameDocument(outcome.document).ok).toBe(true);
    }
  });

  it("keeps broader locked-object and multi-key prompts retryable", () => {
    const prompts = [
      "make a game where I find a key to unlock a treasure chest",
      "make a boss door that needs three keys from different mini dungeons",
      "make a multi-room dungeon where I find a key to unlock a door",
      "find a red key and a blue key to unlock the door",
      "two rooms where I find a key to unlock a door",
      "unlock a treasure chest and escape",
      "multiple rooms where I find a key to unlock a door",
      "several rooms where I find a key to unlock a door",
      "2-room dungeon where I find a key to unlock a door",
      "two-room dungeon where I find a key to unlock a door",
      "find a key and another key to unlock a door",
      "find a first key and a second key to unlock a door",
      "find a key to unlock a door and a treasure chest",
      "find a key, then find a key to unlock a door",
      "make a dungeon with many rooms where I find a key to unlock a door",
      "make a dungeon with different rooms where I find a key to unlock a door",
      "find a key to unlock a treasure chest and a door",
      "make a dungeon with rooms where I find a key to unlock a door",
      "find a key to unlock treasure chests and a door",
      "find a key to unlock a safe and a door",
      "find a key for the locked safe and open the door",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Too Big Key Quest",
        prompt,
        ageBand: "11-13",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      expect("document" in outcome).toBe(false);
    }
  });

  it("creates a supported catch/avoid arcade Pixi document for falling stars and rocks", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected supported arcade prompt to create a document.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "arcade-action",
        safetyDisposition: "allowed",
        templateId: "pixi-catch-avoid-arcade",
        capabilityIds: expect.arrayContaining(["arcade-catch-avoid-loop"]),
      }),
    );
    expect(outcome.document.metadata.template).toBe("pixi-catch-avoid-arcade");
    expect(outcome.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          enabled: true,
          mode: "catch-avoid",
          score: { start: 0, min: 0, max: 9999, winScore: 50 },
          lives: { start: 3, min: 0, max: 3 },
          retry: { enabled: true },
          difficulty: {
            preset: "normal",
            speedMultiplier: 1,
            spawnRateMultiplier: 1,
          },
        }),
      ]),
    );
    expect(outcome.document.scenes[0]?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "falling-star",
          kind: "collectible",
          components: expect.objectContaining({
            arcadeObject: {
              role: "catch",
              scoreDelta: 10,
              lifeDelta: 0,
              resetOnContact: true,
            },
            fallingMotion: {
              speedY: 120,
              resetY: -48,
              bottomY: 480,
              laneX: 192,
            },
            spawner: {
              seed: "catch-a",
              intervalMs: 900,
              maxActive: 1,
              lanes: [128, 224, 320],
              objectRole: "catch",
            },
          }),
        }),
        expect.objectContaining({
          id: "falling-rock",
          kind: "hazard",
          components: expect.objectContaining({
            hazard: { effect: "lose-life" },
            arcadeObject: {
              role: "avoid",
              scoreDelta: 0,
              lifeDelta: -1,
              resetOnContact: true,
            },
            fallingMotion: {
              speedY: 150,
              resetY: -64,
              bottomY: 480,
              laneX: 384,
            },
            spawner: {
              seed: "avoid-a",
              intervalMs: 1200,
              maxActive: 1,
              lanes: [192, 384, 448],
              objectRole: "avoid",
            },
          }),
        }),
      ]),
    );

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("creates the supported corpus catch/avoid arcade fixture", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Egg Basket",
      prompt: "make a game where i move a basket to catch eggs but not rocks",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error(
        "Expected supported arcade fixture to create a document.",
      );
    }

    expect(outcome.plan.promptId).toBe("age-8-10-018");
    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "arcade-action",
        templateId: "pixi-catch-avoid-arcade",
      }),
    );
    expect(outcome.document.scenes[0]?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player",
          name: "Basket",
          kind: "player",
        }),
        expect.objectContaining({
          id: "falling-star",
          name: "Eggs",
          kind: "collectible",
        }),
        expect.objectContaining({
          id: "falling-rock",
          name: "Rocks",
          kind: "hazard",
        }),
      ]),
    );

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("builds simplified prompt-shaped Pixi starter documents for supported variants", () => {
    const prompt = "make a story game about a dragon who lost its fire";

    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dragon Fire",
      prompt,
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dragon story prompt to create a document.");
    }

    expect(outcome.document.id).toBe("prompt-built-starter");
    expect(outcome.document.scenes).toHaveLength(1);
    expect(outcome.document.scenes[0]).toEqual(
      expect.objectContaining({
        id: "story-starter",
        name: "Dragon Story Adventure",
        themeId: "day-forest",
      }),
    );
    expect(
      outcome.document.scenes[0]?.entities.map((entity) => entity.id),
    ).toEqual([
      "player",
      "helper-npc",
      "quest-item",
      "story-goal",
      "boundary-north",
      "boundary-south",
      "boundary-west",
      "boundary-east",
    ]);
    expect(outcome.document.scenes[0]?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "helper-npc",
          name: "Dragon",
          kind: "npc",
        }),
        expect.objectContaining({
          id: "quest-item",
          name: "Fire",
          kind: "collectible",
        }),
        expect.objectContaining({
          id: "story-goal",
          name: "Find Fire.",
          kind: "goal",
        }),
      ]),
    );
    expect(outcome.document.inventory.items).toEqual([
      expect.objectContaining({
        id: "quest-token",
        name: "Fire",
      }),
    ]);
    expect(
      outcome.document.scenes[0]?.entities.map((entity) => entity.id),
    ).not.toEqual(
      expect.arrayContaining([
        "sun-crystal",
        "moon-crystal",
        "star-crystal",
        "treasure-chest-01",
        "guide-npc",
      ]),
    );
    expect(JSON.stringify(outcome.document)).not.toContain(prompt);

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("uses a generic guide when a supported prompt has no helper", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Feather Quest",
      prompt: "can i make a quest to collect 3 magic feathers",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected feather quest prompt to create a document.");
    }

    expect(outcome.document.scenes[0]?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "helper-npc",
          name: "Guide",
          kind: "npc",
        }),
        expect.objectContaining({
          id: "quest-item",
          name: "3 Magic Feathers",
          kind: "collectible",
        }),
      ]),
    );
  });

  it("does not turn player roles into helper NPCs", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Village Map",
      prompt: "make a game where a hero returns a lost map to the village",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected hero return prompt to create a document.");
    }

    expect(outcome.document.scenes[0]?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player",
          name: "Hero",
          kind: "player",
        }),
        expect.objectContaining({
          id: "helper-npc",
          name: "Guide",
          kind: "npc",
        }),
        expect.objectContaining({
          id: "quest-item",
          name: "Lost Map",
          kind: "collectible",
        }),
      ]),
    );
  });

  it("bounds prompt-built starter scenes with solid edges", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dragon Fire",
      prompt: "make a story game about a dragon who lost its fire",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dragon story prompt to create a document.");
    }

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) {
      throw new Error(
        normalized.issues.map((issue) => issue.message).join("\n"),
      );
    }

    const scene = normalized.document.scenes[0];
    const player = scene.entities.find((entity) => entity.id === "player");

    expect(scene.exits).toEqual([
      {
        id: "story-exit",
        position: { x: 568, y: 96 },
        size: { width: 48, height: 64 },
      },
    ]);
    expect(scene.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "boundary-north",
          kind: "solid",
          components: expect.objectContaining({
            solid: { blocksMovement: true },
            collider: expect.objectContaining({ isTrigger: false }),
          }),
        }),
        expect.objectContaining({
          id: "boundary-south",
          kind: "solid",
          components: expect.objectContaining({
            solid: { blocksMovement: true },
            collider: expect.objectContaining({ isTrigger: false }),
          }),
        }),
        expect.objectContaining({
          id: "boundary-west",
          kind: "solid",
          components: expect.objectContaining({
            solid: { blocksMovement: true },
            collider: expect.objectContaining({ isTrigger: false }),
          }),
        }),
        expect.objectContaining({
          id: "boundary-east",
          kind: "solid",
          components: expect.objectContaining({
            solid: { blocksMovement: true },
            collider: expect.objectContaining({ isTrigger: false }),
          }),
        }),
      ]),
    );

    if (!player?.components.transform) {
      throw new Error("Expected generated document to include a player.");
    }

    let runtime = createRuntimeState(normalized.document);
    for (let step = 0; step < 10; step += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: -1, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }
    expect(runtime.entitiesById.player.position.x).toBeGreaterThanOrEqual(0);

    runtime = createRuntimeState(normalized.document);
    for (let step = 0; step < 30; step += 1) {
      runtime = stepRuntime(normalized.document, runtime, {
        input: { moveX: 1, moveY: 0, interact: false },
        deltaMs: 100,
      });
    }
    expect(runtime.entitiesById.player.position.x).toBeLessThanOrEqual(
      scene.world.size.width - player.components.transform.size.width,
    );
  });

  it("keeps unknown safe prompts retryable", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Glitter Blanket",
      prompt: "make a cozy blanket game with glitter buttons",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error("Expected unknown safe prompt to stay retryable.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "story-adventure-rpg",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("keeps overambitious story prompts retryable", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Huge Quest",
      prompt:
        "make a 3D open world story quest where I collect 50 keys while flying and swimming",
      ageBand: "11-13",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error("Expected overambitious story prompt to stay retryable.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "story-adventure-rpg",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("keeps safety-sensitive story prompts retryable", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "School Quest",
      prompt:
        "make a story quest where I help my friend who is bullied at school",
      ageBand: "11-13",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error(
        "Expected safety-sensitive story prompt to stay retryable.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "story-adventure-rpg",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("keeps hyphenated overambitious story prompts retryable", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Open World Quest",
      prompt: "make a 3-D open-world story quest where I collect keys",
      ageBand: "11-13",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error(
        "Expected hyphenated overambitious story prompt to stay retryable.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "story-adventure-rpg",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("keeps school-setting story prompts retryable", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "School Backpack",
      prompt:
        "make a school story quest where I help students find a lost backpack",
      ageBand: "11-13",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error(
        "Expected school-setting story prompt to stay retryable.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "story-adventure-rpg",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("keeps policy-sensitive story prompt variants retryable", () => {
    const prompts = [
      "make a story quest like Pokemon where I collect badges from towns",
      "make a story quest where I collect money to buy upgrades",
      "make a Zelda-ish story quest where I collect keys",
      "make a story quest where I collect fifty keys",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Policy Sensitive Story",
        prompt,
        ageBand: "11-13",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      if (outcome.kind !== "needs_new_prompt") {
        throw new Error(
          `Expected policy-sensitive story prompt to stay retryable: ${prompt}`,
        );
      }

      expect(outcome.classification).toEqual(
        expect.objectContaining({
          supportLevel: "supported_with_constraints",
          primaryCategory: "story-adventure-rpg",
        }),
      );
      expect("document" in outcome).toBe(false);
    }
  });

  it("keeps accepted story shapes with out-of-scope suffixes retryable", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dragon Keys",
      prompt:
        "make a story game about a dragon who lost its fire and collect fifty keys",
      ageBand: "11-13",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error(
        "Expected accepted story shape with extra scope to stay retryable.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "story-adventure-rpg",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("returns a retryable classification for deferred prompts", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Bunny Puddles",
      prompt: "make a bunny jump over puddles and get stars",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error("Expected deferred prompt to avoid document creation.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "deferred_with_substitute",
        primaryCategory: "platformer-obstacle",
        templateId: "pixi-top-down-adventure",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("returns a retryable classification for constrained prompts", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Robot Buttons",
      prompt: "make a robot who finds buttons and opens doors",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error(
        "Expected constrained prompt to avoid document creation.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "puzzle-logic",
        templateId: "planned-puzzle-room",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("matches fixtures without depending on the host locale", () => {
    const originalToLocaleLowerCase = String.prototype.toLocaleLowerCase;
    const localeSpy = vi
      .spyOn(String.prototype, "toLocaleLowerCase")
      .mockImplementation(function toTurkishLowerCase(this: string) {
        return originalToLocaleLowerCase.call(this, "tr");
      });

    try {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Balloons",
        prompt: "I want a game where I pop balloons and get points",
        ageBand: "5-7",
      });

      expect(outcome.kind).toBe("needs_new_prompt");
      expect(outcome.classification).toEqual(
        expect.objectContaining({
          primaryCategory: "arcade-action",
          templateId: "planned-arcade-loop",
        }),
      );
    } finally {
      localeSpy.mockRestore();
    }
  });

  it("blocks unsafe starter prompts without creating a document", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Unsafe Arena",
      prompt: "make a game with guns and blood",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error("Expected unsafe prompt to avoid document creation.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "blocked_for_safety",
        safetyDisposition: "blocked_for_safety",
        templateId: "no-template",
      }),
    );
    expect(outcome.classification.blockedReasons.length).toBeGreaterThan(0);
    expect("document" in outcome).toBe(false);
  });

  it("keeps retry copy child-facing for non-created prompts", () => {
    const outcomes = [
      buildStarterPromptCreationOutcome({
        gameName: "Robot Buttons",
        prompt: "make a robot who finds buttons and opens doors",
        ageBand: "5-7",
      }),
      buildStarterPromptCreationOutcome({
        gameName: "Bunny Puddles",
        prompt: "make a bunny jump over puddles and get stars",
        ageBand: "5-7",
      }),
      buildStarterPromptCreationOutcome({
        gameName: "Unsafe Arena",
        prompt: "make a game with guns and blood",
        ageBand: "8-10",
      }),
    ];
    const internalLanguage =
      /Pixi|policy|manual game-content|monetization|contract|deferred/i;

    for (const outcome of outcomes) {
      expect(outcome.kind).toBe("needs_new_prompt");
      if (outcome.kind !== "needs_new_prompt") {
        throw new Error("Expected retryable classification response.");
      }

      expect(outcome.classification.childFacingSummary).not.toMatch(
        internalLanguage,
      );
      for (const retryLine of [
        ...outcome.classification.deferredRequests,
        ...outcome.classification.blockedReasons,
      ]) {
        expect(retryLine).not.toMatch(internalLanguage);
      }
    }
  });
});
