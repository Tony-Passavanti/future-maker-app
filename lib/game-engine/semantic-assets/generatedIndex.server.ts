import "server-only";

import { findSharedAssetCatalogEntries } from "../assets";
import {
  loadSemanticAssetIndexForCatalog,
  SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
  SEMANTIC_ASSET_EMBEDDING_MODEL,
} from "./catalogIndex";
import generatedSemanticAssetIndexJson from "./generated/semanticAssetIndex.json";
import type { SemanticAssetIndex } from "./types";

export const loadGeneratedSemanticAssetIndex = (): SemanticAssetIndex =>
  loadSemanticAssetIndexForCatalog(
    generatedSemanticAssetIndexJson,
    findSharedAssetCatalogEntries({}),
    {
      model: SEMANTIC_ASSET_EMBEDDING_MODEL,
      dimensions: SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
    },
  );
