import { afterEach, describe, expect, it, vi } from "vitest";

import { normalizeGameDocument } from "@/lib/game-engine/document";
import { loadGeneratedSemanticAssetIndex } from "@/lib/game-engine/semantic-assets/generatedIndex.server";
import type { EmbeddingClient } from "@/lib/game-engine/semantic-assets/types";

import {
  buildRuntimeSemanticArcadeDocument,
  buildSemanticArcadeDocument,
} from "./semanticDodgeCollectGeneration.server";
import type {
  CatchAvoidSemanticIntent,
  CustomizationRoomSemanticIntent,
  DodgeCollectSemanticIntent,
  KeyDoorPuzzleSemanticIntent,
  MazeDotCollectorSemanticIntent,
  SoftShooterSemanticIntent,
  TopDownAdventureSemanticIntent,
} from "./semanticIntent";
import { interpretSemanticStarterPrompt } from "./semanticInterpreter";
import type { StarterPromptPlan } from "./types";

afterEach(() => {
  vi.unstubAllEnvs();
});

const intent: DodgeCollectSemanticIntent = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "dodge_collect",
  suggestedGameName: "Lantern Sled Run",
  childFacingSummary:
    "Guide a sled courier through snowy mountains, collect lanterns, and dodge snow clumps.",
  theme: description("cozy winter delivery adventure"),
  environment: description("snowy mountain trail"),
  player: description("sled courier"),
  collectible: description("lantern token"),
  requestedHazardCount: 1,
  hazards: [{ ...description("snow clump"), key: "snow-clump" }],
};

const plan: StarterPromptPlan = {
  promptId: "ai-semantic-dodge-collect",
  sourcePrompt:
    "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
  ageBand: "8-10",
  supportLevel: "supported_now",
  safetyDisposition: "allowed",
  intentFrame: {
    ageBand: "8-10",
    primaryCategory: "arcade-action",
    secondaryFacets: [],
    theme: intent.theme.description,
    playerRole: intent.player.description,
    environment: intent.environment.description,
    mechanics: ["arcade-dodge-collect-loop"],
    objective: intent.childFacingSummary,
    requestedAssets: [],
    socialOrPersistenceRequests: [],
    safetyNotes: [],
    contradictions: [],
    constraints: ["Create one small single-player dodge-and-collect scene."],
  },
  templateId: "pixi-dodge-collect-arcade",
  capabilityIds: ["arcade-dodge-collect-loop"],
  childFacingSummary: intent.childFacingSummary,
  deferredRequests: [],
  blockedReasons: [],
};

const catchIntent: CatchAvoidSemanticIntent = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "catch_avoid",
  suggestedGameName: "Berry Tart Catch",
  childFacingSummary:
    "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast and flour puffs.",
  theme: description("cheerful bakery parade"),
  environment: description("warm bakery lane"),
  player: description("mixing bowl catcher"),
  catchObject: description("berry tart"),
  requestedHazardCount: 2,
  hazards: [
    { ...description("burnt toast"), key: "burnt-toast" },
    { ...description("flour puff"), key: "flour-puff" },
  ],
};

const tunedCatchIntent: CatchAvoidSemanticIntent = {
  ...catchIntent,
  childFacingSummary:
    "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast, flour puffs, and icy gusts.",
  requestedHazardCount: 3,
  hazards: [
    { ...catchIntent.hazards[0]!, speedHint: "slow" },
    catchIntent.hazards[1]!,
    {
      ...description("icy gust"),
      key: "icy-gust",
      speedHint: "fast",
      motionHint: "weave",
    },
  ],
  tuning: {
    difficulty: "very-hard",
    maxConcurrent: 3,
    frequency: "frequent",
    globalSpeed: "fast",
    movementVariety: "varied",
  },
};

const catchPlan: StarterPromptPlan = {
  ...plan,
  promptId: "ai-semantic-catch-avoid",
  sourcePrompt:
    "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast and flour puffs.",
  intentFrame: {
    ...plan.intentFrame,
    theme: catchIntent.theme.description,
    playerRole: catchIntent.player.description,
    environment: catchIntent.environment.description,
    mechanics: ["arcade-catch-avoid-loop"],
    objective: catchIntent.childFacingSummary,
    constraints: ["Create one bounded single-player catch-and-avoid scene."],
  },
  templateId: "pixi-catch-avoid-arcade",
  capabilityIds: ["arcade-catch-avoid-loop"],
  childFacingSummary: catchIntent.childFacingSummary,
};

