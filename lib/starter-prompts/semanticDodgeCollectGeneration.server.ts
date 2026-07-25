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
  resolveSemanticAssetSet,
  SEMANTIC_ASSET_SLOTS,
  type SemanticAssetSlotName,
} from "@/lib/game-engine/semantic-assets/resolveAssetSet";
import type {
  EmbeddingClient,
  SemanticAssetIndex,
} from "@/lib/game-engine/semantic-assets/types";

import {
  validateSemanticStarterIntent,
  type DodgeCollectSemanticIntent,
} from "./semanticIntent";
import {
  buildStarterDocumentFromPlan,
  type ResolvedDodgeCollectAssets,
} from "./starterGeneration";
import type { StarterPromptPlan } from "./types";

type SemanticDodgeCollectGenerationResult =
  | {
      kind: "created";
      document: NonNullable<ReturnType<typeof buildStarterDocumentFromPlan>>;
    }
  | { kind: "low_confidence" | "invalid_request" };

export async function buildSemanticDodgeCollectDocument({
  gameName,
  plan,
  intent,
  embeddingClient,
  catalog = findSharedAssetCatalogEntries({}),
  index = loadGeneratedSemanticAssetIndex(),
}: {
  gameName: string;
  plan: StarterPromptPlan;
  intent: DodgeCollectSemanticIntent;
  embeddingClient: EmbeddingClient;
  catalog?: readonly SharedAssetCatalogEntry[];
  index?: SemanticAssetIndex;
}): Promise<SemanticDodgeCollectGenerationResult> {
  const validatedIntent = validateSemanticStarterIntent(intent);
  if (
    !validatedIntent.ok ||
    validatedIntent.intent.supportDisposition !== "supported" ||
    validatedIntent.intent.family !== "dodge_collect" ||
    plan.templateId !== "pixi-dodge-collect-arcade" ||
    embeddingClient.model !== index.model ||
    embeddingClient.dimensions !== index.dimensions
  ) {
    return { kind: "invalid_request" };
  }
  const supportedIntent = validatedIntent.intent as DodgeCollectSemanticIntent;

  const embeddedSlots = await embedSemanticSlotDescriptions(
    SEMANTIC_ASSET_SLOTS.map((slot) => supportedIntent[slot]),
    embeddingClient,
  );
  const queryVectors = Object.fromEntries(
    SEMANTIC_ASSET_SLOTS.map((slot, index) => [slot, embeddedSlots[index]]),
  ) as Record<SemanticAssetSlotName, number[]>;
  const resolution = resolveSemanticAssetSet({
    intent: supportedIntent,
    catalog,
    vectorsByCatalogEntryId: new Map(
      index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
    ),
    queryVectors,
  });
  const resolvedAssets = resolvedAssetsFrom(resolution.slots);
  if (!resolvedAssets) {
    return { kind: "low_confidence" };
  }

  const document = buildStarterDocumentFromPlan({
    gameName,
    plan,
    resolvedDodgeCollectAssets: resolvedAssets,
  });
  return document ? { kind: "created", document } : { kind: "invalid_request" };
}

export async function buildRuntimeSemanticDodgeCollectDocument(input: {
  gameName: string;
  plan: StarterPromptPlan;
  intent: DodgeCollectSemanticIntent;
}): Promise<SemanticDodgeCollectGenerationResult> {
  if (process.env.FMS_FAKE_SEMANTIC_ASSET_EMBEDDINGS === "snowy-anchor") {
    const index = loadGeneratedSemanticAssetIndex();
    return buildSemanticDodgeCollectDocument({
      ...input,
      index,
      embeddingClient: snowyAnchorEmbeddingClient(index),
    });
  }
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return { kind: "invalid_request" };

  return buildSemanticDodgeCollectDocument({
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

function resolvedAssetsFrom(
  slots: ReturnType<typeof resolveSemanticAssetSet>["slots"],
): ResolvedDodgeCollectAssets | null {
  const environment = slots.environment.selected;
  const player = slots.player.selected;
  const collectible = slots.collectible.selected;
  const hazard = slots.hazard.selected;
  return environment && player && collectible && hazard
    ? { environment, player, collectible, hazard }
    : null;
}
