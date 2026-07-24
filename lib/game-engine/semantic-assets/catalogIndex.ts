import { createHash } from "node:crypto";

import type { SharedAssetCatalogEntry } from "../assetCatalog";
import { loadSemanticAssetIndex } from "./embeddings";
import type {
  EmbeddingClient,
  SemanticAssetIndex,
  SemanticAssetIndexEntry,
} from "./types";
import { SEMANTIC_ASSET_INDEX_SCHEMA_VERSION } from "./types";

export const SEMANTIC_ASSET_EMBEDDING_MODEL = "text-embedding-3-small";
export const SEMANTIC_ASSET_EMBEDDING_DIMENSIONS = 1536;

export const selectEligibleSemanticCatalogEntries = (
  entries: readonly SharedAssetCatalogEntry[],
): SharedAssetCatalogEntry[] =>
  entries
    .filter((entry) => entry.usageEligibility === "internal-prototype")
    .sort((left, right) => left.id.localeCompare(right.id));

export const buildCatalogEmbeddingSource = (
  entry: SharedAssetCatalogEntry,
): string => {
  const fields = [
    ["name", normalizeCatalogTerm(entry.id)],
    ["roles", normalizeCatalogTerms(entry.roles)],
    ["aliases", normalizeCatalogTerms(entry.aliases)],
    ["tags", normalizeCatalogTerms(entry.tags)],
    ["pack", normalizeCatalogTerm(entry.packId)],
    ["style", normalizeCatalogTerm(entry.styleContract)],
    ["usage", normalizeCatalogTerm(entry.usageEligibility ?? "")],
    ["batch", normalizeCatalogTerm(entry.batchId ?? "")],
    ["license", normalizeCatalogTerm(entry.licenseType ?? "")],
  ];
  if (entry.animationContract) {
    fields.push(
      ["animation kind", normalizeCatalogTerm(entry.animationContract.kind)],
      [
        "animation profile",
        normalizeCatalogTerm(
          entry.animationContract.kind === "arcade-profile"
            ? entry.animationContract.profile
            : "adventure character",
        ),
      ],
      [
        "animation states",
        normalizeCatalogTerms(entry.animationContract.states),
      ],
      [
        "animation directions",
        normalizeCatalogTerms(entry.animationContract.directions),
      ],
    );
  }

  return fields
    .filter(([, value]) => value.length > 0)
    .map(([label, value]) => `${label}: ${value}`)
    .join(" | ");
};

export const computeCatalogFingerprint = (
  entries: readonly SharedAssetCatalogEntry[],
): string =>
  sha256(
    selectEligibleSemanticCatalogEntries(entries)
      .map(
        (entry) =>
          `${entry.id}\u0000${computeSourceTextHash(
            buildCatalogEmbeddingSource(entry),
          )}`,
      )
      .join("\n"),
  );

export const computeSourceTextHash = (sourceText: string): string =>
  sha256(normalizeSourceText(sourceText));

export const loadSemanticAssetIndexForCatalog = (
  value: unknown,
  catalogEntries: readonly SharedAssetCatalogEntry[],
  expected: { model: string; dimensions: number },
): SemanticAssetIndex => {
  const eligibleEntries = selectEligibleSemanticCatalogEntries(catalogEntries);
  const loaded = loadSemanticAssetIndex(value, {
    ...expected,
    catalogFingerprint: computeCatalogFingerprint(eligibleEntries),
  });
  const expectedIds = eligibleEntries.map((entry) => entry.id);
  const actualIds = loaded.entries
    .map((entry) => entry.catalogEntryId)
    .sort((left, right) => left.localeCompare(right));
  if (
    expectedIds.length !== actualIds.length ||
    expectedIds.some((id, index) => id !== actualIds[index])
  ) {
    throw new Error("Semantic asset index catalog coverage mismatch.");
  }

  const indexedById = new Map(
    loaded.entries.map((entry) => [entry.catalogEntryId, entry]),
  );
  for (const catalogEntry of eligibleEntries) {
    const indexedEntry = indexedById.get(catalogEntry.id);
    const expectedSourceHash = computeSourceTextHash(
      buildCatalogEmbeddingSource(catalogEntry),
    );
    if (indexedEntry?.sourceTextHash !== expectedSourceHash) {
      throw new Error("Semantic asset index source text hash mismatch.");
    }
  }
  return loaded;
};