const softShooterIntent: SoftShooterSemanticIntent = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "soft_shooter",
  suggestedGameName: "Moonlight Sound Patrol",
  childFacingSummary:
    "Guide a star drum catcher and launch sound waves at sleepy clouds.",
  theme: description("moonlight music festival"),
  environment: description("moonlit festival playfield"),
  player: description("star drum catcher"),
  projectile: description("sound wave"),
  target: description("sleepy cloud"),
};

const softShooterPlan: StarterPromptPlan = {
  ...plan,
  promptId: "semantic-ai-soft-shooter",
  sourcePrompt:
    "Make a moonlight music game where a star drum catcher sends sound waves toward sleepy clouds.",
  intentFrame: {
    ...plan.intentFrame,
    theme: softShooterIntent.theme.description,
    playerRole: softShooterIntent.player.description,
    environment: softShooterIntent.environment.description,
    mechanics: ["arcade-soft-shooter-loop"],
    objective: softShooterIntent.childFacingSummary,
    requestedAssets: [
      softShooterIntent.environment.description,
      softShooterIntent.player.description,
      softShooterIntent.projectile.description,
      softShooterIntent.target.description,
    ],
    constraints: ["Create one small single-player soft-shooter arcade scene."],
  },
  templateId: "pixi-soft-shooter-arcade",
  capabilityIds: ["arcade-soft-shooter-loop"],
  childFacingSummary: softShooterIntent.childFacingSummary,
};

