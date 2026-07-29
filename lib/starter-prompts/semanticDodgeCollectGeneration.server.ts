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
  type SupportedSemanticArcadeIntent,
} from "./semanticIntent";
import {
  buildStarterDocumentFromPlan,
  type ResolvedCatchAvoidAssets,
  type ResolvedDodgeCollectAssets,
  type ResolvedSemanticHazardAsset,
  type ResolvedSoftShooterAssets,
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
  intent: SupportedSemanticArcadeIntent;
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
  const expectedTemplateId =
    supportedIntent.family === "dodge_collect"
      ? "pixi-dodge-collect-arcade"
      : supportedIntent.family === "catch_avoid"
        ? "pixi-catch-avoid-arcade"
        : "pixi-soft-shooter-arcade";
  if (plan.templateId !== expectedTemplateId) {
    return { kind: "invalid_request" };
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
  intent: SupportedSemanticArcadeIntent;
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
