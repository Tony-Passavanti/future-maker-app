import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { findSharedAssetCatalogEntries } from "../assets";
import { selectEligibleSemanticCatalogEntries } from "./catalogIndex";
import { loadGeneratedSemanticAssetIndex } from "./generatedIndex.server";

describe("loadGeneratedSemanticAssetIndex", () => {
  it("loads an index generated for the current server-owned catalog", () => {
    const eligibleCatalog = selectEligibleSemanticCatalogEntries(
      findSharedAssetCatalogEntries({}),
    );
    const index = loadGeneratedSemanticAssetIndex();

    expect(index.entries).toHaveLength(eligibleCatalog.length);
    expect(index.entries.map((entry) => entry.catalogEntryId)).toEqual(
      eligibleCatalog.map((entry) => entry.id),
    );
  });
});
