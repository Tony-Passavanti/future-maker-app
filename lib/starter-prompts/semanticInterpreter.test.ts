import { describe, expect, it, vi } from "vitest";

import {
  interpretSemanticStarterPrompt,
  type SemanticStarterProvider,
} from "./semanticInterpreter";

const VALID_INTENT = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "dodge_collect",
  suggestedGameName: "Lantern Sled Run",
  childFacingSummary:
    "Guide a sled courier through snowy mountains, collect lanterns, and dodge snow clumps.",
  theme: {
    description: "cozy winter delivery adventure",
    synonyms: ["snow courier journey"],
    visualQualifiers: ["warm lantern glow"],
  },
  environment: {
    description: "snowy mountain trail",
    synonyms: ["winter hillside"],
    visualQualifiers: ["pale blue snow"],
  },
  player: {
    description: "sled courier",
    synonyms: ["winter messenger"],
    visualQualifiers: ["delivery satchel"],
  },
  collectible: {
    description: "lantern token",
    synonyms: ["glowing lamp"],
    visualQualifiers: ["golden light"],
  },
  hazard: {
    description: "snow clump",
    synonyms: ["icy snowball"],
    visualQualifiers: ["packed white snow"],
  },
} as const;

const INPUT = {
  prompt:
    "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
  ageBand: "11-13" as const,
};

describe("semantic starter interpreter", () => {
  it("parses and validates a supported dodge/collect intent", async () => {
    const provider: SemanticStarterProvider = vi.fn(async () =>
      JSON.stringify(VALID_INTENT),
    );

    await expect(
      interpretSemanticStarterPrompt(INPUT, { provider }),
    ).resolves.toEqual({
      kind: "intent",
      intent: VALID_INTENT,
      attemptCount: 1,
    });
  });

  it("accepts a whole-response fenced JSON intent", async () => {
    const provider: SemanticStarterProvider = vi.fn(
      async () => `\`\`\`json\n${JSON.stringify(VALID_INTENT)}\n\`\`\``,
    );

    await expect(
      interpretSemanticStarterPrompt(INPUT, { provider }),
    ).resolves.toEqual({
      kind: "intent",
      intent: VALID_INTENT,
      attemptCount: 1,
    });
  });

  it("does not extract fenced JSON from surrounding prose", async () => {
    const provider: SemanticStarterProvider = vi.fn(
      async () =>
        `Here is the result:\n\`\`\`json\n${JSON.stringify(VALID_INTENT)}\n\`\`\``,
    );

    await expect(
      interpretSemanticStarterPrompt(INPUT, {
        provider,
        isRetryAuthorized: async () => false,
      }),
    ).resolves.toEqual({
      kind: "invalid_output",
      attemptCount: 1,
      diagnostic: {
        codes: ["invalid_json"],
        paths: ["intent"],
      },
    });
  });

  it("retries invalid JSON once with bounded validation guidance", async () => {
    const provider = vi
      .fn<SemanticStarterProvider>()
      .mockResolvedValueOnce('{"supportDisposition":"supported"')
      .mockResolvedValueOnce(JSON.stringify(VALID_INTENT));

    await expect(
      interpretSemanticStarterPrompt(INPUT, { provider }),
    ).resolves.toEqual({
      kind: "intent",
      intent: VALID_INTENT,
      attemptCount: 2,
    });
    expect(provider).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        repairGuidance: {
          codes: ["invalid_json"],
          paths: ["intent"],
        },
      }),
    );
  });

  it("does not retry after consent authorization is revoked", async () => {
    const provider: SemanticStarterProvider = vi.fn(async () => "not json");

    await expect(
      interpretSemanticStarterPrompt(INPUT, {
        provider,
        isRetryAuthorized: async () => false,
      }),
    ).resolves.toEqual({
      kind: "invalid_output",
      attemptCount: 1,
      diagnostic: {
        codes: ["invalid_json"],
        paths: ["intent"],
      },
    });
    expect(provider).toHaveBeenCalledOnce();
  });

  it("returns unavailable without retrying provider failures", async () => {
    const provider: SemanticStarterProvider = vi.fn(async () => {
      throw new Error("provider unavailable");
    });

    await expect(
      interpretSemanticStarterPrompt(INPUT, { provider }),
    ).resolves.toEqual({ kind: "unavailable", attemptCount: 1 });
    expect(provider).toHaveBeenCalledOnce();
  });
});