describe("buildSemanticArcadeDocument", () => {
  it.each([
    {
      family: "top_down_adventure",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "top_down_adventure",
        suggestedGameName: "Coral Cove Rescue",
        childFacingSummary:
          "Guide a reef diver, meet a reef guide, find a pearl shell, and reach the tide door.",
        theme: description("coral cove adventure"),
        environment: description("reef lagoon"),
        player: description("reef diver"),
        guide: description("reef guide"),
        questItem: description("pearl shell"),
        goal: description("tide door"),
      } satisfies TopDownAdventureSemanticIntent,
      templateId: "pixi-top-down-adventure",
      capabilityId: "pixi-top-down-adventure-shell",
      expectedEntities: {
        player: "coral-cove-diver-01",
        "helper-npc": "coral-cove-guide-01",
        "quest-item": "pearl-shell-01",
        "story-goal": "tide-door-01",
      },
    },
    {
      family: "maze_dot_collector",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "maze_dot_collector",
        suggestedGameName: "Bakery Treat Maze",
        childFacingSummary:
          "Guide a mixing bowl through a bakery maze, collect berry tarts, and avoid burnt toast.",
        theme: description("cheerful bakery maze"),
        environment: description("warm bakery lane"),
        player: description("mixing bowl catcher"),
        pickup: description("berry tart"),
        patrol: description("burnt toast"),
      } satisfies MazeDotCollectorSemanticIntent,
      templateId: "pixi-maze-dot-collector",
      capabilityId: "arcade-maze-dot-loop",
      expectedEntities: {
        "arcade-background": "bakery-parade-warm-bakery-lane-01",
        player: "bakery-parade-mixing-bowl-catcher-01",
        "dot-pellet-a": "bakery-parade-berry-tart-01",
        "patrol-hazard": "bakery-parade-burnt-toast-01",
      },
    },
    {
      family: "key_door_puzzle",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "key_door_puzzle",
        suggestedGameName: "Pearl Tide Door",
        childFacingSummary:
          "Guide a reef diver, find a pearl shell key, and open the tide door.",
        theme: description("coral cove key quest"),
        environment: description("reef lagoon"),
        player: description("reef diver"),
        key: description("pearl shell"),
        gate: description("tide door"),
      } satisfies KeyDoorPuzzleSemanticIntent,
      templateId: "pixi-key-door-story-puzzle",
      capabilityId: "pixi-key-door-story-puzzle",
      expectedEntities: {
        player: "coral-cove-diver-01",
        "key-pickup": "pearl-shell-01",
        "locked-gate": "tide-door-01",
      },
    },
    {
      family: "customization_room",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "customization_room",
        suggestedGameName: "Coral Lantern Room",
        childFacingSummary:
          "Guide a reef diver through a lagoon room decorated with coral lanterns.",
        theme: description("coral cove decorating"),
        environment: description("reef lagoon room"),
        player: description("reef diver"),
        decoration: description("coral lantern"),
      } satisfies CustomizationRoomSemanticIntent,
      templateId: "pixi-customization-room",
      capabilityId: "safe-customization-asset-swaps",
      expectedEntities: {
        player: "coral-cove-diver-01",
        "starter-mushroom-decoration": "coral-lantern-01",
      },
    },
  ])(
    "creates the $family template from role-compatible semantic assets",
    async ({
      intent: familyIntent,
      templateId,
      capabilityId,
      expectedEntities,
    }) => {
      const index = loadGeneratedSemanticAssetIndex();
      const idsByDescription = new Map<string, string>([
        ["reef diver", "coral-cove-diver-01"],
        ["reef guide", "coral-cove-guide-01"],
        ["pearl shell", "pearl-shell-01"],
        ["tide door", "tide-door-01"],
        ["warm bakery lane", "bakery-parade-warm-bakery-lane-01"],
        ["mixing bowl catcher", "bakery-parade-mixing-bowl-catcher-01"],
        ["berry tart", "bakery-parade-berry-tart-01"],
        ["burnt toast", "bakery-parade-burnt-toast-01"],
        ["coral lantern", "coral-lantern-01"],
      ]);
      const vectors = new Map(
        index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
      );
      const embeddingClient: EmbeddingClient = {
        model: index.model,
        dimensions: index.dimensions,
        async embed() {
          throw new Error("Semantic role queries must be batched.");
        },
        embedMany: vi.fn(async (inputs: readonly string[]) =>
          inputs.map((input) => {
            const id = idsByDescription.get(input.split(" | ")[0] ?? "");
            const vector = id ? vectors.get(id) : undefined;
            if (!vector) throw new Error(`Unexpected semantic query: ${input}`);
            return vector;
          }),
        ),
      };
      const familyPlan: StarterPromptPlan = {
        ...plan,
        promptId: `semantic-ai-${familyIntent.family}`,
        sourcePrompt: familyIntent.childFacingSummary,
        intentFrame: {
          ...plan.intentFrame,
          primaryCategory:
            familyIntent.family === "customization_room"
              ? "customization-style"
              : familyIntent.family === "maze_dot_collector"
                ? "arcade-action"
                : "story-adventure-rpg",
          theme: familyIntent.theme.description,
          playerRole: familyIntent.player.description,
          environment: familyIntent.environment.description,
          mechanics: [capabilityId],
          objective: familyIntent.childFacingSummary,
          constraints: [],
        },
        templateId,
        capabilityIds: [capabilityId],
        childFacingSummary: familyIntent.childFacingSummary,
      };

      const result = await buildSemanticArcadeDocument({
        gameName: familyIntent.suggestedGameName,
        plan: familyPlan,
        intent: familyIntent,
        embeddingClient,
        index,
      });

      expect(result.kind).toBe("created");
      if (result.kind !== "created") return;
      const assetsById = new Map(
        result.document.assets.map((asset) => [asset.id, asset]),
      );
      const entities = result.document.scenes.flatMap(
        (scene) => scene.entities,
      );
      const actual = Object.fromEntries(
        Object.keys(expectedEntities).map((entityId) => {
          const visual = entities.find((entity) => entity.id === entityId)
            ?.components.visual;
          const assetId = visual?.mode === "asset" ? visual.assetId : undefined;
          return [
            entityId,
            assetId
              ? assetsById.get(assetId)?.source?.catalogAssetId
              : undefined,
          ];
        }),
      );
      expect(actual).toEqual(expectedEntities);
      const scene = result.document.scenes.find(
        (candidate) => candidate.id === result.document.startSceneId,
      );
      const entity = (id: string) =>
        scene?.entities.find((candidate) => candidate.id === id);
      switch (familyIntent.family) {
        case "top_down_adventure":
          expect(scene?.name).toBe("Reef Lagoon");
          expect(entity("player")?.name).toBe("Reef Diver");
          expect(entity("helper-npc")?.name).toBe("Reef Guide");
          expect(entity("quest-item")?.name).toBe("Pearl Shell");
          expect(entity("story-goal")?.name).toBe("Tide Door");
          break;
        case "maze_dot_collector":
          expect(scene?.name).toBe("Warm Bakery Lane");
          expect(entity("player")?.name).toBe("Mixing Bowl Catcher");
          expect(entity("dot-pellet-a")?.name).toBe("Berry Tart");
          expect(entity("patrol-hazard")?.name).toBe("Burnt Toast");
          break;
        case "key_door_puzzle":
          expect(scene?.name).toBe("Reef Lagoon");
          expect(entity("key-door-guide")?.components.dialogue?.lines).toEqual([
            "Find the Pearl Shell and open the Tide Door.",
          ]);
          expect(entity("locked-gate")?.components.goal).toMatchObject({
            lockedPrompt: "The Tide Door needs the Pearl Shell.",
            successPrompt: "You opened the Tide Door.",
          });
          break;
        case "customization_room":
          expect(scene?.name).toBe("Reef Lagoon Room");
          expect(scene?.themeId).not.toBe("day-forest");
          expect(scene?.world.backgroundColor).not.toBe("#8fcf7a");
          expect(
            entity("customization-guide")?.components.dialogue?.lines,
          ).toEqual(["Decorate the Reef Lagoon Room with the Coral Lantern."]);
          break;
      }
      expect(normalizeGameDocument(result.document).ok).toBe(true);
      expect(embeddingClient.embedMany).toHaveBeenCalledOnce();
    },
  );

  it("builds a soft-shooter document from all four resolved semantic roles", async () => {
    const index = loadGeneratedSemanticAssetIndex();

    const result = await buildSemanticArcadeDocument({
      gameName: softShooterIntent.suggestedGameName,
      plan: softShooterPlan,
      intent: softShooterIntent,
      embeddingClient: softShooterEmbeddingClient(index),
      index,
    });

    expect(result.kind).toBe("created");
    if (result.kind !== "created") return;
    const assetsById = new Map(
      result.document.assets.map((asset) => [asset.id, asset]),
    );
    const scene = result.document.scenes.find(
      (candidate) => candidate.id === result.document.startSceneId,
    );
    const sourceCatalogId = (entityId: string) => {
      const visual = scene?.entities.find((entity) => entity.id === entityId)
        ?.components.visual;
      const assetId = visual?.mode === "asset" ? visual.assetId : undefined;
      return assetId
        ? assetsById.get(assetId)?.source?.catalogAssetId
        : undefined;
    };
    expect(sourceCatalogId("player")).toBe(
      "moonlight-music-festival-star-drum-catcher-01",
    );
    expect(sourceCatalogId("sparkle-shot")).toBe(
      "moonlight-music-festival-sound-wave-01",
    );
    expect(sourceCatalogId("incoming-asteroid")).toBe(
      "moonlight-music-festival-sleepy-cloud-01",
    );
    expect(sourceCatalogId("arcade-background")).toBe(
      "moonlight-music-festival-moonlit-festival-01",
    );
  });

  it("batches all semantic asset queries in one embedding request", async () => {
    const interpretation = await interpretSemanticStarterPrompt(
      { prompt: plan.sourcePrompt, ageBand: plan.ageBand },
      {
        provider: async () =>
          JSON.stringify({
            ...intent,
            hazards: intent.hazards.map((hazard) => ({
              description: hazard.description,
              synonyms: hazard.synonyms,
              visualQualifiers: hazard.visualQualifiers,
            })),
          }),
      },
    );
    if (
      interpretation.kind !== "intent" ||
      interpretation.intent.supportDisposition !== "supported"
    ) {
      throw new Error("Expected the fake interpreter to return an intent.");
    }
    const index = loadGeneratedSemanticAssetIndex();
    const vectors = new Map(
      index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
    );
    const idsByDescription = new Map([
      [intent.environment.description, "snowy-summit-courier-summit-trail-01"],
      [intent.player.description, "snowy-summit-courier-sled-courier-01"],
      [intent.collectible.description, "snowy-summit-courier-lantern-token-01"],
      [intent.hazards[0]!.description, "snowy-summit-courier-snow-clump-01"],
    ]);
    const fakeEmbedder: EmbeddingClient = {
      model: index.model,
      dimensions: index.dimensions,
      async embed() {
        throw new Error("Runtime semantic queries must be batched.");
      },
      embedMany: vi.fn(async (inputs: readonly string[]) =>
        inputs.map((input) => {
          const id = [...idsByDescription].find(([description]) =>
            input.startsWith(description),
          )?.[1];
          const vector = id ? vectors.get(id) : undefined;
          if (!vector) throw new Error(`Unexpected semantic query: ${input}`);
          return vector;
        }),
      ),
    };

    const result = await buildSemanticArcadeDocument({
      gameName: "Lantern Sled Run",
      plan,
      intent: interpretation.intent,
      embeddingClient: fakeEmbedder,
    });

    expect(result.kind).toBe("created");
    expect(fakeEmbedder.embedMany).toHaveBeenCalledOnce();
    expect(vi.mocked(fakeEmbedder.embedMany).mock.calls[0]?.[0]).toHaveLength(
      4,
    );
    if (result.kind !== "created") return;
    const assetsById = new Map(
      result.document.assets.map((asset) => [asset.id, asset]),
    );
    const entities = result.document.scenes[0]?.entities ?? [];
    const catalogIdForEntity = (entityId: string) => {
      const visual = entities.find((entity) => entity.id === entityId)
        ?.components.visual;
      const assetId = visual?.mode === "asset" ? visual.assetId : undefined;
      return assetId
        ? assetsById.get(assetId)?.source?.catalogAssetId
        : undefined;
    };
    expect({
      environment: catalogIdForEntity("arcade-background"),
      player: catalogIdForEntity("player"),
      collectible: catalogIdForEntity("falling-crystal"),
      hazard: catalogIdForEntity("falling-hazard"),
    }).toEqual({
      environment: "snowy-summit-courier-summit-trail-01",
      player: "snowy-summit-courier-sled-courier-01",
      collectible: "snowy-summit-courier-lantern-token-01",
      hazard: "snowy-summit-courier-snow-clump-01",
    });
    const normalized = normalizeGameDocument(result.document);
    expect(
      normalized.ok,
      normalized.ok
        ? undefined
        : normalized.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
  });

  it("preserves catch/avoid family assets through document generation", async () => {
    const index = loadGeneratedSemanticAssetIndex();
    const fakeEmbedder = catchEmbeddingClient(index);

    const result = await buildSemanticArcadeDocument({
      gameName: catchIntent.suggestedGameName,
      plan: catchPlan,
      intent: catchIntent,
      embeddingClient: fakeEmbedder,
    });

    expect(result.kind).toBe("created");
    expect(fakeEmbedder.embedMany).toHaveBeenCalledOnce();
    expect(vi.mocked(fakeEmbedder.embedMany).mock.calls[0]?.[0]).toHaveLength(
      5,
    );
    if (result.kind !== "created") return;
    expect(result.document.metadata.template).toBe("pixi-catch-avoid-arcade");
    const assetsById = new Map(
      result.document.assets.map((asset) => [asset.id, asset]),
    );
    const entities = result.document.scenes[0]?.entities ?? [];
    const catalogIdForEntity = (entityId: string) => {
      const visual = entities.find((entity) => entity.id === entityId)
        ?.components.visual;
      const assetId = visual?.mode === "asset" ? visual.assetId : undefined;
      return assetId
        ? assetsById.get(assetId)?.source?.catalogAssetId
        : undefined;
    };
    expect({
      player: catalogIdForEntity("player"),
      catchObject: catalogIdForEntity("falling-star"),
      hazard: catalogIdForEntity("falling-rock"),
    }).toEqual({
      player: "bakery-parade-mixing-bowl-catcher-01",
      catchObject: "bakery-parade-berry-tart-01",
      hazard: "bakery-parade-burnt-toast-01",
    });
    const arcadeLoop = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcadeLoop || arcadeLoop.id !== "arcade-loop") {
      throw new Error("Expected an arcade-loop system.");
    }
    const entitiesById = new Map(
      result.document.scenes
        .flatMap((scene) => scene.entities)
        .map((entity) => [entity.id, entity]),
    );
    const hazardCatalogIds = new Set(
      (arcadeLoop.hazards?.pool ?? []).flatMap(({ entityId }) => {
        const visual = entitiesById.get(entityId)?.components.visual;
        const assetId = visual?.mode === "asset" ? visual.assetId : undefined;
        const catalogId = assetId
          ? assetsById.get(assetId)?.source?.catalogAssetId
          : undefined;
        return catalogId ? [catalogId] : [];
      }),
    );
    expect(arcadeLoop.hazards?.types.map((type) => type.label)).toEqual([
      "Burnt Toast",
      "Flour Puff",
    ]);
    expect(arcadeLoop.difficulty).toEqual({
      preset: "normal",
      speedMultiplier: 1,
      spawnRateMultiplier: 1,
    });
    expect(arcadeLoop.hazards?.tuning).toEqual({
      movementVariety: "mixed",
    });
    for (const member of arcadeLoop.hazards?.pool ?? []) {
      const spawner = entitiesById.get(member.entityId)?.components.spawner;
      expect(spawner?.allowedEntries).toEqual(["top", "left", "right"]);
      expect(spawner?.motionProfiles).toEqual([
        "straight",
        "diagonal",
        "weave",
        "horizontal-sweep",
      ]);
    }
    expect(hazardCatalogIds).toEqual(
      new Set(["bakery-parade-burnt-toast-01", "bakery-parade-flour-puff-01"]),
    );
    for (const type of arcadeLoop.hazards?.types ?? []) {
      const memberNames = (arcadeLoop.hazards?.pool ?? [])
        .filter((member) => member.hazardTypeId === type.id)
        .map((member) => entitiesById.get(member.entityId)?.name);
      expect(new Set(memberNames)).toEqual(new Set([type.label]));
    }
  });

  it("keeps authoritative young-age defaults for multi-hazard generation", async () => {
    const index = loadGeneratedSemanticAssetIndex();
    const youngPlan: StarterPromptPlan = {
      ...catchPlan,
      ageBand: "5-7",
      intentFrame: { ...catchPlan.intentFrame, ageBand: "5-7" },
    };

    const result = await buildSemanticArcadeDocument({
      gameName: catchIntent.suggestedGameName,
      plan: youngPlan,
      intent: catchIntent,
      embeddingClient: catchEmbeddingClient(index),
    });

    expect(result.kind).toBe("created");
    if (result.kind !== "created") return;
    const arcadeLoop = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(arcadeLoop).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "easy",
          speedMultiplier: 0.75,
          spawnRateMultiplier: 0.8,
        },
        hazards: expect.objectContaining({
          tuning: { maxConcurrent: 1, movementVariety: "straight-only" },
          types: expect.arrayContaining([
            expect.objectContaining({ label: "Burnt Toast" }),
            expect.objectContaining({ label: "Flour Puff" }),
          ]),
        }),
      }),
    );
  });

  it("maps requested global and per-hazard tuning into the initial document", async () => {
    const index = loadGeneratedSemanticAssetIndex();
    const result = await buildSemanticArcadeDocument({
      gameName: tunedCatchIntent.suggestedGameName,
      plan: catchPlan,
      intent: tunedCatchIntent,
      embeddingClient: catchEmbeddingClient(index),
    });

    expect(result.kind).toBe("created");
    if (result.kind !== "created") return;
    const arcadeLoop = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcadeLoop || arcadeLoop.id !== "arcade-loop") {
      throw new Error("Expected an arcade-loop system.");
    }
    expect(arcadeLoop.difficulty).toEqual({
      preset: "very-hard",
      speedMultiplier: 1.5,
      spawnRateMultiplier: 1.5,
    });
    expect(arcadeLoop.hazards?.tuning).toMatchObject({
      maxConcurrent: 3,
      frequencyMultiplier: 1.2,
      globalSpeedMultiplier: 1.2,
      movementVariety: "varied",
    });
    const typeIdsByLabel = new Map(
      (arcadeLoop.hazards?.types ?? []).map((type) => [type.label, type.id]),
    );
    expect(
      arcadeLoop.hazards?.tuning?.types?.[typeIdsByLabel.get("Burnt Toast")!],
    ).toEqual({ speedMultiplier: 0.8 });
    expect(
      arcadeLoop.hazards?.tuning?.types?.[typeIdsByLabel.get("Icy Gust")!],
    ).toEqual({ speedMultiplier: 1.2, motionProfiles: ["weave"] });
    const normalized = normalizeGameDocument(result.document);
    expect(
      normalized.ok,
      normalized.ok
        ? undefined
        : normalized.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
  });

  it("keeps tuned dodge/collect intents on the dodge/collect template", async () => {
    const index = loadGeneratedSemanticAssetIndex();
    const result = await buildSemanticArcadeDocument({
      gameName: intent.suggestedGameName,
      plan,
      intent: {
        ...intent,
        hazards: [
          { ...intent.hazards[0]!, speedHint: "fast", motionHint: "diagonal" },
        ],
        tuning: {
          difficulty: "hard",
          maxConcurrent: 2,
          frequency: "frequent",
          movementVariety: "mixed",
        },
      },
      embeddingClient: snowyEmbeddingClient(index),
    });

    expect(result.kind).toBe("created");
    if (result.kind !== "created") return;
    expect(result.document.metadata.template).toBe("pixi-dodge-collect-arcade");
    const arcadeLoop = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(arcadeLoop).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "hard",
          speedMultiplier: 1.25,
          spawnRateMultiplier: 1.25,
        },
        hazards: expect.objectContaining({
          tuning: expect.objectContaining({
            maxConcurrent: 2,
            frequencyMultiplier: 1.2,
            movementVariety: "mixed",
          }),
        }),
      }),
    );
  });

  it("applies the authoritative young profile after requested tuning", async () => {
    const index = loadGeneratedSemanticAssetIndex();
    const youngPlan: StarterPromptPlan = {
      ...catchPlan,
      ageBand: "5-7",
      intentFrame: { ...catchPlan.intentFrame, ageBand: "5-7" },
    };
    const result = await buildSemanticArcadeDocument({
      gameName: tunedCatchIntent.suggestedGameName,
      plan: youngPlan,
      intent: tunedCatchIntent,
      embeddingClient: catchEmbeddingClient(index),
    });

    expect(result.kind).toBe("created");
    if (result.kind !== "created") return;
    const arcadeLoop = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(arcadeLoop).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "easy",
          speedMultiplier: 0.75,
          spawnRateMultiplier: 0.8,
        },
        hazards: expect.objectContaining({
          tuning: { maxConcurrent: 1, movementVariety: "straight-only" },
        }),
      }),
    );
  });

  it("resolves every hazard emitted by the three-hazard fake route", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    vi.stubEnv("FMS_FAKE_SEMANTIC_ASSET_EMBEDDINGS", "snowy-anchor");
    const prompt =
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast, flour puffs, and icy gusts.";
    const interpretation = await interpretSemanticStarterPrompt({
      prompt,
      ageBand: catchPlan.ageBand,
    });
    expect(interpretation).toMatchObject({
      kind: "intent",
      intent: {
        requestedHazardCount: 3,
        hazards: expect.arrayContaining([
          expect.objectContaining({ description: "icy gust" }),
        ]),
      },
    });
    if (
      interpretation.kind !== "intent" ||
      interpretation.intent.supportDisposition !== "supported"
    ) {
      throw new Error("Expected a supported three-hazard fake intent.");
    }

    const result = await buildRuntimeSemanticArcadeDocument({
      gameName: catchIntent.suggestedGameName,
      plan: { ...catchPlan, sourcePrompt: prompt },
      intent: interpretation.intent,
    });

    expect(result.kind).toBe("created");
    if (result.kind !== "created") return;
    const arcadeLoop = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcadeLoop || arcadeLoop.id !== "arcade-loop") {
      throw new Error("Expected an arcade-loop system.");
    }
    const assetsById = new Map(
      result.document.assets.map((asset) => [asset.id, asset]),
    );
    const entitiesById = new Map(
      result.document.scenes
        .flatMap((scene) => scene.entities)
        .map((entity) => [entity.id, entity]),
    );
    const catalogIdsByLabel = new Map(
      (arcadeLoop.hazards?.types ?? []).map((type) => {
        const member = arcadeLoop.hazards?.pool.find(
          (candidate) => candidate.hazardTypeId === type.id,
        );
        const visual = member
          ? entitiesById.get(member.entityId)?.components.visual
          : undefined;
        const assetId = visual?.mode === "asset" ? visual.assetId : undefined;
        return [
          type.label,
          assetId ? assetsById.get(assetId)?.source?.catalogAssetId : undefined,
        ];
      }),
    );
    expect(catalogIdsByLabel.get("Icy Gust")).toBe(
      "snowy-summit-courier-icy-gust-01",
    );
  });
});

