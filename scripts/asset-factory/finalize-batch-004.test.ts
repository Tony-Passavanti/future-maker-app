import { describe, expect, it } from "vitest";

import { buildAcceptance } from "./finalize-batch-004.mjs";

describe("buildAcceptance", () => {
  it("accepts complete manifest assets and records output facts", () => {
    const result = buildAcceptance({
      batchId: "batch-004",
      assets: [
        {
          assetId: "test-token-01",
          role: "collectible",
          defaultSize: { width: 34, height: 34 },
          output: { directory: "public/assets", files: ["token.png"] },
          generation: { tool: "codex-image-gen", provenanceUnavailableReason: "Codex desktop output identifiers were not exposed." },
        },
      ],
      outputFacts: new Map([
        ["public/assets/token.png", { width: 34, height: 34, hasAlpha: true, alphaMin: 0, alphaMax: 255, bytes: 1234 }],
      ]),
    });

    expect(result.acceptedAssets).toEqual([
      expect.objectContaining({
        assetId: "test-token-01",
        status: "accepted",
        outputFacts: [{ path: "public/assets/token.png", width: 34, height: 34, hasAlpha: true, alphaMin: 0, alphaMax: 255, bytes: 1234 }],
      }),
    ]);
    expect(result.retryQueue).toEqual([]);
  });

  it("queues opaque foregrounds and transparent backgrounds for retry", () => {
    const result = buildAcceptance({
      batchId: "batch-004",
      assets: [
        { assetId: "opaque-token", role: "collectible", defaultSize: { width: 34, height: 34 }, output: { directory: "public/assets", files: ["opaque.png"] }, generation: { tool: "codex-image-gen", provenanceUnavailableReason: "Codex desktop output identifiers were not exposed." } },
        { assetId: "transparent-background", role: "background", defaultSize: { width: 640, height: 480 }, output: { directory: "public/assets", files: ["background.png"] }, generation: { tool: "codex-image-gen", provenanceUnavailableReason: "Codex desktop output identifiers were not exposed." } },
      ],
      outputFacts: new Map([
        ["public/assets/opaque.png", { width: 34, height: 34, hasAlpha: true, alphaMin: 255, alphaMax: 255, bytes: 1234 }],
        ["public/assets/background.png", { width: 640, height: 480, hasAlpha: true, alphaMin: 0, alphaMax: 255, bytes: 1234 }],
      ]),
    });

    expect(result.acceptedAssets).toEqual([]);
    expect(result.retryQueue).toEqual([
      expect.objectContaining({ assetId: "opaque-token", reasons: ["missing-transparency"] }),
      expect.objectContaining({ assetId: "transparent-background", reasons: ["transparent-background"] }),
    ]);
  });

  it("queues assets that have no generation identifier or explicit limitation", () => {
    const result = buildAcceptance({
      batchId: "batch-004",
      assets: [{ assetId: "unprovenanced-token", role: "collectible", defaultSize: { width: 34, height: 34 }, output: { directory: "public/assets", files: ["token.png"] }, generation: { tool: "codex-image-gen" } }],
      outputFacts: new Map([["public/assets/token.png", { width: 34, height: 34, hasAlpha: true, alphaMin: 0, alphaMax: 255, bytes: 1234 }]]),
    });

    expect(result.retryQueue).toEqual([expect.objectContaining({ assetId: "unprovenanced-token", reasons: ["missing-provenance"] })]);
  });
});
