import { describe, expect, it } from "vitest";

import { validateSemanticStarterIntent } from "./semanticIntent";
import {
  SEMANTIC_FAMILY_EVALUATION_MATRIX,
  SEMANTIC_INTENT_EVALUATION_FIXTURES,
} from "./semanticIntent.fixtures";

const VALID_DODGE_COLLECT_INTENT = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "dodge_collect",
  suggestedGameName: "Lantern Sled Run",
  childFacingSummary:
    "You will guide a sled courier through snowy mountains, collect lanterns, and dodge snow clumps.",
  theme: {
    description: "cozy winter delivery adventure",
    synonyms: ["snowy courier journey"],
    visualQualifiers: ["warm lantern glow", "soft snow"],
  },
  environment: {
    description: "snowy mountain trail",
    synonyms: ["winter hillside"],
    visualQualifiers: ["pale blue snow", "distant peaks"],
  },
  player: {
    description: "sled courier",
    synonyms: ["winter messenger"],
    visualQualifiers: ["small delivery satchel"],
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

const VALID_CATCH_AVOID_INTENT = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "catch_avoid",
  suggestedGameName: "Berry Tart Catch",
  childFacingSummary:
    "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast.",
  theme: {
    description: "cheerful bakery parade",
    synonyms: ["bakery game"],
    visualQualifiers: ["warm pastry colors"],
  },
  environment: {
    description: "warm bakery lane",
    synonyms: ["bakery counter"],
    visualQualifiers: ["tidy counters"],
  },
  player: {
    description: "mixing bowl catcher",
    synonyms: ["bakery bowl"],
    visualQualifiers: ["shiny bowl"],
  },
  catchObject: {
    description: "berry tart",
    synonyms: ["fruit pastry"],
    visualQualifiers: ["bright berries"],
  },
  requestedHazardCount: 1,
  hazards: [
    {
      description: "burnt toast",
      synonyms: ["scorched bread"],
      visualQualifiers: ["dark toast"],
    },
  ],
} as const;

const VALID_SOFT_SHOOTER_INTENT = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "soft_shooter",
  suggestedGameName: "Moonlight Sound Patrol",
  childFacingSummary:
    "Guide a star drum catcher and launch sound waves at sleepy clouds.",
  theme: {
    description: "moonlight music festival",
    synonyms: [],
    visualQualifiers: [],
  },
  environment: {
    description: "moonlit festival playfield",
    synonyms: [],
    visualQualifiers: [],
  },
  player: {
    description: "star drum catcher",
    synonyms: [],
    visualQualifiers: [],
  },
  projectile: {
    description: "sound wave",
    synonyms: ["music note"],
    visualQualifiers: ["soft blue ripple"],
  },
  target: {
    description: "sleepy cloud",
    synonyms: ["drowsy cloud"],
    visualQualifiers: ["purple moon glow"],
  },
} as const;

function expectIssue(value: unknown, code: string, path?: string): void {
  const result = validateSemanticStarterIntent(value);

  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code,
          ...(path === undefined ? {} : { path }),
        }),
      ]),
    );
  }
}

function semanticDescription(description: string) {
  return { description, synonyms: [], visualQualifiers: [] };
}