function description(value: string) {
  return { description: value, synonyms: [], visualQualifiers: [] };
}

function catchEmbeddingClient(
  index: ReturnType<typeof loadGeneratedSemanticAssetIndex>,
): EmbeddingClient {
  const vectors = new Map(
    index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
  );
  const idsByDescription = new Map([
    [catchIntent.environment.description, "bakery-parade-warm-bakery-lane-01"],
    [catchIntent.player.description, "bakery-parade-mixing-bowl-catcher-01"],
    [catchIntent.catchObject.description, "bakery-parade-berry-tart-01"],
    [catchIntent.hazards[0]!.description, "bakery-parade-burnt-toast-01"],
    [catchIntent.hazards[1]!.description, "bakery-parade-flour-puff-01"],
    ["icy gust", "snowy-summit-courier-icy-gust-01"],
  ]);
  return {
    model: index.model,
    dimensions: index.dimensions,
    async embed() {
      throw new Error("Runtime semantic queries must be batched.");
    },
    embedMany: vi.fn(async (inputs: readonly string[]) => {
      return inputs.map((input) => {
        const id = idsByDescription.get(input.split(" | ")[0] ?? "");
        const vector = id ? vectors.get(id) : undefined;
        if (!vector) throw new Error(`Unexpected semantic query: ${input}`);
        return vector;
      });
    }),
  };
}

