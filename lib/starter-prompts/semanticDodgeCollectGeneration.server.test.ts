import { describe, expect, it, vi } from "vitest";

import { loadGeneratedSemanticAssetIndex } from "@/lib/game-engine/semantic-assets/generatedIndex.server";
import type { EmbeddingClient } from "@/lib/game-engine/semantic-assets/types";

import { buildSemanticArcadeDocument } from "./semanticDodgeCollectGeneration.server";
import type {
  CatchAvoidSemanticIntent,
  DodgeCollectSemanticIntent,
} from "./semanticIntent";
import { interpretSemanticStarterPrompt } from "./semanticInterpreter";
import type { StarterPromptPlan } from "./types";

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
  hazard: description("snow clump"),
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
    "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast.",
  theme: description("cheerful bakery parade"),
  environment: description("warm bakery lane"),
  player: description("mixing bowl catcher"),
  catchObject: description("berry tart"),
  hazard: description("burnt toast"),
};

const catchPlan: StarterPromptPlan = {
  ...plan,
  promptId: "ai-semantic-catch-avoid",
  sourcePrompt:
    "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast.",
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

describe("buildSemanticArcadeDocument", () => {
  it("batches all semantic asset queries in one embedding request", async () => {
    const interpretation = await interpretSemanticStarterPrompt(
      { prompt: plan.sourcePrompt, ageBand: plan.ageBand },
      { provider: async () => JSON.stringify(intent) },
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
      [intent.hazard.description, "snowy-summit-courier-snow-clump-01"],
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
    expect(vi.mocked(fakeEmbedder.embedMany).mock.calls[0]?.[0]).toHaveLength(4);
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
  });

  it("preserves catch/avoid family assets through document generation", async () => {
    const index = loadGeneratedSemanticAssetIndex();
    const vectors = new Map(
      index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
    );
    const idsByDescription = new Map([
      [catchIntent.environment.description, "bakery-parade-warm-bakery-lane-01"],
      [catchIntent.player.description, "bakery-parade-mixing-bowl-catcher-01"],
      [catchIntent.catchObject.description, "bakery-parade-berry-tart-01"],
      [catchIntent.hazard.description, "bakery-parade-burnt-toast-01"],
    ]);
    const fakeEmbedder: EmbeddingClient = {
      model: index.model,
      dimensions: index.dimensions,
      async embed() {
        throw new Error("Runtime semantic queries must be batched.");
      },
      async embedMany(inputs) {
        return inputs.map((input) => {
          const id = idsByDescription.get(input.split(" | ")[0] ?? "");
          const vector = id ? vectors.get(id) : undefined;
          if (!vector) throw new Error(`Unexpected semantic query: ${input}`);
          return vector;
        });
      },
    };

    const result = await buildSemanticArcadeDocument({
      gameName: catchIntent.suggestedGameName,
      plan: catchPlan,
      intent: catchIntent,
      embeddingClient: fakeEmbedder,
    });

    expect(result.kind).toBe("created");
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
  });
});

function description(value: string) {
  return { description: value, synonyms: [], visualQualifiers: [] };
}
