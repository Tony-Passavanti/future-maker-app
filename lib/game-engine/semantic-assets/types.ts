export const SEMANTIC_ASSET_INDEX_SCHEMA_VERSION = 1 as const;

export type SemanticAssetIndexEntry = {
  catalogEntryId: string;
  sourceTextHash: string;
  vector: number[];
};

export type SemanticAssetIndex = {
  schemaVersion: typeof SEMANTIC_ASSET_INDEX_SCHEMA_VERSION;
  model: string;
  dimensions: number;
  catalogFingerprint: string;
  entries: SemanticAssetIndexEntry[];
};

export type ExpectedSemanticAssetIndexMetadata = Pick<
  SemanticAssetIndex,
  "model" | "dimensions" | "catalogFingerprint"
>;

export type EmbeddingClient = {
  model: string;
  dimensions: number;
  embed(input: string): Promise<number[]>;
  embedMany(inputs: readonly string[]): Promise<number[][]>;
};
