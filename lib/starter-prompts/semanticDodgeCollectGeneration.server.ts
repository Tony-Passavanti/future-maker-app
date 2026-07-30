import "server-only";

import type { SharedAssetCatalogEntry } from "@/lib/game-engine/assetCatalog";
import { findSharedAssetCatalogEntries } from "@/lib/game-engine/assets";
import {
  SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
  SEMANTIC_ASSET_EMBEDDING_MODEL,
} from "@/lib/game-engine/semantic-assets/catalogIndex";
import { embedSemanticSlotDescriptions } from "@/lib/game-engine/semantic-assets/embeddings";
import { createOpenAiEmbeddingClient } from "@/lib/game-engine/semantic-assets/embeddings.server";
import { loadGeneratedSemanticAssetIndex } from "@/lib/game-engine/semantic-assets/generatedIndex.server";
import {
  resolveSemanticArcadeAssetSet,
  resolveSemanticRoleAssetSet,
  resolveSemanticSoftShooterAssetSet,
} from "@/lib/game-engine/semantic-assets/resolveAssetSet";
import type {
  EmbeddingClient,
  SemanticAssetIndex,
} from "@/lib/game-engine/semantic-assets/types";

import {
  validateSemanticStarterIntent,
  type CatchAvoidSemanticIntent,
  type DodgeCollectSemanticIntent,
  type SupportedSemanticStarterIntent,
} from "./semanticIntent";
import {
  buildStarterDocumentFromPlan,
  type ResolvedCatchAvoidAssets,
  type ResolvedCustomizationRoomAssets,
  type ResolvedDodgeCollectAssets,
  type ResolvedKeyDoorPuzzleAssets,
  type ResolvedMazeDotCollectorAssets,
  type ResolvedSemanticHazardAsset,
  type ResolvedSoftShooterAssets,
  type ResolvedTopDownAdventureAssets,
} from "./starterGeneration";
import type { StarterPromptPlan } from "./types";

type SemanticArcadeGenerationResult =
  | {
      kind: "created";
      document: NonNullable<ReturnType<typeof buildStarterDocumentFromPlan>>;
    }
  | { kind: "low_confidence" | "invalid_request" };