function snowyEmbeddingClient(
  index: ReturnType<typeof loadGeneratedSemanticAssetIndex>,
): EmbeddingClient {
  const vectors = new Map(
    index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
  );
  const idsByDescription = new Map([
    [intent.environment.description, "snowy-summit-courier-summit-trail-01"],
    [intent.player.description, "snowy-summit-courier-sled-courier-01"],
    [intent.collectible.description, "snowy-summit-courier-lantern-token-01"],
    [intent.hazards[0]!.description, "snowy-summit-courier-snow-clump-01"],
  ]);
  return {
    model: index.model,
    dimensions: index.dimensions,
    async embed() {
      throw new Error("Runtime semantic queries must be batched.");
    },
    embedMany: vi.fn(async (inputs: readonly string[]) =>
      inputs.map((input) => {
        const id = idsByDescription.get(input.split(" | ")[0] ?? "");
        const vector = id ? vectors.get(id) : undefined;
        if (!vector) throw new Error(`Unexpected semantic query: ${input}`);
        return vector;
      }),
    ),
  };
}

function softShooterEmbeddingClient(
  index: ReturnType<typeof loadGeneratedSemanticAssetIndex>,
): EmbeddingClient {
  const vectors = new Map(
    index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
  );
  const idsByDescription = new Map([
    [
      softShooterIntent.environment.description,
      "moonlight-music-festival-moonlit-festival-01",
    ],
    [
      softShooterIntent.player.description,
      "moonlight-music-festival-star-drum-catcher-01",
    ],
    [
      softShooterIntent.projectile.description,
      "moonlight-music-festival-sound-wave-01",
    ],
    [
      softShooterIntent.target.description,
      "moonlight-music-festival-sleepy-cloud-01",
    ],
  ]);
  return {
    model: index.model,
    dimensions: index.dimensions,
    async embed() {
      throw new Error("Runtime semantic queries must be batched.");
    },
    embedMany: vi.fn(async (inputs: readonly string[]) =>
      inputs.map((input) => {
        const id = idsByDescription.get(input.split(" | ")[0] ?? "");
        const vector = id ? vectors.get(id) : undefined;
        if (!vector) throw new Error(`Unexpected semantic query: ${input}`);
        return vector;
      }),
    ),
  };
}
