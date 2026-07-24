import { describe, expect, it, vi } from "vitest";

import type { SharedAssetCatalogEntry } from "../assetCatalog";
import {
  buildCatalogEmbeddingSource,
  computeCatalogFingerprint,
  generateSemanticAssetIndex,
  loadSemanticAssetIndexForCatalog,
  requireSemanticEmbeddingApiKey,
  selectEligibleSemanticCatalogEntries,
  serializeSemanticAssetIndex,
} from "./catalogIndex";
import { createDeterministicEmbeddingClient } from "./embeddings";

const catalogEntry = (
  overrides: Partial<SharedAssetCatalogEntry> = {},
): SharedAssetCatalogEntry => ({
  id: "aurora-ice-puff",
  assetIds: ["aurora-ice-puff"],
  packId: "neon-nature-arcade-pack",
  roles: ["hazard"],
  tags: ["snow", "ice", "winter"],
  aliases: ["snow clump", "ice puff"],
  styleContract: "pixi-overhead-arcade-v1",
  defaultSize: { width: 48, height: 48 },
  defaultAnchor: { x: 0.5, y: 0.5 },
  animationContract: {
    kind: "arcade-profile",
    profile: "arcade-static",
    states: ["idle"],
    directions: ["none"],
    framesPerAnimation: { idle: 1 },
  },
  usageEligibility: "internal-prototype",
  ...overrides,
});

describe("semantic catalog index generation", () => {
  it("builds controlled source text from server-owned catalog metadata", () => {
    const source = buildCatalogEmbeddingSource(catalogEntry());

    expect(source).toContain("roles: hazard");
    expect(source).toContain("aliases: ice puff, snow clump");
    expect(source).toContain("tags: ice, snow, winter");
    expect(source).toContain("pack: neon nature arcade pack");
    expect(source).toContain("animation profile: arcade static");
    expect(source).not.toContain("/");
  });

  it("computes an order-independent catalog fingerprint", () => {
    const first = catalogEntry();
    const second = catalogEntry({
      id: "winter-lantern",
      assetIds: ["winter-lantern"],
      roles: ["collectible"],
      aliases: ["lantern"],
    });

    expect(computeCatalogFingerprint([first, second])).toBe(
      computeCatalogFingerprint([second, first]),
    );
    expect(
      computeCatalogFingerprint([
        first,
        { ...second, aliases: ["lantern", "glowing light"] },
      ]),
    ).not.toBe(computeCatalogFingerprint([first, second]));
  });

  it("embeds only eligible server-owned catalog entries", async () => {
    const client = createDeterministicEmbeddingClient({
      model: "fake-model",
      dimensions: 3,
    });
    const ineligible = catalogEntry({
      id: "unapproved-child-upload",
      assetIds: ["unapproved-child-upload"],
      usageEligibility: undefined,
    });

    const eligible = selectEligibleSemanticCatalogEntries([
      ineligible,
      catalogEntry(),
    ]);
    const index = await generateSemanticAssetIndex({
      catalogEntries: eligible,
      existingIndex: null,
      client,
    });

    expect(index.entries.map((entry) => entry.catalogEntryId)).toEqual([
      "aurora-ice-puff",
    ]);
  });

  it("reuses unchanged content-addressed vectors and embeds changed entries", async () => {
    const baseClient = createDeterministicEmbeddingClient({
      model: "fake-model",
      dimensions: 3,
    });
    const entries = [
      catalogEntry(),
      catalogEntry({
        id: "winter-lantern",
        assetIds: ["winter-lantern"],
        roles: ["collectible"],
        aliases: ["lantern"],
      }),
    ];
    const existingIndex = await generateSemanticAssetIndex({
      catalogEntries: entries,
      existingIndex: null,
      client: baseClient,
    });
    const embedMany = vi.fn(baseClient.embedMany);

    const nextIndex = await generateSemanticAssetIndex({
      catalogEntries: [
        entries[0]!,
        { ...entries[1]!, aliases: ["lantern", "glowing light"] },
      ],
      existingIndex,
      client: { ...baseClient, embedMany },
    });

    expect(embedMany).toHaveBeenCalledTimes(1);
    expect(embedMany.mock.calls[0]?.[0]).toHaveLength(1);
    expect(nextIndex.entries[0]).toEqual(existingIndex.entries[0]);
    expect(nextIndex.catalogFingerprint).not.toBe(
      existingIndex.catalogFingerprint,
    );
  });

  it("fails clearly when the generation key is absent", () => {
    expect(() => requireSemanticEmbeddingApiKey({})).toThrowError(
      "OPENAI_API_KEY is required to generate the semantic asset index.",
    );
  });

  it("serializes the versioned artifact deterministically without vector line noise", async () => {
    const client = createDeterministicEmbeddingClient({
      model: "fake-model",
      dimensions: 3,
    });
    const index = await generateSemanticAssetIndex({
      catalogEntries: [catalogEntry()],
      existingIndex: null,
      client,
    });

    const serialized = serializeSemanticAssetIndex(index);

    expect(serialized.endsWith("\n")).toBe(true);
    expect(serialized.slice(0, -1)).not.toContain("\n");
    expect(JSON.parse(serialized)).toEqual(index);
  });

  it("rejects artifact entries that do not exactly cover the current catalog", async () => {
    const entries = [
      catalogEntry(),
      catalogEntry({
        id: "winter-lantern",
        assetIds: ["winter-lantern"],
        roles: ["collectible"],
      }),
    ];
    const client = createDeterministicEmbeddingClient({
      model: "fake-model",
      dimensions: 3,
    });
    const index = await generateSemanticAssetIndex({
      catalogEntries: entries,
      existingIndex: null,
      client,
    });

    expect(() =>
      loadSemanticAssetIndexForCatalog(
        { ...index, entries: index.entries.slice(1) },
        entries,
        { model: "fake-model", dimensions: 3 },
      ),
    ).toThrowError("Semantic asset index catalog coverage mismatch.");
  });

  it("rejects stale source hashes even when the top-level fingerprint matches", async () => {
    const entries = [catalogEntry()];
    const client = createDeterministicEmbeddingClient({
      model: "fake-model",
      dimensions: 3,
    });
    const index = await generateSemanticAssetIndex({
      catalogEntries: entries,
      existingIndex: null,
      client,
    });

    expect(() =>
      loadSemanticAssetIndexForCatalog(
        {
          ...index,
          entries: [{ ...index.entries[0]!, sourceTextHash: "stale-hash" }],
        },
        entries,
        { model: "fake-model", dimensions: 3 },
      ),
    ).toThrowError("Semantic asset index source text hash mismatch.");
  });
});