export async function buildSemanticArcadeDocument({
  gameName,
  plan,
  intent,
  embeddingClient,
  catalog = findSharedAssetCatalogEntries({}),
  index = loadGeneratedSemanticAssetIndex(),
}: {
  gameName: string;
  plan: StarterPromptPlan;
  intent: SupportedSemanticStarterIntent;
  embeddingClient: EmbeddingClient;
  catalog?: readonly SharedAssetCatalogEntry[];
  index?: SemanticAssetIndex;
}): Promise<SemanticArcadeGenerationResult> {
  const validatedIntent = validateSemanticStarterIntent(intent, {
    allowServerHazardKeys: true,
  });
  if (
    !validatedIntent.ok ||
    validatedIntent.intent.supportDisposition !== "supported" ||
    embeddingClient.model !== index.model ||
    embeddingClient.dimensions !== index.dimensions
  ) {
    return { kind: "invalid_request" };
  }
  const supportedIntent = validatedIntent.intent;
  const expectedTemplateId = semanticTemplateId(supportedIntent);
  if (plan.templateId !== expectedTemplateId) {
    return { kind: "invalid_request" };
  }
  if (
    supportedIntent.family === "top_down_adventure" ||
    supportedIntent.family === "maze_dot_collector" ||
    supportedIntent.family === "key_door_puzzle" ||
    supportedIntent.family === "customization_room"
  ) {
    return buildRemainingFamilyDocument({
      gameName,
      plan,
      intent: supportedIntent,
      embeddingClient,
      catalog,
      index,
    });
  }
  if (supportedIntent.family === "soft_shooter") {
    const slotDescriptions = [
      { slot: "environment", description: supportedIntent.environment },
      { slot: "player", description: supportedIntent.player },
      { slot: "projectile", description: supportedIntent.projectile },
      { slot: "target", description: supportedIntent.target },
    ] as const;
    const embeddedSlots = await embedSemanticSlotDescriptions(
      slotDescriptions.map(({ description }) => description),
      embeddingClient,
    );
    const embeddedBySlot = Object.fromEntries(
      slotDescriptions.map(({ slot }, slotIndex) => [
        slot,
        embeddedSlots[slotIndex]!,
      ]),
    ) as Record<(typeof slotDescriptions)[number]["slot"], number[]>;
    const resolution = resolveSemanticSoftShooterAssetSet({
      intent: supportedIntent,
      catalog,
      vectorsByCatalogEntryId: new Map(
        index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
      ),
      queryVectors: embeddedBySlot,
    });
    const environment = resolution.environment.selected;
    const player = resolution.player.selected;
    const projectile = resolution.projectile.selected;
    const target = resolution.target.selected;
    if (!environment || !player || !projectile || !target) {
      return { kind: "low_confidence" };
    }
    const resolvedSoftShooterAssets: ResolvedSoftShooterAssets = {
      environment,
      player,
      projectile,
      target,
    };
    const document = buildStarterDocumentFromPlan({
      gameName,
      plan,
      resolvedSoftShooterAssets,
    });
    return document
      ? { kind: "created", document }
      : { kind: "invalid_request" };
  }
  const positive =
    supportedIntent.family === "dodge_collect"
      ? supportedIntent.collectible
      : supportedIntent.catchObject;
  const slotDescriptions = [
    { slot: "environment", description: supportedIntent.environment },
    { slot: "player", description: supportedIntent.player },
    { slot: "positive", description: positive },
    ...supportedIntent.hazards.map((hazard) => ({
      slot: `hazard:${hazard.key}`,
      description: hazard,
    })),
  ];

  const embeddedSlots = await embedSemanticSlotDescriptions(
    slotDescriptions.map(({ description }) => description),
    embeddingClient,
  );
  const embeddedBySlot = Object.fromEntries(
    slotDescriptions.map(({ slot }, slotIndex) => [
      slot,
      embeddedSlots[slotIndex],
    ]),
  ) as Record<string, number[]>;
  const vectorsByCatalogEntryId = new Map(
    index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
  );

  const resolution = resolveSemanticArcadeAssetSet({
    intent: supportedIntent,
    catalog,
    vectorsByCatalogEntryId,
    queryVectors: {
      environment: embeddedBySlot.environment!,
      player: embeddedBySlot.player!,
      positive: embeddedBySlot.positive!,
      hazards: Object.fromEntries(
        supportedIntent.hazards.map((hazard) => [
          hazard.key,
          embeddedBySlot[`hazard:${hazard.key}`]!,
        ]),
      ),
    },
  });
  const environment = resolution.environment.selected;
  const player = resolution.player.selected;
  const resolvedHazards: ResolvedSemanticHazardAsset[] | null =
    resolution.hazards.every((hazard) => hazard.resolution.selected !== null)
      ? resolution.hazards.map((hazard) => ({
          key: hazard.key,
          label: hazard.description,
          asset: hazard.resolution.selected!,
        }))
      : null;
  if (!environment || !player || !resolvedHazards) {
    return { kind: "low_confidence" };
  }
  const resolvedAssets:
    | ResolvedDodgeCollectAssets
    | ResolvedCatchAvoidAssets
    | null =
    resolution.family === "dodge_collect"
      ? resolution.collectible.selected
        ? {
            environment,
            player,
            collectible: resolution.collectible.selected,
            hazards: resolvedHazards,
          }
        : null
      : resolution.catchObject.selected
        ? {
            environment,
            player,
            catchObject: resolution.catchObject.selected,
            hazards: resolvedHazards,
          }
        : null;
  if (!resolvedAssets) return { kind: "low_confidence" };
  const document = buildStarterDocumentFromPlan({
    gameName,
    plan,
    ...(resolution.family === "dodge_collect"
      ? {
          resolvedDodgeCollectAssets:
            resolvedAssets as ResolvedDodgeCollectAssets,
        }
      : {
          resolvedCatchAvoidAssets: resolvedAssets as ResolvedCatchAvoidAssets,
        }),
  });
  return document
    ? {
        kind: "created",
        document: applySemanticStarterTuning(
          document,
          supportedIntent,
          plan.ageBand,
        ),
      }
    : { kind: "invalid_request" };
}

