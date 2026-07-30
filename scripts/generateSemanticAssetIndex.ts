import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { findSharedAssetCatalogEntries } from "../lib/game-engine/assets";
import {
  generateSemanticAssetIndex,
  loadSemanticAssetIndexForCatalog,
  requireSemanticEmbeddingApiKey,
  selectEligibleSemanticCatalogEntries,
  serializeSemanticAssetIndex,
  SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
  SEMANTIC_ASSET_EMBEDDING_MODEL,
} from "../lib/game-engine/semantic-assets/catalogIndex";
import { loadSemanticAssetIndex } from "../lib/game-engine/semantic-assets/embeddings";
import { createOpenAiEmbeddingClient } from "../lib/game-engine/semantic-assets/embeddings.server";
import type { SemanticAssetIndex } from "../lib/game-engine/semantic-assets/types";

const artifactPath = path.resolve(
  process.cwd(),
  "lib/game-engine/semantic-assets/generated/semanticAssetIndex.json",
);
const temporaryPath = `${artifactPath}.tmp-${process.pid}`;

const run = async (): Promise<void> => {
  const apiKey = requireSemanticEmbeddingApiKey(process.env);
  const catalogEntries = selectEligibleSemanticCatalogEntries(
    findSharedAssetCatalogEntries({}),
  );
  const existingText = await readOptionalFile(artifactPath);
  const existingIndex = parseReusableIndex(existingText);
  const client = createOpenAiEmbeddingClient({
    apiKey,
    model: SEMANTIC_ASSET_EMBEDDING_MODEL,
    dimensions: SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
  });
  const nextIndex = await generateSemanticAssetIndex({
    catalogEntries,
    existingIndex,
    client,
  });
  loadSemanticAssetIndexForCatalog(nextIndex, catalogEntries, {
    model: SEMANTIC_ASSET_EMBEDDING_MODEL,
    dimensions: SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
  });
  const nextText = serializeSemanticAssetIndex(nextIndex);

  if (existingText === nextText) {
    console.log(
      `Semantic asset index is current (${nextIndex.entries.length} entries).`,
    );
    return;
  }

  await mkdir(path.dirname(artifactPath), { recursive: true });
  try {
    await writeFile(temporaryPath, nextText, { encoding: "utf8", flag: "wx" });
    await rename(temporaryPath, artifactPath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
  console.log(
    `Generated semantic asset index (${nextIndex.entries.length} entries).`,
  );
};

const readOptionalFile = async (filePath: string): Promise<string | null> => {
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
};

const parseReusableIndex = (text: string | null): SemanticAssetIndex | null => {
  if (!text) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(text);
    if (
      typeof value !== "object" ||
      value === null ||
      !("catalogFingerprint" in value) ||
      typeof value.catalogFingerprint !== "string"
    ) {
      return null;
    }
    return loadSemanticAssetIndex(value, {
      model: SEMANTIC_ASSET_EMBEDDING_MODEL,
      dimensions: SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
      catalogFingerprint: value.catalogFingerprint,
    });
  } catch {
    return null;
  }
};

const isNodeError = (error: unknown): error is NodeJS.ErrnoException =>
  error instanceof Error && "code" in error;

void run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown error.";
  console.error(`Semantic asset index generation failed: ${message}`);
  process.exitCode = 1;
});