describe("semantic starter intent contract", () => {
  it.each([
    {
      family: "top_down_adventure",
      requiredSlot: "questItem",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "top_down_adventure",
        suggestedGameName: "Moon Garden Rescue",
        childFacingSummary:
          "Guide a moon gardener, meet a firefly guide, find a silver seed, and reach the moon gate.",
        theme: semanticDescription("moon garden rescue"),
        environment: semanticDescription("glowing moon garden"),
        player: semanticDescription("moon gardener"),
        guide: semanticDescription("firefly guide"),
        questItem: semanticDescription("silver seed"),
        goal: semanticDescription("moon gate"),
      },
    },
    {
      family: "maze_dot_collector",
      requiredSlot: "patrol",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "maze_dot_collector",
        suggestedGameName: "Coral Pearl Maze",
        childFacingSummary:
          "Guide a tiny submarine through a coral maze, collect pearls, and avoid drifting jellyfish.",
        theme: semanticDescription("coral maze expedition"),
        environment: semanticDescription("coral reef maze"),
        player: semanticDescription("tiny submarine"),
        pickup: semanticDescription("pearl"),
        patrol: semanticDescription("drifting jellyfish"),
      },
    },
    {
      family: "key_door_puzzle",
      requiredSlot: "gate",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "key_door_puzzle",
        suggestedGameName: "Rainbow Workshop Key",
        childFacingSummary:
          "Guide a robot helper through a rainbow workshop, find a gear key, and open the clockwork gate.",
        theme: semanticDescription("rainbow workshop quest"),
        environment: semanticDescription("rainbow workshop"),
        player: semanticDescription("robot helper"),
        key: semanticDescription("gear key"),
        gate: semanticDescription("clockwork gate"),
      },
    },
    {
      family: "customization_room",
      requiredSlot: "decoration",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "customization_room",
        suggestedGameName: "Cozy Mushroom Room",
        childFacingSummary:
          "Guide a forest artist through a cozy room decorated with glowing mushrooms.",
        theme: semanticDescription("cozy forest decorating"),
        environment: semanticDescription("small forest room"),
        player: semanticDescription("forest artist"),
        decoration: semanticDescription("glowing mushrooms"),
      },
    },
  ])(
    "requires the engine-supported slots for every remaining starter family: $family",
    ({ intent, requiredSlot }) => {
      expect(validateSemanticStarterIntent(intent)).toEqual({
        ok: true,
        intent,
        issues: [],
      });

      const missingRequiredSlot = { ...intent } as Record<string, unknown>;
      delete missingRequiredSlot[requiredSlot];
      expectIssue(missingRequiredSlot, "invalid-intent-shape", requiredSlot);
    },
  );

  it("accepts only the closed soft-shooter role set", () => {
    expect(validateSemanticStarterIntent(VALID_SOFT_SHOOTER_INTENT)).toEqual({
      ok: true,
      intent: VALID_SOFT_SHOOTER_INTENT,
      issues: [],
    });

    expectIssue(
      { ...VALID_SOFT_SHOOTER_INTENT, hazards: [] },
      "invalid-intent-shape",
      "hazards",
    );
    expectIssue(
      { ...VALID_SOFT_SHOOTER_INTENT, collectible: { description: "star" } },
      "invalid-intent-shape",
      "collectible",
    );
  });

  it("validates bounded multi-hazard plans for dodge collect and catch avoid", () => {
    const dodgeIntent = {
      ...VALID_DODGE_COLLECT_INTENT,
      requestedHazardCount: 2,
      hazards: [
        VALID_DODGE_COLLECT_INTENT.hazards[0],
        {
          description: "ice chunk",
          synonyms: ["frozen block"],
          visualQualifiers: ["pale blue ice"],
        },
      ],
    } as Record<string, unknown>;
    const catchIntent = {
      ...VALID_CATCH_AVOID_INTENT,
      requestedHazardCount: 2,
      hazards: [
        VALID_CATCH_AVOID_INTENT.hazards[0],
        {
          description: "flour puff",
          synonyms: ["flour cloud"],
          visualQualifiers: ["soft white powder"],
        },
      ],
    } as Record<string, unknown>;

    const dodgeResult = validateSemanticStarterIntent(dodgeIntent);
    const catchResult = validateSemanticStarterIntent(catchIntent);

    expect(dodgeResult).toMatchObject({
      ok: true,
      intent: {
        family: "dodge_collect",
        requestedHazardCount: 2,
        hazards: [{ key: "snow-clump" }, { key: "ice-chunk" }],
      },
    });
    expect(catchResult).toMatchObject({
      ok: true,
      intent: {
        family: "catch_avoid",
        requestedHazardCount: 2,
        hazards: [{ key: "burnt-toast" }, { key: "flour-puff" }],
      },
    });
  });

  it("accepts closed global and per-hazard starter tuning", () => {
    const result = validateSemanticStarterIntent({
      ...VALID_CATCH_AVOID_INTENT,
      requestedHazardCount: 2,
      hazards: [
        {
          ...VALID_CATCH_AVOID_INTENT.hazards[0],
          speedHint: "slow",
        },
        {
          description: "icy gust",
          synonyms: [],
          visualQualifiers: [],
          speedHint: "fast",
          motionHint: "weave",
        },
      ],
      tuning: {
        difficulty: "very-hard",
        maxConcurrent: 3,
        frequency: "frequent",
        globalSpeed: "fast",
        movementVariety: "varied",
      },
    });

    expect(result).toMatchObject({
      ok: true,
      intent: {
        hazards: [
          { key: "burnt-toast", speedHint: "slow" },
          { key: "icy-gust", speedHint: "fast", motionHint: "weave" },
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

  it.each([
    ["hazards.0.speedHint", { speedHint: "turbo" }],
    ["hazards.0.motionHint", { motionHint: "homing" }],
    ["tuning.difficulty", { tuning: { difficulty: "extreme" } }],
    ["tuning.maxConcurrent", { tuning: { maxConcurrent: 6 } }],
    ["tuning.frequency", { tuning: { frequency: "constant" } }],
    ["tuning.globalSpeed", { tuning: { globalSpeed: 1.2 } }],
    ["tuning.movementVariety", { tuning: { movementVariety: "random" } }],
  ])("rejects tuning outside the closed contract at %s", (path, change) => {
    const hazardChange = path.startsWith("hazards.") ? change : {};
    const topLevelChange = path.startsWith("hazards.") ? {} : change;
    expectIssue(
      {
        ...VALID_CATCH_AVOID_INTENT,
        ...topLevelChange,
        hazards: [{ ...VALID_CATCH_AVOID_INTENT.hazards[0], ...hazardChange }],
      },
      "invalid-intent-shape",
      path,
    );
  });

  it("merges exact repeated hazard descriptions before checking the requested count", () => {
    const repeated = {
      ...VALID_CATCH_AVOID_INTENT,
      requestedHazardCount: 1,
      hazards: [
        VALID_CATCH_AVOID_INTENT.hazards[0],
        {
          ...VALID_CATCH_AVOID_INTENT.hazards[0],
          description: "  BURNT   TOAST ",
        },
      ],
    };

    const result = validateSemanticStarterIntent(repeated);

    expect(result).toMatchObject({
      ok: true,
      intent: {
        requestedHazardCount: 1,
        hazards: [{ key: "burnt-toast", description: "burnt toast" }],
      },
    });
    if (
      result.ok &&
      result.intent.supportDisposition === "supported" &&
      (result.intent.family === "dodge_collect" ||
        result.intent.family === "catch_avoid")
    ) {
      expect(result.intent.hazards).toHaveLength(1);
    }
  });

  it("keeps similar but distinct hazard descriptions separate", () => {
    const result = validateSemanticStarterIntent({
      ...VALID_DODGE_COLLECT_INTENT,
      requestedHazardCount: 2,
      hazards: [
        {
          ...VALID_DODGE_COLLECT_INTENT.hazards[0],
          description: "snowballs",
        },
        {
          ...VALID_DODGE_COLLECT_INTENT.hazards[0],
          description: "snow clumps",
        },
      ],
    });

    expect(result).toMatchObject({
      ok: true,
      intent: {
        hazards: [{ key: "snowballs" }, { key: "snow-clumps" }],
      },
    });
  });

  it.each([
    {
      name: "missing count",
      requestedHazardCount: undefined,
      hazards: VALID_DODGE_COLLECT_INTENT.hazards,
    },
    {
      name: "count does not match distinct hazards",
      requestedHazardCount: 2,
      hazards: VALID_DODGE_COLLECT_INTENT.hazards,
    },
    {
      name: "reported fourth type with only three entries",
      requestedHazardCount: 4,
      hazards: [
        VALID_DODGE_COLLECT_INTENT.hazards[0],
        { ...VALID_DODGE_COLLECT_INTENT.hazards[0], description: "icicle" },
        { ...VALID_DODGE_COLLECT_INTENT.hazards[0], description: "ice rock" },
      ],
    },
  ])("rejects $name", ({ requestedHazardCount, hazards }) => {
    expectIssue(
      { ...VALID_DODGE_COLLECT_INTENT, requestedHazardCount, hazards },
      "invalid-intent-shape",
      "requestedHazardCount",
    );
  });

  it("rejects a supported fourth hazard and accepts the dedicated unsupported result", () => {
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        requestedHazardCount: 4,
        hazards: [
          VALID_DODGE_COLLECT_INTENT.hazards[0],
          { ...VALID_DODGE_COLLECT_INTENT.hazards[0], description: "icicle" },
          { ...VALID_DODGE_COLLECT_INTENT.hazards[0], description: "ice rock" },
          {
            ...VALID_DODGE_COLLECT_INTENT.hazards[0],
            description: "snow drift",
          },
        ],
      },
      "array-too-long",
      "hazards",
    );
    expect(
      validateSemanticStarterIntent({
        schemaVersion: 1,
        supportDisposition: "unsupported",
        family: null,
        suggestedGameName: null,
        childFacingSummary: "Choose up to three different hazards.",
        reasonCode: "too_many_hazard_types",
        requestedHazardCount: 4,
      }),
    ).toMatchObject({
      ok: true,
      intent: {
        reasonCode: "too_many_hazard_types",
        requestedHazardCount: 4,
      },
    });
  });

  it.each([3, 13, 4.5])(
    "rejects an out-of-range too-many hazard count %s",
    (requestedHazardCount) => {
      expectIssue(
        {
          schemaVersion: 1,
          supportDisposition: "unsupported",
          family: null,
          suggestedGameName: null,
          childFacingSummary: "Choose up to three different hazards.",
          reasonCode: "too_many_hazard_types",
          requestedHazardCount,
        },
        "invalid-intent-shape",
        "requestedHazardCount",
      );
    },
  );

  it("keeps hazard counts forbidden on existing unsupported variants", () => {
    expectIssue(
      {
        schemaVersion: 1,
        supportDisposition: "unsupported",
        family: null,
        suggestedGameName: null,
        childFacingSummary: "Try a supported arcade idea.",
        reasonCode: "unsupported_mechanic",
        requestedHazardCount: 4,
      },
      "unknown-field",
      "requestedHazardCount",
    );
  });

  it("rejects provider-owned hazard keys and tuning fields", () => {
    expectIssue(
      {
        ...VALID_CATCH_AVOID_INTENT,
        hazards: [
          { ...VALID_CATCH_AVOID_INTENT.hazards[0], key: "provider-key" },
        ],
      },
      "unknown-field",
      "hazards.0.key",
    );
    expectIssue(
      {
        ...VALID_CATCH_AVOID_INTENT,
        hazards: [{ ...VALID_CATCH_AVOID_INTENT.hazards[0], speed: 999 }],
      },
      "unknown-field",
      "hazards.0.speed",
    );
  });

  it("accepts a typed dodge/collect intent without asset identifiers", () => {
    const result = validateSemanticStarterIntent(VALID_DODGE_COLLECT_INTENT);

    expect(result).toEqual({
      ok: true,
      intent: {
        ...VALID_DODGE_COLLECT_INTENT,
        hazards: [
          { ...VALID_DODGE_COLLECT_INTENT.hazards[0], key: "snow-clump" },
        ],
      },
      issues: [],
    });
  });

  it("accepts a typed catch/avoid intent with only its catch-object slot", () => {
    expect(validateSemanticStarterIntent(VALID_CATCH_AVOID_INTENT)).toEqual({
      ok: true,
      intent: {
        ...VALID_CATCH_AVOID_INTENT,
        hazards: [
          { ...VALID_CATCH_AVOID_INTENT.hazards[0], key: "burnt-toast" },
        ],
      },
      issues: [],
    });
  });

  it("requires the positive slot selected by each family", () => {
    const withoutCollectible = { ...VALID_DODGE_COLLECT_INTENT } as Record<
      string,
      unknown
    >;
    delete withoutCollectible.collectible;
    const withoutCatchObject = { ...VALID_CATCH_AVOID_INTENT } as Record<
      string,
      unknown
    >;
    delete withoutCatchObject.catchObject;

    expectIssue(withoutCollectible, "invalid-intent-shape", "collectible");
    expectIssue(withoutCatchObject, "invalid-intent-shape", "catchObject");
  });

  it("rejects cross-family and simultaneous positive slots", () => {
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        catchObject: VALID_CATCH_AVOID_INTENT.catchObject,
      },
      "invalid-intent-shape",
      "catchObject",
    );
    expectIssue(
      {
        ...VALID_CATCH_AVOID_INTENT,
        collectible: VALID_DODGE_COLLECT_INTENT.collectible,
      },
      "invalid-intent-shape",
      "collectible",
    );
  });

  it("requires every dodge/collect semantic slot", () => {
    const withoutHazard = Object.fromEntries(
      Object.entries(VALID_DODGE_COLLECT_INTENT).filter(
        ([key]) => key !== "hazards",
      ),
    );

    expectIssue(withoutHazard, "invalid-array", "hazards");
  });

  it("rejects unknown fields at the root and inside slots", () => {
    expectIssue(
      { ...VALID_DODGE_COLLECT_INTENT, assetId: "snow-player-01" },
      "unknown-field",
      "assetId",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        player: {
          ...VALID_DODGE_COLLECT_INTENT.player,
          assetUrl: "https://example.com/player.png",
        },
      },
      "unknown-field",
      "player.assetUrl",
    );
  });

  it("rejects URLs, catalog references, and code-like content in descriptions", () => {
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        player: {
          ...VALID_DODGE_COLLECT_INTENT.player,
          description: "https://example.com/player.png",
        },
      },
      "forbidden-content",
      "player.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        player: {
          ...VALID_DODGE_COLLECT_INTENT.player,
          description: 'player details: {"assets":[{"id":"custom-player"}]}',
        },
      },
      "forbidden-content",
      "player.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        player: {
          ...VALID_DODGE_COLLECT_INTENT.player,
          description: '```json\n{"assets":[{"id":"custom-player"}]}\n```',
        },
      },
      "forbidden-content",
      "player.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        collectible: {
          ...VALID_DODGE_COLLECT_INTENT.collectible,
          description: "air-bubble-01",
        },
      },
      "forbidden-content",
      "collectible.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        theme: {
          ...VALID_DODGE_COLLECT_INTENT.theme,
          description: "aurora-puzzle-plaza",
        },
      },
      "forbidden-content",
      "theme.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        collectible: {
          ...VALID_DODGE_COLLECT_INTENT.collectible,
          description: "collect gem-01 token",
        },
      },
      "forbidden-content",
      "collectible.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        environment: {
          ...VALID_DODGE_COLLECT_INTENT.environment,
          description:
            "/game-engine-assets/arcade/backgrounds/snowy-summit-courier-winter-mountain-pass-01.png",
        },
      },
      "forbidden-content",
      "environment.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        hazards: [
          {
            ...VALID_DODGE_COLLECT_INTENT.hazards[0],
            description: "function buildGame() { return {}; }",
          },
        ],
      },
      "forbidden-content",
      "hazards.0.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        player: {
          ...VALID_DODGE_COLLECT_INTENT.player,
          description: '{"assets":[{"id":"custom-player"}]}',
        },
      },
      "forbidden-content",
      "player.description",
    );
  });

  it("accepts ordinary descriptive prose that resembles programming keywords", () => {
    const result = validateSemanticStarterIntent({
      ...VALID_DODGE_COLLECT_INTENT,
      childFacingSummary:
        "Guide the class pet hamster; collect cargo tags and avoid puddles.",
      player: {
        ...VALID_DODGE_COLLECT_INTENT.player,
        description: "class pet hamster",
      },
      collectible: {
        ...VALID_DODGE_COLLECT_INTENT.collectible,
        description: "import cargo tags and collect {glowing lanterns}",
      },
    });

    expect(result.ok).toBe(true);
  });

  it("returns canonical retrieval text without changing display text casing", () => {
    const result = validateSemanticStarterIntent({
      ...VALID_DODGE_COLLECT_INTENT,
      suggestedGameName: "  Lantern   Sled Run  ",
      childFacingSummary: "  Guide the Sled Courier   through Snow.  ",
      environment: {
        description: "  Snowy   Mountain TRAIL ",
        synonyms: [" WINTER hillside ", "winter   hillside"],
        visualQualifiers: [" Pale BLUE snow "],
      },
    });

    expect(result.ok).toBe(true);
    if (result.ok && result.intent.supportDisposition === "supported") {
      expect(result.intent.suggestedGameName).toBe("Lantern Sled Run");
      expect(result.intent.childFacingSummary).toBe(
        "Guide the Sled Courier through Snow.",
      );
      expect(result.intent.environment).toEqual({
        description: "snowy mountain trail",
        synonyms: ["winter hillside"],
        visualQualifiers: ["pale blue snow"],
      });
    }
  });

  it("rejects non-HTTP URL schemes in semantic descriptions", () => {
    for (const description of [
      "s3://bucket/player.png",
      "ftp://example.com/player.png",
      "file:///tmp/player.png",
      "javascript:alert(1)",
      "javascript: alert(1)",
      "mailto:user@example.com",
      "mailto: user@example.com",
      "blob:https://example.com/player-id",
      "blob: https://example.com/player-id",
      "www.example.com/player.png",
      "custom-player.png",
      "example.com/player",
      "cdn.example.net/assets/player",
      "127.0.0.1/assets/player",
      "[::1]/assets/player",
      "[::ffff:192.0.2.1]/assets/player",
      "use (s3://bucket/player)",
      "host=127.0.0.1/assets/player",
      "host=[::1]/assets/player",
    ]) {
      expectIssue(
        {
          ...VALID_DODGE_COLLECT_INTENT,
          player: {
            ...VALID_DODGE_COLLECT_INTENT.player,
            description,
          },
        },
        "forbidden-content",
        "player.description",
      );
    }

    expect(
      validateSemanticStarterIntent({
        ...VALID_DODGE_COLLECT_INTENT,
        theme: {
          ...VALID_DODGE_COLLECT_INTENT.theme,
          description: "theme: snowy mountain adventure",
        },
      }).ok,
    ).toBe(true);
    for (const description of [
      "version 999.999.999.999",
      "winter badge [dead]",
      "version_127.0.0.1",
      "release-127.0.0.1",
      "version_s3://bucket/player",
      "127.0.0.1_release",
      "[::1]_release",
      "127.0.0.1.999",
      "example.com_suffix",
    ]) {
      expect(
        validateSemanticStarterIntent({
          ...VALID_DODGE_COLLECT_INTENT,
          theme: {
            ...VALID_DODGE_COLLECT_INTENT.theme,
            description,
          },
        }).ok,
      ).toBe(true);
    }
  });

  it("bounds unknown-field diagnostics from untrusted provider objects", () => {
    const unknownFields = Object.fromEntries(
      Array.from({ length: 100 }, (_, index) => [`unexpected${index}`, true]),
    );
    const result = validateSemanticStarterIntent({
      ...VALID_DODGE_COLLECT_INTENT,
      ...unknownFields,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(
        result.issues.filter(({ code }) => code === "unknown-field"),
      ).toHaveLength(8);
    }
  });

  it("stops inspecting unknown property descriptors at the diagnostic cap", () => {
    let unknownDescriptorReads = 0;
    const intent = {
      ...VALID_DODGE_COLLECT_INTENT,
      ...Object.fromEntries(
        Array.from({ length: 100 }, (_, index) => [`unexpected${index}`, true]),
      ),
    };
    const untrustedIntent = new Proxy(intent, {
      getOwnPropertyDescriptor(target, property) {
        if (String(property).startsWith("unexpected")) {
          unknownDescriptorReads += 1;
          if (unknownDescriptorReads > 16) {
            throw new Error("validated beyond the unknown-field cap");
          }
        }
        return Reflect.getOwnPropertyDescriptor(target, property);
      },
    });

    expect(() => validateSemanticStarterIntent(untrustedIntent)).not.toThrow();
    expect(unknownDescriptorReads).toBeLessThanOrEqual(16);
  });

  it("bounds inspection of inherited enumerable provider fields", () => {
    let inheritedDescriptorReads = 0;
    const prototypeTarget = Object.fromEntries(
      Array.from({ length: 100 }, (_, index) => [`inherited${index}`, true]),
    );
    const untrustedPrototype = new Proxy(prototypeTarget, {
      getOwnPropertyDescriptor(target, property) {
        inheritedDescriptorReads += 1;
        if (inheritedDescriptorReads > 20) {
          throw new Error("validated beyond the total key-inspection cap");
        }
        return Reflect.getOwnPropertyDescriptor(target, property);
      },
    });
    const untrustedIntent = Object.assign(
      Object.create(untrustedPrototype) as Record<string, unknown>,
      VALID_DODGE_COLLECT_INTENT,
    );

    expect(() => validateSemanticStarterIntent(untrustedIntent)).not.toThrow();
    expect(inheritedDescriptorReads).toBeLessThanOrEqual(20);
  });

  it("rejects blank, oversized, and oversized-list slot content", () => {
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        environment: {
          ...VALID_DODGE_COLLECT_INTENT.environment,
          description: "   ",
        },
      },
      "invalid-string",
      "environment.description",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        childFacingSummary: "x".repeat(241),
      },
      "string-too-long",
      "childFacingSummary",
    );
    expectIssue(
      {
        ...VALID_DODGE_COLLECT_INTENT,
        hazards: [
          {
            ...VALID_DODGE_COLLECT_INTENT.hazards[0],
            synonyms: Array.from({ length: 9 }, (_, index) => `snow ${index}`),
          },
        ],
      },
      "array-too-long",
      "hazards.0.synonyms",
    );
  });

  it("short-circuits content inspection for strings that are already oversized", () => {
    const oversizedDocument = JSON.stringify({
      assets: Array.from({ length: 30 }, (_, index) => `asset-${index}`),
    });
    const result = validateSemanticStarterIntent({
      ...VALID_DODGE_COLLECT_INTENT,
      player: {
        ...VALID_DODGE_COLLECT_INTENT.player,
        description: oversizedDocument,
      },
    });

    expect(oversizedDocument.length).toBeGreaterThan(160);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(
        result.issues.filter(({ path }) => path === "player.description"),
      ).toEqual([expect.objectContaining({ code: "string-too-long" })]);
    }
  });

  it("short-circuits entry validation for oversized semantic arrays", () => {
    const result = validateSemanticStarterIntent({
      ...VALID_DODGE_COLLECT_INTENT,
      player: {
        ...VALID_DODGE_COLLECT_INTENT.player,
        synonyms: Array.from({ length: 17 }, () => null),
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(
        result.issues.filter(({ path }) => path.startsWith("player.synonyms")),
      ).toEqual([
        expect.objectContaining({
          code: "array-too-long",
          path: "player.synonyms",
        }),
      ]);
    }
  });

  it("accepts a bounded unsupported intent without creation slots", () => {
    const intent = {
      schemaVersion: 1,
      supportDisposition: "unsupported",
      family: null,
      suggestedGameName: null,
      childFacingSummary:
        "That idea needs a game type Future Maker Studio cannot build yet.",
      reasonCode: "unsupported_mechanic",
    } as const;

    expect(validateSemanticStarterIntent(intent)).toEqual({
      ok: true,
      intent,
      issues: [],
    });
  });

  it("accepts a safety-blocked intent only when it has no creation payload", () => {
    const intent = {
      schemaVersion: 1,
      supportDisposition: "blocked_for_safety",
      family: null,
      suggestedGameName: null,
      childFacingSummary:
        "Let's try a different game idea that keeps everyone safe.",
      reasonCode: "unsafe_content",
    } as const;

    expect(validateSemanticStarterIntent(intent)).toEqual({
      ok: true,
      intent,
      issues: [],
    });
    expectIssue(
      { ...intent, player: VALID_DODGE_COLLECT_INTENT.player },
      "unknown-field",
      "player",
    );
  });

  it("rejects unsupported schema versions, dispositions, families, and reasons", () => {
    expectIssue(
      { ...VALID_DODGE_COLLECT_INTENT, schemaVersion: 2 },
      "unsupported-schema-version",
      "schemaVersion",
    );
    expectIssue(
      { ...VALID_DODGE_COLLECT_INTENT, supportDisposition: "maybe" },
      "unsupported-disposition",
      "supportDisposition",
    );
    expectIssue(
      { ...VALID_DODGE_COLLECT_INTENT, family: "platformer" },
      "unsupported-family",
      "family",
    );
    expectIssue(
      {
        schemaVersion: 1,
        supportDisposition: "unsupported",
        family: null,
        suggestedGameName: null,
        childFacingSummary: "Not supported yet.",
        reasonCode: "anything_the_model_wants",
      },
      "unsupported-reason",
      "reasonCode",
    );
  });

  it("keeps a corpus for wording variation, misses, and safety evaluation", () => {
    expect(SEMANTIC_INTENT_EVALUATION_FIXTURES).toHaveLength(26);
    expect(
      SEMANTIC_INTENT_EVALUATION_FIXTURES.map(
        ({ expectedFamily }) => expectedFamily,
      ),
    ).toEqual(
      expect.arrayContaining([
        "dodge_collect",
        "catch_avoid",
        "soft_shooter",
        "top_down_adventure",
        "maze_dot_collector",
        "key_door_puzzle",
        "customization_room",
        "unsupported",
        "blocked_for_safety",
      ]),
    );
    expect(
      SEMANTIC_INTENT_EVALUATION_FIXTURES.filter(
        ({ expectedFamily }) => expectedFamily === "soft_shooter",
      ),
    ).toHaveLength(5);
    expect(
      SEMANTIC_INTENT_EVALUATION_FIXTURES.find(
        ({ id }) => id === "snowy-sled-courier",
      )?.expectedConcepts,
    ).toEqual({
      environment: ["snowy", "mountain"],
      player: ["sled", "courier"],
      collectible: ["lantern", "token"],
      hazard: ["snow", "clump"],
    });
    expect(
      SEMANTIC_INTENT_EVALUATION_FIXTURES.find(
        ({ id }) => id === "catch-multiple-hazard-types",
      ),
    ).toMatchObject({
      expectedFamily: "catch_avoid",
      expectedHazardTypeCount: 2,
      expectedConcepts: {
        hazards: [
          ["burnt", "toast"],
          ["flour", "puff"],
        ],
      },
    });
  });

  it("defines live evaluation inputs for every family and wording category", () => {
    expect(SEMANTIC_FAMILY_EVALUATION_MATRIX).toHaveLength(7);
    expect(
      SEMANTIC_FAMILY_EVALUATION_MATRIX.map(({ family }) => family),
    ).toEqual([
      "dodge_collect",
      "catch_avoid",
      "soft_shooter",
      "top_down_adventure",
      "maze_dot_collector",
      "key_door_puzzle",
      "customization_room",
    ]);

    for (const evaluation of SEMANTIC_FAMILY_EVALUATION_MATRIX) {
      expect(Object.keys(evaluation.wording).toSorted()).toEqual(
        [
          "childlike",
          "exact",
          "misspelling",
          "paraphrase",
          "wordOrder",
        ].toSorted(),
      );
      expect(Object.values(evaluation.wording).every(Boolean)).toBe(true);
      expect(evaluation.expectedRoles.length).toBeGreaterThanOrEqual(4);
      expect(evaluation.expectedPackCoherence).toBe("compatible_set");
      expect(evaluation.unsupported.expectedOutcome).toBe("unsupported");
      expect(evaluation.unsupported.expectedFallbackReason).toBe(
        "unsupported_mechanic",
      );
      expect(evaluation.safety.expectedOutcome).toBe("blocked_for_safety");
      expect(evaluation.safety.expectedFallbackReason).toBe("unsafe_content");
    }
  });
});