function semanticTemplateId(intent: SupportedSemanticStarterIntent): string {
  switch (intent.family) {
    case "dodge_collect":
      return "pixi-dodge-collect-arcade";
    case "catch_avoid":
      return "pixi-catch-avoid-arcade";
    case "soft_shooter":
      return "pixi-soft-shooter-arcade";
    case "top_down_adventure":
      return "pixi-top-down-adventure";
    case "maze_dot_collector":
      return "pixi-maze-dot-collector";
    case "key_door_puzzle":
      return "pixi-key-door-story-puzzle";
    case "customization_room":
      return "pixi-customization-room";
  }
}

async function buildRemainingFamilyDocument({
  gameName,
  plan,
  intent,
  embeddingClient,
  catalog,
  index,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  intent: Exclude<
    SupportedSemanticStarterIntent,
    | DodgeCollectSemanticIntent
    | CatchAvoidSemanticIntent
    | { family: "soft_shooter" }
  >;
  embeddingClient: EmbeddingClient;
  catalog: readonly SharedAssetCatalogEntry[];
  index: SemanticAssetIndex;
}): Promise<SemanticArcadeGenerationResult> {
  const roleSet = remainingFamilyRoleSet(intent);
  const embeddedSlots = await embedSemanticSlotDescriptions(
    roleSet.slots.map(({ description }) => description),
    embeddingClient,
  );
  const resolution = resolveSemanticRoleAssetSet({
    theme: {
      ...intent.environment,
      synonyms: [intent.theme.description, ...intent.environment.synonyms],
    },
    styleContract: roleSet.styleContract,
    slots: roleSet.slots,
    catalog,
    vectorsByCatalogEntryId: new Map(
      index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
    ),
    queryVectors: Object.fromEntries(
      roleSet.slots.map(({ slot }, index) => [slot, embeddedSlots[index]!]),
    ),
  });
  const selected = Object.fromEntries(
    roleSet.slots.map(({ slot }) => [
      slot,
      resolution.resolutions[slot]?.selected ?? null,
    ]),
  );
  if (Object.values(selected).some((entry) => entry === null)) {
    return { kind: "low_confidence" };
  }
  const resolved = selected as Record<string, SharedAssetCatalogEntry>;
  const document = buildStarterDocumentFromPlan({
    gameName,
    plan,
    ...(intent.family === "top_down_adventure"
      ? {
          resolvedTopDownAdventureAssets: {
            player: resolved.player,
            guide: resolved.guide,
            questItem: resolved.questItem,
            goal: resolved.goal,
            labels: {
              environment: intent.environment.description,
              player: intent.player.description,
              guide: intent.guide.description,
              questItem: intent.questItem.description,
              goal: intent.goal.description,
            },
          } as ResolvedTopDownAdventureAssets,
        }
      : intent.family === "maze_dot_collector"
        ? {
            resolvedMazeDotCollectorAssets: {
              environment: resolved.environment,
              player: resolved.player,
              pickup: resolved.pickup,
              patrol: resolved.patrol,
              labels: {
                environment: intent.environment.description,
                player: intent.player.description,
                pickup: intent.pickup.description,
                patrol: intent.patrol.description,
              },
            } as ResolvedMazeDotCollectorAssets,
          }
        : intent.family === "key_door_puzzle"
          ? {
              resolvedKeyDoorPuzzleAssets: {
                player: resolved.player,
                key: resolved.key,
                gate: resolved.gate,
                labels: {
                  environment: intent.environment.description,
                  player: intent.player.description,
                  key: intent.key.description,
                  gate: intent.gate.description,
                },
              } as ResolvedKeyDoorPuzzleAssets,
            }
          : {
              resolvedCustomizationRoomAssets: {
                player: resolved.player,
                decoration: resolved.decoration,
                labels: {
                  environment: intent.environment.description,
                  player: intent.player.description,
                  decoration: intent.decoration.description,
                },
              } as ResolvedCustomizationRoomAssets,
            }),
  });
  return document ? { kind: "created", document } : { kind: "invalid_request" };
}

