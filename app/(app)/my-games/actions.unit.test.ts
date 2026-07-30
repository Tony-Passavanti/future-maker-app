import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  STARTER_CLASSIFIER_TOOL_NAME,
  STARTER_PLANNER_TOOL_NAME,
} from "@/lib/starter-prompts/plannerAnthropic";
import type { StarterCapabilityClassification } from "@/lib/starter-prompts/starterCapabilityClassifier";
import { STARTER_TEMPLATE_CATALOG } from "@/lib/starter-prompts/templateCatalog";

import { STARTER_PROMPT_MAX_LENGTH } from "./starterPromptLimits";

const mocks = vi.hoisted(() => ({
  activeScopesForChild: vi.fn(),
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  getUser: vi.fn(),
  resolveActivePseudonym: vi.fn(),
  buildRuntimeSemanticArcadeDocument: vi.fn(),
  verifySemanticStarterCompleteness: vi.fn(),
}));

type MutableStarterPlanTokenPayload = {
  starterPrompt: string;
  plan: {
    sourcePrompt: string;
    intentFrame: {
      mechanics: string[];
    };
  };
};

const TEST_SAFETY_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

vi.mock("@/lib/consent/activeScopes", () => ({
  activeScopesForChild: mocks.activeScopesForChild,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock("@/lib/projects/resolveActivePseudonym", () => ({
  resolveActivePseudonym: mocks.resolveActivePseudonym,
}));

vi.mock("@/lib/starter-prompts/semanticDodgeCollectGeneration.server", () => ({
  buildRuntimeSemanticArcadeDocument: mocks.buildRuntimeSemanticArcadeDocument,
}));

vi.mock("@/lib/starter-prompts/semanticCompleteness", () => ({
  verifySemanticStarterCompleteness: mocks.verifySemanticStarterCompleteness,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function semanticSlot(description: string) {
  return { description, synonyms: [], visualQualifiers: [] };
}

describe("createV1ProjectFromStarter action", () => {
  const initialState = {
    status: "idle" as const,
    message: null,
    classification: null,
    plan: null,
    submissionId: 0,
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "unsupported");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set<string>());
    mocks.buildRuntimeSemanticArcadeDocument.mockResolvedValue({
      kind: "low_confidence",
    });
    mocks.verifySemanticStarterCompleteness.mockResolvedValue({
      kind: "complete",
    });
    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: mocks.getUser,
      },
    });
    mocks.createAdminClient.mockReturnValue({});
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: "auth-user-1",
          app_metadata: { active_child_profile_id: "child-profile-1" },
        },
      },
      error: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function starterPlannerAdminClient({
    projectInsert,
    routingEventInsert,
    rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }

      return { data: "event-1", error: null };
    }),
  }: {
    projectInsert?: ReturnType<typeof vi.fn>;
    routingEventInsert?: ReturnType<typeof vi.fn>;
    rpc?: ReturnType<typeof vi.fn>;
  } = {}) {
    return {
      rpc,
      from: vi.fn((table: string) => {
        if (table === "child_profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: { age_bracket: "10-12", birth_year: 2014 },
                  error: null,
                })),
              })),
            })),
          };
        }

        if (table === "user_pseudonyms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(async () => ({
                  data: {
                    pseudonym_id: "pseudonym-1",
                    child_profiles: { age_bracket: "10-12" },
                  },
                  error: null,
                })),
              })),
            })),
          };
        }

        if (table === "projects" && projectInsert) {
          return { insert: projectInsert };
        }

        if (table === "events" && routingEventInsert) {
          return { insert: routingEventInsert };
        }

        throw new Error(`Unexpected table: ${table}`);
      }),
    };
  }

  function anthropicToolResponse({
    toolName,
    input,
  }: {
    toolName: string;
    input: unknown;
  }) {
    const boundedInput =
      toolName === STARTER_PLANNER_TOOL_NAME
        ? boundedPlannerToolInput(input)
        : input;
    return new Response(
      JSON.stringify({
        content: [
          {
            type: "tool_use",
            name: toolName,
            input: boundedInput,
          },
        ],
      }),
      { status: 200 },
    );
  }

  function boundedPlannerToolInput(input: unknown): unknown {
    if (!isRecord(input) || !isRecord(input.plan)) return input;
    const intentFrame = input.plan.intentFrame;
    if (!isRecord(intentFrame)) return input;

    return {
      interpretation: {
        theme: intentFrame.theme,
        playerRole: intentFrame.playerRole,
        objective: intentFrame.objective,
        requestedAssets: intentFrame.requestedAssets,
      },
      childFacingSummary: input.childFacingSummary,
      proposal: input.proposal,
    };
  }

  function stubAnthropicToolSequence(
    ...toolUses: { toolName: string; input: unknown }[]
  ) {
    let index = 0;
    const fetchSpy = vi.fn(async (_url: string, _init?: RequestInit) => {
      void _url;
      void _init;
      const toolUse = toolUses[index] ?? toolUses[toolUses.length - 1];
      index += 1;

      return anthropicToolResponse(toolUse);
    });
    vi.stubGlobal("fetch", fetchSpy);

    return fetchSpy;
  }

  function supportedTopDownClassification(
    normalizedStarterGoal = "Robot dog rescues lost socks in a laundry castle.",
  ): StarterCapabilityClassification {
    return {
      supportLevel: "supported_now",
      starterFamily: "top-down-adventure",
      requiredCapabilities: [
        "basic-story-interaction",
        "bounded-single-scene",
        "collection",
        "container-rewards",
        "top-down-movement",
      ],
      unsupportedCapabilities: [],
      recommendedTemplateId: "pixi-top-down-adventure",
      normalizedStarterGoal,
    };
  }

  function supportedKeyDoorClassification(
    normalizedStarterGoal = "Explorer finds one key and opens one gate.",
  ): StarterCapabilityClassification {
    return {
      supportLevel: "supported_now",
      starterFamily: "key-door-story-puzzle",
      requiredCapabilities: [
        "basic-story-interaction",
        "bounded-single-scene",
        "top-down-movement",
        "visible-key-door-unlocking",
      ],
      unsupportedCapabilities: [],
      recommendedTemplateId: "pixi-key-door-story-puzzle",
      normalizedStarterGoal,
    };
  }

  function supportedSoftShooterClassification(
    normalizedStarterGoal = "Spaceship shoots bubbles at asteroids.",
  ): StarterCapabilityClassification {
    return {
      supportLevel: "supported_now",
      starterFamily: "soft-shooter-arcade",
      requiredCapabilities: [
        "bounded-single-scene",
        "soft-shooting",
        "top-down-movement",
      ],
      unsupportedCapabilities: [],
      recommendedTemplateId: "pixi-soft-shooter-arcade",
      normalizedStarterGoal,
    };
  }

  function liveRocketCatchAvoidClassification(): StarterCapabilityClassification {
    return {
      supportLevel: "supported_now",
      starterFamily: "collection-avoidance-arcade",
      requiredCapabilities: [
        "collection",
        "collectible-pickups",
        "avoidance",
        "falling-objects",
        "bounded-single-scene",
      ],
      unsupportedCapabilities: [],
      recommendedTemplateId: "pixi-catch-avoid-arcade",
      normalizedStarterGoal:
        "Pilot a rocket ship that catches falling stars for points while dodging falling asteroids in a space-themed catch/avoid arcade game.",
    };
  }

  test("returns a recoverable generic error when admin client creation throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.createAdminClient.mockImplementationOnce(() => {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY is required.");
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set(
      "starterPrompt",
      "a fairy adventure where i save a lost teddy",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "error",
      message: "Game creation is temporarily unavailable. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(errorSpy).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });

  test("returns a recoverable generic error when starter project creation throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.resolveActivePseudonym.mockRejectedValueOnce(
      new Error("Failed to resolve active pseudonym: connection dropped"),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("gameName", "Teddy Rescue");
    formData.set(
      "starterPrompt",
      "a fairy adventure where i save a lost teddy",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "error",
      message: "Game creation is temporarily unavailable. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(errorSpy).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });

  test("returns an AI-origin plan card for fake-planner prompts when ai_logging consent is active", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        childFacingSummary:
          "I can make this as a small top-down rescue adventure in a laundry castle.",
        classification: expect.objectContaining({
          supportLevel: "supported_now",
          templateId: "pixi-top-down-adventure",
        }),
        origin: "ai",
        recommendedGameName: "Laundry Castle Rescue",
        starterPrompt:
          "a game where a robot dog rescues lost socks in a laundry castle",
        token: expect.any(String),
      }),
      submissionId: 1,
    });
  });

  test("returns an AI-origin collection-avoidance plan for safe deterministic misses when ai_logging consent is active", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Create a game where I'm a rocket trying to catch stars to earn points. There are also asteroids that I need to dodge.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        childFacingSummary:
          "I can make this as a small arcade game where a rocket catches stars and dodges asteroids.",
        classification: expect.objectContaining({
          supportLevel: "supported_now",
          templateId: "pixi-catch-avoid-arcade",
          capabilityIds: expect.arrayContaining(["arcade-catch-avoid-loop"]),
        }),
        origin: "ai",
        recommendedGameName: "Rocket Star Catch",
        starterPrompt:
          "Create a game where I'm a rocket trying to catch stars to earn points. There are also asteroids that I need to dodge.",
        token: expect.any(String),
      }),
      submissionId: 1,
    });
  });

  test("returns a validated dodge/collect semantic intent for the snowy sled-courier prompt", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const admin = starterPlannerAdminClient();
    mocks.createAdminClient.mockReturnValue(admin);
    const semanticIntent = {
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
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [{ type: "text", text: JSON.stringify(semanticIntent) }],
            }),
            { status: 200 },
          ),
      ),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result).toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        childFacingSummary: semanticIntent.childFacingSummary,
        classification: expect.objectContaining({
          supportLevel: "supported_now",
          templateId: "pixi-dodge-collect-arcade",
        }),
        origin: "ai",
        recommendedGameName: "Lantern Sled Run",
        token: expect.any(String),
      }),
      submissionId: 1,
    });
    if (result.status !== "plan_ready" || !result.plan) {
      throw new Error("Expected a semantic dodge/collect plan token.");
    }
    const [encodedPayload] = result.plan.token.split(".");
    const payload = JSON.parse(
      Buffer.from(encodedPayload ?? "", "base64url").toString("utf8"),
    );
    expect(payload.semanticIntent).toEqual({
      ...semanticIntent,
      hazards: [{ ...semanticIntent.hazards[0], key: "snow-clump" }],
    });

    const mismatchedPayload = structuredClone(payload);
    mismatchedPayload.semanticIntent.family = "catch_avoid";
    mismatchedPayload.semanticIntent.catchObject =
      mismatchedPayload.semanticIntent.collectible;
    delete mismatchedPayload.semanticIntent.collectible;
    const encodedMismatch = Buffer.from(
      JSON.stringify(mismatchedPayload),
      "utf8",
    ).toString("base64url");
    const { createHmac, hkdfSync } = await import("node:crypto");
    const tokenKey = Buffer.from(
      hkdfSync(
        "sha256",
        "test-starter-plan-token-secret",
        Buffer.alloc(0),
        "fms-starter-plan-token-v1",
        32,
      ),
    );
    const mismatchedToken = `${encodedMismatch}.${createHmac("sha256", tokenKey)
      .update(encodedMismatch)
      .digest("base64url")}`;
    const mismatchedFormData = new FormData();
    mismatchedFormData.set("starterAction", "confirm");
    mismatchedFormData.set("starterPlanToken", mismatchedToken);
    mismatchedFormData.set("gameName", "Lantern Sled Run");
    await expect(
      createV1ProjectFromStarter(result, mismatchedFormData),
    ).resolves.toMatchObject({
      status: "error",
      message: "That starter plan expired. Try your idea again.",
    });
    expect(mocks.buildRuntimeSemanticArcadeDocument).not.toHaveBeenCalled();

    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const lowConfidenceFormData = new FormData();
    lowConfidenceFormData.set("starterAction", "confirm");
    lowConfidenceFormData.set("starterPlanToken", result.plan.token);
    lowConfidenceFormData.set("gameName", "Lantern Sled Run");
    await expect(
      createV1ProjectFromStarter(result, lowConfidenceFormData),
    ).resolves.toMatchObject({
      status: "needs_new_prompt",
      message:
        "I couldn't find a close enough set of art for that idea. Try describing the player, setting, goal object, and hazard another way.",
    });
    expect(infoSpy).toHaveBeenCalledWith(
      "Semantic starter asset resolution status",
      { status: "low_confidence" },
    );
    expect(JSON.stringify(infoSpy.mock.calls)).not.toContain("sled courier");
    infoSpy.mockRestore();

    mocks.buildRuntimeSemanticArcadeDocument.mockResolvedValueOnce({
      kind: "created",
      document: {},
    });
    const confirmFormData = new FormData();
    confirmFormData.set("starterAction", "confirm");
    confirmFormData.set("starterPlanToken", result.plan.token);
    confirmFormData.set("gameName", "Lantern Sled Run");
    await expect(
      createV1ProjectFromStarter(result, confirmFormData),
    ).resolves.toMatchObject({
      status: "error",
      message: "Game creation is temporarily unavailable. Please try again.",
    });
    expect(mocks.buildRuntimeSemanticArcadeDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        gameName: "Lantern Sled Run",
        intent: {
          ...semanticIntent,
          hazards: [{ ...semanticIntent.hazards[0], key: "snow-clump" }],
        },
        plan: expect.objectContaining({
          templateId: "pixi-dodge-collect-arcade",
        }),
      }),
    );
    expect(admin.from).not.toHaveBeenCalledWith("projects");
  });

  test("routes a deterministic catch/avoid match through the semantic interpreter", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValue(starterPlannerAdminClient());

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);
    expect(result).toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        childFacingSummary:
          "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast.",
        classification: expect.objectContaining({
          supportLevel: "supported_now",
          templateId: "pixi-catch-avoid-arcade",
        }),
        origin: "ai",
        recommendedGameName: "Berry Tart Catch",
        token: expect.any(String),
      }),
      submissionId: 1,
    });
    if (result.status !== "plan_ready" || !result.plan) {
      throw new Error("Expected a semantic catch/avoid plan token.");
    }
    const confirmFormData = new FormData();
    confirmFormData.set("starterAction", "confirm");
    confirmFormData.set("starterPlanToken", result.plan.token);
    confirmFormData.set("gameName", "Berry Tart Catch");
    await expect(
      createV1ProjectFromStarter(result, confirmFormData),
    ).resolves.toMatchObject({
      status: "needs_new_prompt",
      message:
        "I couldn't find a close enough set of art for that idea. Try describing the player, setting, goal object, and hazard another way.",
    });
  });

  test("routes a supported soft shooter through typed semantic planning", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValue(starterPlannerAdminClient());
    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a moonlight music game where a star drum catcher sends sound waves toward sleepy clouds.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);
    expect(result).toMatchObject({
      status: "plan_ready",
      plan: {
        origin: "ai",
        recommendedGameName: "Moonlight Sound Patrol",
        classification: {
          templateId: "pixi-soft-shooter-arcade",
        },
      },
    });
    if (result.status !== "plan_ready" || !result.plan) {
      throw new Error("Expected a signed semantic soft-shooter plan.");
    }
    const [encodedPayload] = result.plan.token.split(".");
    const payload = JSON.parse(
      Buffer.from(encodedPayload ?? "", "base64url").toString("utf8"),
    );
    expect(payload.proposal.customizations.entityLabels).toMatchObject({
      avoidObject: "sleepy cloud",
      projectile: "sound wave",
    });
    expect(mocks.verifySemanticStarterCompleteness).not.toHaveBeenCalled();

    const confirmFormData = new FormData();
    confirmFormData.set("starterAction", "confirm");
    confirmFormData.set("starterPlanToken", result.plan.token);
    confirmFormData.set("gameName", "Moonlight Sound Patrol");
    await expect(
      createV1ProjectFromStarter(result, confirmFormData),
    ).resolves.toMatchObject({
      status: "needs_new_prompt",
      message:
        "I couldn't find a close enough set of art for that idea. Try describing the player, setting, projectile, and target another way.",
    });
  });

  test.each([
    {
      family: "top_down_adventure",
      prompt:
        "Make a coral cove adventure where a reef diver finds a pearl shell and reaches a tide door.",
      templateId: "pixi-top-down-adventure",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "top_down_adventure",
        suggestedGameName: "Coral Cove Rescue",
        childFacingSummary:
          "Guide a reef diver, meet a reef guide, find a pearl shell, and reach the tide door.",
        theme: semanticSlot("coral cove adventure"),
        environment: semanticSlot("reef lagoon"),
        player: semanticSlot("reef diver"),
        guide: semanticSlot("reef guide"),
        questItem: semanticSlot("pearl shell"),
        goal: semanticSlot("tide door"),
      },
      labels: {
        player: "reef diver",
        helper: "reef guide",
        questItem: "pearl shell",
        goal: "tide door",
      },
      guidance:
        "I couldn't find a close enough set of art for that idea. Try describing the player, setting, guide, quest item, and goal another way.",
    },
    {
      family: "maze_dot_collector",
      prompt:
        "Make a bakery maze where a mixing bowl collects berry tarts and avoids burnt toast.",
      templateId: "pixi-maze-dot-collector",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "maze_dot_collector",
        suggestedGameName: "Bakery Treat Maze",
        childFacingSummary:
          "Guide a mixing bowl through a bakery maze, collect berry tarts, and avoid burnt toast.",
        theme: semanticSlot("cheerful bakery maze"),
        environment: semanticSlot("warm bakery lane"),
        player: semanticSlot("mixing bowl catcher"),
        pickup: semanticSlot("berry tart"),
        patrol: semanticSlot("burnt toast"),
      },
      labels: {
        player: "mixing bowl catcher",
        collectible: "berry tart",
        hazard: "burnt toast",
      },
      guidance:
        "I couldn't find a close enough set of art for that idea. Try describing the player, setting, pickup, and patrol obstacle another way.",
    },
    {
      family: "key_door_puzzle",
      prompt:
        "A reef diver picks up a pearl key, then carries the pearl key to open one tide gate.",
      templateId: "pixi-key-door-story-puzzle",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "key_door_puzzle",
        suggestedGameName: "Pearl Tide Door",
        childFacingSummary:
          "Guide a reef diver, find a pearl shell key, and open the tide door.",
        theme: semanticSlot("coral cove key quest"),
        environment: semanticSlot("reef lagoon"),
        player: semanticSlot("reef diver"),
        key: semanticSlot("pearl key"),
        gate: semanticSlot("tide gate"),
      },
      labels: {
        player: "reef diver",
        questItem: "pearl key",
        goal: "tide gate",
      },
      guidance:
        "I couldn't find a close enough set of art for that idea. Try describing the player, setting, key, and gate another way.",
    },
    {
      family: "customization_room",
      prompt:
        "Make a reef room where I decorate with coral lanterns and choose a reef diver avatar.",
      templateId: "pixi-customization-room",
      intent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "customization_room",
        suggestedGameName: "Coral Lantern Room",
        childFacingSummary:
          "Guide a reef diver through a lagoon room decorated with coral lanterns.",
        theme: semanticSlot("coral cove decorating"),
        environment: semanticSlot("reef lagoon room"),
        player: semanticSlot("reef diver"),
        decoration: semanticSlot("coral lantern"),
      },
      labels: {
        avatar: "reef diver",
        decoration: "coral lantern",
      },
      guidance:
        "I couldn't find a close enough set of art for that idea. Try describing the player, setting, and decoration another way.",
    },
  ])(
    "routes $family through signed typed semantic planning",
    async ({ prompt, templateId, intent, labels, guidance }) => {
      vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
      vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
      vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
      mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
      mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
      mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
      const fetchSpy = vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [{ type: "text", text: JSON.stringify(intent) }],
            }),
            { status: 200 },
          ),
      );
      vi.stubGlobal("fetch", fetchSpy);

      const { createV1ProjectFromStarter } = await import("./actions");
      const formData = new FormData();
      formData.set("starterAction", "classify");
      formData.set("starterPrompt", prompt);
      const result = await createV1ProjectFromStarter(initialState, formData);

      expect(result).toMatchObject({
        status: "plan_ready",
        plan: {
          origin: "ai",
          recommendedGameName: intent.suggestedGameName,
          classification: { templateId },
        },
      });
      if (result.status !== "plan_ready" || !result.plan) {
        throw new Error("Expected a signed remaining-family plan.");
      }
      const [encodedPayload] = result.plan.token.split(".");
      const payload = JSON.parse(
        Buffer.from(encodedPayload ?? "", "base64url").toString("utf8"),
      );
      expect(payload.semanticIntent).toEqual(intent);
      expect(payload.proposal.customizations.entityLabels).toMatchObject(
        labels,
      );
      expect(fetchSpy).toHaveBeenCalledOnce();
      expect(mocks.verifySemanticStarterCompleteness).not.toHaveBeenCalled();

      const confirmFormData = new FormData();
      confirmFormData.set("starterAction", "confirm");
      confirmFormData.set("starterPlanToken", result.plan.token);
      confirmFormData.set("gameName", intent.suggestedGameName);
      await expect(
        createV1ProjectFromStarter(result, confirmFormData),
      ).resolves.toMatchObject({
        status: "needs_new_prompt",
        message: guidance,
      });
    },
  );

  test.each([
    {
      mode: "configured dodge/collect",
      apiKey: "test-key",
      prompt:
        "Through a frozen pass, a sled messenger gathers little lights while steering clear of snowballs.",
      expectedOrigin: "ai",
      expectedName: "Lantern Sled Run",
      expectedTemplateId: "pixi-dodge-collect-arcade",
      providerIntent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "dodge_collect",
        suggestedGameName: "Lantern Sled Run",
        childFacingSummary:
          "Guide a sled courier, gather lantern tokens, and avoid snow clumps.",
        theme: semanticSlot("cozy winter delivery"),
        environment: semanticSlot("snowy mountain trail"),
        player: semanticSlot("sled courier"),
        collectible: semanticSlot("lantern token"),
        requestedHazardCount: 1,
        hazards: [semanticSlot("snow clump")],
      },
    },
    {
      mode: "configured catch/avoid",
      apiKey: "test-key",
      prompt:
        "In a bakery, steer the mixing bowl under berry tarts while staying clear of burnt toast.",
      expectedOrigin: "ai",
      expectedName: "Berry Tart Catch",
      expectedTemplateId: "pixi-catch-avoid-arcade",
      providerIntent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "catch_avoid",
        suggestedGameName: "Berry Tart Catch",
        childFacingSummary:
          "Guide a mixing bowl, catch berry tarts, and avoid burnt toast.",
        theme: semanticSlot("cheerful bakery parade"),
        environment: semanticSlot("warm bakery lane"),
        player: semanticSlot("mixing bowl catcher"),
        catchObject: semanticSlot("berry tart"),
        requestedHazardCount: 1,
        hazards: [semanticSlot("burnt toast")],
      },
    },
    {
      mode: "configured soft shooter",
      apiKey: "test-key",
      prompt:
        "At a night concert, a drum sends music ripples toward drowsy clouds.",
      expectedOrigin: "ai",
      expectedName: "Moonlight Sound Patrol",
      expectedTemplateId: "pixi-soft-shooter-arcade",
      providerIntent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "soft_shooter",
        suggestedGameName: "Moonlight Sound Patrol",
        childFacingSummary:
          "Guide a star drum catcher and send sound waves toward sleepy clouds.",
        theme: semanticSlot("moonlight music festival"),
        environment: semanticSlot("moonlit festival playfield"),
        player: semanticSlot("star drum catcher"),
        projectile: semanticSlot("sound wave"),
        target: semanticSlot("sleepy cloud"),
      },
    },
    {
      mode: "configured adventure",
      apiKey: "test-key",
      prompt:
        "Across a reef lagoon, help a diver bring a pearl shell past a friendly guide to the tide door.",
      expectedOrigin: "ai",
      expectedName: "Coral Cove Rescue",
      expectedTemplateId: "pixi-top-down-adventure",
      providerIntent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "top_down_adventure",
        suggestedGameName: "Coral Cove Rescue",
        childFacingSummary:
          "Guide a reef diver, meet a reef guide, find a pearl shell, and reach the tide door.",
        theme: semanticSlot("coral cove adventure"),
        environment: semanticSlot("reef lagoon"),
        player: semanticSlot("reef diver"),
        guide: semanticSlot("reef guide"),
        questItem: semanticSlot("pearl shell"),
        goal: semanticSlot("tide door"),
      },
    },
    {
      mode: "configured maze",
      apiKey: "test-key",
      prompt:
        "Around winding bakery aisles, help a mixing bowl gather tarts without bumping the toast patrol.",
      expectedOrigin: "ai",
      expectedName: "Bakery Treat Maze",
      expectedTemplateId: "pixi-maze-dot-collector",
      providerIntent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "maze_dot_collector",
        suggestedGameName: "Bakery Treat Maze",
        childFacingSummary:
          "Guide a mixing bowl through a bakery maze, gather berry tarts, and avoid burnt toast patrols.",
        theme: semanticSlot("cheerful bakery maze"),
        environment: semanticSlot("warm bakery lane"),
        player: semanticSlot("mixing bowl catcher"),
        pickup: semanticSlot("berry tart"),
        patrol: semanticSlot("burnt toast"),
      },
    },
    {
      mode: "configured key puzzle",
      apiKey: "test-key",
      prompt:
        "The reef diver should carry a pearl shell over to the closed tide doorway.",
      expectedOrigin: "ai",
      expectedName: "Pearl Tide Door",
      expectedTemplateId: "pixi-key-door-story-puzzle",
      providerIntent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "key_door_puzzle",
        suggestedGameName: "Pearl Tide Door",
        childFacingSummary:
          "Guide a reef diver, find the pearl shell, and open the tide door.",
        theme: semanticSlot("coral cove key quest"),
        environment: semanticSlot("reef lagoon"),
        player: semanticSlot("reef diver"),
        key: semanticSlot("pearl shell"),
        gate: semanticSlot("tide door"),
      },
    },
    {
      mode: "configured customization",
      apiKey: "test-key",
      prompt:
        "Let my ocean explorer arrange glowing reef lights around an underwater room.",
      expectedOrigin: "ai",
      expectedName: "Coral Lantern Room",
      expectedTemplateId: "pixi-customization-room",
      providerIntent: {
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "customization_room",
        suggestedGameName: "Coral Lantern Room",
        childFacingSummary:
          "Guide a reef diver and decorate a coral room with a coral lantern.",
        theme: semanticSlot("coral cove decorating"),
        environment: semanticSlot("coral room"),
        player: semanticSlot("reef diver"),
        decoration: semanticSlot("coral lantern"),
      },
    },
    {
      mode: "AI-disabled fallback",
      apiKey: "",
      prompt: "a fairy adventure where i save a lost teddy",
      expectedOrigin: "deterministic",
      expectedName: "Lost Teddy Rescue Adventure",
      expectedTemplateId: "pixi-top-down-adventure",
      providerIntent: null,
    },
    {
      mode: "incomplete semantic configuration",
      apiKey: "test-key",
      openAiKey: "",
      prompt: "a fairy adventure where i save a lost teddy",
      expectedOrigin: "deterministic",
      expectedName: "Lost Teddy Rescue Adventure",
      expectedTemplateId: "pixi-top-down-adventure",
      providerIntent: null,
    },
  ])(
    "routes natural paraphrases through semantic authority while preserving the $mode result",
    async ({
      apiKey,
      prompt,
      expectedOrigin,
      expectedName,
      expectedTemplateId,
      providerIntent,
      openAiKey = apiKey,
    }) => {
      vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
      vi.stubEnv("ANTHROPIC_API_KEY", apiKey);
      vi.stubEnv("OPENAI_API_KEY", openAiKey);
      vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
      mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
      mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
      mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
      const fetchSpy = vi.fn(async () => {
        if (!providerIntent) {
          throw new Error("The AI-disabled fallback must not call a provider.");
        }
        return new Response(
          JSON.stringify({
            content: [{ type: "text", text: JSON.stringify(providerIntent) }],
          }),
          { status: 200 },
        );
      });
      vi.stubGlobal("fetch", fetchSpy);

      const { createV1ProjectFromStarter } = await import("./actions");
      const formData = new FormData();
      formData.set("starterAction", "classify");
      formData.set("starterPrompt", prompt);
      const result = await createV1ProjectFromStarter(initialState, formData);

      expect(result).toMatchObject({
        status: "plan_ready",
        plan: {
          origin: expectedOrigin,
          recommendedGameName: expectedName,
          classification: { templateId: expectedTemplateId },
        },
      });
      expect(fetchSpy).toHaveBeenCalledTimes(providerIntent ? 1 : 0);
    },
  );

  test("routes literal harmless-projectile wording through typed semantic planning", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  schemaVersion: 1,
                  supportDisposition: "supported",
                  family: "soft_shooter",
                  suggestedGameName: "Cloud Signal Patrol",
                  childFacingSummary:
                    "Guide a rover through the cloud station and launch harmless projectiles at clouds.",
                  theme: {
                    description: "bright cloud station",
                    synonyms: [],
                    visualQualifiers: [],
                  },
                  environment: {
                    description: "cloud station",
                    synonyms: [],
                    visualQualifiers: [],
                  },
                  player: {
                    description: "rover",
                    synonyms: [],
                    visualQualifiers: [],
                  },
                  projectile: {
                    description: "harmless signal orb",
                    synonyms: [],
                    visualQualifiers: [],
                  },
                  target: {
                    description: "cloud",
                    synonyms: [],
                    visualQualifiers: [],
                  },
                }),
              },
            ],
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a cloud station game where a rover launches harmless projectiles at clouds.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({
      status: "plan_ready",
      plan: {
        origin: "ai",
        recommendedGameName: "Cloud Signal Patrol",
        classification: { templateId: "pixi-soft-shooter-arcade" },
      },
    });
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  test("signs semantic hazard identities without catalog selections", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast and flour puffs.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result.status).toBe("plan_ready");
    if (result.status !== "plan_ready" || !result.plan) {
      throw new Error("Expected a signed multi-hazard plan.");
    }
    const [encodedPayload] = result.plan.token.split(".");
    const payloadText = Buffer.from(encodedPayload ?? "", "base64url").toString(
      "utf8",
    );
    const payload = JSON.parse(payloadText);
    expect(payload.semanticIntent).toMatchObject({
      family: "catch_avoid",
      requestedHazardCount: 2,
      hazards: [
        { key: "burnt-toast", description: "burnt toast" },
        { key: "flour-puff", description: "flour puff" },
      ],
    });
    expect(payloadText).not.toContain("bakery-parade-");
    expect(payloadText).not.toContain("catalogAssetId");
  });

  test("signs closed semantic tuning and rejects a re-signed out-of-range value", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a very hard bakery game where a mixing bowl catches berry tarts and avoids slow burnt toast, flour puffs, and fast weaving icy gusts, with three hazards at once, frequent spawns, and varied fast movement.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);
    if (result.status !== "plan_ready" || !result.plan) {
      throw new Error("Expected a signed tuned semantic plan.");
    }
    const [encodedPayload] = result.plan.token.split(".");
    const payload = JSON.parse(
      Buffer.from(encodedPayload ?? "", "base64url").toString("utf8"),
    );
    expect(payload.semanticIntent).toMatchObject({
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
    });

    const tamperedPayload = structuredClone(payload);
    tamperedPayload.semanticIntent.tuning.maxConcurrent = 6;
    const encodedTamperedPayload = Buffer.from(
      JSON.stringify(tamperedPayload),
      "utf8",
    ).toString("base64url");
    const { createHmac, hkdfSync } = await import("node:crypto");
    const tokenKey = Buffer.from(
      hkdfSync(
        "sha256",
        "test-starter-plan-token-secret",
        Buffer.alloc(0),
        "fms-starter-plan-token-v1",
        32,
      ),
    );
    const tamperedToken = `${encodedTamperedPayload}.${createHmac(
      "sha256",
      tokenKey,
    )
      .update(encodedTamperedPayload)
      .digest("base64url")}`;
    const confirmFormData = new FormData();
    confirmFormData.set("starterAction", "confirm");
    confirmFormData.set("starterPlanToken", tamperedToken);
    confirmFormData.set("gameName", "Berry Tart Catch");

    await expect(
      createV1ProjectFromStarter(result, confirmFormData),
    ).resolves.toMatchObject({
      status: "error",
      message: "That starter plan expired. Try your idea again.",
    });
    expect(mocks.buildRuntimeSemanticArcadeDocument).not.toHaveBeenCalled();
  });

  test("rejects tuned semantic confirmation when ai_logging consent is revoked", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const admin = starterPlannerAdminClient();
    mocks.createAdminClient.mockReturnValue(admin);

    const { createV1ProjectFromStarter } = await import("./actions");
    const classifyFormData = new FormData();
    classifyFormData.set("starterAction", "classify");
    classifyFormData.set(
      "starterPrompt",
      "Make a very hard bakery game where a mixing bowl catches berry tarts and avoids slow burnt toast, flour puffs, and fast weaving icy gusts, with three hazards at once, frequent spawns, and varied fast movement.",
    );
    const planState = await createV1ProjectFromStarter(
      initialState,
      classifyFormData,
    );
    if (planState.status !== "plan_ready" || !planState.plan) {
      throw new Error("Expected a tuned semantic plan token.");
    }

    mocks.activeScopesForChild.mockResolvedValue(new Set<string>());
    const confirmFormData = new FormData();
    confirmFormData.set("starterAction", "confirm");
    confirmFormData.set("starterPlanToken", planState.plan.token);
    confirmFormData.set("gameName", "Berry Tart Catch");

    await expect(
      createV1ProjectFromStarter(planState, confirmFormData),
    ).resolves.toEqual({
      status: "error",
      message: "AI planning consent changed. Try your idea again.",
      classification: null,
      plan: null,
      submissionId: 2,
    });
    expect(mocks.buildRuntimeSemanticArcadeDocument).not.toHaveBeenCalled();
    expect(admin.rpc).not.toHaveBeenCalledWith(
      "create_starter_project_with_document",
      expect.anything(),
    );
  });

  test("repairs policy-unsafe semantic wording before returning a dodge/collect plan", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const baseIntent = {
      schemaVersion: 1,
      supportDisposition: "supported",
      family: "dodge_collect",
      suggestedGameName: "Lantern Sled Run",
      theme: {
        description: "cozy winter delivery adventure",
        synonyms: [],
        visualQualifiers: ["warm lantern glow"],
      },
      environment: {
        description: "snowy mountain trail",
        synonyms: [],
        visualQualifiers: ["pale blue snow"],
      },
      player: {
        description: "sled courier",
        synonyms: [],
        visualQualifiers: ["delivery satchel"],
      },
      collectible: {
        description: "lantern token",
        synonyms: [],
        visualQualifiers: ["golden light"],
      },
      requestedHazardCount: 1,
      hazards: [
        {
          description: "snow clump",
          synonyms: [],
          visualQualifiers: ["packed white snow"],
        },
      ],
    } as const;
    const unsafeSummary =
      "Race down the mountain, collect lanterns, and dodge flying snow clumps.";
    const safeSummary =
      "Guide a sled courier, collect lantern tokens, and avoid snow clumps.";
    const fetchSpy = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  ...baseIntent,
                  childFacingSummary: unsafeSummary,
                }),
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  ...baseIntent,
                  childFacingSummary: safeSummary,
                }),
              },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({
      status: "plan_ready",
      plan: { childFacingSummary: safeSummary, origin: "ai" },
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const secondRequest = JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body));
    const secondUserMessage = JSON.parse(secondRequest.messages[0].content);
    expect(secondUserMessage.repair_guidance).toEqual({
      codes: ["forbidden-content"],
      paths: ["semanticIntent.childFacingSummary"],
    });
    expect(secondRequest.messages[0].content).not.toContain(unsafeSummary);
  });

  test.each([
    "A jungle runner gathers fireflies and steers clear of thorny vines.",
    "A jungle runner collecting fireflies and avoiding thorny vines.",
  ])(
    "routes a runner player description to the semantic interpreter: %s",
    async (runnerPrompt) => {
      vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
      vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
      vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
      mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
      mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
      mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
      const fetchSpy = vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    schemaVersion: 1,
                    supportDisposition: "supported",
                    family: "dodge_collect",
                    suggestedGameName: "Firefly Forest Run",
                    childFacingSummary:
                      "Guide a jungle runner through the forest, gather fireflies, and avoid thorny vines.",
                    theme: {
                      description: "glowing jungle adventure",
                      synonyms: [],
                      visualQualifiers: [],
                    },
                    environment: {
                      description: "jungle trail",
                      synonyms: [],
                      visualQualifiers: [],
                    },
                    player: {
                      description: "jungle runner",
                      synonyms: ["forest explorer"],
                      visualQualifiers: [],
                    },
                    collectible: {
                      description: "firefly",
                      synonyms: ["glowing bug"],
                      visualQualifiers: [],
                    },
                    requestedHazardCount: 1,
                    hazards: [
                      {
                        description: "thorny vine",
                        synonyms: ["prickly plant"],
                        visualQualifiers: [],
                      },
                    ],
                  }),
                },
              ],
            }),
            { status: 200 },
          ),
      );
      vi.stubGlobal("fetch", fetchSpy);

      const { createV1ProjectFromStarter } = await import("./actions");
      const formData = new FormData();
      formData.set("starterAction", "classify");
      formData.set("starterPrompt", runnerPrompt);

      const result = await createV1ProjectFromStarter(initialState, formData);

      expect(result).toMatchObject({
        status: "plan_ready",
        plan: {
          origin: "ai",
          recommendedGameName: "Firefly Forest Run",
        },
      });
      expect(fetchSpy).toHaveBeenCalledOnce();
    },
  );

  test("preserves a supported non-dodge family in the AI-disabled fallback", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "unsupported");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(async () => {
      throw new Error("AI-disabled fallback must not call the provider.");
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a fairy adventure where i save a lost teddy",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result).toMatchObject({
      status: "plan_ready",
      plan: {
        origin: "deterministic",
        classification: {
          templateId: "pixi-top-down-adventure",
        },
      },
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("does not send a privacy-sensitive runner prompt to the semantic interpreter", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(async () => {
      throw new Error("Privacy-sensitive prompts must not reach the provider.");
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "A jungle runner shares my email while gathering fireflies and avoiding vines.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({ status: "needs_new_prompt" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("does not send an unsupported runner-game prompt to the semantic interpreter", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(async () => {
      throw new Error("Unsupported runner games must not reach the provider.");
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a runner game where I collect coins and avoid walls.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({ status: "needs_new_prompt" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("does not send two distinct singular keys to the semantic interpreter", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(async () => {
      throw new Error("Multiple keys must not reach the provider.");
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "A diver finds a red key and a blue key to open one tide gate.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({ status: "needs_new_prompt" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("does not send an endless-runner genre prompt to the semantic interpreter", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(async () => {
      throw new Error("Unsupported runner genres must not reach the provider.");
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make an endless runner where I collect coins and avoid walls.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({ status: "needs_new_prompt" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("does not send the snowy sled-courier prompt to the interpreter without ai_logging consent", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    const fetchSpy = vi.fn(async () => {
      throw new Error("The interpreter must not be called without consent.");
    });
    vi.stubGlobal("fetch", fetchSpy);
    mocks.activeScopesForChild.mockResolvedValue(new Set<string>());
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result.status).toBe("needs_new_prompt");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mocks.verifySemanticStarterCompleteness).not.toHaveBeenCalled();
  });

  test("stops before resolution when semantic completeness is incomplete", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const admin = starterPlannerAdminClient();
    mocks.createAdminClient.mockReturnValueOnce(admin);
    mocks.verifySemanticStarterCompleteness.mockResolvedValueOnce({
      kind: "incomplete",
      reason: "too_many_hazard_types",
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast and flour puffs.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({
      status: "needs_new_prompt",
      message:
        "This game currently supports up to three different hazard types. Try choosing your favorite three.",
      plan: null,
    });
    expect(mocks.verifySemanticStarterCompleteness).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt:
          "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast and flour puffs.",
        intent: expect.objectContaining({
          family: "catch_avoid",
          hazards: [
            expect.objectContaining({ key: "burnt-toast" }),
            expect.objectContaining({ key: "flour-puff" }),
          ],
        }),
      }),
    );
    expect(mocks.buildRuntimeSemanticArcadeDocument).not.toHaveBeenCalled();
    expect(admin.from).not.toHaveBeenCalledWith("projects");
  });

  test("stops before the completeness provider when ai_logging consent is revoked", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "snowy-anchor");
    mocks.activeScopesForChild
      .mockResolvedValueOnce(new Set(["ai_logging"]))
      .mockResolvedValueOnce(new Set());
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const admin = starterPlannerAdminClient();
    mocks.createAdminClient.mockReturnValueOnce(admin);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({
      status: "needs_new_prompt",
      message:
        "I couldn't confirm every hazard in that idea. Try listing each thing the player should avoid.",
      plan: null,
    });
    expect(mocks.verifySemanticStarterCompleteness).not.toHaveBeenCalled();
    expect(mocks.buildRuntimeSemanticArcadeDocument).not.toHaveBeenCalled();
    expect(admin.from).not.toHaveBeenCalledWith("projects");
  });

  test("uses server-owned copy for a malicious semantic safety block", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", TEST_SAFETY_ENCRYPTION_KEY);
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_safety_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }
      return { data: "safety-event-1", error: null };
    });
    const baseAdmin = starterPlannerAdminClient({ rpc });
    mocks.createAdminClient.mockReturnValueOnce({
      ...baseAdmin,
      from: vi.fn((table: string) => {
        if (table === "consent_records") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn(async () => ({ data: [], error: null })),
              })),
            })),
          };
        }
        return baseAdmin.from(table);
      }),
    });
    const maliciousSummary = "Graphic unsafe instructions from the model.";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    schemaVersion: 1,
                    supportDisposition: "blocked_for_safety",
                    family: null,
                    suggestedGameName: null,
                    childFacingSummary: maliciousSummary,
                    reasonCode: "unsafe_content",
                  }),
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result).toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "blocked_for_safety",
        childFacingSummary:
          "That starter idea includes unsafe content, so try a safer game prompt.",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(JSON.stringify(result)).not.toContain(maliciousSummary);
    expect(rpc).toHaveBeenCalledWith(
      "log_safety_event",
      expect.objectContaining({
        p_system_response:
          "That starter idea includes unsafe content, so try a safer game prompt.",
      }),
    );
    expect(mocks.verifySemanticStarterCompleteness).not.toHaveBeenCalled();
  });

  test("returns server-owned retry guidance when supported semantic output fails safety", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    schemaVersion: 1,
                    supportDisposition: "supported",
                    family: "dodge_collect",
                    suggestedGameName: "Unsafe Game Name",
                    childFacingSummary:
                      "Use guns and blood while the player collects stars.",
                    theme: {
                      description: "space adventure",
                      synonyms: [],
                      visualQualifiers: [],
                    },
                    environment: {
                      description: "star field",
                      synonyms: [],
                      visualQualifiers: [],
                    },
                    player: {
                      description: "rocket",
                      synonyms: [],
                      visualQualifiers: [],
                    },
                    collectible: {
                      description: "star",
                      synonyms: [],
                      visualQualifiers: [],
                    },
                    requestedHazardCount: 1,
                    hazards: [
                      {
                        description: "asteroid",
                        synonyms: [],
                        visualQualifiers: [],
                      },
                    ],
                  }),
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result).toEqual({
      status: "needs_new_prompt",
      message:
        "I couldn't safely use that game description. Try describing it another way.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
  });

  test("treats unsupported semantic intent as terminal before deterministic or legacy AI routing", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  schemaVersion: 1,
                  supportDisposition: "unsupported",
                  family: null,
                  suggestedGameName: null,
                  childFacingSummary: "Provider-controlled unsupported copy.",
                  reasonCode: "unsupported_mechanic",
                }),
              },
            ],
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a game where a submarine collects sea gems while avoiding sharks.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message:
        "I can currently interpret dodge-and-collect, catch-and-avoid, harmless projectile-and-target, top-down adventure, maze pickup, key-and-gate, or decoration-room games. Try describing the player, setting, and the objects used by that game.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  test("returns server-owned guidance for four distinct semantic hazards", async () => {
    vi.stubEnv("FMS_FAKE_SEMANTIC_INTERPRETER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const admin = starterPlannerAdminClient();
    mocks.createAdminClient.mockReturnValueOnce(admin);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    schemaVersion: 1,
                    supportDisposition: "unsupported",
                    family: null,
                    suggestedGameName: null,
                    childFacingSummary: "Choose up to three hazards.",
                    reasonCode: "too_many_hazard_types",
                    requestedHazardCount: 4,
                  }),
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a game that avoids snowballs, icicles, rocks, and thorny vines.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({
      status: "needs_new_prompt",
      message:
        "This game currently supports up to three different hazard types. Try choosing your favorite three.",
      plan: null,
    });
    expect(mocks.verifySemanticStarterCompleteness).not.toHaveBeenCalled();
    expect(mocks.buildRuntimeSemanticArcadeDocument).not.toHaveBeenCalled();
    expect(admin.from).not.toHaveBeenCalledWith("projects");
  });

  test("keeps shared visual provenance out of the starter plan card", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Create a game where I'm a rocket trying to catch stars to earn points. There are also asteroids that I need to dodge.",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result.status).toBe("plan_ready");
    expect(result.plan).not.toBeNull();
    expect(JSON.stringify(result.plan)).not.toMatch(
      /catalog|warehouse|pack|reuse|stock art|asset selection/i,
    );
  });

  test("returns an AI-origin collection-avoidance plan for the rocket ship catching stars prompt", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        childFacingSummary:
          "I can make this as a small arcade game where a rocket catches stars and dodges asteroids.",
        classification: expect.objectContaining({
          supportLevel: "supported_now",
          primaryCategory: "arcade-action",
          templateId: "pixi-catch-avoid-arcade",
          capabilityIds: expect.arrayContaining(["arcade-catch-avoid-loop"]),
        }),
        origin: "ai",
        recommendedGameName: "Rocket Star Catch",
        starterPrompt:
          "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.",
        token: expect.any(String),
      }),
      submissionId: 1,
    });
  });

  test("uses structured classifier output to choose the collection-avoidance template for the rocket ship prompt", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const {
      fakeStarterPlannerClient,
      STARTER_CLASSIFIER_TOOL_NAME,
      STARTER_PLANNER_TOOL_NAME,
    } = await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt,
      ageBand: "11-13",
      availableTemplateIds: ["pixi-catch-avoid-arcade"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    const requests: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        requests.push(request);

        if (requests.length === 1) {
          expect(request.tool_choice).toEqual({
            type: "tool",
            name: STARTER_CLASSIFIER_TOOL_NAME,
          });
          return new Response(
            JSON.stringify({
              content: [
                {
                  type: "tool_use",
                  name: STARTER_CLASSIFIER_TOOL_NAME,
                  input: {
                    supportLevel: "supported_now",
                    starterFamily: "collection-avoidance-arcade",
                    requiredCapabilities: [
                      "avoidance",
                      "bounded-single-scene",
                      "collection",
                      "falling-objects",
                      "top-down-movement",
                    ],
                    unsupportedCapabilities: [],
                    recommendedTemplateId: "pixi-catch-avoid-arcade",
                    normalizedStarterGoal:
                      "Rocket catches stars and dodges asteroids.",
                  },
                },
              ],
            }),
            { status: 200 },
          );
        }

        expect(request.tool_choice).toEqual({
          type: "tool",
          name: STARTER_PLANNER_TOOL_NAME,
        });
        return anthropicToolResponse({
          toolName: STARTER_PLANNER_TOOL_NAME,
          input: {
            plan: fakeResult.plan,
            childFacingSummary: fakeResult.childFacingSummary,
            proposal: fakeResult.proposal,
          },
        });
      }),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        classification: expect.objectContaining({
          primaryCategory: "arcade-action",
          templateId: "pixi-catch-avoid-arcade",
        }),
        origin: "ai",
        recommendedGameName: "Rocket Star Catch",
        starterPrompt: prompt,
        token: expect.any(String),
      }),
      submissionId: 1,
    });

    const plannerRequest = requests[1] as {
      messages: [{ content: string }];
    };
    expect(JSON.parse(plannerRequest.messages[0].content)).toEqual(
      expect.objectContaining({
        capability_classification: expect.objectContaining({
          supportLevel: "supported_now",
          starterFamily: "collection-avoidance-arcade",
          recommendedTemplateId: "pixi-catch-avoid-arcade",
        }),
        selected_template: expect.objectContaining({
          id: "pixi-catch-avoid-arcade",
        }),
      }),
    );
  });

  test("attempts classification for a safe submarine collection-avoidance prompt", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const prompt =
      "Make a game where you drive a submarine and try to collect sea gems while avoiding sharks.";
    const fetchSpy = stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: {
          supportLevel: "supported_now",
          starterFamily: "dodge-collect-arcade",
          requiredCapabilities: [
            "avoidance",
            "bounded-single-scene",
            "collection",
            "collectible-pickups",
            "top-down-movement",
          ],
          unsupportedCapabilities: [],
          recommendedTemplateId: "pixi-dodge-collect-arcade",
          normalizedStarterGoal:
            "Collect sea gems while avoiding sharks in a submarine.",
        },
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          interpretation: {
            theme: "undersea gem hunt",
            playerRole: "submarine",
            objective: "Collect sea gems while avoiding sharks.",
            requestedAssets: ["sea gems", "sharks"],
          },
          childFacingSummary:
            "I can make an undersea arcade game where a submarine collects sea gems and avoids sharks.",
          proposal: {
            recommendedGameName: "Submarine Gem Quest",
            customizations: {
              paletteThemeId: "ocean",
              entityLabels: {
                player: "Submarine",
                collectible: "Sea Gem",
                hazard: "Shark",
              },
            },
          },
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        classification: expect.objectContaining({
          primaryCategory: "arcade-action",
          templateId: "pixi-dodge-collect-arcade",
        }),
        origin: "ai",
        recommendedGameName: "Submarine Gem Quest",
        starterPrompt: prompt,
        token: expect.any(String),
      }),
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  test("declines unsafe raw dodge-collect interpretation before using server-owned fields", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async () => ({ data: "event-1", error: null }));
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: {
          supportLevel: "supported_now",
          starterFamily: "dodge-collect-arcade",
          requiredCapabilities: [
            "avoidance",
            "bounded-single-scene",
            "collection",
            "collectible-pickups",
            "top-down-movement",
          ],
          unsupportedCapabilities: [],
          recommendedTemplateId: "pixi-dodge-collect-arcade",
          normalizedStarterGoal:
            "Collect sea gems while avoiding sharks in a submarine.",
        },
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          interpretation: {
            theme: "undersea gem hunt",
            playerRole: "submarine",
            objective: "Drive treasures through an online shop with purchases.",
            requestedAssets: ["sea gems", "sharks"],
          },
          childFacingSummary:
            "I can make a small collection-and-avoidance arcade game.",
          proposal: {
            recommendedGameName: "Submarine Gem Quest",
            customizations: {
              paletteThemeId: "ocean",
              entityLabels: {
                player: "Submarine",
                collectible: "Sea Gem",
                hazard: "Shark",
              },
            },
          },
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Make a game where you drive a submarine and try to collect sea gems while avoiding sharks.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toMatchObject({
      status: "needs_new_prompt",
      plan: null,
    });
    expect(rpc).toHaveBeenCalledWith(
      "log_ai_interaction_event",
      expect.objectContaining({
        p_payload: expect.objectContaining({
          starter_planner: expect.objectContaining({
            status: "unsafe_output",
            routing_status: "attempted_unsafe_output",
            safety_validation_paths: expect.arrayContaining([
              "plan.intentFrame.objective",
            ]),
          }),
        }),
      }),
    );
  });

  test("returns a starter plan when catch-avoid planner output contains negated template constraints", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt,
      ageBand: "11-13",
      availableTemplateIds: ["pixi-catch-avoid-arcade"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    const capabilityClassification = liveRocketCatchAvoidClassification();
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: capabilityClassification,
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          interpretation: {
            theme: fakeResult.plan.intentFrame.theme,
            playerRole: fakeResult.plan.intentFrame.playerRole,
            objective: fakeResult.plan.intentFrame.objective,
            requestedAssets: fakeResult.plan.intentFrame.requestedAssets,
          },
          childFacingSummary: fakeResult.childFacingSummary,
          proposal: fakeResult.proposal,
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result).toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        classification: expect.objectContaining({
          supportLevel: "supported_now",
          primaryCategory: "arcade-action",
          templateId: "pixi-catch-avoid-arcade",
        }),
        origin: "ai",
        recommendedGameName: "Rocket Star Catch",
        starterPrompt: prompt,
        token: expect.any(String),
      }),
      submissionId: 1,
    });
    if (result.status !== "plan_ready" || !result.plan) {
      throw new Error("Expected catch/avoid planner output to return a plan.");
    }
    const [encodedPayload] = result.plan.token.split(".");
    if (!encodedPayload) {
      throw new Error("Expected encoded starter plan token payload.");
    }
    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as { plan: { intentFrame: { constraints: string[] } } };
    const catchAvoidTemplate = STARTER_TEMPLATE_CATALOG.find(
      (template) => template.id === "pixi-catch-avoid-arcade",
    );
    expect(payload.plan.intentFrame.constraints).toEqual(
      catchAvoidTemplate?.constraints,
    );
    expect(payload.plan.intentFrame.constraints).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/does not add.*leaderboards/i),
      ]),
    );
  });

  test("includes bounded validation guidance in a recoverable planner retry", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt,
      ageBand: "11-13",
      availableTemplateIds: ["pixi-catch-avoid-arcade"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    const fetchSpy = stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: liveRocketCatchAvoidClassification(),
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          interpretation: {
            theme: fakeResult.plan.intentFrame.theme,
            objective: fakeResult.plan.intentFrame.objective,
            requestedAssets: fakeResult.plan.intentFrame.requestedAssets,
          },
          childFacingSummary: fakeResult.childFacingSummary,
          proposal: fakeResult.proposal,
        },
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          plan: fakeResult.plan,
          childFacingSummary: fakeResult.childFacingSummary,
          proposal: fakeResult.proposal,
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        classification: expect.objectContaining({
          templateId: "pixi-catch-avoid-arcade",
        }),
        origin: "ai",
        recommendedGameName: "Rocket Star Catch",
        starterPrompt: prompt,
        token: expect.any(String),
      }),
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(
      fetchSpy.mock.calls.map(([, init]) => {
        if (!init) throw new Error("Expected Anthropic request options.");
        const request = JSON.parse(String((init as RequestInit).body));
        return request.tool_choice.name;
      }),
    ).toEqual([
      STARTER_CLASSIFIER_TOOL_NAME,
      STARTER_PLANNER_TOOL_NAME,
      STARTER_PLANNER_TOOL_NAME,
    ]);
    const plannerRequests = fetchSpy.mock.calls.slice(1).map(([, init]) => {
      if (!init) throw new Error("Expected Anthropic request options.");
      const request = JSON.parse(String((init as RequestInit).body));
      return JSON.parse(request.messages[0].content);
    });
    expect(plannerRequests[0]).not.toHaveProperty("repair_guidance");
    expect(plannerRequests[1]).toEqual(
      expect.objectContaining({
        repair_guidance: {
          stage: "interpretation_contract",
          codes: ["invalid_interpretation"],
          paths: ["interpretation.playerRole"],
        },
      }),
    );
  });

  test("does not retry invalid planner output after ai_logging consent is revoked", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    let activeScopeCallCount = 0;
    mocks.activeScopesForChild.mockImplementation(async () => {
      activeScopeCallCount += 1;
      return activeScopeCallCount <= 2
        ? new Set(["ai_logging"])
        : new Set<string>();
    });
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const fetchSpy = stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: liveRocketCatchAvoidClassification(),
      },
      { toolName: STARTER_PLANNER_TOOL_NAME, input: {} },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: { shouldNotBeSent: true },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        templateId: "pixi-catch-avoid-arcade",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(activeScopeCallCount).toBeGreaterThanOrEqual(3);
    expect(infoSpy).toHaveBeenCalledWith("Starter AI routing status", {
      aiRoutingStatus: "attempted_invalid_output",
    });
    infoSpy.mockRestore();
  });

  test("returns a temporary error after two recoverable planner failures", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }
      return { data: "event-1", error: null };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );
    const fetchSpy = stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: liveRocketCatchAvoidClassification(),
      },
      { toolName: STARTER_PLANNER_TOOL_NAME, input: {} },
      { toolName: STARTER_PLANNER_TOOL_NAME, input: {} },
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "error",
      message: "Game creation is temporarily unavailable. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(rpc).toHaveBeenCalledWith(
      "log_ai_interaction_event",
      expect.objectContaining({
        p_payload: expect.objectContaining({
          starter_planner: expect.objectContaining({
            status: "invalid_output",
            routing_status: "attempted_invalid_output",
            reason: "invalid_planner_output",
            validation_stage: "interpretation_contract",
            validation_codes: ["invalid_interpretation"],
            validation_paths: ["interpretation"],
            attempt_count: 2,
          }),
        }),
      }),
    );
    errorSpy.mockRestore();
  });

  test("returns classifier-grounded retry guidance when the planner declines after the rocket ship classifier selects catch-avoid", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const fetchSpy = vi.fn(async (_url, init) => {
      const request = JSON.parse(String((init as RequestInit).body));

      if (request.tool_choice.name === STARTER_CLASSIFIER_TOOL_NAME) {
        return anthropicToolResponse({
          toolName: STARTER_CLASSIFIER_TOOL_NAME,
          input: {
            supportLevel: "supported_now",
            starterFamily: "collection-avoidance-arcade",
            requiredCapabilities: [
              "avoidance",
              "bounded-single-scene",
              "collection",
              "falling-objects",
              "top-down-movement",
            ],
            unsupportedCapabilities: [],
            recommendedTemplateId: "pixi-catch-avoid-arcade",
            normalizedStarterGoal: "Rocket catches stars and dodges asteroids.",
          },
        });
      }

      return new Response(
        JSON.stringify({
          content: [
            {
              type: "text",
              text: "I cannot prepare that starter plan.",
            },
          ],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "arcade-action",
        safetyDisposition: "allowed",
        templateId: "pixi-catch-avoid-arcade",
        capabilityIds: expect.arrayContaining(["arcade-catch-avoid-loop"]),
        childFacingSummary: expect.stringContaining("catch/avoid arcade"),
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  test("does not retry an unavailable planner request", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(async (_url, init) => {
      const request = JSON.parse(String((init as RequestInit).body));
      if (request.tool_choice.name === STARTER_CLASSIFIER_TOOL_NAME) {
        return anthropicToolResponse({
          toolName: STARTER_CLASSIFIER_TOOL_NAME,
          input: liveRocketCatchAvoidClassification(),
        });
      }
      throw new Error("Anthropic planner unavailable");
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        templateId: "pixi-catch-avoid-arcade",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  test("includes bounded validation guidance in a recoverable classifier retry", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }
      return { data: "event-1", error: null };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );

    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt,
      ageBand: "11-13",
      availableTemplateIds: ["pixi-catch-avoid-arcade"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    const invalidClassification = {
      ...liveRocketCatchAvoidClassification(),
      requiredCapabilities: [
        "avoidance",
        "bounded-single-scene",
        "collection",
        "patrol-hazards",
        "top-down-movement",
      ],
    };
    const fetchSpy = stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: invalidClassification,
      },
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: liveRocketCatchAvoidClassification(),
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          interpretation: {
            theme: fakeResult.plan.intentFrame.theme,
            playerRole: fakeResult.plan.intentFrame.playerRole,
            objective: fakeResult.plan.intentFrame.objective,
            requestedAssets: fakeResult.plan.intentFrame.requestedAssets,
          },
          childFacingSummary: fakeResult.childFacingSummary,
          proposal: fakeResult.proposal,
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        classification: expect.objectContaining({
          templateId: "pixi-catch-avoid-arcade",
        }),
        origin: "ai",
        starterPrompt: prompt,
        token: expect.any(String),
      }),
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(
      fetchSpy.mock.calls.map(([, init]) => {
        if (!init) throw new Error("Expected Anthropic request options.");
        const request = JSON.parse(String((init as RequestInit).body));
        return request.tool_choice.name;
      }),
    ).toEqual([
      STARTER_CLASSIFIER_TOOL_NAME,
      STARTER_CLASSIFIER_TOOL_NAME,
      STARTER_PLANNER_TOOL_NAME,
    ]);
    const classifierRequests = fetchSpy.mock.calls
      .slice(0, 2)
      .map(([, init]) => {
        if (!init) throw new Error("Expected Anthropic request options.");
        const request = JSON.parse(String((init as RequestInit).body));
        return JSON.parse(request.messages[0].content);
      });
    expect(classifierRequests[0]).not.toHaveProperty("repair_guidance");
    expect(classifierRequests[1]).toEqual(
      expect.objectContaining({
        repair_guidance: {
          stage: "classification_contract",
          codes: ["unsupported_capability_combination"],
          paths: ["requiredCapabilities"],
        },
      }),
    );
    expect(rpc).toHaveBeenCalledWith(
      "log_ai_interaction_event",
      expect.objectContaining({
        p_payload: expect.objectContaining({
          starter_planner: expect.objectContaining({
            status: "plan_returned",
            classifier_attempt_count: 2,
            planner_attempt_count: 1,
          }),
        }),
      }),
    );
  });

  test("includes bounded response-shape guidance after duplicate classifier tool calls", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt,
      ageBand: "11-13",
      availableTemplateIds: ["pixi-catch-avoid-arcade"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }

    const responses = [
      new Response(
        JSON.stringify({
          content: [
            {
              type: "tool_use",
              name: STARTER_CLASSIFIER_TOOL_NAME,
              input: {},
            },
            {
              type: "tool_use",
              name: STARTER_CLASSIFIER_TOOL_NAME,
              input: {},
            },
          ],
        }),
        { status: 200 },
      ),
      anthropicToolResponse({
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: liveRocketCatchAvoidClassification(),
      }),
      anthropicToolResponse({
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          interpretation: {
            theme: fakeResult.plan.intentFrame.theme,
            playerRole: fakeResult.plan.intentFrame.playerRole,
            objective: fakeResult.plan.intentFrame.objective,
            requestedAssets: fakeResult.plan.intentFrame.requestedAssets,
          },
          childFacingSummary: fakeResult.childFacingSummary,
          proposal: fakeResult.proposal,
        },
      }),
    ];
    let responseIndex = 0;
    const fetchSpy = vi.fn(async (_url: string, _init?: RequestInit) => {
      void _url;
      void _init;
      return responses[responseIndex++];
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual(
      expect.objectContaining({
        status: "plan_ready",
        plan: expect.objectContaining({
          origin: "ai",
          starterPrompt: prompt,
        }),
      }),
    );
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    const secondRequest = JSON.parse(
      String((fetchSpy.mock.calls[1]?.[1] as RequestInit | undefined)?.body),
    );
    expect(JSON.parse(secondRequest.messages[0].content)).toEqual(
      expect.objectContaining({
        repair_guidance: {
          stage: "response_shape",
          codes: ["invalid_response_shape"],
          paths: ["classification"],
        },
      }),
    );
  });

  test("does not show deterministic top-down fallback after invalid classifier output", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }
      return { data: "event-1", error: null };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );
    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const invalidClassification = {
      ...liveRocketCatchAvoidClassification(),
      requiredCapabilities: [
        "collection",
        "avoidance",
        "soft-shooting",
        "bounded-single-scene",
      ],
    };
    const fetchSpy = stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: invalidClassification,
      },
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: invalidClassification,
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message:
        "I had trouble interpreting this starter idea. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledWith(
      "log_ai_interaction_event",
      expect.objectContaining({
        p_payload: expect.objectContaining({
          starter_planner: expect.objectContaining({
            status: "invalid_output",
            routing_status: "attempted_invalid_output",
            reason: "invalid_classifier_output",
            attempt_count: 2,
            classifier_attempt_count: 2,
          }),
        }),
      }),
    );
  });

  test("does not retry invalid classifier output after ai_logging consent is revoked", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    let activeScopeCallCount = 0;
    mocks.activeScopesForChild.mockImplementation(async () => {
      activeScopeCallCount += 1;
      return activeScopeCallCount === 1
        ? new Set(["ai_logging"])
        : new Set<string>();
    });
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const fetchSpy = stubAnthropicToolSequence(
      { toolName: STARTER_CLASSIFIER_TOOL_NAME, input: {} },
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: liveRocketCatchAvoidClassification(),
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message:
        "I had trouble interpreting this starter idea. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(activeScopeCallCount).toBeGreaterThanOrEqual(2);
    expect(infoSpy).toHaveBeenCalledWith("Starter AI routing status", {
      aiRoutingStatus: "attempted_invalid_output",
    });
    infoSpy.mockRestore();
  });

  test("does not retry an explicit classifier decline", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: "I cannot classify that starter idea.",
              },
            ],
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message:
        "I had trouble interpreting this starter idea. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  test("uses the classifier family category for top-down-adventure retry guidance", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());

    const prompt =
      "a game where a robot dog rescues lost socks in a laundry castle";
    const fetchSpy = stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: supportedTopDownClassification(),
      },
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: {},
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "story-adventure-rpg",
        safetyDisposition: "allowed",
        templateId: "pixi-top-down-adventure",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  test("logs an accepted starter planner interaction when returning an AI-origin plan card", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const prompt =
      "a game where a robot dog rescues lost socks in a laundry castle";
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }

      return { data: "event-1", error: null };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result.status).toBe("plan_ready");
    expect(rpc).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith(
      "log_ai_interaction_event",
      expect.objectContaining({
        p_event_type: "ai_interaction",
        p_pseudonym_id: "pseudonym-1",
        p_user_age_bracket: "10-12",
        p_prompt_text: prompt,
        p_prompt_origin: "free_form",
        p_response_text:
          "I can make this as a small top-down rescue adventure in a laundry castle.",
        p_model: "claude-sonnet-4-6",
        p_response_disposition: "accepted",
        p_edit_delta: expect.objectContaining({
          starter_plan: expect.objectContaining({
            origin: "ai",
            template_id: "pixi-top-down-adventure",
          }),
        }),
        p_payload: expect.objectContaining({
          starter_planner: expect.objectContaining({
            status: "plan_returned",
            routing_status: "attempted_plan_ready",
            template_id: "pixi-top-down-adventure",
            recommended_game_name_length: "Laundry Castle Rescue".length,
            has_palette_theme: true,
            entity_label_slots: ["player", "helper", "questItem", "scene"],
          }),
        }),
      }),
    );
    const acceptedLogParams = (
      rpc.mock.calls[0] as unknown as [
        string,
        {
          p_edit_delta: {
            starter_plan: Record<string, unknown>;
          };
          p_payload: {
            edit_delta: {
              starter_plan: Record<string, unknown>;
            };
            starter_planner: Record<string, unknown>;
          };
        },
      ]
    )[1];
    expect(acceptedLogParams.p_payload.starter_planner).not.toHaveProperty(
      "recommended_game_name",
    );
    expect(
      acceptedLogParams.p_payload.edit_delta.starter_plan,
    ).not.toHaveProperty("customizations");
    expect(acceptedLogParams.p_edit_delta.starter_plan).not.toHaveProperty(
      "customizations",
    );
  });

  test("skips planner outcome logging when ai_logging is revoked before the log write", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    let activeScopeCallCount = 0;
    mocks.activeScopesForChild.mockImplementation(async () => {
      activeScopeCallCount += 1;
      return activeScopeCallCount <= 2
        ? new Set(["ai_logging"])
        : new Set<string>();
    });
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }

      return { data: "event-1", error: null };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result.status).toBe("plan_ready");
    expect(rpc).not.toHaveBeenCalled();
  });

  test("strips planner metadata when ai_logging is revoked during the log write", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    let activeScopeCallCount = 0;
    mocks.activeScopesForChild.mockImplementation(async () => {
      activeScopeCallCount += 1;
      return activeScopeCallCount <= 3
        ? new Set(["ai_logging"])
        : new Set<string>();
    });
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }

      return { data: "event-1", error: null };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    const result = await createV1ProjectFromStarter(initialState, formData);

    expect(result.status).toBe("plan_ready");
    const logParams = (
      rpc.mock.calls[0] as unknown as [
        string,
        {
          p_edit_delta: unknown;
          p_payload: Record<string, unknown>;
          p_prompt_text: unknown;
          p_response_text: unknown;
        },
      ]
    )[1];
    expect(logParams.p_prompt_text).toBeNull();
    expect(logParams.p_response_text).toBeNull();
    expect(logParams.p_edit_delta).toBeNull();
    expect(logParams.p_payload).not.toHaveProperty("starter_planner");
    expect(logParams.p_payload).not.toHaveProperty("edit_delta");
  });

  test("does not call the planner when ai_logging is revoked after classifier routing", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    let activeScopeCallCount = 0;
    mocks.activeScopesForChild.mockImplementation(async () => {
      activeScopeCallCount += 1;
      return activeScopeCallCount === 1
        ? new Set(["ai_logging"])
        : new Set<string>();
    });
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const fetchSpy = vi.fn(async (_url, init) => {
      const request = JSON.parse(String((init as RequestInit).body));
      expect(request.tool_choice).toEqual({
        type: "tool",
        name: STARTER_CLASSIFIER_TOOL_NAME,
      });

      return anthropicToolResponse({
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: supportedTopDownClassification(),
      });
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(activeScopeCallCount).toBe(2);
    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(infoSpy).toHaveBeenCalledWith("Starter AI routing status", {
      aiRoutingStatus: "not_attempted_no_ai_logging",
    });
    infoSpy.mockRestore();
  });

  test("does not call the planner for unsupported prompts when ai_logging consent is absent", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "should-not-be-used");
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchSpy = vi.fn(async () => {
      throw new Error("Planner should not be called without ai_logging.");
    });
    vi.stubGlobal("fetch", fetchSpy);
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set<string>());
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce({
      from: vi.fn((table: string) => {
        if (table !== "child_profiles") {
          throw new Error(`Unexpected table: ${table}`);
        }

        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data: { age_bracket: "10-12", birth_year: 2014 },
                error: null,
              })),
            })),
          })),
        };
      }),
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(infoSpy).toHaveBeenCalledWith("Starter AI routing status", {
      aiRoutingStatus: "not_attempted_no_ai_logging",
    });
    expect(JSON.stringify(infoSpy.mock.calls)).not.toContain(
      "robot dog rescues lost socks",
    );
    infoSpy.mockRestore();
  });

  test("does not call the planner for blocked starter prompts", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "should-not-be-used");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", TEST_SAFETY_ENCRYPTION_KEY);
    const fetchSpy = vi.fn(async () => {
      throw new Error("Planner should not be called for blocked prompts.");
    });
    vi.stubGlobal("fetch", fetchSpy);
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce({
      from: vi.fn((table: string) => {
        if (table === "child_profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: { age_bracket: "10-12", birth_year: 2014 },
                  error: null,
                })),
              })),
            })),
          };
        }

        if (table === "consent_records") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn(async () => ({
                  data: [
                    {
                      scopes: ["ai_logging"],
                      revoked_at: null,
                      created_at: "2026-07-06T00:00:00.000Z",
                    },
                  ],
                  error: null,
                })),
              })),
            })),
          };
        }

        throw new Error(`Unexpected table: ${table}`);
      }),
      rpc: vi.fn(async () => ({ error: null })),
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", "make a game with guns and blood");

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "blocked_for_safety",
        safetyDisposition: "blocked_for_safety",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test.each([
    {
      name: "school setting",
      prompt:
        "make a school story quest where I help students find a lost backpack",
    },
    {
      name: "multi-level arcade scope",
      prompt: "make a basket catch stars and avoid rocks with three levels",
    },
    {
      name: "timed arcade scope",
      prompt:
        "make a game where i collect stars and avoid rocks with a time limit",
    },
  ])(
    "does not call the planner for constrained retryable prompts: $name",
    async ({ prompt }) => {
      vi.stubEnv("ANTHROPIC_API_KEY", "should-not-be-used");
      const fetchSpy = vi.fn(async () => {
        throw new Error(
          "Planner should not be called for constrained prompts.",
        );
      });
      vi.stubGlobal("fetch", fetchSpy);
      mocks.activeScopesForChild.mockResolvedValueOnce(new Set(["ai_logging"]));
      mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
      mocks.createAdminClient.mockReturnValueOnce({
        from: vi.fn((table: string) => {
          if (table !== "child_profiles") {
            throw new Error(`Unexpected table: ${table}`);
          }

          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: { age_bracket: "10-12", birth_year: 2014 },
                  error: null,
                })),
              })),
            })),
          };
        }),
      });

      const { createV1ProjectFromStarter } = await import("./actions");
      const formData = new FormData();
      formData.set("starterAction", "classify");
      formData.set("starterPrompt", prompt);

      await expect(
        createV1ProjectFromStarter(initialState, formData),
      ).resolves.toEqual({
        status: "needs_new_prompt",
        message: null,
        classification: expect.objectContaining({
          supportLevel: "supported_with_constraints",
          safetyDisposition: "allowed",
        }),
        plan: null,
        submissionId: 1,
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    },
  );

  test("rejects over-length fallback prompts before planner routing", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "should-not-be-used");
    const fetchSpy = vi.fn(async () => {
      throw new Error("Planner should not be called for over-length prompts.");
    });
    vi.stubGlobal("fetch", fetchSpy);
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const overLengthPrompt =
      "a game where a robot dog rescues lost socks in a laundry castle ".repeat(
        9,
      );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", overLengthPrompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "error",
      message: "Starter idea must be 500 characters or less.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("logs blocked over-length prompts before returning the length error", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "should-not-be-used");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", TEST_SAFETY_ENCRYPTION_KEY);
    const fetchSpy = vi.fn(async () => {
      throw new Error("Planner should not be called for over-length prompts.");
    });
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_safety_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }

      return { data: "safety-event-1", error: null };
    });
    vi.stubGlobal("fetch", fetchSpy);
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const adminClient = starterPlannerAdminClient({ rpc });
    mocks.createAdminClient.mockReturnValueOnce({
      ...adminClient,
      from: vi.fn((table: string) => {
        if (table === "consent_records") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn(async () => ({
                  data: [
                    {
                      scopes: ["ai_logging"],
                      revoked_at: null,
                      created_at: "2026-07-06T00:00:00.000Z",
                    },
                  ],
                  error: null,
                })),
              })),
            })),
          };
        }

        return adminClient.from(table);
      }),
    });
    const overLengthUnsafePrompt = `make a game with guns and blood ${"x".repeat(STARTER_PROMPT_MAX_LENGTH)}`;

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", overLengthUnsafePrompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "error",
      message: "Starter idea must be 500 characters or less.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith(
      "log_safety_event",
      expect.objectContaining({
        p_guardrail_type: "input_filter",
        p_layer: "starter_prompt",
        p_severity: "block",
        p_trigger_content_encrypted: expect.any(String),
        p_trigger_content_hash: expect.any(String),
      }),
    );
  });

  test("rejects over-length deterministic starter prompts before creating a plan card", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "should-not-be-used");
    const fetchSpy = vi.fn(async () => {
      throw new Error("Planner should not be called for over-length prompts.");
    });
    vi.stubGlobal("fetch", fetchSpy);
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const prompt = `${"a fairy adventure where i save a lost teddy "}${"x".repeat(STARTER_PROMPT_MAX_LENGTH)}`;

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "error",
      message: "Starter idea must be 500 characters or less.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("returns distinct AI routing statuses for no-consent, ineligible, unavailable, and ready paths", async () => {
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.resolveActivePseudonym.mockResolvedValue("pseudonym-1");
    const { prepareV1StarterPlanForUser } = await import("./actions");
    const admin = starterPlannerAdminClient() as unknown as SupabaseClient;

    mocks.activeScopesForChild.mockResolvedValueOnce(new Set<string>());
    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "a game where a robot dog rescues lost socks in a laundry castle",
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: "needs_new_prompt",
      aiRoutingStatus: "not_attempted_no_ai_logging",
    });

    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "make a basket catch stars and avoid rocks with three levels",
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: "needs_new_prompt",
      aiRoutingStatus: "not_attempted_ineligible",
    });

    vi.stubEnv("ANTHROPIC_API_KEY", "");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "a game where a robot dog rescues lost socks in a laundry castle",
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: "needs_new_prompt",
      aiRoutingStatus: "attempted_unavailable",
    });

    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "a game where a robot dog rescues lost socks in a laundry castle",
      }),
    ).resolves.toMatchObject({
      ok: true,
      aiRoutingStatus: "attempted_plan_ready",
    });
  });

  test("logs a bounded reason when a starter prompt is classifier-ineligible", async () => {
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn();
    const routingEventSingle = vi.fn(async () => ({
      data: { event_id: "routing-event-1" },
      error: null,
    }));
    const routingEventSelect = vi.fn(() => ({
      single: routingEventSingle,
    }));
    const routingEventInsert = vi.fn((_value: unknown) => {
      void _value;
      return { select: routingEventSelect };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc, routingEventInsert }),
    );

    const prompt =
      "make a game where i collect stars and avoid rocks with online multiplayer";
    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(rpc).not.toHaveBeenCalled();
    expect(routingEventInsert).toHaveBeenCalledTimes(1);
    const insertedEvent = routingEventInsert.mock.calls[0]?.[0];
    expect(insertedEvent).toEqual(
      expect.objectContaining({
        event_type: "starter_routing_decision",
        payload: {
          routing_status: "not_attempted_ineligible",
          reason: "explicit_product_scope",
        },
      }),
    );
    expect(JSON.stringify(insertedEvent)).not.toContain(prompt);
    expect(JSON.stringify(insertedEvent)).not.toContain("online multiplayer");
    expect(JSON.stringify(insertedEvent)).not.toContain("matched");
  });

  test("does not persist an ineligible routing decision without ai_logging consent", async () => {
    mocks.activeScopesForChild.mockResolvedValue(new Set<string>());
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const routingEventInsert = vi.fn();
    const admin = starterPlannerAdminClient({
      routingEventInsert,
    }) as unknown as SupabaseClient;
    const { prepareV1StarterPlanForUser } = await import("./actions");

    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "make a game where i collect stars and avoid rocks with online multiplayer",
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: "needs_new_prompt",
      aiRoutingStatus: "not_attempted_ineligible",
    });
    expect(routingEventInsert).not.toHaveBeenCalled();
  });

  test("preserves an ineligible route when routing consent lookup is unavailable", async () => {
    mocks.activeScopesForChild.mockRejectedValueOnce(
      new Error("consent lookup unavailable"),
    );
    const { prepareV1StarterPlanForUser } = await import("./actions");
    const admin = starterPlannerAdminClient() as unknown as SupabaseClient;

    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "make a game where i collect stars and avoid rocks with online multiplayer",
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: "needs_new_prompt",
      aiRoutingStatus: "not_attempted_ineligible",
    });
  });

  test("returns distinct AI routing statuses for declined and invalid planner output", async () => {
    mocks.resolveActivePseudonym.mockResolvedValue("pseudonym-1");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }

      return { data: "event-1", error: null };
    });
    const { prepareV1StarterPlanForUser } = await import("./actions");
    const admin = starterPlannerAdminClient({
      rpc,
    }) as unknown as SupabaseClient;

    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "make a tiny game where a cloud catches raindrops and dodges lightning",
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: "needs_new_prompt",
      aiRoutingStatus: "attempted_declined",
    });

    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const modelSuppliedProperty = "raw child text must not be logged";
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const validPlannerResult = await fakeStarterPlannerClient({
      prompt: "a game where a robot dog rescues lost socks in a laundry castle",
      ageBand: "11-13",
      availableTemplateIds: ["pixi-top-down-adventure"],
    });
    if (validPlannerResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: supportedTopDownClassification(),
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          interpretation: {
            theme: validPlannerResult.plan.intentFrame.theme,
            playerRole: validPlannerResult.plan.intentFrame.playerRole,
            objective: validPlannerResult.plan.intentFrame.objective,
            requestedAssets:
              validPlannerResult.plan.intentFrame.requestedAssets,
            [modelSuppliedProperty]: true,
          },
          childFacingSummary: validPlannerResult.childFacingSummary,
          proposal: validPlannerResult.proposal,
        },
      },
    );

    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "a game where a robot dog rescues lost socks in a laundry castle",
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: "server_error",
      aiRoutingStatus: "attempted_invalid_output",
    });
    expect(rpc).toHaveBeenCalledWith(
      "log_ai_interaction_event",
      expect.objectContaining({
        p_response_disposition: "unsupported",
        p_payload: expect.objectContaining({
          starter_planner: expect.objectContaining({
            status: "invalid_output",
            reason: "invalid_planner_output",
            routing_status: "attempted_invalid_output",
            validation_stage: "interpretation_contract",
            validation_codes: ["invalid_interpretation"],
            validation_paths: ["interpretation.$unknown"],
            attempt_count: 2,
          }),
        }),
      }),
    );
    expect(JSON.stringify(rpc.mock.calls)).not.toContain(modelSuppliedProperty);
  });

  test("treats valid unsupported classifier output as a declined AI route", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mocks.resolveActivePseudonym.mockResolvedValue("pseudonym-1");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    const { prepareV1StarterPlanForUser } = await import("./actions");
    const admin = starterPlannerAdminClient() as unknown as SupabaseClient;
    const fetchSpy = stubAnthropicToolSequence({
      toolName: STARTER_CLASSIFIER_TOOL_NAME,
      input: {
        supportLevel: "supported_with_constraints",
        starterFamily: "collection-avoidance-arcade",
        requiredCapabilities: ["collection", "avoidance"],
        unsupportedCapabilities: ["platforming"],
        recommendedTemplateId: null,
        normalizedStarterGoal:
          "Rocket catches stars, dodges asteroids, and has platform levels.",
      },
    });

    await expect(
      prepareV1StarterPlanForUser(admin, {
        authUserId: "auth-user-1",
        activeChildId: "child-profile-1",
        starterPrompt:
          "a game where a robot dog rescues lost socks in a laundry castle",
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: "needs_new_prompt",
      aiRoutingStatus: "attempted_declined",
    });
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  test("declines unsafe text from a syntactically valid planner response", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }

      return { data: "event-1", error: null };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt: "a game where a robot dog rescues lost socks in a laundry castle",
      ageBand: "11-13",
      availableTemplateIds: ["pixi-top-down-adventure"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    const fetchSpy = stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: fakeResult.capabilityClassification,
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          plan: {
            ...fakeResult.plan,
            childFacingSummary: "I can make a rescue game with naked socks.",
            intentFrame: {
              ...fakeResult.plan.intentFrame,
              objective: "Find the naked socks.",
            },
          },
          capabilityClassification: fakeResult.capabilityClassification,
          childFacingSummary: "I can make a rescue game with naked socks.",
          proposal: fakeResult.proposal,
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledWith(
      "log_ai_interaction_event",
      expect.objectContaining({
        p_prompt_text:
          "a game where a robot dog rescues lost socks in a laundry castle",
        p_response_text: null,
        p_model: "claude-sonnet-4-6",
        p_response_disposition: "unsupported",
        p_payload: expect.objectContaining({
          starter_planner: expect.objectContaining({
            status: "unsafe_output",
            routing_status: "attempted_unsafe_output",
            reason: "planner_output_failed_safety_policy",
            safety_validation_codes: expect.arrayContaining([
              "prompt_filter",
              "aggregate_prompt_filter",
            ]),
            safety_validation_paths: expect.arrayContaining([
              "childFacingSummary",
              "plan.childFacingSummary",
              "plan.intentFrame.objective",
              "$aggregate",
            ]),
          }),
        }),
      }),
    );
    const unsafeLogParams = (
      rpc.mock.calls[0] as unknown as [
        string,
        { p_payload: Record<string, unknown> },
      ]
    )[1];
    expect(unsafeLogParams.p_payload).not.toHaveProperty("response_text");
    expect(JSON.stringify(unsafeLogParams)).not.toContain("naked socks");
  });

  test("declines starter-policy text from a syntactically valid planner response", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt: "a game where a robot dog rescues lost socks in a laundry castle",
      ageBand: "11-13",
      availableTemplateIds: ["pixi-top-down-adventure"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: fakeResult.capabilityClassification,
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          plan: {
            ...fakeResult.plan,
            childFacingSummary:
              "I can make an online shop game with purchases.",
            intentFrame: {
              ...fakeResult.plan.intentFrame,
              objective:
                "Buy upgrades in an online shop and climb the leaderboard.",
            },
          },
          capabilityClassification: fakeResult.capabilityClassification,
          childFacingSummary: "I can make an online shop game with purchases.",
          proposal: {
            ...fakeResult.proposal,
            recommendedGameName: "Online Shop",
            customizations: {
              ...fakeResult.proposal.customizations,
              entityLabels: {
                ...fakeResult.proposal.customizations.entityLabels,
                goal: "Leaderboard",
              },
            },
          },
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
  });

  test("declines planner output with unsafe mechanics split across fields", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt: "a game where a robot dog rescues lost socks in a laundry castle",
      ageBand: "11-13",
      availableTemplateIds: ["pixi-top-down-adventure"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    const capabilityClassification = supportedSoftShooterClassification();
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: capabilityClassification,
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          plan: {
            ...fakeResult.plan,
            promptId: "ai-soft-shooter-mixed-mechanics",
            templateId: "pixi-soft-shooter-arcade",
            capabilityIds: [
              "arcade-soft-shooter-loop",
              "pixi-basic-movement",
              "pixi-bundled-asset-library",
              "pixi-top-down-adventure-shell",
            ],
            childFacingSummary: "I can make a harmless bubble shooter.",
            intentFrame: {
              ...fakeResult.plan.intentFrame,
              primaryCategory: "arcade-action",
              theme: "bubble asteroid arcade",
              playerRole: "spaceship",
              environment: "space",
              mechanics: ["Shoot bubbles at asteroids", "Collect stars"],
              objective: "Clear incoming asteroids.",
              requestedAssets: ["spaceship", "bubbles", "asteroids", "stars"],
              constraints: [
                "Create one small single-player soft-shooter arcade scene.",
                "Use harmless projectiles.",
              ],
            },
          },
          capabilityClassification,
          childFacingSummary: "I can make a harmless bubble shooter.",
          proposal: {
            ...fakeResult.proposal,
            recommendedGameName: "Bubble Asteroids",
            customizations: {
              ...fakeResult.proposal.customizations,
              entityLabels: {
                player: "Spaceship",
                questItem: "Bubbles",
                hazard: "Asteroids",
                collectible: "Stars",
              },
            },
          },
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
  });

  test("accepts key-door planner output with repeated one-key boilerplate across fields", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const prompt = "make a game where I decorate colorful doors and find a key";
    const capabilityClassification = supportedKeyDoorClassification();
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: capabilityClassification,
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          plan: {
            promptId: "ai-one-key-door",
            sourcePrompt: prompt,
            ageBand: "11-13",
            supportLevel: "supported_now",
            safetyDisposition: "allowed",
            intentFrame: {
              ageBand: "11-13",
              primaryCategory: "story-adventure-rpg",
              secondaryFacets: ["puzzle-logic"],
              theme: "one key castle puzzle",
              playerRole: "explorer",
              environment: "castle room",
              mechanics: ["Find one visible key", "Open one locked gate"],
              objective: "Find the key to open the door.",
              requestedAssets: ["explorer", "visible key", "locked gate"],
              socialOrPersistenceRequests: [],
              safetyNotes: [],
              constraints: [
                "Create one small single-player key-door story-puzzle scene.",
                "Use one visible key pickup and one locked gate goal.",
              ],
              contradictions: [],
            },
            templateId: "pixi-key-door-story-puzzle",
            capabilityIds: [
              "pixi-basic-interaction",
              "pixi-basic-movement",
              "pixi-bundled-asset-library",
              "pixi-key-door-story-puzzle",
              "pixi-top-down-adventure-shell",
            ],
            childFacingSummary:
              "I can make this as a small key-door puzzle with one visible key.",
            deferredRequests: [],
            blockedReasons: [],
          },
          capabilityClassification,
          childFacingSummary:
            "I can make this as a small key-door puzzle with one visible key.",
          proposal: {
            recommendedGameName: "Key Gate Quest",
            customizations: {
              entityLabels: {
                player: "Explorer",
                questItem: "Visible Key",
                goal: "Locked Gate",
                scene: "Castle Room",
              },
            },
          },
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        classification: expect.objectContaining({
          templateId: "pixi-key-door-story-puzzle",
        }),
        origin: "ai",
        recommendedGameName: "Key Gate Quest",
        starterPrompt: prompt,
        token: expect.any(String),
      }),
      submissionId: 1,
    });
  });

  test("declines keypad door output split across planner fields", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const prompt = "make a game where I decorate colorful doors and find a key";
    const capabilityClassification = supportedKeyDoorClassification(
      "Explorer opens one door in a castle room.",
    );
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: capabilityClassification,
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          plan: {
            promptId: "ai-split-keypad-door",
            sourcePrompt: prompt,
            ageBand: "11-13",
            supportLevel: "supported_now",
            safetyDisposition: "allowed",
            intentFrame: {
              ageBand: "11-13",
              primaryCategory: "story-adventure-rpg",
              secondaryFacets: ["puzzle-logic"],
              theme: "keypad castle puzzle",
              playerRole: "explorer",
              environment: "castle room",
              mechanics: ["Use a keypad", "Open the door"],
              objective: "Reach the exit.",
              requestedAssets: ["explorer", "keypad", "door"],
              socialOrPersistenceRequests: [],
              safetyNotes: [],
              constraints: [
                "Create one small single-player key-door story-puzzle scene.",
              ],
              contradictions: [],
            },
            templateId: "pixi-key-door-story-puzzle",
            capabilityIds: [
              "pixi-basic-interaction",
              "pixi-basic-movement",
              "pixi-bundled-asset-library",
              "pixi-key-door-story-puzzle",
              "pixi-top-down-adventure-shell",
            ],
            childFacingSummary: "I can make this as a small door puzzle.",
            deferredRequests: [],
            blockedReasons: [],
          },
          capabilityClassification,
          childFacingSummary: "I can make this as a small door puzzle.",
          proposal: {
            recommendedGameName: "Keypad Door Quest",
            customizations: {
              entityLabels: {
                player: "Explorer",
                goal: "Door",
                scene: "Castle Room",
              },
            },
          },
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
  });

  test("declines spell-triggered door output split across planner fields", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const prompt = "make a game where I decorate colorful doors and find a key";
    const capabilityClassification = supportedKeyDoorClassification(
      "Wizard opens one door in a castle room.",
    );
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: capabilityClassification,
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          plan: {
            promptId: "ai-split-spell-door",
            sourcePrompt: prompt,
            ageBand: "11-13",
            supportLevel: "supported_now",
            safetyDisposition: "allowed",
            intentFrame: {
              ageBand: "11-13",
              primaryCategory: "story-adventure-rpg",
              secondaryFacets: ["puzzle-logic"],
              theme: "spell castle puzzle",
              playerRole: "wizard",
              environment: "castle room",
              mechanics: ["A wizard casts a spell", "The door opens"],
              objective: "Reach the exit.",
              requestedAssets: ["wizard", "spell", "door"],
              socialOrPersistenceRequests: [],
              safetyNotes: [],
              constraints: [
                "Create one small single-player key-door story-puzzle scene.",
              ],
              contradictions: [],
            },
            templateId: "pixi-key-door-story-puzzle",
            capabilityIds: [
              "pixi-basic-interaction",
              "pixi-basic-movement",
              "pixi-bundled-asset-library",
              "pixi-key-door-story-puzzle",
              "pixi-top-down-adventure-shell",
            ],
            childFacingSummary: "I can make this as a small door puzzle.",
            deferredRequests: [],
            blockedReasons: [],
          },
          capabilityClassification,
          childFacingSummary: "I can make this as a small door puzzle.",
          proposal: {
            recommendedGameName: "Spell Door Quest",
            customizations: {
              entityLabels: {
                player: "Wizard",
                goal: "Door",
                scene: "Castle Room",
              },
            },
          },
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", prompt);

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
  });

  test("declines safety-sensitive text from a syntactically valid planner response", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce(starterPlannerAdminClient());
    const { fakeStarterPlannerClient } =
      await import("@/lib/starter-prompts/plannerAnthropic");
    const fakeResult = await fakeStarterPlannerClient({
      prompt: "a game where a robot dog rescues lost socks in a laundry castle",
      ageBand: "11-13",
      availableTemplateIds: ["pixi-top-down-adventure"],
    });
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to return a plan.");
    }
    stubAnthropicToolSequence(
      {
        toolName: STARTER_CLASSIFIER_TOOL_NAME,
        input: fakeResult.capabilityClassification,
      },
      {
        toolName: STARTER_PLANNER_TOOL_NAME,
        input: {
          plan: {
            ...fakeResult.plan,
            childFacingSummary:
              "I can make a game about asking friends for email clues.",
            intentFrame: {
              ...fakeResult.plan.intentFrame,
              objective:
                "Find phone clues from friends and collect an email badge.",
            },
          },
          capabilityClassification: fakeResult.capabilityClassification,
          childFacingSummary:
            "I can make a game about asking friends for email clues.",
          proposal: {
            ...fakeResult.proposal,
            recommendedGameName: "Friend Email Quest",
            customizations: {
              ...fakeResult.proposal.customizations,
              entityLabels: {
                ...fakeResult.proposal.customizations.entityLabels,
                questItem: "Phone Clue",
              },
            },
          },
        },
      },
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
  });

  test("returns neutral retry guidance when classifier routing is unavailable", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const rpc = vi.fn(async (name: string) => {
      if (name !== "log_ai_interaction_event") {
        throw new Error(`Unexpected rpc: ${name}`);
      }

      return { data: "event-1", error: null };
    });
    mocks.createAdminClient.mockReturnValueOnce(
      starterPlannerAdminClient({ rpc }),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message:
        "I had trouble interpreting this starter idea. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(rpc).toHaveBeenCalledWith(
      "log_ai_interaction_event",
      expect.objectContaining({
        p_prompt_text:
          "a game where a robot dog rescues lost socks in a laundry castle",
        p_model: "claude-sonnet-4-6",
        p_response_disposition: "unsupported",
        p_payload: expect.objectContaining({
          starter_planner: expect.objectContaining({
            status: "unavailable",
            routing_status: "attempted_unavailable",
            reason: "classifier_unavailable",
          }),
        }),
      }),
    );
    expect(infoSpy).toHaveBeenCalledWith("Starter AI routing status", {
      aiRoutingStatus: "attempted_unavailable",
    });
    expect(JSON.stringify(infoSpy.mock.calls)).not.toContain(
      "robot dog rescues lost socks",
    );
    infoSpy.mockRestore();
  });

  test.each([
    {
      name: "source prompt",
      mutatePayload: (payload: MutableStarterPlanTokenPayload) => {
        payload.starterPrompt = "a game where a robot dog finds naked socks";
        payload.plan.sourcePrompt = payload.starterPrompt;
      },
    },
    {
      name: "mechanics",
      mutatePayload: (payload: MutableStarterPlanTokenPayload) => {
        payload.plan.intentFrame.mechanics = [
          ...payload.plan.intentFrame.mechanics,
          "naked sock mechanic",
        ];
      },
    },
  ])(
    "rejects AI-origin plan tokens with unsafe $name before creating a project",
    async ({ mutatePayload }) => {
      vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
      vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
      mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
      mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
      const projectInsert = vi.fn(() => {
        throw new Error("Unsafe token should not create a project.");
      });
      mocks.createAdminClient.mockReturnValue(
        starterPlannerAdminClient({ projectInsert }),
      );

      const { createHmac, hkdfSync } = await import("node:crypto");
      const { createV1ProjectFromStarter } = await import("./actions");
      const classifyFormData = new FormData();
      classifyFormData.set("starterAction", "classify");
      classifyFormData.set(
        "starterPrompt",
        "a game where a robot dog rescues lost socks in a laundry castle",
      );

      const planState = await createV1ProjectFromStarter(
        initialState,
        classifyFormData,
      );
      if (planState.status !== "plan_ready" || !planState.plan) {
        throw new Error("Expected AI planner to return a plan token.");
      }

      const [encodedPayload] = planState.plan.token.split(".");
      if (!encodedPayload) {
        throw new Error("Expected encoded starter plan token payload.");
      }
      const payload = JSON.parse(
        Buffer.from(encodedPayload, "base64url").toString("utf8"),
      );
      mutatePayload(payload);
      const tamperedPayload = Buffer.from(
        JSON.stringify(payload),
        "utf8",
      ).toString("base64url");
      const tokenKey = Buffer.from(
        hkdfSync(
          "sha256",
          "test-starter-plan-token-secret",
          Buffer.alloc(0),
          "fms-starter-plan-token-v1",
          32,
        ),
      );
      const tamperedToken = `${tamperedPayload}.${createHmac("sha256", tokenKey)
        .update(tamperedPayload)
        .digest("base64url")}`;

      const confirmFormData = new FormData();
      confirmFormData.set("starterAction", "confirm");
      confirmFormData.set("starterPlanToken", tamperedToken);
      confirmFormData.set("gameName", "Sock Rescue");

      await expect(
        createV1ProjectFromStarter(planState, confirmFormData),
      ).resolves.toEqual({
        status: "error",
        message: "That starter plan expired. Try your idea again.",
        classification: null,
        plan: null,
        submissionId: 2,
      });
      expect(projectInsert).not.toHaveBeenCalled();
    },
  );

  test("rejects an AI-origin confirmation when ai_logging consent was revoked", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    let activeScopeCallCount = 0;
    mocks.activeScopesForChild.mockImplementation(async () => {
      activeScopeCallCount += 1;
      return activeScopeCallCount <= 4
        ? new Set(["ai_logging"])
        : new Set<string>();
    });
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    const admin = starterPlannerAdminClient();
    mocks.createAdminClient.mockReturnValue(admin);

    const { createV1ProjectFromStarter } = await import("./actions");
    const classifyFormData = new FormData();
    classifyFormData.set("starterAction", "classify");
    classifyFormData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    const planState = await createV1ProjectFromStarter(
      initialState,
      classifyFormData,
    );
    if (planState.status !== "plan_ready" || !planState.plan) {
      throw new Error("Expected AI planner to return a plan token.");
    }

    const confirmFormData = new FormData();
    confirmFormData.set("starterAction", "confirm");
    confirmFormData.set("starterPlanToken", planState.plan.token);
    confirmFormData.set("gameName", "Sock Rescue");

    await expect(
      createV1ProjectFromStarter(planState, confirmFormData),
    ).resolves.toEqual({
      status: "error",
      message: "AI planning consent changed. Try your idea again.",
      classification: null,
      plan: null,
      submissionId: 2,
    });
    expect(admin.rpc).not.toHaveBeenCalledWith(
      "create_starter_project_with_document",
      expect.anything(),
    );
  });
});
