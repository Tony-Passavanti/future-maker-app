import { afterEach, describe, expect, it, vi } from "vitest";

import type { SemanticStarterIntent } from "./semanticIntent";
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
  requestedHazardCount: 1,
  hazards: [
    {
      description: "snow clump",
      synonyms: ["icy snowball"],
      visualQualifiers: ["packed white snow"],
    },
  ],
} as const;

const VALIDATED_INTENT = {
  ...VALID_INTENT,
  hazards: [{ ...VALID_INTENT.hazards[0], key: "snow-clump" }],
} as const;

const INPUT = {
  prompt:
    "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
  ageBand: "11-13" as const,
};

const SOFT_SHOOTER_INTENT = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "soft_shooter",
  suggestedGameName: "Bubble Comet Patrol",
  childFacingSummary:
    "Guide a moon rover and launch soap bubbles at incoming comets.",
  theme: {
    description: "playful space patrol",
    synonyms: ["friendly cosmic mission"],
    visualQualifiers: ["bright candy colors"],
  },
  environment: {
    description: "moonlit starfield",
    synonyms: ["outer space"],
    visualQualifiers: ["deep blue sky"],
  },
  player: {
    description: "moon rover",
    synonyms: ["space buggy"],
    visualQualifiers: ["round silver cabin"],
  },
  projectile: {
    description: "soap bubble",
    synonyms: ["bubble puff"],
    visualQualifiers: ["shimmering rainbow edge"],
  },
  target: {
    description: "incoming comet",
    synonyms: ["space rock"],
    visualQualifiers: ["soft purple glow"],
  },
} as const;

describe("semantic starter interpreter", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("parses and validates a supported dodge/collect intent", async () => {
    const provider: SemanticStarterProvider = vi.fn(async () =>
      JSON.stringify(VALID_INTENT),
    );

    await expect(
      interpretSemanticStarterPrompt(INPUT, { provider }),
    ).resolves.toEqual({
      kind: "intent",
      intent: VALIDATED_INTENT,
      attemptCount: 1,
    });
  });

  it("extracts required semantic slots for soft shooter", async () => {
    const provider: SemanticStarterProvider = vi.fn(async () =>
      JSON.stringify(SOFT_SHOOTER_INTENT),
    );

    await expect(
      interpretSemanticStarterPrompt(
        {
          prompt:
            "Build a starry patrol where a moon rover puffs soap bubbles toward incoming comets.",
          ageBand: "11-13",
        },
        { provider, isRetryAuthorized: async () => false },
      ),
    ).resolves.toEqual({
      kind: "intent",
      intent: SOFT_SHOOTER_INTENT,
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
      intent: VALIDATED_INTENT,
      attemptCount: 1,
    });
  });

  it("preserves prompt-grounded global and named hazard tuning", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    const prompt =
      "Make a very hard bakery game where a mixing bowl catches berry tarts and avoids slow burnt toast, flour puffs, and fast weaving icy gusts, with three hazards at once, frequent spawns, and varied fast movement.";

    await expect(
      interpretSemanticStarterPrompt({ prompt, ageBand: "11-13" }),
    ).resolves.toMatchObject({
      kind: "intent",
      intent: {
        family: "catch_avoid",
        hazards: [
          expect.objectContaining({
            description: "burnt toast",
            speedHint: "slow",
          }),
          expect.objectContaining({ description: "flour puff" }),
          expect.objectContaining({
            description: "icy gust",
            speedHint: "fast",
            motionHint: "weave",
          }),
        ],
        tuning: {
          difficulty: "very-hard",
          maxConcurrent: 3,
          frequency: "frequent",
          globalSpeed: "fast",
          movementVariety: "varied",
        },
      },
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
      intent: VALIDATED_INTENT,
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

  it("retries a policy-unsafe intent once with bounded field guidance", async () => {
    const unsafeIntent = {
      ...VALID_INTENT,
      childFacingSummary:
        "Race down the mountain, collect lanterns, and dodge flying snow clumps.",
    };
    const provider = vi
      .fn<SemanticStarterProvider>()
      .mockResolvedValueOnce(JSON.stringify(unsafeIntent))
      .mockResolvedValueOnce(JSON.stringify(VALID_INTENT));
    const validateIntent = vi.fn((intent: SemanticStarterIntent) =>
      intent.supportDisposition === "supported" &&
      intent.childFacingSummary.startsWith("Race")
        ? {
            codes: ["forbidden-content" as const],
            paths: ["semanticIntent.childFacingSummary"],
          }
        : null,
    );

    await expect(
      interpretSemanticStarterPrompt(INPUT, { provider, validateIntent }),
    ).resolves.toEqual({
      kind: "intent",
      intent: VALIDATED_INTENT,
      attemptCount: 2,
    });
    expect(provider).toHaveBeenNthCalledWith(2, {
      ...INPUT,
      repairGuidance: {
        codes: ["forbidden-content"],
        paths: ["semanticIntent.childFacingSummary"],
      },
    });
  });

  it("returns unsafe output without retrying when consent is revoked", async () => {
    const provider: SemanticStarterProvider = vi.fn(async () =>
      JSON.stringify({
        ...VALID_INTENT,
        childFacingSummary:
          "Race down the mountain, collect lanterns, and dodge flying snow clumps.",
      }),
    );

    await expect(
      interpretSemanticStarterPrompt(INPUT, {
        provider,
        validateIntent: () => ({
          codes: ["forbidden-content"],
          paths: ["semanticIntent.childFacingSummary"],
        }),
        isRetryAuthorized: async () => false,
      }),
    ).resolves.toEqual({
      kind: "unsafe_output",
      attemptCount: 1,
      diagnostic: {
        codes: ["forbidden-content"],
        paths: ["semanticIntent.childFacingSummary"],
      },
    });
    expect(provider).toHaveBeenCalledOnce();
  });

  it("fails closed after two policy-unsafe intent responses", async () => {
    const provider: SemanticStarterProvider = vi.fn(async () =>
      JSON.stringify({
        ...VALID_INTENT,
        childFacingSummary:
          "Race down the mountain, collect lanterns, and dodge flying snow clumps.",
      }),
    );

    await expect(
      interpretSemanticStarterPrompt(INPUT, {
        provider,
        validateIntent: () => ({
          codes: ["forbidden-content"],
          paths: ["semanticIntent.childFacingSummary"],
        }),
      }),
    ).resolves.toEqual({
      kind: "unsafe_output",
      attemptCount: 2,
      diagnostic: {
        codes: ["forbidden-content"],
        paths: ["semanticIntent.childFacingSummary"],
      },
    });
    expect(provider).toHaveBeenCalledTimes(2);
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