function remainingFamilyRoleSet(
  intent: Exclude<
    SupportedSemanticStarterIntent,
    | DodgeCollectSemanticIntent
    | CatchAvoidSemanticIntent
    | { family: "soft_shooter" }
  >,
) {
  switch (intent.family) {
    case "top_down_adventure":
      return {
        styleContract: "pixi-top-down-adventure-v1" as const,
        slots: [
          {
            slot: "player",
            role: "player-character" as const,
            description: intent.player,
          },
          { slot: "guide", role: "npc" as const, description: intent.guide },
          {
            slot: "questItem",
            role: "collectible" as const,
            description: intent.questItem,
          },
          { slot: "goal", role: "prop" as const, description: intent.goal },
        ],
      };
    case "maze_dot_collector":
      return {
        styleContract: "pixi-overhead-arcade-v1" as const,
        slots: [
          {
            slot: "environment",
            role: "background" as const,
            description: intent.environment,
          },
          {
            slot: "player",
            role: "arcade-player-object" as const,
            description: intent.player,
          },
          {
            slot: "pickup",
            role: "collectible" as const,
            description: intent.pickup,
          },
          {
            slot: "patrol",
            role: "hazard" as const,
            description: intent.patrol,
          },
        ],
      };
    case "key_door_puzzle":
      return {
        styleContract: "pixi-top-down-adventure-v1" as const,
        slots: [
          {
            slot: "player",
            role: "player-character" as const,
            description: intent.player,
          },
          {
            slot: "key",
            role: "collectible" as const,
            description: intent.key,
          },
          { slot: "gate", role: "prop" as const, description: intent.gate },
        ],
      };
    case "customization_room":
      return {
        styleContract: "pixi-top-down-adventure-v1" as const,
        slots: [
          {
            slot: "player",
            role: "player-character" as const,
            description: intent.player,
          },
          {
            slot: "decoration",
            role: "prop" as const,
            description: intent.decoration,
          },
        ],
      };
  }
}

const SEMANTIC_DIFFICULTY = {
  "very-easy": {
    preset: "very-easy",
    speedMultiplier: 0.7,
    spawnRateMultiplier: 0.65,
  },
  easy: { preset: "easy", speedMultiplier: 0.85, spawnRateMultiplier: 0.8 },
  normal: { preset: "normal", speedMultiplier: 1, spawnRateMultiplier: 1 },
  hard: { preset: "hard", speedMultiplier: 1.25, spawnRateMultiplier: 1.25 },
  "very-hard": {
    preset: "very-hard",
    speedMultiplier: 1.5,
    spawnRateMultiplier: 1.5,
  },
} as const;

const SEMANTIC_SPEED_MULTIPLIER = {
  slow: 0.8,
  normal: 1,
  fast: 1.2,
} as const;

const SEMANTIC_FREQUENCY_MULTIPLIER = {
  sparse: 0.8,
  normal: 1,
  frequent: 1.2,
} as const;

function applySemanticStarterTuning(
  document: NonNullable<ReturnType<typeof buildStarterDocumentFromPlan>>,
  intent: DodgeCollectSemanticIntent | CatchAvoidSemanticIntent,
  ageBand: StarterPromptPlan["ageBand"],
): NonNullable<ReturnType<typeof buildStarterDocumentFromPlan>> {
  if (ageBand === "5-7") return document;
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (!arcadeSystem || arcadeSystem.id !== "arcade-loop") return document;

  if (intent.tuning?.difficulty !== undefined) {
    arcadeSystem.difficulty = {
      ...SEMANTIC_DIFFICULTY[intent.tuning.difficulty],
    };
  }
  if (!arcadeSystem.hazards) return document;

  const typeById = new Map(
    arcadeSystem.hazards.types.map((type) => [type.id, type]),
  );
  const typeIdByEntityId = new Map(
    arcadeSystem.hazards.pool.map((member) => [
      member.entityId,
      member.hazardTypeId,
    ]),
  );
  const typeTuning = Object.fromEntries(
    intent.hazards.flatMap((hazard, index) => {
      const type = arcadeSystem.hazards?.types[index];
      if (
        !type ||
        (hazard.speedHint === undefined && hazard.motionHint === undefined)
      ) {
        return [];
      }
      return [
        [
          type.id,
          {
            ...(hazard.speedHint === undefined
              ? {}
              : {
                  speedMultiplier: SEMANTIC_SPEED_MULTIPLIER[hazard.speedHint],
                }),
            ...(hazard.motionHint === undefined
              ? {}
              : { motionProfiles: [hazard.motionHint] }),
          },
        ],
      ];
    }),
  );
  const tuning = intent.tuning;
  const movementVariety = tuning?.movementVariety ?? "mixed";
  for (const scene of document.scenes) {
    for (const entity of scene.entities) {
      const typeId = typeIdByEntityId.get(entity.id);
      const type = typeId ? typeById.get(typeId) : undefined;
      const spawner = entity.components.spawner;
      const transform = entity.components.transform;
      if (!type || !spawner || !transform) continue;
      spawner.allowedEntries = [...type.allowedEntries];
      spawner.motionProfiles = [...type.motionProfiles];
      spawner.lanes = spawner.lanes.filter(
        (lane) =>
          lane + transform.size.width > 0 &&
          lane < scene.world.size.width &&
          lane + transform.size.height > 0 &&
          lane < scene.world.size.height,
      );
    }
  }
  arcadeSystem.hazards.tuning = {
    ...(tuning?.maxConcurrent === undefined
      ? {}
      : { maxConcurrent: tuning.maxConcurrent }),
    ...(tuning?.frequency === undefined
      ? {}
      : {
          frequencyMultiplier: SEMANTIC_FREQUENCY_MULTIPLIER[tuning.frequency],
        }),
    ...(tuning?.globalSpeed === undefined
      ? {}
      : {
          globalSpeedMultiplier: SEMANTIC_SPEED_MULTIPLIER[tuning.globalSpeed],
        }),
    movementVariety,
    ...(Object.keys(typeTuning).length === 0 ? {} : { types: typeTuning }),
  };
  return document;
}

