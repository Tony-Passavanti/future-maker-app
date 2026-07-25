import {
  SEMANTIC_ASSET_INDEX_SCHEMA_VERSION,
  type EmbeddingClient,
  type ExpectedSemanticAssetIndexMetadata,
  type SemanticAssetIndex,
} from "./types";

export type SemanticSlotDescription = {
  description: string;
  synonyms: readonly string[];
  visualQualifiers: readonly string[];
};

const SEMANTIC_SLOT_DESCRIPTION_LIMIT = 160;
const SEMANTIC_SLOT_LIST_TEXT_LIMIT = 80;
const SEMANTIC_SLOT_LIST_LIMIT = 8;

export const loadSemanticAssetIndex = (
  value: unknown,
  expected: ExpectedSemanticAssetIndexMetadata,
): SemanticAssetIndex => {
  if (!isSemanticAssetIndex(value)) {
    throw new Error("Semantic asset index is invalid.");
  }
  if (value.catalogFingerprint !== expected.catalogFingerprint) {
    throw new Error("Semantic asset index catalog fingerprint mismatch.");
  }
  if (value.model !== expected.model) {
    throw new Error("Semantic asset index model mismatch.");
  }
  if (value.dimensions !== expected.dimensions) {
    throw new Error("Semantic asset index dimensions mismatch.");
  }

  return {
    ...value,
    entries: value.entries.map((entry) => ({
      ...entry,
      vector: [...entry.vector],
    })),
  };
};

const isSemanticAssetIndex = (value: unknown): value is SemanticAssetIndex => {
  if (!isRecord(value)) {
    return false;
  }
  if (
    value.schemaVersion !== SEMANTIC_ASSET_INDEX_SCHEMA_VERSION ||
    !isNonEmptyString(value.model) ||
    !Number.isSafeInteger(value.dimensions) ||
    (value.dimensions as number) <= 0 ||
    !isNonEmptyString(value.catalogFingerprint) ||
    !Array.isArray(value.entries)
  ) {
    return false;
  }

  const dimensions = value.dimensions as number;
  const ids = new Set<string>();
  return value.entries.every((entry) => {
    if (
      !isRecord(entry) ||
      !isNonEmptyString(entry.catalogEntryId) ||
      !isNonEmptyString(entry.sourceTextHash) ||
      !Array.isArray(entry.vector) ||
      entry.vector.length !== dimensions ||
      !entry.vector.every(
        (component) =>
          typeof component === "number" && Number.isFinite(component),
      ) ||
      ids.has(entry.catalogEntryId)
    ) {
      return false;
    }
    ids.add(entry.catalogEntryId);
    return true;
  });
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export const createDeterministicEmbeddingClient = (metadata: {
  model: string;
  dimensions: number;
}): EmbeddingClient => {
  assertEmbeddingMetadata(metadata);
  return {
    ...metadata,
    async embed(input) {
      assertEmbeddingInput(input);
      return deterministicVector(input, metadata.dimensions);
    },
    async embedMany(inputs) {
      assertEmbeddingInputs(inputs);
      return inputs.map((input) =>
        deterministicVector(input, metadata.dimensions),
      );
    },
  };
};

const deterministicVector = (input: string, dimensions: number): number[] =>
  Array.from({ length: dimensions }, (_, index) => {
    const hash = hashString(`${index}\u0000${input}`);
    return (hash / 0xffffffff) * 2 - 1;
  });

export const embedSemanticSlotDescription = async (
  slot: SemanticSlotDescription,
  client: EmbeddingClient,
): Promise<number[]> => {
  const input = semanticSlotEmbeddingInput(slot);
  const vector = await client.embed(input);
  if (!isEmbeddingVector(vector, client.dimensions)) {
    throw new Error("Semantic embedding vector is invalid.");
  }
  return [...vector];
};

export const embedSemanticSlotDescriptions = async (
  slots: readonly SemanticSlotDescription[],
  client: EmbeddingClient,
): Promise<number[][]> => {
  const inputs = slots.map(semanticSlotEmbeddingInput);
  const vectors = await client.embedMany(inputs);
  if (
    vectors.length !== inputs.length ||
    !vectors.every((vector) => isEmbeddingVector(vector, client.dimensions))
  ) {
    throw new Error("Semantic embedding vectors are invalid.");
  }
  return vectors.map((vector) => [...vector]);
};

const semanticSlotEmbeddingInput = (
  slot: SemanticSlotDescription,
): string => {
  if (!isSemanticSlotDescription(slot)) {
    throw new Error("Semantic slot description is invalid.");
  }
  return [slot.description, ...slot.synonyms, ...slot.visualQualifiers]
    .map(normalizeText)
    .filter(Boolean)
    .join("; ");
};

const isSemanticSlotDescription = (value: SemanticSlotDescription): boolean =>
  isBoundedSemanticText(value.description, SEMANTIC_SLOT_DESCRIPTION_LIMIT) &&
  isBoundedSemanticList(value.synonyms) &&
  isBoundedSemanticList(value.visualQualifiers);

const isBoundedSemanticList = (value: readonly string[]): boolean =>
  Array.isArray(value) &&
  value.length <= SEMANTIC_SLOT_LIST_LIMIT &&
  value.every((entry) =>
    isBoundedSemanticText(entry, SEMANTIC_SLOT_LIST_TEXT_LIMIT),
  );

const isBoundedSemanticText = (value: string, maxLength: number): boolean =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.length <= maxLength &&
  !/[\u0000-\u001f\u007f]/.test(value) &&
  !/(?:https?:\/\/|www\.|\b[a-z][a-z0-9+.-]*:\/\/)/i.test(value);

const isEmbeddingVector = (
  value: unknown,
  dimensions: number,
): value is number[] =>
  Array.isArray(value) &&
  value.length === dimensions &&
  value.every(
    (component) => typeof component === "number" && Number.isFinite(component),
  );

const assertEmbeddingMetadata = (metadata: {
  model: string;
  dimensions: number;
}): void => {
  if (
    !metadata.model.trim() ||
    !Number.isSafeInteger(metadata.dimensions) ||
    metadata.dimensions <= 0
  ) {
    throw new Error("Semantic embedding metadata is invalid.");
  }
};

const assertEmbeddingInput = (input: string): void => {
  if (!input.trim() || input.length > 2_000) {
    throw new Error("Semantic embedding input is invalid.");
  }
};

const assertEmbeddingInputs = (inputs: readonly string[]): void => {
  if (inputs.length === 0 || inputs.length > 2048) {
    throw new Error("Semantic embedding input batch is invalid.");
  }
  inputs.forEach(assertEmbeddingInput);
};

const normalizeText = (value: string): string =>
  value.trim().replace(/\s+/g, " ");

const hashString = (value: string): number => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};
