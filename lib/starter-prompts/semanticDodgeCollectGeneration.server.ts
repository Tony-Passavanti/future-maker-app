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
} from "@/lib/game-engine/semantic-assets/resolveAssetSet";
import type {
  EmbeddingClient,
  SemanticAssetIndex,
} from "@/lib/game-engine/semantic-assets/types";

import {
  validateSemanticStarterIntent,
  type SupportedSemanticArcadeIntent,
} from "./semanticIntent";
import {
  buildStarterDocumentFromPlan,
  type ResolvedCatchAvoidAssets,
  type ResolvedDodgeCollectAssets,
  type ResolvedSemanticHazardAsset,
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
      : "pixi-catch-avoid-arcade";
  if (plan.templateId !== expectedTemplateId) {
    return { kind: "invalid_request" };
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
  const resolvedAssets: ResolvedDodgeCollectAssets | ResolvedCatchAvoidAssets | null =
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
      ? { resolvedDodgeCollectAssets: resolvedAssets as ResolvedDodgeCollectAssets }
      : { resolvedCatchAvoidAssets: resolvedAssets as ResolvedCatchAvoidAssets }),
  });
  return document ? { kind: "created", document } : { kind: "invalid_request" };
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
    ["rolling pin", "snowy-summit-courier-icy-gust-01"],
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