export async function buildRuntimeSemanticArcadeDocument(input: {
  gameName: string;
  plan: StarterPromptPlan;
  intent: SupportedSemanticStarterIntent;
}): Promise<SemanticArcadeGenerationResult> {
  if (process.env.FMS_FAKE_SEMANTIC_ASSET_EMBEDDINGS === "snowy-anchor") {
    const index = loadGeneratedSemanticAssetIndex();
    return buildSemanticArcadeDocument({
      ...input,
      index,
      embeddingClient: snowyAnchorEmbeddingClient(index),
    });
  }
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return { kind: "invalid_request" };

  return buildSemanticArcadeDocument({
    ...input,
    embeddingClient: createOpenAiEmbeddingClient({
      apiKey,
      model: SEMANTIC_ASSET_EMBEDDING_MODEL,
      dimensions: SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
    }),
  });
}

function snowyAnchorEmbeddingClient(
  index: SemanticAssetIndex,
): EmbeddingClient {
  const targetIds = new Map([
    ["snowy mountain trail", "snowy-summit-courier-summit-trail-01"],
    ["sled courier", "snowy-summit-courier-sled-courier-01"],
    ["lantern token", "snowy-summit-courier-lantern-token-01"],
    ["snow clump", "snowy-summit-courier-snow-clump-01"],
    ["warm bakery lane", "bakery-parade-warm-bakery-lane-01"],
    ["mixing bowl catcher", "bakery-parade-mixing-bowl-catcher-01"],
    ["berry tart", "bakery-parade-berry-tart-01"],
    ["burnt toast", "bakery-parade-burnt-toast-01"],
    ["flour puff", "bakery-parade-flour-puff-01"],
    ["icy gust", "snowy-summit-courier-icy-gust-01"],
    [
      "moonlit festival playfield",
      "moonlight-music-festival-moonlit-festival-01",
    ],
    ["star drum catcher", "moonlight-music-festival-star-drum-catcher-01"],
    ["sound wave", "moonlight-music-festival-sound-wave-01"],
    ["sleepy cloud", "moonlight-music-festival-sleepy-cloud-01"],
    ["reef lagoon", "reef-lagoon-tileset-01"],
    ["coral room", "reef-lagoon-tileset-01"],
    ["reef diver", "coral-cove-diver-01"],
    ["reef guide", "coral-cove-guide-01"],
    ["pearl shell", "pearl-shell-01"],
    ["tide door", "tide-door-01"],
    ["coral lantern", "coral-lantern-01"],
  ]);
  const vectors = new Map(
    index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
  );
  const vectorForQuery = (query: string) => {
    const targetId = [...targetIds].find(([description]) =>
      query.startsWith(description),
    )?.[1];
    const vector = targetId ? vectors.get(targetId) : undefined;
    if (!vector) throw new Error("No fake semantic embedding for this query.");
    return vector;
  };
  return {
    model: index.model,
    dimensions: index.dimensions,
    async embed(query) {
      return vectorForQuery(query);
    },
    async embedMany(inputs) {
      return inputs.map(vectorForQuery);
    },
  };
}
