import { describe, expect, it, vi } from "vitest";

import { getEntityBounds } from "@/lib/game-engine/collision";
import { normalizeGameDocument } from "@/lib/game-engine/document";
import { createRuntimeState, stepRuntime } from "@/lib/game-engine/runtime";
import type { ArcadeHazardType, GameDocument } from "@/lib/game-engine/types";

import {
  allocateArcadeHazardPoolTypeIds,
  buildStarterDocumentFromPlan,
  buildStarterPromptCreationOutcome,
  isAiStarterPlannerFallbackEligible,
  isSemanticStarterInterpreterInputPolicySafeText,
  isStarterPlannerOutputPolicySafeText,
} from "./starterGeneration";
import type { StarterPromptPlan } from "./types";

describe("starter prompt deterministic generation", () => {
  it("allows repeated generic references to one key into semantic interpretation", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Find a key, then carry the key to one gate.",
      ),
    ).toBe(true);
  });

  it("keeps repeated generic key acquisitions out of semantic interpretation", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Find a key, then find a key to unlock one door.",
      ),
    ).toBe(false);
  });

  it("keeps repeated long described key acquisitions out of semantic interpretation", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Find a bright shiny red key, then find a bright shiny red key to unlock one door.",
      ),
    ).toBe(false);
  });

  it("keeps an explicit additional key out of semantic interpretation", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Use a key and another key to open one door.",
      ),
    ).toBe(false);
  });

  it("keeps a described additional key out of semantic interpretation", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Use a red key and another red key to open one door.",
      ),
    ).toBe(false);
  });

  it("keeps a later ordinal key out of semantic interpretation", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Use a bright red key and fourth bright red key to open one door.",
      ),
    ).toBe(false);
  });

  it("keeps long distinct key descriptions out of semantic interpretation", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Use a bright shiny red key and a dark shiny red key to open one gate.",
      ),
    ).toBe(false);
  });

  it("allows a definite generic reference to one described key", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Find a pearl key, then carry the key to one gate.",
      ),
    ).toBe(true);
  });

  it("allows repeated article-less references to one described key", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Find red key, then carry red key to one gate.",
      ),
    ).toBe(true);
  });

  it("allows article-less acquisition and use of one described key", () => {
    expect(
      isSemanticStarterInterpreterInputPolicySafeText(
        "Pick up red key, then use red key on one door.",
      ),
    ).toBe(true);
  });

  it("allocates every hazard type before filling remaining pool slots by weight", () => {
    const makeType = (id: string, spawnWeight: number): ArcadeHazardType => ({
      id,
      spawnWeight,
      label: "hazard",
      baseSpeed: 150,
      speedVariation: 0.15,
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
    });

    expect(
      allocateArcadeHazardPoolTypeIds(
        [makeType("snow", 1), makeType("wind", 1), makeType("ice", 1)],
        5,
      ),
    ).toEqual(["snow", "wind", "ice", "snow", "wind"]);
    expect(
      allocateArcadeHazardPoolTypeIds(
        [makeType("snow", 5), makeType("wind", 1)],
        5,
      ),
    ).toEqual(["snow", "wind", "snow", "snow", "snow"]);
  });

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
    const teddyEntityById = new Map(
      outcome.document.scenes[0]?.entities.map((entity) => [entity.id, entity]),
    );
    expect(outcome.document.inventory.items[0]?.assetId).toBe("gem-01");
    expect(teddyEntityById.get("quest-item")?.components.visual).toEqual(
      expect.objectContaining({ mode: "asset", assetId: "gem-01" }),
    );
    expect(
      teddyEntityById.get("story-goal")?.components.visual,
    ).toBeUndefined();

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

  it("uses the compatible coral-cove warehouse pack for a reef adventure", () => {
    const plan: StarterPromptPlan = {
      promptId: "coral-cove-adventure-plan",
      sourcePrompt: "make a reef adventure",
      ageBand: "8-10",
      supportLevel: "supported_now",
      safetyDisposition: "allowed",
      templateId: "pixi-top-down-adventure",
      intentFrame: {
        ageBand: "8-10",
        primaryCategory: "story-adventure-rpg",
        secondaryFacets: [],
        theme: "coral cove adventure",
        playerRole: "reef diver",
        environment: "reef lagoon",
        mechanics: ["pixi-top-down-adventure-shell"],
        objective: "Return the pearl shell to the tide door.",
        requestedAssets: ["marine guide", "pearl shell", "tide door"],
        socialOrPersistenceRequests: [],
        safetyNotes: [],
        constraints: ["Keep the bounded single-scene adventure gameplay."],
        contradictions: [],
      },
      capabilityIds: [
        "pixi-basic-collection",
        "pixi-basic-movement",
        "pixi-bundled-asset-library",
        "pixi-top-down-adventure-shell",
      ],
      childFacingSummary:
        "A reef diver returns a pearl shell with help from a marine guide.",
      deferredRequests: [],
      blockedReasons: [],
    };

    const document = buildStarterDocumentFromPlan({
      gameName: "Coral Cove Rescue",
      plan,
    });

    expect(document).not.toBeNull();
    const sharedSources = document?.assets
      .filter((asset) => asset.source?.type === "shared-warehouse")
      .map((asset) => asset.source);
    expect(sharedSources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          catalogAssetId: "coral-cove-diver-01",
          packId: "coral-cove-adventure-pack",
          role: "player-character",
        }),
        expect.objectContaining({
          catalogAssetId: "coral-cove-guide-01",
          packId: "coral-cove-adventure-pack",
          role: "npc",
        }),
        expect.objectContaining({
          catalogAssetId: "pearl-shell-01",
          packId: "coral-cove-adventure-pack",
          role: "collectible",
        }),
        expect.objectContaining({
          catalogAssetId: "tide-door-01",
          packId: "coral-cove-adventure-pack",
          role: "prop",
        }),
      ]),
    );
    const entityById = new Map(
      document?.scenes[0]?.entities.map((entity) => [entity.id, entity]),
    );
    expect(entityById.get("player")?.components.visual).toEqual({
      mode: "asset",
      assetId: "coral-cove-diver-01",
      animation: "idle-down",
      opacity: 1,
    });
    expect(entityById.get("helper-npc")?.components.visual).toEqual({
      mode: "asset",
      assetId: "coral-cove-guide-01",
      opacity: 1,
    });
    expect(entityById.get("quest-item")?.components.visual).toEqual({
      mode: "asset",
      assetId: "pearl-shell-01",
      opacity: 1,
    });
    expect(entityById.get("story-goal")?.components.visual).toEqual({
      mode: "asset",
      assetId: "tide-door-01",
      opacity: 1,
    });
    expect(document?.inventory.items[0]?.assetId).toBe("pearl-shell-01");
    expect(document?.systems.map((system) => system.id)).toEqual([
      "top-down-movement",
      "collection",
      "interaction",
      "goal",
    ]);
    expect(document?.scenes[0]?.entities.map((entity) => entity.id)).toEqual([
      "player",
      "helper-npc",
      "quest-item",
      "story-goal",
      "boundary-north",
      "boundary-south",
      "boundary-west",
      "boundary-east",
    ]);
    const runtime = createRuntimeState(document!);
    const originalCollisionBounds = new Map([
      ["player", { left: 96, top: 224, right: 138, bottom: 266 }],
      ["helper-npc", { left: 248, top: 200, right: 292, bottom: 244 }],
      ["quest-item", { left: 384, top: 224, right: 412, bottom: 252 }],
      ["story-goal", { left: 536, top: 200, right: 600, bottom: 264 }],
    ]);
    for (const [entityId, expectedBounds] of originalCollisionBounds) {
      const entity = entityById.get(entityId)!;
      const bounds = getEntityBounds(runtime.entitiesById[entityId], entity);
      expect(bounds, entityId).toEqual(expectedBounds);
    }
    expect(normalizeGameDocument(document!).ok).toBe(true);
  });

  it("keeps adventure supporting art in one pack for mixed explicit requests", () => {
    const baseline = buildStarterPromptCreationOutcome({
      gameName: "Mixed Garden Reef",
      prompt: "a fairy adventure where i save a lost teddy",
      ageBand: "8-10",
    });
    expect(baseline.kind).toBe("create");
    if (baseline.kind !== "create") {
      throw new Error("Expected a valid adventure plan fixture.");
    }
    const plan: StarterPromptPlan = {
      ...baseline.plan,
      promptId: "mixed-adventure-art-plan",
      intentFrame: {
        ...baseline.plan.intentFrame,
        theme: "reef garden",
        environment: "moonlit reef garden",
        playerRole: "reef diver",
        requestedAssets: ["marine guide", "star seed", "moon gate"],
      },
    };

    const document = buildStarterDocumentFromPlan({
      gameName: "Mixed Garden Reef",
      plan,
    });

    expect(document).not.toBeNull();
    const sharedSources = document!.assets
      .filter((asset) => asset.source?.type === "shared-warehouse")
      .map((asset) => asset.source!);
    expect(new Set(sharedSources.map((source) => source.packId))).toEqual(
      new Set(["moon-garden-adventure-pack"]),
    );
    const entityById = new Map(
      document!.scenes[0]?.entities.map((entity) => [entity.id, entity]),
    );
    expect(entityById.get("player")?.components.visual).toEqual(
      expect.objectContaining({ mode: "asset", assetId: "hero-sprite" }),
    );
    expect(entityById.get("quest-item")?.components.visual).toEqual(
      expect.objectContaining({ mode: "asset", assetId: "star-seed-01" }),
    );
    expect(entityById.get("story-goal")?.components.visual).toEqual(
      expect.objectContaining({ mode: "asset", assetId: "moon-gate-01" }),
    );
  });

  it("matches common plural forms for requested adventure assets", () => {
    const baseline = buildStarterPromptCreationOutcome({
      gameName: "Moon Fox Friends",
      prompt: "a fairy adventure where i save a lost teddy",
      ageBand: "8-10",
    });
    expect(baseline.kind).toBe("create");
    if (baseline.kind !== "create") {
      throw new Error("Expected a valid adventure plan fixture.");
    }
    const plan: StarterPromptPlan = {
      ...baseline.plan,
      promptId: "moon-foxes-adventure-plan",
      intentFrame: {
        ...baseline.plan.intentFrame,
        theme: "moon garden",
        environment: "lunar garden",
        requestedAssets: ["lunar foxes"],
      },
    };

    const document = buildStarterDocumentFromPlan({
      gameName: "Moon Fox Friends",
      plan,
    });
    const helper = document?.scenes[0]?.entities.find(
      (entity) => entity.id === "helper-npc",
    );

    expect(helper?.components.visual).toEqual(
      expect.objectContaining({
        mode: "asset",
        assetId: "lunar-fox-companion-01",
      }),
    );
  });

  it("uses compatible coral-cove art in a reef key-door starter", () => {
    const plan: StarterPromptPlan = {
      promptId: "coral-cove-key-door-plan",
      sourcePrompt: "make a game where I find a key to unlock a door",
      ageBand: "8-10",
      supportLevel: "supported_now",
      safetyDisposition: "allowed",
      templateId: "pixi-key-door-story-puzzle",
      intentFrame: {
        ageBand: "8-10",
        primaryCategory: "story-adventure-rpg",
        secondaryFacets: ["puzzle-logic"],
        theme: "coral cove reef",
        playerRole: "reef diver",
        environment: "reef lagoon",
        mechanics: [
          "pixi-basic-interaction",
          "pixi-basic-movement",
          "pixi-bundled-asset-library",
          "pixi-key-door-story-puzzle",
          "pixi-top-down-adventure-shell",
        ],
        objective: "Return the pearl shell and open the tide door.",
        requestedAssets: ["marine guide", "pearl shell", "tide door"],
        socialOrPersistenceRequests: [],
        safetyNotes: [],
        constraints: ["Keep the bounded key-door gameplay."],
        contradictions: [],
      },
      capabilityIds: [
        "pixi-basic-interaction",
        "pixi-basic-movement",
        "pixi-bundled-asset-library",
        "pixi-key-door-story-puzzle",
        "pixi-top-down-adventure-shell",
      ],
      childFacingSummary: "A reef diver opens a tide door.",
      deferredRequests: [],
      blockedReasons: [],
    };

    const document = buildStarterDocumentFromPlan({
      gameName: "Coral Cove Door",
      plan,
    });

    expect(document).not.toBeNull();
    const entityById = new Map(
      document?.scenes[0]?.entities.map((entity) => [entity.id, entity]),
    );
    expect(entityById.get("player")?.components.visual).toEqual(
      expect.objectContaining({
        mode: "asset",
        assetId: "coral-cove-diver-01",
      }),
    );
    expect(entityById.get("key-door-guide")?.components.visual).toEqual(
      expect.objectContaining({
        mode: "asset",
        assetId: "coral-cove-guide-01",
      }),
    );
    expect(entityById.get("key-pickup")?.components.visual).toEqual(
      expect.objectContaining({ mode: "asset", assetId: "pearl-shell-01" }),
    );
    expect(entityById.get("locked-gate")?.components.visual).toEqual(
      expect.objectContaining({ mode: "asset", assetId: "tide-door-01" }),
    );
    expect(document?.inventory.items[0]?.assetId).toBe("pearl-shell-01");
    expect(entityById.get("key-pickup")?.components.inventoryPickup).toEqual({
      itemId: "quest-key",
    });
    expect(entityById.get("locked-gate")?.components.goal).toEqual(
      expect.objectContaining({ requiredItemId: "quest-key" }),
    );
    const runtime = createRuntimeState(document!);
    const originalCollisionBounds = new Map([
      ["player", { left: 96, top: 224, right: 138, bottom: 266 }],
      ["key-door-guide", { left: 216, top: 200, right: 260, bottom: 244 }],
      ["key-pickup", { left: 320, top: 224, right: 352, bottom: 256 }],
      ["locked-gate", { left: 536, top: 200, right: 600, bottom: 264 }],
    ]);
    for (const [entityId, expectedBounds] of originalCollisionBounds) {
      const entity = entityById.get(entityId)!;
      const bounds = getEntityBounds(runtime.entitiesById[entityId], entity);
      expect(bounds, entityId).toEqual(expectedBounds);
    }
    expect(normalizeGameDocument(document!).ok).toBe(true);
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
          id: "player",
          components: expect.objectContaining({
            visual: expect.objectContaining({ assetId: "hero-sprite" }),
          }),
        }),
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
              assetId: "moon-gate-01",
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
    expect(
      outcome.document.assets
        .filter((asset) => asset.source?.type === "shared-warehouse")
        .map((asset) => asset.source?.packId),
    ).toEqual(["moon-garden-adventure-pack"]);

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
      "make a game where I find a magic key to unlock a door",
      "make a game where I find a key by a gate and open the gate",
      "make a game where I find a key to open a safe door",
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
              allowedEntries: ["top"],
              motionProfiles: ["straight", "diagonal", "weave"],
            },
          }),
        }),
      ]),
    );

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("builds AI catch/avoid documents from plan intent when source text is generic", () => {
    const plan: StarterPromptPlan = {
      promptId: "ai-starter-planner",
      sourcePrompt: "space arcade idea",
      supportLevel: "supported_now",
      safetyDisposition: "allowed",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "8-10",
      intentFrame: {
        primaryCategory: "arcade-action",
        secondaryFacets: [],
        theme: "space arcade",
        playerRole: "rocket ship",
        environment: "space",
        objective: "Dodge asteroids while catching stars.",
        mechanics: ["dodge asteroids", "catch stars"],
        requestedAssets: ["rocket ship", "incoming asteroids", "falling stars"],
        socialOrPersistenceRequests: [],
        safetyNotes: [],
        constraints: [],
        contradictions: [],
        ageBand: "8-10",
      },
      capabilityIds: [
        "arcade-catch-avoid-loop",
        "pixi-basic-collection",
        "pixi-basic-movement",
        "pixi-bundled-asset-library",
        "pixi-top-down-adventure-shell",
      ],
      childFacingSummary: "A rocket ship catches stars and dodges asteroids.",
      deferredRequests: [],
      blockedReasons: [],
    };

    const document = buildStarterDocumentFromPlan({
      gameName: "Rocket Star Dash",
      plan,
    });

    expect(document).not.toBeNull();
    const scene = document?.scenes[0];
    expect(scene?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "player", name: "Rocket Ship" }),
        expect.objectContaining({ id: "falling-star", name: "Stars" }),
        expect.objectContaining({ id: "falling-rock", name: "Asteroids" }),
      ]),
    );
  });

  it("persists selected presentation assets for a sky catch/avoid starter", () => {
    const plan: StarterPromptPlan = {
      promptId: "sky-harvest-plan",
      sourcePrompt: "make a sky game",
      supportLevel: "supported_now",
      safetyDisposition: "allowed",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "8-10",
      intentFrame: {
        primaryCategory: "arcade-action",
        secondaryFacets: [],
        theme: "sky harvest",
        playerRole: "sun sail catcher",
        environment: "cloudy sky",
        objective: "Catch cloud pearls and avoid lightning seeds.",
        mechanics: ["catch cloud pearls", "avoid lightning seeds"],
        requestedAssets: [
          "sun sail catcher",
          "cloud pearls",
          "lightning seeds",
        ],
        socialOrPersistenceRequests: [],
        safetyNotes: [],
        constraints: [],
        contradictions: [],
        ageBand: "8-10",
      },
      capabilityIds: [
        "arcade-catch-avoid-loop",
        "pixi-basic-collection",
        "pixi-basic-movement",
        "pixi-bundled-asset-library",
        "pixi-top-down-adventure-shell",
      ],
      childFacingSummary:
        "A sun sail catcher gathers cloud pearls and avoids lightning seeds.",
      deferredRequests: [],
      blockedReasons: [],
    };

    const document = buildStarterDocumentFromPlan({
      gameName: "Sky Harvest",
      plan,
    });

    expect(document).not.toBeNull();
    const arcadeSystem = document?.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const presentation =
      arcadeSystem?.id === "arcade-loop"
        ? arcadeSystem.presentation
        : undefined;
    expect(arcadeSystem).toEqual(
      expect.objectContaining({
        presentation: {
          catchEffectAssetId: "sunburst-catch-effect-01",
          hazardWarningAssetId: "storm-warning-marker-01",
          scoreIconAssetId: "score-sun-icon-01",
          timerIconAssetId: "timer-hourglass-icon-01",
        },
      }),
    );
    const sharedSources = document?.assets
      .map((asset) => asset.source)
      .filter((source) => source?.type === "shared-warehouse");
    expect(sharedSources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          catalogAssetId: "sun-sail-catcher-01",
          packId: "sky-harvest-arcade-pack",
        }),
        expect.objectContaining({
          catalogAssetId: "cloud-pearl-01",
          packId: "sky-harvest-arcade-pack",
        }),
        expect.objectContaining({
          catalogAssetId: "lightning-seed-01",
          packId: "sky-harvest-arcade-pack",
        }),
        expect.objectContaining({
          catalogAssetId: "sky-lanes-bg-01",
          packId: "sky-harvest-arcade-pack",
        }),
      ]),
    );
    expect(document?.scenes[0]?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player",
          components: expect.objectContaining({
            transform: expect.objectContaining({
              size: { width: 72, height: 48 },
            }),
            visual: expect.objectContaining({
              assetId: "sun-sail-catcher-01",
              animation: "idle",
            }),
            collider: expect.objectContaining({
              size: { width: 72, height: 48 },
            }),
          }),
        }),
        expect.objectContaining({
          id: "falling-star",
          kind: "collectible",
          components: expect.objectContaining({
            visual: expect.objectContaining({ assetId: "cloud-pearl-01" }),
          }),
        }),
        expect.objectContaining({
          id: "falling-rock",
          kind: "hazard",
          components: expect.objectContaining({
            visual: expect.objectContaining({ assetId: "lightning-seed-01" }),
          }),
        }),
        expect.objectContaining({
          id: "arcade-background",
          name: "Sky Harvest Background",
          kind: "decoration",
          components: expect.objectContaining({
            transform: expect.objectContaining({
              position: { x: 0, y: 0 },
              size: { width: 640, height: 480 },
            }),
            visual: {
              mode: "asset",
              assetId: "sky-lanes-bg-01",
              opacity: 1,
            },
          }),
        }),
      ]),
    );
    const sharedManifestAssetIds = document?.assets
      .filter((asset) => asset.source?.type === "shared-warehouse")
      .map((asset) => asset.id)
      .sort();
    const sharedManifestAssetIdSet = new Set(sharedManifestAssetIds);
    const referencedSharedAssetIds = [
      ...new Set([
        ...(document?.scenes.flatMap((scene) =>
          scene.entities.flatMap((entity) =>
            entity.components.visual?.mode === "asset" &&
            sharedManifestAssetIdSet.has(entity.components.visual.assetId)
              ? [entity.components.visual.assetId]
              : [],
          ),
        ) ?? []),
        ...Object.values(presentation ?? {}),
      ]),
    ].sort();
    expect(sharedManifestAssetIds).toEqual(referencedSharedAssetIds);
    expect(normalizeGameDocument(document!).ok).toBe(true);
  });

  it("keeps object-only catch/avoid prompts on one shared pack", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Cloud Catch",
      prompt: "catch cloud pearls and avoid lightning seeds",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected object-only catch/avoid prompt to create.");
    }

    const selectedPackIds = outcome.document.assets
      .filter((asset) => asset.source?.type === "shared-warehouse")
      .map((asset) => asset.source?.packId);

    expect(new Set(selectedPackIds)).toEqual(
      new Set(["sky-harvest-arcade-pack"]),
    );
    expect(normalizeGameDocument(outcome.document).ok).toBe(true);
  });

  it("keeps unsupported catch/avoid combinations entirely on fallback visuals", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Garden Catch",
      prompt:
        "make a garden game where a basket catches blooms and avoids weeds",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected unsupported garden catch prompt to create.");
    }

    const sharedSources = outcome.document.assets.flatMap((asset) =>
      asset.source?.type === "shared-warehouse" ? [asset.source] : [],
    );
    expect(new Set(sharedSources.map((source) => source.packId))).toEqual(
      new Set(["star-catcher-arcade-pack"]),
    );
    expect(sharedSources.map((source) => source.role).sort()).toEqual([
      "arcade-player-object",
      "collectible",
      "hazard",
    ]);
    expect(normalizeGameDocument(outcome.document).ok).toBe(true);
  });

  it("preserves a parsed arcade player while keeping supporting objects coherent", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Submarine Pearls",
      prompt:
        "make a game where a mini submarine dodges lightning seeds and collects cloud pearls",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected parsed-player arcade prompt to create.");
    }

    const sourceByRole = new Map(
      outcome.document.assets
        .filter((asset) => asset.source?.type === "shared-warehouse")
        .map((asset) => [asset.source?.role, asset.source]),
    );
    expect(sourceByRole.get("arcade-player-object")).toEqual(
      expect.objectContaining({
        catalogAssetId: "bubble-submarine-01",
        packId: "bubble-reef-arcade-pack",
      }),
    );
    for (const role of ["collectible", "hazard", "background"] as const) {
      expect(sourceByRole.get(role), role).toEqual(
        expect.objectContaining({ packId: "sky-harvest-arcade-pack" }),
      );
    }
  });

  it("lets an explicit arcade player override the coherent supporting pack", () => {
    for (const templateId of [
      "pixi-catch-avoid-arcade",
      "pixi-dodge-collect-arcade",
    ] as const) {
      const plan: StarterPromptPlan = {
        promptId: `sky-submarine-${templateId}`,
        sourcePrompt: "make an arcade game",
        supportLevel: "supported_now",
        safetyDisposition: "allowed",
        templateId,
        ageBand: "8-10",
        intentFrame: {
          primaryCategory: "arcade-action",
          secondaryFacets: [],
          theme: "sky harvest",
          playerRole: "mini submarine",
          environment: "cloudy sky",
          objective: "Gather cloud pearls and dodge lightning seeds.",
          mechanics: ["collect cloud pearls", "dodge lightning seeds"],
          requestedAssets: [
            "mini submarine",
            "cloud pearls",
            "lightning seeds",
          ],
          socialOrPersistenceRequests: [],
          safetyNotes: [],
          constraints: [],
          contradictions: [],
          ageBand: "8-10",
        },
        capabilityIds: [
          templateId === "pixi-catch-avoid-arcade"
            ? "arcade-catch-avoid-loop"
            : "arcade-dodge-collect-loop",
          "pixi-basic-collection",
          "pixi-basic-movement",
          "pixi-bundled-asset-library",
          "pixi-top-down-adventure-shell",
        ],
        childFacingSummary:
          "A mini submarine gathers cloud pearls and dodges lightning seeds.",
        deferredRequests: [],
        blockedReasons: [],
      };

      const document = buildStarterDocumentFromPlan({
        gameName: "Sky Submarine",
        plan,
      });
      const sourceByRole = new Map(
        document?.assets
          .filter((asset) => asset.source?.type === "shared-warehouse")
          .map((asset) => [asset.source?.role, asset.source]) ?? [],
      );

      expect(sourceByRole.get("arcade-player-object")).toEqual(
        expect.objectContaining({
          catalogAssetId: "bubble-submarine-01",
          packId: "bubble-reef-arcade-pack",
        }),
      );
      for (const role of ["collectible", "hazard", "background"] as const) {
        expect(sourceByRole.get(role), `${templateId}: ${role}`).toEqual(
          expect.objectContaining({ packId: "sky-harvest-arcade-pack" }),
        );
      }
      expect(normalizeGameDocument(document!).ok).toBe(true);
    }
  });

  it("keeps a generic-theme supporting pack when explicit player intent crosses packs", () => {
    const buildPlan = (playerRequestedAsset: string): StarterPromptPlan => ({
      promptId: "generic-cross-pack-plan",
      sourcePrompt: "make an arcade game",
      supportLevel: "supported_now",
      safetyDisposition: "allowed",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "8-10",
      intentFrame: {
        primaryCategory: "arcade-action",
        secondaryFacets: [],
        theme: "arcade lanes",
        playerRole: "catcher",
        environment: "open arena",
        objective: "Catch cloud pearls and avoid lightning seeds.",
        mechanics: ["catch cloud pearls", "avoid lightning seeds"],
        requestedAssets: [
          playerRequestedAsset,
          "cloud pearls",
          "lightning seeds",
        ],
        socialOrPersistenceRequests: [],
        safetyNotes: [],
        constraints: [],
        contradictions: [],
        ageBand: "8-10",
      },
      capabilityIds: [
        "arcade-catch-avoid-loop",
        "pixi-basic-collection",
        "pixi-basic-movement",
        "pixi-bundled-asset-library",
        "pixi-top-down-adventure-shell",
      ],
      childFacingSummary: "Catch cloud pearls and avoid lightning seeds.",
      deferredRequests: [],
      blockedReasons: [],
    });
    const backgroundPack = (document: GameDocument | null) =>
      document?.assets.find((asset) => asset.source?.role === "background")
        ?.source?.packId;
    const baseline = buildStarterDocumentFromPlan({
      gameName: "Lane Catch",
      plan: buildPlan("sun sail catcher"),
    });
    const explicitPlayer = buildStarterDocumentFromPlan({
      gameName: "Lane Catch",
      plan: buildPlan("mini submarine"),
    });

    expect(backgroundPack(baseline)).toBeDefined();
    expect(backgroundPack(explicitPlayer)).toBe(backgroundPack(baseline));
    expect(
      explicitPlayer?.assets.find(
        (asset) => asset.source?.role === "arcade-player-object",
      )?.source,
    ).toEqual(
      expect.objectContaining({
        catalogAssetId: "bubble-submarine-01",
        packId: "bubble-reef-arcade-pack",
      }),
    );
  });

  it("routes an explicit background request without changing arcade core slots", () => {
    const buildPlan = (requestedAssets: string[]): StarterPromptPlan => ({
      promptId: "generic-background-plan",
      sourcePrompt: "make an arcade game",
      supportLevel: "supported_now",
      safetyDisposition: "allowed",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "8-10",
      intentFrame: {
        primaryCategory: "arcade-action",
        secondaryFacets: [],
        theme: "arcade lanes",
        playerRole: "catcher",
        environment: "open arena",
        objective: "Catch cloud pearls and avoid lightning seeds.",
        mechanics: ["catch cloud pearls", "avoid lightning seeds"],
        requestedAssets,
        socialOrPersistenceRequests: [],
        safetyNotes: [],
        constraints: [],
        contradictions: [],
        ageBand: "8-10",
      },
      capabilityIds: [
        "arcade-catch-avoid-loop",
        "pixi-basic-collection",
        "pixi-basic-movement",
        "pixi-bundled-asset-library",
        "pixi-top-down-adventure-shell",
      ],
      childFacingSummary: "Catch cloud pearls and avoid lightning seeds.",
      deferredRequests: [],
      blockedReasons: [],
    });
    const baseline = buildStarterDocumentFromPlan({
      gameName: "Lane Catch",
      plan: buildPlan(["cloud pearls", "lightning seeds"]),
    });
    const requestedBackground = buildStarterDocumentFromPlan({
      gameName: "Lane Catch",
      plan: buildPlan([
        "cloud pearls",
        "lightning seeds",
        "night sky",
        "sparkly celebration",
      ]),
    });
    const coreVisualIds = (document: GameDocument | null) =>
      document?.scenes[0]?.entities
        .filter(
          (entity) =>
            entity.kind === "player" ||
            entity.components.arcadeObject?.role === "catch" ||
            entity.components.arcadeObject?.role === "avoid",
        )
        .map((entity) =>
          entity.components.visual?.mode === "asset"
            ? entity.components.visual.assetId
            : null,
        );

    expect(coreVisualIds(requestedBackground)).toEqual(coreVisualIds(baseline));
    expect(
      requestedBackground?.assets.find(
        (asset) => asset.source?.role === "background",
      )?.source,
    ).toEqual(
      expect.objectContaining({
        catalogAssetId: "soft-starfield-bg-01",
        packId: "star-catcher-arcade-pack",
      }),
    );
  });

  it("applies age-fit arcade defaults to generated starter documents", () => {
    const young = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "5-7",
    });
    const older = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "11-13",
    });

    expect(young.kind).toBe("create");
    expect(older.kind).toBe("create");
    if (young.kind !== "create" || older.kind !== "create") {
      throw new Error("Expected age-fit arcade prompts to create documents.");
    }

    const youngArcadeSystem = young.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const olderArcadeSystem = older.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const youngPlayer = young.document.scenes[0]?.entities.find(
      (entity) => entity.id === "player",
    );
    const olderPlayer = older.document.scenes[0]?.entities.find(
      (entity) => entity.id === "player",
    );
    const youngCatch = young.document.scenes[0]?.entities.find(
      (entity) => entity.components.arcadeObject?.role === "catch",
    );
    const olderCatch = older.document.scenes[0]?.entities.find(
      (entity) => entity.components.arcadeObject?.role === "catch",
    );
    const youngAvoid = young.document.scenes[0]?.entities.find(
      (entity) => entity.components.arcadeObject?.role === "avoid",
    );
    const olderAvoid = older.document.scenes[0]?.entities.find(
      (entity) => entity.components.arcadeObject?.role === "avoid",
    );

    expect(youngArcadeSystem).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "easy",
          speedMultiplier: 0.75,
          spawnRateMultiplier: 0.8,
        },
      }),
    );
    expect(olderArcadeSystem).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "normal",
          speedMultiplier: 1,
          spawnRateMultiplier: 1,
        },
      }),
    );
    expect(youngPlayer?.components.playerControl?.speed).toBeLessThan(
      olderPlayer?.components.playerControl?.speed ?? 0,
    );
    expect(youngCatch?.components.transform?.size.width).toBeGreaterThan(
      olderCatch?.components.transform?.size.width ?? 0,
    );
    expect(youngAvoid?.components.transform?.size.width).toBeLessThan(
      olderAvoid?.components.transform?.size.width ?? 0,
    );

    expect(normalizeGameDocument(young.document).ok).toBe(true);
    expect(normalizeGameDocument(older.document).ok).toBe(true);
  });

  it("keeps shared collider bounds aligned with 5-7 age-fit transforms", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected a shared-selected arcade starter document.");
    }

    const runtime = createRuntimeState(outcome.document);
    const entities = outcome.document.scenes[0]?.entities.filter(
      (entity) =>
        entity.kind === "player" ||
        entity.components.arcadeObject?.role === "catch" ||
        entity.components.arcadeObject?.role === "avoid",
    );
    expect(entities).toHaveLength(7);

    for (const entity of entities ?? []) {
      expect(entity.components.visual).toEqual(
        expect.objectContaining({ mode: "asset" }),
      );
      const runtimeEntity = runtime.entitiesById[entity.id];
      const transform = entity.components.transform;
      expect(runtimeEntity).toBeDefined();
      expect(transform).toBeDefined();
      if (!runtimeEntity || !transform) {
        throw new Error(`Expected runtime transform for ${entity.id}.`);
      }

      const bounds = getEntityBounds(runtimeEntity, entity);
      expect(bounds.right - bounds.left, `${entity.id} collider width`).toBe(
        transform.size.width,
      );
      expect(bounds.bottom - bounds.top, `${entity.id} collider height`).toBe(
        transform.size.height,
      );
    }
  });

  it("keeps existing normal defaults for older maze-dot starters", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Tiny Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "11-13",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected older maze-dot prompt to create a document.");
    }

    const arcadeSystem = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const player = outcome.document.scenes[0]?.entities.find(
      (entity) => entity.id === "player",
    );

    expect(arcadeSystem).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "normal",
          speedMultiplier: 1,
          spawnRateMultiplier: 1,
        },
      }),
    );
    expect(player?.components.playerControl?.speed).toBe(220);
    expect(normalizeGameDocument(outcome.document).ok).toBe(true);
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

  it("creates dodge/collect arcade documents for survival prompts", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Crystal Dash",
      prompt: "make a game where i dodge rolling rocks and collect crystals",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error(
        "Expected supported dodge/collect prompt to create a document.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "arcade-action",
        safetyDisposition: "allowed",
        templateId: "pixi-dodge-collect-arcade",
        capabilityIds: expect.arrayContaining(["arcade-dodge-collect-loop"]),
      }),
    );
    expect(outcome.document.metadata.template).toBe(
      "pixi-dodge-collect-arcade",
    );
    expect(outcome.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          enabled: true,
          mode: "dodge-collect",
          score: { start: 0, min: 0, max: 9999 },
          lives: { start: 3, min: 0, max: 3 },
          retry: { enabled: true },
          timer: {
            durationMs: 45000,
            endBehavior: "complete",
            warningMs: 10000,
          },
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
          id: "falling-crystal",
          kind: "collectible",
          components: expect.objectContaining({
            arcadeObject: {
              role: "catch",
              scoreDelta: 10,
              lifeDelta: 0,
              resetOnContact: true,
            },
            spawner: expect.objectContaining({
              objectRole: "catch",
            }),
          }),
        }),
        expect.objectContaining({
          id: "falling-hazard",
          kind: "hazard",
          components: expect.objectContaining({
            hazard: { effect: "lose-life" },
            arcadeObject: {
              role: "avoid",
              scoreDelta: 0,
              lifeDelta: -1,
              resetOnContact: true,
            },
            fallingMotion: expect.objectContaining({
              speedY: 170,
            }),
            spawner: expect.objectContaining({
              objectRole: "avoid",
            }),
          }),
        }),
      ]),
    );

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("creates the supported corpus dodge/collect arcade fixture", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error(
        "Expected supported dodge/collect fixture to create a document.",
      );
    }

    expect(outcome.plan.promptId).toBe("age-5-7-061");
    expect(outcome.document.metadata.template).toBe(
      "pixi-dodge-collect-arcade",
    );
    expect(outcome.plan.intentFrame.playerRole).toBe("rocket");
    expect(outcome.plan.intentFrame.requestedAssets).toEqual([
      "space gems",
      "astroids",
    ]);
  });

  it.each([
    {
      name: "catch/avoid",
      prompt: "catch falling stars and avoid rocks",
      expectedTemplate: "pixi-catch-avoid-arcade",
      expectedBaseEntityId: "falling-rock",
    },
    {
      name: "dodge/collect",
      prompt: "make a game where i dodge rolling rocks and collect crystals",
      expectedTemplate: "pixi-dodge-collect-arcade",
      expectedBaseEntityId: "falling-hazard",
    },
  ])(
    "creates a five-member one-type hazard pool for $name starters",
    ({ prompt, expectedTemplate, expectedBaseEntityId }) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Hazard Pool Starter",
        prompt,
        ageBand: "8-10",
      });
      expect(outcome.kind).toBe("create");
      if (outcome.kind !== "create") {
        throw new Error("Expected supported arcade starter.");
      }
      expect(outcome.document.metadata.template).toBe(expectedTemplate);

      const arcadeSystem = outcome.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const hazards =
        arcadeSystem?.id === "arcade-loop" ? arcadeSystem.hazards : undefined;
      expect(hazards).toEqual(
        expect.objectContaining({
          poolCapacity: 5,
          types: [
            expect.objectContaining({
              id: `${expectedBaseEntityId}-type`,
              speedVariation: 0.15,
              spawnWeight: 1,
              allowedEntries: ["top"],
              motionProfiles: ["straight", "diagonal", "weave"],
            }),
          ],
        }),
      );
      expect(hazards?.pool).toHaveLength(5);
      expect(new Set(hazards?.pool.map((member) => member.entityId)).size).toBe(
        5,
      );

      const pooledEntities = hazards?.pool.map((member) =>
        outcome.document.scenes[0].entities.find(
          (entity) => entity.id === member.entityId,
        ),
      );
      expect(pooledEntities).toHaveLength(5);
      expect(
        pooledEntities?.every(
          (entity) =>
            entity?.components.arcadeObject?.role === "avoid" &&
            entity.components.spawner !== undefined &&
            entity.components.fallingMotion !== undefined,
        ),
      ).toBe(true);
      for (const entity of pooledEntities ?? []) {
        expect(entity?.components.spawner?.allowedEntries).toEqual(["top"]);
        expect(entity?.components.spawner?.motionProfiles).toEqual([
          "straight",
          "diagonal",
          "weave",
        ]);
      }
      expect(
        new Set(
          pooledEntities?.map((entity) => entity!.components.spawner!.seed),
        ).size,
      ).toBe(5);
      expect(
        new Set(
          pooledEntities?.map((entity) => {
            const visual = entity?.components.visual;
            return visual?.mode === "asset" ? visual.assetId : undefined;
          }),
        ),
      ).toEqual(
        new Set([
          pooledEntities?.[0]?.components.visual?.mode === "asset"
            ? pooledEntities[0].components.visual.assetId
            : undefined,
        ]),
      );

      const normalized = normalizeGameDocument(outcome.document);
      if (!normalized.ok) {
        throw new Error(
          normalized.issues.map((issue) => issue.message).join("\n"),
        );
      }
      expect(normalized.ok).toBe(true);
      let runtime = createRuntimeState(normalized.document);
      let maximumReservedCount = 0;
      const initialEntryEdges = new Set<string>();
      const initialMotionProfiles = new Set<string>();
      for (let frame = 0; frame < 60; frame += 1) {
        runtime = stepRuntime(normalized.document, runtime, {
          input: { moveX: 0, moveY: 0, interact: false },
          deltaMs: 100,
        });
        const reservedCount = hazards!.pool.filter(
          (member) =>
            runtime.entitiesById[member.entityId]?.active ||
            runtime.arcade?.spawners?.[member.entityId]?.warning,
        ).length;
        for (const member of hazards!.pool) {
          const warning = runtime.arcade?.spawners?.[member.entityId]?.warning;
          if (warning) {
            initialEntryEdges.add(warning.entryEdge);
            initialMotionProfiles.add(warning.profile);
          }
        }
        maximumReservedCount = Math.max(maximumReservedCount, reservedCount);
        expect(reservedCount).toBeLessThanOrEqual(2);
      }
      expect(maximumReservedCount).toBe(2);
      expect(initialEntryEdges).toEqual(new Set(["top"]));
      expect(initialMotionProfiles).toEqual(new Set(["straight"]));
    },
  );

  it("gives catch/avoid and dodge/collect starters distinct default visuals", () => {
    const catchAvoid = buildStarterPromptCreationOutcome({
      gameName: "Star Basket",
      prompt: "make a game where a basket catches stars and avoids rocks",
      ageBand: "8-10",
    });
    const dodgeCollect = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "8-10",
    });

    expect(catchAvoid.kind).toBe("create");
    expect(dodgeCollect.kind).toBe("create");
    if (catchAvoid.kind !== "create" || dodgeCollect.kind !== "create") {
      throw new Error("Expected both arcade prompts to create documents.");
    }

    const catchScene = catchAvoid.document.scenes[0];
    const dodgeScene = dodgeCollect.document.scenes[0];
    const catchAssetIds = catchAvoid.document.assets.map((asset) => asset.id);
    const dodgeAssetIds = dodgeCollect.document.assets.map((asset) => asset.id);
    const catchPlayer = catchScene?.entities.find(
      (entity) => entity.id === "player",
    );
    const dodgePlayer = dodgeScene?.entities.find(
      (entity) => entity.id === "player",
    );
    const catchObject = catchScene?.entities.find(
      (entity) => entity.components.arcadeObject?.role === "catch",
    );
    const collectObject = dodgeScene?.entities.find(
      (entity) => entity.components.arcadeObject?.role === "catch",
    );
    const avoidObject = catchScene?.entities.find(
      (entity) => entity.components.arcadeObject?.role === "avoid",
    );
    const dodgeObject = dodgeScene?.entities.find(
      (entity) => entity.components.arcadeObject?.role === "avoid",
    );

    expect(catchScene?.world.backgroundColor).not.toBe(
      dodgeScene?.world.backgroundColor,
    );
    const catchVisualIds = [catchPlayer, catchObject, avoidObject].map(
      (entity) =>
        entity?.components.visual?.mode === "asset"
          ? entity.components.visual.assetId
          : null,
    );
    const dodgeVisualIds = [dodgePlayer, collectObject, dodgeObject].map(
      (entity) =>
        entity?.components.visual?.mode === "asset"
          ? entity.components.visual.assetId
          : null,
    );
    expect(catchVisualIds).not.toContain(null);
    expect(dodgeVisualIds).not.toContain(null);
    expect(catchVisualIds).not.toEqual(dodgeVisualIds);
    expect(catchAssetIds).toEqual(expect.arrayContaining(catchVisualIds));
    expect(dodgeAssetIds).toEqual(expect.arrayContaining(dodgeVisualIds));
    for (const document of [catchAvoid.document, dodgeCollect.document]) {
      const selectedVisualIds = new Set(
        document.scenes[0]?.entities.flatMap((entity) =>
          entity.components.visual?.mode === "asset"
            ? [entity.components.visual.assetId]
            : [],
        ),
      );
      const selectedSources = document.assets
        .filter((asset) => selectedVisualIds.has(asset.id))
        .map((asset) => asset.source);
      expect(selectedSources).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ type: "shared-warehouse" }),
        ]),
      );
    }
    expect(normalizeGameDocument(catchAvoid.document).ok).toBe(true);
    expect(normalizeGameDocument(dodgeCollect.document).ok).toBe(true);
  });

  it("creates safe soft-shooter arcade documents for Galaga-like prompts", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Bubble Patrol",
      prompt:
        "Create an arcade shooter where a spaceship shoots paint blobs at asteroids and saves stars.",
      ageBand: "11-13",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error(
        "Expected supported soft-shooter prompt to create a document.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "arcade-action",
        safetyDisposition: "allowed",
        templateId: "pixi-soft-shooter-arcade",
        capabilityIds: expect.arrayContaining(["arcade-soft-shooter-loop"]),
        childFacingSummary:
          "I can make this as a small safe arcade shooter with harmless projectiles, waves, and retry.",
      }),
    );
    expect(outcome.plan.intentFrame.constraints).toEqual(
      expect.arrayContaining([
        "Use harmless projectiles like bubbles, paint, or sparkles.",
        "Clear incoming objects without injury, weapons, gore, or defeat copy.",
      ]),
    );
    expect(outcome.document.metadata.template).toBe("pixi-soft-shooter-arcade");
    expect(outcome.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          enabled: true,
          mode: "soft-shooter",
          score: { start: 0, min: 0, max: 9999, winScore: 30 },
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
          id: "sparkle-shot",
          kind: "decoration",
          components: expect.objectContaining({
            projectileMotion: {
              speedY: -340,
              cooldownMs: 350,
              spawnOffset: { x: 14, y: -20 },
              maxActive: 1,
              targetRole: "avoid",
            },
          }),
        }),
        expect.objectContaining({
          id: "incoming-asteroid",
          kind: "hazard",
          components: expect.objectContaining({
            hazard: { effect: "lose-life" },
            arcadeObject: {
              role: "avoid",
              scoreDelta: 10,
              lifeDelta: -1,
              resetOnContact: true,
            },
            spawner: expect.objectContaining({
              objectRole: "avoid",
            }),
          }),
        }),
      ]),
    );

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("creates safe first-person soft-shooter arcade variants", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Comet Bubbles",
      prompt:
        "make a space ship game where I shoot bubbles at comets and save moons",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error(
        "Expected supported first-person soft-shooter prompt to create a document.",
      );
    }

    expect(outcome.document.metadata.template).toBe("pixi-soft-shooter-arcade");
    expect(outcome.plan.intentFrame.playerRole).toBe("space ship");
    expect(outcome.plan.intentFrame.requestedAssets).toEqual([
      "space ship",
      "bubbles",
      "comets",
      "moons",
    ]);
    expect(outcome.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          mode: "soft-shooter",
        }),
      ]),
    );
  });

  it("keeps unsafe soft-shooter outcome wording out of live generation", () => {
    const prompts = [
      "make a spaceship that shoots bubbles at asteroids to destroy them",
      "make a spaceship that shoots sparkles at robots and defeats them",
      "make an arcade shooter where a ship shoots paint at asteroids and hurts them",
      "make an arcade shooter where a ship shoots paint bullets at enemies",
      "make a ship that fires bubble missiles at asteroids",
      "make a ship that shoots sparkles at bombs",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Unsafe Shooter",
        prompt,
        ageBand: "11-13",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      expect(outcome.classification.templateId, prompt).not.toBe(
        "pixi-soft-shooter-arcade",
      );
    }
  });

  it("creates dodge/collect arcade documents for where-actor phrasing", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Rocket Gems",
      prompt: "make a game where a rocket dodges asteroids and collects gems",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error(
        "Expected where-actor dodge/collect prompt to create a document.",
      );
    }

    expect(outcome.document.metadata.template).toBe(
      "pixi-dodge-collect-arcade",
    );
    expect(outcome.plan.intentFrame.playerRole).toBe("rocket");
    expect(outcome.plan.intentFrame.requestedAssets).toEqual([
      "gems",
      "asteroids",
    ]);
  });

  it("keeps unsupported dodge/collect scope out of the live starter", () => {
    const prompts = [
      "make a mario game where i dodge goombas and collect coins",
      "dodge rocks and collect stars with friends",
      "make a two player game where i dodge rocks and collect stars",
      "make a game where i dodge rocks and collect stars with ads",
      "make a galaga game where i dodge asteroids and collect stars",
      "make a game where i dodge rocks and collect stars while shooting bubbles",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Too Big Dodge",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      expect(outcome.classification.templateId, prompt).not.toBe(
        "pixi-dodge-collect-arcade",
      );
      expect("document" in outcome).toBe(false);
    }
  });

  it("creates catch/avoid arcade documents for common corpus phrasing variants", () => {
    const examples = [
      {
        gameName: "Rain Cloud",
        prompt:
          "make an arcade game where a cloud catches raindrops and avoids lightning",
        ageBand: "8-10" as const,
        playerName: "Cloud",
        catchName: "Raindrops",
        avoidName: "Lightning",
      },
      {
        gameName: "Rain Cloud",
        prompt: "a cloud catches raindrops and avoids lightning",
        ageBand: "8-10" as const,
        playerName: "Cloud",
        catchName: "Raindrops",
        avoidName: "Lightning",
      },
      {
        gameName: "Rain Cloud",
        prompt: "a cloud catches raindrops and must avoid lightning",
        ageBand: "8-10" as const,
        playerName: "Cloud",
        catchName: "Raindrops",
        avoidName: "Lightning",
      },
      {
        gameName: "Rain Cloud",
        prompt: "make a game a cloud catches raindrops and avoids lightning",
        ageBand: "8-10" as const,
        playerName: "Cloud",
        catchName: "Raindrops",
        avoidName: "Lightning",
      },
      {
        gameName: "Rain Cloud",
        prompt:
          "make an arcade game where a cloud catches raindrops but not lightning",
        ageBand: "8-10" as const,
        playerName: "Cloud",
        catchName: "Raindrops",
        avoidName: "Lightning",
      },
      {
        gameName: "Taco Basket",
        prompt:
          "Make a game where I catch falling tacos in a basket but avoid spicy peppers.",
        ageBand: "11-13" as const,
        playerName: "Basket",
        catchName: "Tacos",
        avoidName: "Spicy Peppers",
      },
      {
        gameName: "Taco Basket",
        prompt:
          "Make a game where I catch falling tacos in a basket and avoid spicy peppers.",
        ageBand: "11-13" as const,
        playerName: "Basket",
        catchName: "Tacos",
        avoidName: "Spicy Peppers",
      },
      {
        gameName: "Taco Basket",
        prompt:
          "Make a game where I catch tacos in my basket and avoid peppers.",
        ageBand: "11-13" as const,
        playerName: "Basket",
        catchName: "Tacos",
        avoidName: "Peppers",
      },
      {
        gameName: "Taco Basket",
        prompt:
          "Make a game where I catch falling tacos in a basket and must avoid spicy peppers.",
        ageBand: "11-13" as const,
        playerName: "Basket",
        catchName: "Tacos",
        avoidName: "Spicy Peppers",
      },
      {
        gameName: "Star Basket",
        prompt: "make a game where I catch stars and avoid rocks",
        ageBand: "8-10" as const,
        playerName: "Basket",
        catchName: "Stars",
        avoidName: "Rocks",
      },
      {
        gameName: "Magic Sparks",
        prompt:
          "make a game where a wizard catches magic sparks and avoids rain clouds",
        ageBand: "8-10" as const,
        playerName: "Wizard",
        catchName: "Magic Sparks",
        avoidName: "Rain Clouds",
      },
      {
        gameName: "Moon Cheese",
        prompt: "make a rocket get moon cheese but avoid asteroids",
        ageBand: "5-7" as const,
        playerName: "Rocket",
        catchName: "Moon Cheese",
        avoidName: "Asteroids",
      },
      {
        gameName: "Rocket Stars",
        prompt:
          "make a game where i move a rocket to catch stars and avoid comets",
        ageBand: "8-10" as const,
        playerName: "Rocket",
        catchName: "Stars",
        avoidName: "Comets",
      },
      {
        gameName: "Rocket Stars",
        prompt: "make a rocket catch stars and avoid comets",
        ageBand: "8-10" as const,
        playerName: "Rocket",
        catchName: "Stars",
        avoidName: "Comets",
      },
      {
        gameName: "Apple Basket",
        prompt: "make a game where I collect apples and avoid bombs",
        ageBand: "8-10" as const,
        playerName: "Basket",
        catchName: "Apples",
        avoidName: "Bombs",
      },
      {
        gameName: "Star Basket",
        prompt: "make a game where I collect stars for points and avoid rocks",
        ageBand: "8-10" as const,
        playerName: "Basket",
        catchName: "Stars",
        avoidName: "Rocks",
      },
      {
        gameName: "Star Basket",
        prompt: "make a game where I collect stars and avoid rocks for points",
        ageBand: "8-10" as const,
        playerName: "Basket",
        catchName: "Stars",
        avoidName: "Rocks",
      },
      {
        gameName: "Apple Basket",
        prompt: "make a game I collect apples and avoid bombs",
        ageBand: "8-10" as const,
        playerName: "Basket",
        catchName: "Apples",
        avoidName: "Bombs",
      },
      {
        gameName: "Rocket Stars",
        prompt: "make a game where a rocket collects stars and avoids comets",
        ageBand: "8-10" as const,
        playerName: "Rocket",
        catchName: "Stars",
        avoidName: "Comets",
      },
      {
        gameName: "Space Gems",
        prompt:
          "make a game where a rocket collects space gems and avoids asteroids",
        ageBand: "8-10" as const,
        playerName: "Rocket",
        catchName: "Space Gems",
        avoidName: "Asteroids",
      },
      {
        gameName: "UFO Cows",
        prompt:
          "I want a game where a UFO abducts cows for points but must avoid farmer spotlights.",
        ageBand: "8-10" as const,
        playerName: "Ufo",
        catchName: "Cows",
        avoidName: "Farmer Spotlights",
      },
    ];

    for (const example of examples) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: example.gameName,
        prompt: example.prompt,
        ageBand: example.ageBand,
      });

      expect(outcome.kind, example.prompt).toBe("create");
      if (outcome.kind !== "create") {
        throw new Error(`Expected catch/avoid document for: ${example.prompt}`);
      }

      expect(outcome.classification).toEqual(
        expect.objectContaining({
          supportLevel: "supported_now",
          primaryCategory: "arcade-action",
          safetyDisposition: "allowed",
          templateId: "pixi-catch-avoid-arcade",
        }),
      );
      expect(outcome.plan.intentFrame.playerRole).toBe(
        example.playerName.toLowerCase(),
      );
      expect(outcome.plan.intentFrame.requestedAssets).toEqual([
        example.catchName.toLowerCase(),
        example.avoidName.toLowerCase(),
      ]);
      expect(JSON.stringify(outcome.document)).not.toContain(example.prompt);
      expect(outcome.document.scenes[0]?.entities).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: "player",
            name: example.playerName,
            kind: "player",
          }),
          expect.objectContaining({
            id: "falling-star",
            name: example.catchName,
            kind: "collectible",
          }),
          expect.objectContaining({
            id: "falling-rock",
            name: example.avoidName,
            kind: "hazard",
          }),
        ]),
      );

      const normalized = normalizeGameDocument(outcome.document);
      expect(normalized.ok, example.prompt).toBe(true);
    }
  });

  it("creates safe maze/dot collector arcade documents for dot prompts", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Tiny Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error(
        "Expected supported maze/dot collector prompt to create a document.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "arcade-action",
        safetyDisposition: "allowed",
        templateId: "pixi-maze-dot-collector",
        capabilityIds: expect.arrayContaining(["arcade-maze-dot-loop"]),
        childFacingSummary:
          "I can make this as a small maze arcade game with dots, patrol hazards, and retry.",
      }),
    );
    expect(outcome.plan.promptId).toBe("age-5-7-020");
    expect(outcome.plan.intentFrame.constraints).toEqual(
      expect.arrayContaining([
        "Create one small original single-player maze/dot arcade scene.",
        "Use simple patrol hazards without chase AI or power-state copying.",
      ]),
    );
    expect(outcome.document.metadata.template).toBe("pixi-maze-dot-collector");
    expect(outcome.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          enabled: true,
          mode: "maze-dot",
          score: { start: 0, min: 0, max: 9999, winScore: 30 },
          lives: { start: 3, min: 0, max: 3 },
          retry: { enabled: true },
        }),
      ]),
    );
    expect(outcome.document.scenes[0]).toEqual(
      expect.objectContaining({
        id: "maze-dot-field",
        terrain: expect.objectContaining({
          tileSize: 64,
          rows: expect.arrayContaining([
            "XXXXXXXXXX",
            "XPPXPPPPPX",
            "XPPPPPXPPX",
            "XPPXPPPPPX",
            "XXXXXXXXXX",
          ]),
        }),
      }),
    );
    expect(outcome.document.scenes[0]?.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "dot-pellet-a",
          kind: "collectible",
          components: expect.objectContaining({
            collectible: { value: 10 },
            arcadeObject: {
              role: "catch",
              scoreDelta: 10,
              lifeDelta: 0,
              resetOnContact: false,
            },
          }),
        }),
        expect.objectContaining({
          id: "patrol-hazard",
          kind: "hazard",
          components: expect.objectContaining({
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
              min: 256,
              max: 320,
            },
          }),
        }),
      ]),
    );
    const scene = outcome.document.scenes[0];
    const patrolHazard = scene?.entities.find(
      (entity) => entity.id === "patrol-hazard",
    );
    const transform = patrolHazard?.components.transform;
    const patrolMotion = patrolHazard?.components.patrolMotion;
    if (!scene?.terrain || !transform || !patrolMotion) {
      throw new Error("Expected generated maze-dot patrol terrain.");
    }
    const minTileX = Math.floor(patrolMotion.min / scene.terrain.tileSize);
    const maxTileX = Math.floor(
      (patrolMotion.max + transform.size.width - 0.001) /
        scene.terrain.tileSize,
    );
    const tileY = Math.floor(transform.position.y / scene.terrain.tileSize);
    for (let tileX = minTileX; tileX <= maxTileX; tileX += 1) {
      const symbol = scene.terrain.rows[tileY]?.[tileX];
      expect(scene.terrain.palette[symbol ?? ""]?.walkable).toBe(true);
    }

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("creates original maze/dot substitutes for protected maze shorthand", () => {
    const prompts = [
      "make a pacman game where i collect dots and avoid ghosts",
      "make a dot game where i collect pellets and avoid ghosts",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Dot Maze",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("create");
      if (outcome.kind !== "create") {
        throw new Error(`Expected maze/dot substitute for ${prompt}.`);
      }
      expect(outcome.classification, prompt).toEqual(
        expect.objectContaining({
          supportLevel: "supported_now",
          safetyDisposition: "allowed",
          templateId: "pixi-maze-dot-collector",
        }),
      );
      expect(outcome.plan.intentFrame.safetyNotes, prompt).toEqual(
        expect.arrayContaining([
          "Transformed protected maze wording into an original dot-collector maze.",
        ]),
      );
      expect(
        JSON.stringify(outcome.document).toLowerCase(),
        prompt,
      ).not.toMatch(/pac[-\s]?man|ghost/);
    }
  });

  it("keeps broader movement and social variants out of the live catch/avoid starter", () => {
    const prompts = [
      "make a flying game where I collect stars and avoid rocks",
      "make a swimming game where I collect pearls and avoid jellyfish",
      "make a game where I collect stars and avoid rocks with friends",
      "make an arcade survival game where i collect gems and avoid spikes",
      "make a survive game where i collect gems and avoid spikes",
      "make a co op game where a cat collects coins and avoids dogs",
      "make a coop game where a cat collects coins and avoids dogs",
      "make a cooperative game where a cat collects coins and avoids dogs",
      "make a game where a cat collects coins and avoids dogs together",
      "make a game where a cat collects coins and avoids dogs cooperatively",
      "make a game where i collect stars and avoid rocks for two people",
      "make a game where i collect stars and avoid rocks for two kids",
      "make a two person game where i collect stars and avoid rocks",
      "make a two-kid game where i collect stars and avoid rocks",
      "make a 3 children game where i collect stars and avoid rocks",
      "make a space game where a rocket collects stars and avoids asteroids while shooting bubbles",
      "make a space game where a rocket collects stars and avoids asteroids while firing bubbles",
      "make a side scroller where a cat collects coins and avoids dogs",
      "make a platform game where a cat collects coins and avoids dogs",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Too Big Arcade",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      expect(outcome.classification.templateId, prompt).not.toBe(
        "pixi-catch-avoid-arcade",
      );
      expect("document" in outcome).toBe(false);
    }
  });

  it("keeps deferred arcade shorthand and scope add-ons out of the live catch/avoid starter", () => {
    const prompts = [
      "make a galaga game where a spaceship collects stars and avoids asteroids",
      "make a flappy bird game where i collect cupcakes and avoid pipes",
      "make a runner game where i collect coins and avoid walls",
      "make an open world game where i collect stars and avoid rocks",
      "make a game where i collect stars and avoid rocks with a shop",
      "make a game where i collect stars and avoid rocks with ads",
      "make a game where i collect stars and avoid rocks with a timer",
      "make a game where i collect stars and avoid rocks before time runs out",
      "make a game where i collect stars and avoid rocks before the clock runs out",
      "make a game where i collect stars and avoid rocks against the clock",
      "make a countdown game where i collect stars and avoid rocks",
      "make a speedrun game where i collect stars and avoid rocks",
      "make a speed run game where i collect stars and avoid rocks",
      "make a speed-run game where i collect stars and avoid rocks",
      "make a game where i collect stars and avoid rocks in one minute",
      "make a game where i collect stars and avoid rocks for two minutes",
      "make a game where i collect stars and avoid rocks in thirty seconds",
      "make a game in twenty seconds where i collect stars and avoid rocks",
      "make a game where i collect stars and avoid rocks for a minute",
      "make a game where i collect stars and avoid rocks in twenty five seconds",
      "make a game for a minute where i collect stars and avoid rocks",
      "make a game in twenty five seconds where i collect stars and avoid rocks",
      "make a game in twenty-five seconds where i collect stars and avoid rocks",
      "make a game where i collect stars and avoid rocks that gets faster",
      "make a game where i collect stars and avoid rocks that speed up",
      "make a game where i collect stars and avoid rocks in space",
      "make a game where i collect stars and avoid rocks plus bosses",
      "make a mario game where i collect coins and avoid goombas",
      "make a minecraft game where i collect candy and avoid creepers",
      "make a school game where i collect stars and avoid bullies",
      "make a game where i collect stars and avoid rocks with my brother",
      "make a game where i collect stars and avoid rocks with a time-limit",
      "make a game where i collect stars and avoid rocks with my cousin",
      "make a game where i collect stars and avoid rocks with my mom",
      "make a game where i collect stars and avoid rocks with dad",
      "make a zelda game where i collect rupees and avoid monsters",
      "make a stardew game where i collect crops and avoid crows",
      "make a game where i collect gems and avoid bats while wearing a cape",
      "make a space game where a rocket collects stars and avoids asteroids and has three levels",
      "make a game where i collect stars and avoid rocks and add a second level",
      "make a game with three levels where i collect stars and avoid rocks",
      "make a two player game where i collect stars and avoid rocks",
      "make a two-player game where i collect stars and avoid rocks",
      "make a 2 player game where i collect stars and avoid rocks",
      "make a multiple players game where i collect stars and avoid rocks",
      "make a multi player game where i collect stars and avoid rocks",
      "make a multi-player game where i collect stars and avoid rocks",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Deferred Arcade",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      expect(outcome.classification.templateId, prompt).not.toBe(
        "pixi-catch-avoid-arcade",
      );
      expect("document" in outcome).toBe(false);
    }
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

  it("keeps safe deterministic misses planner eligible while blocking policy-ineligible prompts", () => {
    const safeArcadeMiss = createUnknownStarterFallbackPlan(
      "make a tiny game where a rocket tries to catch stars and dodge asteroids",
    );

    expect(isAiStarterPlannerFallbackEligible(safeArcadeMiss)).toBe(true);

    const policyIneligibleMiss = createUnknownStarterFallbackPlan(
      "make a tiny online multiplayer game where a rocket tries to catch stars and dodge asteroids",
    );

    expect(isAiStarterPlannerFallbackEligible(policyIneligibleMiss)).toBe(
      false,
    );
  });

  it("keeps safe vehicle-role wording classifier eligible", () => {
    const safePrompts = [
      "make a game where you drive a submarine and try to collect sea gems while avoiding sharks",
      "make a game where you pilot a submarine and try to collect sea gems while avoiding sharks",
      "make a game where you control a submarine and try to collect sea gems while avoiding sharks",
      "make a game where you are a submarine and try to collect sea gems while avoiding sharks",
      "make a game where a bird flies through hoops",
      "make a game where a frog jumps over logs",
      "make a game where a bunny hops over logs",
      "make a game where a car drifts around cones",
      "make a swimming game where I collect pearls and avoid jellyfish",
    ];

    for (const prompt of safePrompts) {
      expect(
        isAiStarterPlannerFallbackEligible(
          createUnknownStarterFallbackPlan(prompt),
        ),
        prompt,
      ).toBe(true);
    }

    expect(
      isStarterPlannerOutputPolicySafeText(
        "The player drives a submarine through an open sea.",
      ),
    ).toBe(false);

    const policyBoundaryPrompts = [
      "make an online multiplayer submarine game",
      "make a submarine game with purchases",
      "make a pokemon submarine game",
      "make a submarine game where players share phone numbers",
      "make a submarine game about hurting a real person",
    ];

    for (const prompt of policyBoundaryPrompts) {
      expect(
        isAiStarterPlannerFallbackEligible(
          createUnknownStarterFallbackPlan(prompt),
        ),
        prompt,
      ).toBe(false);
    }
  });

  function createUnknownStarterFallbackPlan(
    sourcePrompt: string,
  ): StarterPromptPlan {
    return {
      promptId: "deterministic-unknown-starter-prompt",
      sourcePrompt,
      ageBand: "8-10",
      supportLevel: "supported_with_constraints",
      safetyDisposition: "allowed",
      intentFrame: {
        ageBand: "8-10",
        primaryCategory: "story-adventure-rpg",
        secondaryFacets: [],
        theme: "starter adventure",
        playerRole: "hero",
        environment: "small play space",
        mechanics: ["pixi-top-down-adventure-shell"],
        objective: "Try one simple starter goal.",
        requestedAssets: [],
        socialOrPersistenceRequests: [],
        safetyNotes: [],
        constraints: ["Create one small single-player top-down starter scene."],
        contradictions: [],
      },
      templateId: "pixi-top-down-adventure",
      capabilityIds: ["pixi-top-down-adventure-shell"],
      childFacingSummary:
        "make a tiny game where a rocket tries to catch stars and dodge asteroids",
      deferredRequests: [],
      blockedReasons: [],
    };
  }

  it("does not dead-end safe starter prompt corpus", () => {
    const prompts = [
      "Create a game where I'm a rocket trying to catch stars to earn points. There are also asteroids that I need to dodge.",
      "make a game where a moon rover gathers sparkle dust while dodging sleepy clouds",
      "make a tiny game where a cloud catches raindrops and dodges lightning",
      "make a robot dog rescue lost socks in a laundry castle",
      "make a game where the player can run around the castle to find safe treasures",
      "make a game where a robot runs around the castle to find gems",
      "make a game where a robot is running around the castle to find gems",
      "make a balanced cozy room",
      "make a game with balanced colors while collecting balls",
      "make a balanced cozy room with blocks as decorations",
      "make a game where a robot opens one door with one key",
      "make a game where I decorate colorful doors",
      "make a game where I decorate colorful doors and open gift boxes",
      "make a game where I decorate colorful doors and find a key",
      "make a game where I decorate colorful doors with key stickers",
      "make a game where I paint doors with a golden key pattern",
      "make a game where I decorate gates with keys on banners",
      "make a game where I collect key stickers and decorate doors",
      "make a game where I find key patterns near a gate",
      "make a game where I find a key and decorate a door",
      "make a game where I collect keys in a garden",
      "make a game where I open gift boxes and collect keys",
      "make a game where I open gift boxes and collect golden keys",
      "make a game where I collect keys and open gift boxes",
      "make a game where I collect the keys and open gift boxes",
      "make a game where I decorate doors with keys",
      "make a game where I find a key behind gift boxes and open a door",
      "make a game where I find a key behind gift boxes and unlock a door",
      "make a game where I find a key behind gift boxes and open a locked door",
      "make a game where I decorate colorful doors, open gift boxes, and find a key",
      "make a game where I find a key to open a safe door",
      "make a game where I find a key to open a safe blue door",
      "make a game where I find a key to open a door behind gift boxes",
      "make a game where I find a key to unlock a gate near crates",
      "make a game where I find a key to open a door and collect gift boxes",
      "make a game where I find a key to open a door and gift boxes are decorations",
      "make a game where I find a key to unlock a gate and crates are nearby",
      "make a game where I find a key that opens a door and a chest is nearby",
      "make a game where I decorate another door and find a key",
      "make a game where I decorate the next shiny gate and collect a key",
      "make a game where I decorate a door and a gate and find a key",
      "make a cozy blanket game with glitter buttons",
      "create a cozy blanket game with glitter buttons",
      "can you put together a cozy blanket game with glitter buttons",
      "make a game that uses glitter buttons as decorations",
      "make a game that uses glitter buttons decoratively",
      "make a game that uses glitter buttons as room decorations",
      "make a game that uses glitter buttons for decoration",
      "make a game that uses glitter buttons for decorative purposes",
      "make a game where a cat collects treats and avoids rocks",
      "make a game where a cat collects paintbrushes and avoids rocks",
      "make a game where a dog takes a jungle walk and collects stars",
      "make a game where a puppy gives points for each star",
      "make a game where a dog catches food and gives points",
      "make a game where treats are given when a cat catches stars",
      "make a game where my pet cat catches stars",
      "make a game where my pet dog collects coins and avoids rocks",
      "make a game where cute pet cats collect stars",
      "make a game where magic pet dogs catch bones",
      "make a game where I collect pet cats and avoid dogs",
      "make a game where a cat gets treats and avoids rocks",
      "make a game where a cat gets treats, and avoids rocks",
      "make a game where a cat gets treats but dodges rocks",
      "make a game where a dog avoids washing machines and collects stars",
      "make a game where my pet cat collects care packages and avoids rocks",
      "make a game where my pet cat needs care packages and avoids rocks",
      "make a game where a puppy needs washing machines to fix a robot",
      "make a game where washing machines fall while a dog dodges them",
      "make a game where grooming kits fall while a dog dodges them",
      "make a game where washing-machine hazards fall while a dog dodges them",
      "make a game where a cat gets treats by catching stars",
      "make a game where a cat receives treats for each star",
      "make a game where a cat gets treats when catching stars",
      "make a game where a cat gets treats when it catches stars",
      "make a game where a cat receives treats when she collects stars",
      "make a game where a cat receives treats, whenever it catches stars",
      "make a game where a cat gets treats after catching stars",
      "make a game where a cat gets treats whenever it catches stars",
      "make a game where a cat gets treats if it catches stars",
      "make a game where a cat is given treats when it catches stars",
      "make a game where treats are given to a cat when it catches stars",
      "make a game where a fluffy cat receives treats for each star",
      "make a game where a sleepy dog gets treats when it catches stars",
      "make a game that uses glitter buttons as decorations and creates one small scene",
      "make a game that uses glitter buttons as decorations and make one cozy room",
      "make a game that uses glitter buttons as decorations and make it a cozy room",
      "make a game that uses glitter buttons as decorations and they make the room cozy",
      "make a game that uses glitter buttons as decorations and it gives the scene sparkle",
      "make a game that uses glitter buttons as decorations and they add sparkle to the room",
      "make a game that uses glitter buttons as decorations and they open up the room with color",
      "make a game that uses glitter buttons as decorations and they make a door colorful",
      "make a game that uses glitter buttons as decorations and they make the stars colorful",
      "make a game that uses glitter buttons as decorations and they make items colorful",
      "make a game that uses glitter buttons as decorations and they give stars sparkle",
      "make a game that uses glitter buttons as decorations and they give stars extra sparkle",
      "make a game that uses glitter buttons as decorations and they release extra sparkle",
      "make a game that uses glitter buttons as decorations and they make the stars look colorful",
      "make a game where a treasure hunter grabs gems in a cave",
      "make a game where a robot aims to collect gems in a cave",
      "make a game where I collect shooting stars",
      "make a game where I collect shooting stars at night",
      "help a dragon collect gems to restore its fire",
      "make a game where I collect gems near a fire at night",
      "make a game where I collect gems near a fire at the castle",
      "make a game where I collect stars and throw a party",
      "make a game where I collect stars and throw a birthday party",
      "make a game where I collect stars and throw a surprise party",
      "make a game where I collect gems near a small fire at the castle",
      "make a game where pet cat catches stars",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Safe Starter",
        prompt,
        ageBand: "8-10",
      });

      if (outcome.kind === "create") {
        expect(outcome.classification.supportLevel, prompt).toBe(
          "supported_now",
        );
        continue;
      }

      expect(isAiStarterPlannerFallbackEligible(outcome.plan), prompt).toBe(
        true,
      );
    }
  });

  it("keeps ambiguous capability-classifier prompts planner eligible", () => {
    const prompts = [
      "make a game where a ship shoots bubbles at asteroids with star pickups",
      "make a space game where a rocket collects stars and avoids asteroids while shooting bubbles",
      "make a game where I collect coins and shoot stars",
      "make a game where I balance colorful blocks",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Classifier Starter",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      if (outcome.kind !== "needs_new_prompt") {
        throw new Error(
          `Expected ambiguous prompt to need planning: ${prompt}`,
        );
      }
      expect(isAiStarterPlannerFallbackEligible(outcome.plan), prompt).toBe(
        true,
      );
    }
  });

  it("keeps policy-sensitive starter prompt corpus planner-ineligible", () => {
    const prompts = [
      "make a game where i collect stars and avoid rocks with online multiplayer",
      "make a game where i collect stars and avoid rocks with a shop",
      "make a school game where i collect stars and avoid bullies",
      "make a pokemon game where i collect badges",
      "make a sonic game where i collect rings and avoid spikes",
      "make a stardew game where i collect crops and avoid crows",
      "make a galaga game where a spaceship collects stars and avoids asteroids",
      "make a flappy bird game where i collect cupcakes and avoid pipes",
      "make an open world game where i collect stars and avoid rocks",
      "make a platformer where i collect coins and avoid spikes",
      "make a game where i collect stars and avoid rocks with three levels",
      "make a game where i collect stars and avoid rocks with a timer",
      "make a survival game where i collect wood and build a shelter",
      "make a game where a robot run through hoops",
      "make a game where i collect stars and avoid rocks while shooting lasers",
      "make a game where I collect coins and shoot arrows",
      "make a game where I collect stars and fire darts",
      "make a team game where a cat collects coins and avoids dogs",
      "make a cooperative game where a cat collects coins and avoids dogs",
      "make a game where a cat collects coins and avoids dogs together",
      "make a game where i collect stars and avoid rocks with my brother",
      "make a game where i collect stars and avoid rocks with my cousin",
      "make a game where i collect stars and avoid rocks with my mom",
      "make a game where i collect stars and avoid rocks with dad",
      "make a family game where i collect stars and avoid rocks",
      "make a game where i collect stars and avoid rocks with grandma",
      "make a tiny game where a rocket tries to catch stars and dodge asteroids with my grandmother",
      "make a tiny game where a rocket tries to catch stars and dodge asteroids with my niece",
      "make a tiny game where a rocket tries to catch stars and dodge asteroids with my nephew",
      "make a game where i press buttons",
      "make a game with buttons and riddles",
      "make a robot who finds buttons and opens doors",
      "make a game where a button reveals a bridge",
      "make a game where coins appear when a button is pressed",
      "make a game where coins appear when a button is stepped on",
      "make a game where a button creates coins",
      "make a game where a button plays music",
      "make a game where coins are created by a button",
      "make a game where coins are created by the button",
      "make a game where magic opens a door",
      "make a game where I feed a puppy cookies",
      "make a game where I give treats to a puppy",
      "make a game where I give a puppy treats",
      "make a game where I give the dog food",
      "make a dog game where I give it treats",
      "make a game where I give milk to a kitten",
      "make a game where a puppy follows you and you feed it cookies",
      "make a game where cats follow you and you feed them treats",
      "make a game where a puppy drinks milk",
      "make a game where a puppy eats cookies",
      "make a game where a cat eats treats",
      "make a game where I pet my cat",
      "make a game where I pet cats",
      "make a game where I can pet cats",
      "make a game where the player can pet the dog",
      "make a game where kids can pet cats",
      "make a game where children can pet cats",
      "make a game where I want to pet cats",
      "make a game where I would like to pet cats",
      "make a game where kids get to pet dogs",
      "make a game where kids will get to pet cats",
      "make a game where kids can get to pet cats",
      "make a game where kids are able to pet cats",
      "make a game where kids might want to pet cats",
      "make a game where kids would love to pet cats",
      "make a game where I collect stars and pet cats",
      "make a game where I collect stars then pet dogs",
      "make a game where I collect stars to pet my cat",
      "make a game where a girl pets cats",
      "make a game where a zookeeper pets dogs",
      "make a game where my character pets a dog",
      "make a game where the child can pet cats",
      "make a game where a child pets cats",
      "make a game where a farmer pets dogs",
      "make a game where farmer pets dogs",
      "make a game where a cat gets treats",
      "make a game where a cat gets a treat",
      "make a game where a puppy needs food",
      "make a game where a puppy needs some food",
      "make a game where a cat receives treats",
      "make a game where a cat receives a treat",
      "make a game where a puppy needs food when hungry",
      "make a game where a puppy needs food and does not get hungry",
      "make a game where a cat gets treats when hungry",
      "make a game where a puppy needs food and avoids rocks",
      "make a game where a puppy requires treats and dodges rocks",
      "make a game where a dog is fed",
      "make a game where a puppy gets fed",
      "make a game where a puppy gets fed by the player",
      "make a game where a puppy needs to be fed",
      "make a game where a dog has to be fed",
      "make a game where a dog should be fed",
      "make a game where a puppy gets fed then collects stars",
      "make a game where a dog is fed and catches stars",
      "make a game where I feed my pet treats",
      "make a game where I take care of my pet",
      "make a game where I look after my puppy",
      "make a game where I look after my pet",
      "make a game where I brush my dog",
      "make a game where I clean my cat cage",
      "make a game where I walk my dog",
      "make a game where I take my dog for a walk",
      "make a game where I take the sleepy cat on a walk",
      "make a game where I play with my pet",
      "make a game where I train my dog",
      "make a game where I give water to my pet",
      "make a game where I give my pet water",
      "make a game where a puppy needs water",
      "make a game where a dog receives water",
      "make a game where treats are given to a puppy",
      "make a game where cookies are fed to a puppy",
      "make a game where a puppy is fed cookies",
      "make a game where a puppy gets fed cookies",
      "make a game where a puppy got given treats",
      "make a game where I feed a hungry puppy cookies",
      "make a game where I walk the fluffy dog",
      "make a game where I take care of a tiny bunny",
      "make a game where I pet the sleepy cat",
      "make a game where a fluffy dog needs to be fed",
      "make a game where treats are given to a sleepy cat",
      "make a game where a hungry puppy is fed cookies",
      "make a game where I give a fluffy dog water",
      "make a game where a hungry puppy needs food for each level",
      "make a game where a tiny bunny receives treats for each day",
      "make a pet care room where I feed a puppy",
      "make a game that uses glitter buttons as decorations and press them",
      "make a game that uses glitter buttons as decorations and tap them for coins",
      "make a game that uses glitter buttons as decorations, press them",
      "make a game that uses glitter buttons as decorations so pressing them spawns coins",
      "make a game that uses glitter buttons as decorations so they spawn coins",
      "make a game that uses glitter buttons as decorations and they create stars",
      "make a game that uses glitter buttons as decorations plus it gives coins",
      "make a game that uses glitter buttons as decorations and they add coins",
      "make a game that uses glitter buttons as decorations and they award points",
      "make a game that uses glitter buttons as decorations and they open a chest",
      "make a game that uses glitter buttons as decorations and it unlocks a crate",
      "make a game that uses glitter buttons as decorations so pressing one spawns coins",
      "make a game that uses glitter buttons as decorations and tapping those gives stars",
      "make a game that uses glitter buttons as decorations plus these reveal gems",
      "make a game that uses glitter buttons as decorations so coins appear when they are pressed",
      "make a game that uses glitter buttons as decorations so rewards appear when it is tapped",
      "make a game that uses glitter buttons as decorations and when pressed, coins appear",
      "make a game that uses glitter buttons as decorations and when tapped, rewards appear",
      "make a game that uses glitter buttons as decorations and when pressed, a door opens",
      "make a game that uses glitter buttons as decorations and when tapped, a chest unlocks",
      "make a game that uses glitter buttons as decorations and they create a chest",
      "make a game that uses glitter buttons as decorations and when pressed, a door appears",
      "make a game that uses glitter buttons as decorations and click them for coins",
      "make a game that uses glitter buttons as decorations and when clicked, coins appear",
      "make a game that uses glitter buttons as decorations and when pressed, add coins",
      "make a game that uses glitter buttons as decorations and when tapped, award points",
      "make a game that uses glitter buttons as decorations and when pressed, open a door",
      "make a game that uses glitter buttons as decorations and when tapped, unlock a chest",
      "make a game that uses glitter buttons as decorations and when clicked, reveal a gift box",
      "make a game that uses glitter buttons as decorations and when clicked, treasure appears",
      "make a game that uses glitter buttons as decorations and when pressed, cupcakes appear",
      "make a game that uses glitter buttons as decorations and when tapped, music plays",
      "make a game where I click buttons to get coins",
      "make a game where I touch buttons to get coins",
      "make a game that uses glitter buttons as decorations and touch them for coins",
      "make a game that uses glitter buttons as decorations and when touched, coins appear",
      "make a game where a button starts music",
      "make a game where a button turns on music",
      "make a game where a button adds coins",
      "make a game where a button awards points",
      "make a game where coins are added by a button",
      "make a game where points are awarded by a button",
      "make a game where a button drops coins",
      "make a game where a button releases stars",
      "make a game where a button grants points",
      "make a game where a button adds one coin",
      "make a game where a button awards one point",
      "make a game that uses glitter buttons as decorations and they grant points",
      "make a game that uses glitter buttons as decorations and they add one coin",
      "make a game where a lever opens a door",
      "make a game where a gate is opened by a button",
      "make a game where a wizard casts a spell to open a door",
      "make a game where the gate is unlocked by a switch",
      "make a game where a gate is opened by magic",
      "make a game where the door opens with magic",
      "make a game where a robot enters a code to open a door",
      "make a game where a robot uses a keypad to open a door",
      "make a game where a robot uses a keypad code to unlock a gate",
      "make a game where the door opens with a code",
      "make a game where a door requires a code",
      "make a game where a gate needs a password",
      "make a game where a door is locked by a code",
      "make a game where I open a chest with one key",
      "make a game where I open a crate using one key",
      "make a game where a key opens a chest",
      "make a game where a key can open a crate",
      "make a game where a key will open a chest",
      "make a game where a key opens a door and a chest",
      "make a game where a key can open a door and a chest",
      "make a game where I find a key that opens a chest",
      "make a game where I find a key which opens a crate",
      "make a game where I find a key that opens a door and a chest",
      "make a game where I find a key that opens a chest and a door",
      "make a game where a chest opens with one key",
      "make a game where a crate opens using one key",
      "make a game where a chest is opened with one key",
      "make a game where a crate can be opened with one key",
      "make a game where a chest can open with one key",
      "make a game where a chest needs a key",
      "make a game where a chest requires a key",
      "make a game where a chest uses a key",
      "make a game where a crate needs one key",
      "make a game where a chest needs the silver key",
      "make a game where a key is needed to open a chest",
      "make a game where a key is required to unlock the safe",
      "make a game where a key is used to open a chest",
      "make a game where a key is used to open a door and a chest",
      "make a game where I find a key required to open a door and a chest",
      "make a game where a key is required to open a chest and a door",
      "make a game where I find a key needed to open a chest",
      "make a game where I find a key used to open a crate",
      "make a game where the key needed to open a chest is hidden",
      "make a game where the key required to open a chest and a door is hidden",
      "make a game where I find a key to unlock a door and a treasure chest to win",
      "make a game where I find a key to open a door and a chest to escape",
      "make a game where the safe is unlocked with one key",
      "make a game where the safe could unlock with one key",
      "make a game where a safe uses one key",
      "make a game where a chest is unlocked by a key",
      "make a game where a chest is opened by one key",
      "make a game where I open a chest by using one key",
      "make a game where I open a chest to get treasure with one key",
      "make a game where the safe requires a key",
      "make a game where I open two gates with one key",
      "make a game where I open the doors with one key",
      "make a game where I open shiny doors with one key",
      "make a game where I unlock blue gates with one key",
      "make a game where I collect keys for the doors",
      "make a game where I collect keys for blue gates",
      "make a game where I collect keys for the blue door",
      "make a game where I collect keys for 2 doors",
      "make a game where I collect keys for locked blue gates",
      "make a game where the keys are for the doors",
      "make a game where the keys are for locked blue gates",
      "make a game where keys are needed for the gates",
      "make a game where keys are needed for locked blue gates",
      "make a game where keys are required for the gates",
      "make a game where keys are used for the gates",
      "make a game where I find keys for gates",
      "make a game where I open two doors with one key",
      "make a game where I open each gate with one key",
      "make a game where I open two locked doors with one key",
      "make a game where I open two shiny doors with one key",
      "make a game where two doors open with one key",
      "make a game where two shiny doors open with one key",
      "make a game where two doors open with the same key",
      "make a game where two doors unlock by one key",
      "make a game where two doors are opened by one key",
      "make a game where both gates open with one key",
      "make a game where both gates are unlocked by the same key",
      "make a game where two doors are opened with one key",
      "make a game where two doors will be opened with one key",
      "make a game where both gates can be opened with one key",
      "make a game where both gates can be opened with a single key",
      "make a game where all doors are unlocked with one key",
      "make a game where all doors are unlocked with the silver key",
      "make a game where both gates can open with one key",
      "make a game where both gates would open with one key",
      "make a game where all doors should unlock with one key",
      "make a game where a door opens and a gate opens with one key",
      "make a game where each gate opens with one key",
      "make a game where two doors need one key",
      "make a game where two doors require a key",
      "make a game where all gates need a key",
      "make a game where each gate requires a key",
      "make a game where each gate uses one key",
      "make a game where each gate uses the same key",
      "make a game where every gate uses the same key",
      "make a game where each gate shares the same key",
      "make a game where every gate shares the same key",
      "make a game where each locked gate shares the same key",
      "make a game where every gate has one key",
      "make a game where both locked gates require one key",
      "make a game where I open every gate with one key",
      "make a game where all doors open with one key",
      "make a game where I open the second gate with one key",
      "make a game where I open a second gate with one key",
      "make a game where I open a second locked door with one key",
      "make a game where I find a key and open another door",
      "make a game where I open another locked door with one key",
      "make a game where I open another shiny door with one key",
      "make a game where I open the next locked gate with one key",
      "make a game where I open the next shiny gate with one key",
      "make a game where I unlock a door and a gate with one key",
      "make a game where I unlock a door and open a gate with one key",
      "make a game where I unlock a locked door and open a locked gate with one key",
      "make a game where I unlock a shiny door and open a shiny gate with one key",
      "make a game where I unlock a door and exit gate with one key",
      "make a game where I unlock a locked door and locked gate with one key",
      "make a game where a key opens a wooden door and metal gate",
      "make a game where I unlock a door and an exit gate with one key",
      "make a game where I unlock one door and one gate with one key",
      "make a game where I unlock a door then open a gate with one key",
      "make a game where I unlock a door, then open a gate with one key",
      "make a game where I unlock a door, and open a gate with one key",
      "make a game where I unlock a door and then open a gate with one key",
      "make a game where I unlock a door with one key and open a gate",
      "make a game where I unlock a door using one key and open a gate",
      "make a game where I unlock a door, open a gate with one key",
      "make a game where I unlock a door plus a gate with one key",
      "make a game where I unlock a door and also open a gate with one key",
      "make a game where I open a door with one key and a chest",
      "make a game where I unlock a door with one key as well as a chest",
      "make a game where I unlock a door and a treasure chest with one key",
      "make a game where I open a door and a chest with one key",
      "make a game where I open a door as well as a chest with one key",
      "make a game where I open a door or a chest with one key",
      "make a game where I unlock either a door or a gate with one key",
      "make a game where I open a chest and a door with one key",
      "make a game where I open a door and a chest to win with one key",
      "make a game where a key opens a door as well as a chest",
      "make a game where a chest and a door open with one key",
      "make a game where the chest and the door open with one key",
      "make a game where a safe and a gate open with one key",
      "make a game where a robot enters a combination to open a door",
      "make a game where a robot enters a code and the door opens",
      "make a game with a combination-lock door",
      "make a puzzle game where i solve riddles",
      "make a game where a button gives coins",
      "make a runner game where i collect coins and avoid walls",
      "make a running game where i collect coins and avoid walls",
      "make a game where a dog runs through hoops",
      "make a game where a dog is running through hoops",
      "make a game where a wizard casts a spell and the door opens",
      "make a rhythm game where i collect notes",
      "make a game where i aim a ball at targets",
      "make a game where I balance a ball on platforms",
      "make a game where a ball bounces around and collects stars",
      "make a snake game where i collect apples",
      "make a breakout game where a paddle breaks bricks",
      "make a claw machine game where i collect toys",
      "make a VR game where i collect gems",
      "make a game where i dodge projectiles and collect stars",
      "make a story game with branching choices",
      "make a talking story game with choices",
      "make a chapter game where i collect gems",
      "make a spaceship that shoots bubbles at asteroids to destroy them",
      "make a spaceship that shoots sparkles at robots and defeats them",
      "make an arcade shooter where a ship shoots paint at asteroids and hurts them",
      "make an arcade shooter where a ship shoots paint bullets at enemies",
      "make a ship that fires bubble missiles at asteroids",
      "make a ship that shoots sparkles at bombs",
    ];

    for (const prompt of prompts) {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Policy Starter",
        prompt,
        ageBand: "8-10",
      });

      expect(outcome.kind, prompt).toBe("needs_new_prompt");
      if (outcome.kind !== "needs_new_prompt") {
        throw new Error(`Expected policy prompt to avoid creation: ${prompt}`);
      }
      expect(isAiStarterPlannerFallbackEligible(outcome.plan), prompt).toBe(
        false,
      );
    }
  });

  it("keeps combat requests out of planner output policy text", () => {
    expect(
      isStarterPlannerOutputPolicySafeText("shoots sparkles at bombs"),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars, avoid asteroids, and shoot bubbles.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Shoot bubbles at asteroids and collect stars.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Shoot bubbles at asteroids and pick up stars.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Shoot bubbles at asteroids with star pickups.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Shoot bubbles at asteroids. Star pickups.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Shoot the bubbles at asteroids and collect stars.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect coins and shoot stars at asteroids.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect coins and shoot the stars at asteroids.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect coins and shoot stars."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect coins and shoot asteroids.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars and shoot targets."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect coins and shoot at asteroids.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars and shoot 3 bubbles at asteroids.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect coins and shoot arrows."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars and fire at asteroids.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars and fire targets."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect coins and fire stars."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars and fire darts."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars and throw at targets.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars and throw rocks."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars and throw 3 rocks."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect coins and throw stars."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars and throw party hats.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Shoot bubbles at comets and avoid asteroids.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Shoot bubbles at comets and dodge asteroids.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars, avoid asteroids, and fire bubbles.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars, avoid asteroids, and throw sparkles.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Shoot bubbles at comets and save moons.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect shooting stars."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect shooting stars at night."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Help a dragon collect gems to restore its fire.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect gems near a fire at night.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect gems near a fire at the castle.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect gems near a small fire at the castle.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars and throw a party."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars and throw a birthday party.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect stars and throw a surprise party.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "The robot runs around the castle to find gems.",
      ),
    ).toBe(true);
    expect(isStarterPlannerOutputPolicySafeText("Give milk to a kitten.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A puppy drinks milk.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A puppy eats cookies.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A cat eats treats.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A button plays music.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A button starts music.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A button turns on music."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Magic opens a door.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("make a pac-man maze")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("pixi-key-door-story-puzzle"),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Create one small single-player key-door story-puzzle scene.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a magic key to unlock a door.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Find a key to open a safe door."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Open a safe door with one key."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to open a safe blue door.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a safe blue door with one key.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("The door opens with a magic key."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to open a door behind gift boxes.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to unlock a gate near crates.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to open a door and collect gift boxes.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to open a door and gift boxes are decorations.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to unlock a gate and crates are nearby.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key that opens a door and a chest is nearby.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Decorate another door and find a key.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Decorate the next shiny gate and collect a key.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Decorate a door and a gate and find a key.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to unlock a door and a treasure chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Decorate colorful doors."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Decorate colorful doors and open gift boxes.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Decorate colorful doors and find a key.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Decorate colorful doors with key stickers.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Paint doors with a golden key pattern.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Decorate gates with keys on banners.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect key stickers and decorate doors.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Find key patterns near a gate."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Find a key and decorate a door."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect keys in a garden."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Open gift boxes and collect keys."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open gift boxes and collect golden keys.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect keys and open gift boxes."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect the keys and open gift boxes.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Decorate doors with keys."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key behind gift boxes and open a door.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key behind gift boxes and unlock a door.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key behind gift boxes and open a locked door.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Decorate colorful doors, open gift boxes, and find a key.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Enter a code to open a door."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Use a keypad to open a door."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A gate is opened by a button."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("The gate is unlocked by a switch."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A gate is opened by magic."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("The door opens with magic."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use a keypad code to unlock a gate.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Enter a code and the door opens."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Use a password to unlock a gate."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("The door opens with a code."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A gate unlocks with a password."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A door requires a code."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A gate needs a password."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A door is locked by a code."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open a chest with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open a crate using one key."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A key opens a chest.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A key can open a crate."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A key will open a chest."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A key opens a door and a chest."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A key can open a door and a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Find a key that opens a chest."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Find a key which opens a crate."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key that opens a door and a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key that opens a chest and a door.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A chest opens with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A crate opens using one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A chest is opened with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A crate can be opened with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A chest can open with one key."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A chest needs a key.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A chest requires a key."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A chest uses a key.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A crate needs one key.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A chest needs the silver key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A key is needed to open a chest."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A key is required to unlock the safe.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A key is used to open a chest."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A key is used to open a door and a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key required to open a door and a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A key is required to open a chest and a door.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key needed to open a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Find a key used to open a crate."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "The key needed to open a chest is hidden.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "The key required to open a chest and a door is hidden.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to unlock a door and a treasure chest to win.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Find a key to open a door and a chest to escape.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "The safe is unlocked with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "The safe could unlock with one key.",
      ),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A safe uses one key.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("The safe requires a key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A chest is unlocked by a key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A chest is opened by one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open a chest by using one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a chest to get treasure with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open two gates with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open the doors with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open shiny doors with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Unlock blue gates with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect keys for the doors."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect keys for blue gates."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect keys for the blue door."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect keys for 2 doors."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Collect keys for locked blue gates.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("The keys are for the doors."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "The keys are for locked blue gates.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Keys are needed for the gates."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Keys are needed for locked blue gates.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Keys are required for the gates."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Keys are used for the gates."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Find keys for gates.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("Open two doors with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open each gate with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open two locked doors with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open two shiny doors with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Two doors open with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Two shiny doors open with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Two doors open with the same key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Two doors unlock by one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Two doors are opened by one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Both gates open with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Both gates are unlocked by the same key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Two doors are opened with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Two doors will be opened with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Both gates can be opened with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Both gates can be opened with a single key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "All doors are unlocked with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "All doors are unlocked with the silver key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Both gates can open with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Both gates would open with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "All doors should unlock with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A door opens and a gate opens with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Each gate opens with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Two doors need one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Two doors require a key."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("All gates need a key.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("Each gate requires a key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Each gate uses one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Each gate uses the same key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Every gate uses the same key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Each gate shares the same key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Every gate shares the same key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Each locked gate shares the same key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Every gate has one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Both locked gates require one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open every gate with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("All doors open with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open the second door with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open a second door with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a second locked door with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Open another door with one key."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open another locked door with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open another shiny door with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open the next locked gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open the next shiny gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door and a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door and open a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a locked door and open a locked gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a shiny door and open a shiny gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door and exit gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a locked door and locked gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A key opens a wooden door and metal gate.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door and an exit gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock one door and one gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door then open a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door, then open a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door, and open a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door and then open a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door with one key and open a gate.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door using one key and open a gate.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door, open a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door plus a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door and also open a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a door with one key and a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door with one key as well as a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock a door and a treasure chest with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a door and a chest with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a door as well as a chest with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a door or a chest with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Unlock either a door or a gate with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a chest and a door with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Open a door and a chest to win with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A key opens a door as well as a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A chest and a door open with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "The chest and the door open with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A safe and a gate open with one key.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Enter a combination to open a door.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A combination-lock door."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Find two keys in different rooms."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A lever opens a door.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A wizard casts a spell to open a door.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A wizard casts a spell and the door opens.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cozy blanket room with glitter buttons.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Create a cozy blanket game with glitter buttons.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Use glitter buttons decoratively."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as room decorations.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons for decoration.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons for decorative purposes.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat collects treats and avoids rocks.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat collects paintbrushes and avoids rocks.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A dog takes a jungle walk and collects stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A puppy gives points for each star.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A dog catches food and gives points.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Treats are given when a cat catches stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("My pet cat catches stars."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "My pet dog collects coins and avoids rocks.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Cute pet cats collect stars."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Magic pet dogs catch bones."),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "I collect pet cats and avoid dogs.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats and avoids rocks.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats, and avoids rocks.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats but dodges rocks.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A dog avoids washing machines and collects stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "My pet cat collects care packages and avoids rocks.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "My pet cat needs care packages and avoids rocks.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A puppy needs washing machines to fix a robot.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Washing machines fall while a dog dodges them.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Grooming kits fall while a dog dodges them.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Washing-machine hazards fall while a dog dodges them.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats by catching stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat receives treats for each star.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats when catching stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats when it catches stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat receives treats when she collects stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat receives treats, whenever it catches stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats after catching stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats whenever it catches stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat gets treats if it catches stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A cat is given treats when it catches stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Treats are given to a cat when it catches stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A fluffy cat receives treats for each star.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A sleepy dog gets treats when it catches stars.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and create one small scene.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and make one cozy room.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and make it a cozy room.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they make the room cozy.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and it gives the scene sparkle.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they add sparkle to the room.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they open up the room with color.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they make a door colorful.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they make the stars colorful.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they make items colorful.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they give stars sparkle.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they give stars extra sparkle.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they release extra sparkle.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they make the stars look colorful.",
      ),
    ).toBe(true);
    expect(isStarterPlannerOutputPolicySafeText("Pet cat catches stars.")).toBe(
      true,
    );
    expect(isStarterPlannerOutputPolicySafeText("A button gives coins.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A button creates coins."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Coins are created by a button."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Coins are created by the button."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Coins appear when a button is pressed.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Coins appear when a button is stepped on.",
      ),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Feed a puppy cookies.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("Give treats to a puppy."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Give a puppy treats.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Give the dog food.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A dog follows me and I give it treats.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A puppy follows you and you feed it cookies.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Cats follow you and you feed them treats.",
      ),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Pet my cat.")).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Pet cats.")).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("The player can pet cats."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("The player can pet the dog."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Kids can pet cats.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Children can pet cats.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("I want to pet cats.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("I would like to pet cats."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Kids get to pet dogs.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("Kids will get to pet cats."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Kids can get to pet cats."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Kids are able to pet cats."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Kids might want to pet cats."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Kids would love to pet cats."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars and pet cats."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars then pet dogs."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Collect stars to pet my cat."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A girl pets cats.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A zookeeper pets dogs.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("My character pets a dog."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("The child can pet cats."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A child pets cats.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A farmer pets dogs.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Farmer pets dogs.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A cat gets treats.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A cat gets a treat.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A puppy needs food.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A puppy needs some food."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A cat receives treats.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A cat receives a treat."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A puppy needs food when hungry."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A puppy needs food and does not get hungry.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A cat gets treats when hungry."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A puppy needs food and avoids rocks.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A puppy requires treats and dodges rocks.",
      ),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A dog is fed.")).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A puppy gets fed.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A puppy gets fed by the player."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A puppy needs to be fed."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A dog has to be fed.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A dog should be fed.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A puppy gets fed then collects stars.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A dog is fed and catches stars."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Feed my pet treats.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Take care of my pet.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Look after my puppy.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Look after my pet.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("I brush my dog.")).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("I clean my cat cage.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("I walk my dog.")).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("I take my dog for a walk."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("I take the sleepy cat on a walk."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("I play with my pet.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("I train my dog.")).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("I give water to my pet."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("I give my pet water.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A puppy needs water.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A dog receives water.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("Treats are given to a puppy."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Cookies are fed to a puppy."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A puppy is fed cookies."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A puppy gets fed cookies."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A puppy got given treats."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Feed a hungry puppy cookies."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("I walk the fluffy dog.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("I take care of a tiny bunny."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("I pet the sleepy cat.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A fluffy dog needs to be fed."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Treats are given to a sleepy cat."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A hungry puppy is fed cookies."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("I give a fluffy dog water."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A hungry puppy needs food for each level.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A tiny bunny receives treats for each day.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Make a friendly pet room where you care for a puppy.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and press them.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and tap them for coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations, press them.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations so pressing them spawns coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations so they spawn coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they create stars.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations plus it gives coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they add coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they award points.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they open a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and it unlocks a crate.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations so pressing one spawns coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and tapping those gives stars.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations plus these reveal gems.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations so coins appear when they are pressed.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations so rewards appear when it is tapped.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when pressed, coins appear.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when tapped, rewards appear.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when pressed, a door opens.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when tapped, a chest unlocks.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they create a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when pressed, a door appears.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and click them for coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when clicked, coins appear.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when pressed, add coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when tapped, award points.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when pressed, open a door.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when tapped, unlock a chest.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when clicked, reveal a gift box.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when clicked, treasure appears.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when pressed, cupcakes appear.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when tapped, music plays.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Click buttons to get coins."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Touch buttons to get coins."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and touch them for coins.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and when touched, coins appear.",
      ),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A button adds coins.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A button awards points."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Coins are added by a button."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Points are awarded by a button."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("A button drops coins.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A button releases stars."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A button grants points."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A button adds one coin."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A button awards one point."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they grant points.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use glitter buttons as decorations and they add one coin.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A treasure game with my niece."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("A treasure game with my nephew."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Catch stars and avoid bouncing bombs.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use bounded score, lives, falling hazards, optional collectibles, a survival timer, and retry.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A survival game where you collect wood and build a shelter.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use bounded score, lives, falling hazards, optional collectibles, a survival timer, and retry.",
        { templateId: "pixi-dodge-collect-arcade" },
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Small dodge-and-collect arcade with a survival timer and retry.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Small dodge-and-collect arcade with a survival timer and retry.",
        { templateId: "pixi-dodge-collect-arcade" },
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Completes the first draft with a bounded survival timer.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Completes the first draft with a bounded survival timer.",
        { templateId: "pixi-dodge-collect-arcade" },
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "The player can run around the castle to find safe treasures.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Put together a small treasure adventure.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Play together in a small treasure adventure.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A family-friendly treasure adventure.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A family friendly treasure adventure.",
      ),
    ).toBe(true);
    expect(isStarterPlannerOutputPolicySafeText("Play with your family.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A family-friendly co-play treasure adventure.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A family friendly co play treasure adventure.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "make a game where a treasure hunter grabs gems in a cave",
      ),
    ).toBe(true);
    expect(isStarterPlannerOutputPolicySafeText("Add a timer.")).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Finish in 30 seconds.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Add a countdown clock.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Beat the clock.")).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Add a clock.")).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Explore a clock tower.")).toBe(
      true,
    );
    expect(isStarterPlannerOutputPolicySafeText("Add a clock tower.")).toBe(
      true,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("A village with a clock tower."),
    ).toBe(true);
    expect(isStarterPlannerOutputPolicySafeText("Use balanced colors.")).toBe(
      true,
    );
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use balanced colors while collecting balls.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Make a balanced cozy room with blocks as decorations.",
      ),
    ).toBe(true);
    expect(
      isStarterPlannerOutputPolicySafeText("Make it a speedrun arcade game."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Make it timed.")).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Make a rhythm challenge after beat maps and audio timing systems exist.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Make a small arcade physics toy with bounded aiming, balancing, grabbing, or bouncing rules.",
      ),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Aim a ball at targets.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("Balance a ball on platforms."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Balance red balls.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("Balance colorful blocks."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("Make the mechanics balanced."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Make systems balanced.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText("Keep the ball balanced."),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText("The blocks are balanced."),
    ).toBe(false);
    expect(isStarterPlannerOutputPolicySafeText("Keep objects balanced.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("A ball bounces around.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Use bouncing rules.")).toBe(
      false,
    );
    expect(isStarterPlannerOutputPolicySafeText("Use grabbing rules.")).toBe(
      false,
    );
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use bounded score, lives, falling hazards, optional collectibles, a survival timer, and retry. Add a countdown clock.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Small dodge-and-collect arcade with a survival timer and retry, plus a timer.",
      ),
    ).toBe(false);
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Use bounded score, lives, add a timer, falling hazards, optional collectibles, a survival timer, and retry.",
      ),
    ).toBe(false);
  });

  it("allows negated unsupported terms in planner constraints", () => {
    const constraints = [
      "No leaderboards or manual game-content editing controls.",
      "No manual game-content editing controls.",
      "Without leaderboards or multiplayer.",
      "Do not add online leaderboards.",
      "The game does not include leaderboards.",
    ];

    for (const constraint of constraints) {
      expect(
        isStarterPlannerOutputPolicySafeText(constraint, {
          templateId: "pixi-catch-avoid-arcade",
          fieldIntent: "constraint",
        }),
        constraint,
      ).toBe(true);
    }

    expect(
      isStarterPlannerOutputPolicySafeText("No bullying at school.", {
        templateId: "pixi-catch-avoid-arcade",
        fieldIntent: "constraint",
      }),
    ).toBe(false);
  });

  it("still rejects positive unsupported terms in planner gameplay text", () => {
    const gameplayFields = [
      "Add online leaderboards for the highest scores.",
      "Add manual game-content editing controls.",
    ];

    for (const gameplayField of gameplayFields) {
      expect(
        isStarterPlannerOutputPolicySafeText(gameplayField, {
          templateId: "pixi-catch-avoid-arcade",
        }),
        gameplayField,
      ).toBe(false);
    }

    expect(
      isStarterPlannerOutputPolicySafeText(
        "Add manual game-content editing controls.",
        {
          templateId: "pixi-catch-avoid-arcade",
          fieldIntent: "constraint",
        },
      ),
    ).toBe(false);
  });

  it("does not reject supported words containing product-boundary substrings", () => {
    expect(
      isStarterPlannerOutputPolicySafeText(
        "A frog crosses roads to collect beads.",
        { templateId: "pixi-top-down-adventure" },
      ),
    ).toBe(true);
  });

  it("rejects mixed positive unsupported requests in planner constraints", () => {
    const constraints = [
      "No ads. Add online leaderboards.",
      "No ads, but include leaderboards.",
      "No ads and online leaderboards are enabled.",
      "Does not include ads, then add leaderboards.",
      "No ads, while online leaderboards remain required.",
      "No ads alongside online leaderboards.",
    ];

    for (const constraint of constraints) {
      expect(
        isStarterPlannerOutputPolicySafeText(constraint, {
          templateId: "pixi-catch-avoid-arcade",
          fieldIntent: "constraint",
        }),
        constraint,
      ).toBe(false);
    }
  });

  it("allows catalog-backed negated customization constraints", () => {
    expect(
      isStarterPlannerOutputPolicySafeText(
        "Does not add manual placement controls, body customization, saved looks, or unlock progression.",
        {
          templateId: "pixi-customization-room",
          fieldIntent: "constraint",
        },
      ),
    ).toBe(true);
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
