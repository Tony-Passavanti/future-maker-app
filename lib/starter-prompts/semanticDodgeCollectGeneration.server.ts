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
  resolveSemanticCatchAvoidAssetSet,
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
  type SupportedSemanticArcadeIntent,
} from "./semanticIntent";
import {
  buildStarterDocumentFromPlan,
  type ResolvedCatchAvoidAssets,
  type ResolvedDodgeCollectAssets,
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
  const validatedIntent = validateSemanticStarterIntent(intent);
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
  const slotDescriptions =
    supportedIntent.family === "dodge_collect"
      ? SEMANTIC_ASSET_SLOTS.map((slot) => ({
          slot,
          description: supportedIntent[slot],
        }))
      : (["environment", "player", "catchObject", "hazard"] as const).map(
          (slot) => ({ slot, description: supportedIntent[slot] }),
        );

  const embeddedSlots = await embedSemanticSlotDescriptions(
    slotDescriptions.map(({ description }) => description),
    embeddingClient,
  );
  const queryVectors = Object.fromEntries(
    slotDescriptions.map(({ slot }, slotIndex) => [
      slot,
      embeddedSlots[slotIndex],
    ]),
  );
  const vectorsByCatalogEntryId = new Map(
    index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
  );

  const document =
    supportedIntent.family === "dodge_collect"
      ? buildDodgeCollectDocument({
          gameName,
          plan,
          intent: supportedIntent,
          catalog,
          vectorsByCatalogEntryId,
          queryVectors: queryVectors as Record<SemanticAssetSlotName, number[]>,
        })
      : buildCatchAvoidDocument({
          gameName,
          plan,
          intent: supportedIntent,
          catalog,
          vectorsByCatalogEntryId,
          queryVectors: queryVectors as Record<
            "environment" | "player" | "catchObject" | "hazard",
            number[]
          >,
        });
  if (document === "low_confidence") return { kind: "low_confidence" };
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

function buildDodgeCollectDocument({
  gameName,
  plan,
  intent,
  catalog,
  vectorsByCatalogEntryId,
  queryVectors,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  intent: Extract<SupportedSemanticArcadeIntent, { family: "dodge_collect" }>;
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVectors: Record<SemanticAssetSlotName, readonly number[]>;
}) {
  const resolution = resolveSemanticAssetSet({
    intent,
    catalog,
    vectorsByCatalogEntryId,
    queryVectors,
  });
  const resolvedAssets = resolvedAssetsFrom(resolution.slots);
  return resolvedAssets
    ? buildStarterDocumentFromPlan({
        gameName,
        plan,
        resolvedDodgeCollectAssets: resolvedAssets,
      })
    : "low_confidence";
}

function buildCatchAvoidDocument({
  gameName,
  plan,
  intent,
  catalog,
  vectorsByCatalogEntryId,
  queryVectors,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  intent: Extract<SupportedSemanticArcadeIntent, { family: "catch_avoid" }>;
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVectors: Record<
    "environment" | "player" | "catchObject" | "hazard",
    readonly number[]
  >;
}) {
  const resolution = resolveSemanticCatchAvoidAssetSet({
    intent,
    catalog,
    vectorsByCatalogEntryId,
    queryVectors,
  });
  const environment = resolution.slots.environment.selected;
  const player = resolution.slots.player.selected;
  const catchObject = resolution.slots.catchObject.selected;
  const hazard = resolution.slots.hazard.selected;
  const resolvedAssets: ResolvedCatchAvoidAssets | null =
    environment && player && catchObject && hazard
      ? { environment, player, catchObject, hazard }
      : null;
  return resolvedAssets
    ? buildStarterDocumentFromPlan({
        gameName,
        plan,
        resolvedCatchAvoidAssets: resolvedAssets,
      })
    : "low_confidence";
}