export const generateSemanticAssetIndex = async ({
  catalogEntries,
  existingIndex,
  client,
}: {
  catalogEntries: readonly SharedAssetCatalogEntry[];
  existingIndex: SemanticAssetIndex | null;
  client: EmbeddingClient;
}): Promise<SemanticAssetIndex> => {
  const eligibleEntries = selectEligibleSemanticCatalogEntries(catalogEntries);
  const reusableEntries = reusableEntryMap(existingIndex, client);
  const entries: Array<SemanticAssetIndexEntry | undefined> = Array(
    eligibleEntries.length,
  );
  const pending: Array<{
    index: number;
    catalogEntryId: string;
    sourceText: string;
    sourceTextHash: string;
  }> = [];

  for (const [index, catalogEntry] of eligibleEntries.entries()) {
    const sourceText = buildCatalogEmbeddingSource(catalogEntry);
    const sourceTextHash = computeSourceTextHash(sourceText);
    const reusable = reusableEntries.get(catalogEntry.id);
    if (reusable?.sourceTextHash === sourceTextHash) {
      entries[index] = { ...reusable, vector: [...reusable.vector] };
      continue;
    }
    pending.push({
      index,
      catalogEntryId: catalogEntry.id,
      sourceText,
      sourceTextHash,
    });
  }

  if (pending.length > 0) {
    const vectors = await client.embedMany(
      pending.map((entry) => entry.sourceText),
    );
    if (vectors.length !== pending.length) {
      throw new Error("Semantic embedding batch response is invalid.");
    }
    pending.forEach((entry, pendingIndex) => {
      const vector = vectors[pendingIndex];
      if (!isValidVector(vector, client.dimensions)) {
        throw new Error(
          `Semantic embedding vector is invalid for catalog entry ${entry.catalogEntryId}.`,
        );
      }
      entries[entry.index] = {
        catalogEntryId: entry.catalogEntryId,
        sourceTextHash: entry.sourceTextHash,
        vector: [...vector],
      };
    });
  }

  if (entries.some((entry) => entry === undefined)) {
    throw new Error(
      "Semantic asset index generation did not produce every entry.",
    );
  }

  return {
    schemaVersion: SEMANTIC_ASSET_INDEX_SCHEMA_VERSION,
    model: client.model,
    dimensions: client.dimensions,
    catalogFingerprint: computeCatalogFingerprint(eligibleEntries),
    entries: entries as SemanticAssetIndexEntry[],
  };
};

export const requireSemanticEmbeddingApiKey = (
  environment: Readonly<Record<string, string | undefined>>,
): string => {
  const apiKey = environment.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY is required to generate the semantic asset index.",
    );
  }
  return apiKey;
};

export const serializeSemanticAssetIndex = (
  index: SemanticAssetIndex,
): string => `${JSON.stringify(index)}\n`;

const reusableEntryMap = (
  existingIndex: SemanticAssetIndex | null,
  client: EmbeddingClient,
): Map<string, SemanticAssetIndexEntry> => {
  if (
    !existingIndex ||
    existingIndex.model !== client.model ||
    existingIndex.dimensions !== client.dimensions
  ) {
    return new Map();
  }

  return new Map(
    existingIndex.entries
      .filter(
        (entry) =>
          typeof entry.catalogEntryId === "string" &&
          typeof entry.sourceTextHash === "string" &&
          isValidVector(entry.vector, client.dimensions),
      )
      .map((entry) => [entry.catalogEntryId, entry]),
  );
};

const normalizeCatalogTerms = (values: readonly string[]): string =>
  [...new Set(values.map(normalizeCatalogTerm).filter(Boolean))]
    .sort()
    .join(", ");

const normalizeCatalogTerm = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

const normalizeSourceText = (value: string): string =>
  value.trim().replace(/\s+/g, " ");

const isValidVector = (value: readonly number[], dimensions: number): boolean =>
  value.length === dimensions &&
  value.every((component) => Number.isFinite(component));

const sha256 = (value: string): string =>
  createHash("sha256").update(value, "utf8").digest("hex");
