import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeStarterPlannerClient,
  STARTER_CLASSIFIER_TOOL_NAME,
  STARTER_PLANNER_TOOL_NAME,
  STARTER_PLANNER_TOOL_SCHEMA,
  starterAnthropicCapabilityClassifierClient,
  starterAnthropicPlannerClient,
  validateStarterPlannerProposal,
} from "./plannerAnthropic";
import type { StarterCapabilityClassification } from "./starterCapabilityClassifier";
import { STARTER_TEMPLATE_CATALOG } from "./templateCatalog";

const laundryCastlePrompt =
  "a game where a robot dog rescues lost socks in a laundry castle";

const plannerInput = {
  prompt: laundryCastlePrompt,
  ageBand: "8-10" as const,
  availableTemplateIds: [
    "pixi-top-down-adventure",
    "pixi-key-door-story-puzzle",
  ],
};

const laundryClassification = {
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
  normalizedStarterGoal: "Robot dog rescues lost socks in a laundry castle.",
} satisfies StarterCapabilityClassification;

const livePlannerInput = {
  prompt: laundryCastlePrompt,
  ageBand: "8-10" as const,
  classification: laundryClassification,
};

type FakePlanResult = Extract<
  Awaited<ReturnType<typeof fakeStarterPlannerClient>>,
  { kind: "plan" }
>;

function plannerToolInputFromResult(result: FakePlanResult) {
  return {
    interpretation: {
      theme: result.plan.intentFrame.theme,
      playerRole: result.plan.intentFrame.playerRole,
      objective: result.plan.intentFrame.objective,
      requestedAssets: result.plan.intentFrame.requestedAssets,
    },
    childFacingSummary: result.childFacingSummary,
    proposal: result.proposal,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("fakeStarterPlannerClient", () => {
  it("maps fake laundry castle prompts to a bounded starter proposal", async () => {
    const result = await fakeStarterPlannerClient(plannerInput);

    expect(result).toEqual({
      kind: "plan",
      childFacingSummary:
        "I can make this as a small top-down rescue adventure in a laundry castle.",
      plan: expect.objectContaining({
        sourcePrompt: laundryCastlePrompt,
        ageBand: "8-10",
        supportLevel: "supported_now",
        safetyDisposition: "allowed",
        templateId: "pixi-top-down-adventure",
        intentFrame: expect.objectContaining({
          playerRole: "robot dog",
          environment: "small forest scene",
          objective: "Rescue the lost socks.",
        }),
      }),
      capabilityClassification: expect.objectContaining({
        supportLevel: "supported_now",
        starterFamily: "top-down-adventure",
        recommendedTemplateId: "pixi-top-down-adventure",
      }),
      proposal: {
        recommendedGameName: "Laundry Castle Rescue",
        customizations: {
          paletteThemeId: "laundry-castle",
          entityLabels: {
            player: "Robot Dog",
            helper: "Laundry Helper",
            questItem: "Lost Socks",
            scene: "Laundry Castle",
          },
        },
      },
    });
  });

  it("declines fake prompts that do not map to a bounded template", async () => {
    await expect(
      fakeStarterPlannerClient({
        ...plannerInput,
        prompt: "make an online 3d racing shop with coins",
      }),
    ).resolves.toEqual({
      kind: "decline",
      reason: "unsupported_fake_prompt",
    });
  });
});

describe("STARTER_PLANNER_TOOL_SCHEMA", () => {
  it("uses a closed schema for bounded interpretation and proposal fields", () => {
    expect(STARTER_PLANNER_TOOL_SCHEMA.additionalProperties).toBe(false);
    expect(
      STARTER_PLANNER_TOOL_SCHEMA.properties.interpretation
        .additionalProperties,
    ).toBe(false);
    expect(
      STARTER_PLANNER_TOOL_SCHEMA.properties.proposal.additionalProperties,
    ).toBe(false);
    expect(STARTER_PLANNER_TOOL_SCHEMA.required).toEqual([
      "interpretation",
      "childFacingSummary",
      "proposal",
    ]);
    expect(STARTER_PLANNER_TOOL_SCHEMA.required).not.toContain("plan");
    expect(STARTER_PLANNER_TOOL_SCHEMA.required).not.toContain(
      "capabilityClassification",
    );
  });
});

describe("starterAnthropicCapabilityClassifierClient", () => {
  it.each([
    { label: "empty content", content: [] },
    {
      label: "a whitespace-only text block",
      content: [{ type: "text", text: "   " }],
    },
    {
      label: "a wrong-name tool call",
      content: [
        {
          type: "tool_use",
          name: "wrong_classifier_tool",
          input: {},
        },
      ],
    },
  ])("returns bounded response-shape diagnostics for $label", async ({ content }) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ content }), { status: 200 }),
      ),
    );

    await expect(
      starterAnthropicCapabilityClassifierClient({
        prompt: "Make a small game where a rocket collects stars.",
        ageBand: "8-10",
        availableTemplateIds: ["pixi-catch-avoid-arcade"],
      }),
    ).resolves.toEqual({
      kind: "decline",
      reason: "invalid_classifier_output",
      diagnostic: {
        stage: "response_shape",
        codes: ["invalid_response_shape"],
        paths: ["classification"],
      },
    });
  });

  it("returns bounded response-shape diagnostics for duplicate classifier tool calls", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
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
      ),
    );

    await expect(
      starterAnthropicCapabilityClassifierClient({
        prompt: "Make a small game where a rocket collects stars.",
        ageBand: "8-10",
        availableTemplateIds: ["pixi-catch-avoid-arcade"],
      }),
    ).resolves.toEqual({
      kind: "decline",
      reason: "invalid_classifier_output",
      diagnostic: {
        stage: "response_shape",
        codes: ["invalid_response_shape"],
        paths: ["classification"],
      },
    });
  });

  it("sends only bounded validation identifiers as classifier repair guidance", async () => {
    const rawDiagnosticValue = "raw child text must not be returned";
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        const userContent = JSON.parse(request.messages[0].content);

        expect(userContent.repair_guidance).toEqual({
          stage: "classification_contract",
          codes: ["$unknown"],
          paths: ["requiredCapabilities.$unknown"],
        });
        expect(JSON.stringify(userContent.repair_guidance)).not.toContain(
          rawDiagnosticValue,
        );

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_CLASSIFIER_TOOL_NAME,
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
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await starterAnthropicCapabilityClassifierClient({
      prompt:
        "Make a game where you drive a submarine and try to collect sea gems while avoiding sharks.",
      ageBand: "8-10",
      availableTemplateIds: ["pixi-dodge-collect-arcade"],
      repairGuidance: {
        stage: "classification_contract",
        codes: [rawDiagnosticValue],
        paths: [`requiredCapabilities.${rawDiagnosticValue}`],
      },
    });
  });

  it("sends family-specific abstract capabilities in classifier context", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        const userContent = JSON.parse(request.messages[0].content);

        expect(userContent.available_starter_families).toEqual([
          expect.objectContaining({
            starter_family: "dodge-collect-arcade",
            template_id: "pixi-dodge-collect-arcade",
            primary_category: "arcade-action",
            name: "Pixi Dodge/Collect Arcade",
            summary:
              "Make a small arcade game where the player dodges moving hazards, collects optional rewards, and survives to a clear goal.",
            constraints: [
              "Uses the current Pixi V1 top-down engine.",
              "Keeps the first draft to one single-player dodge/collect scene.",
              "Uses deterministic falling hazards and optional collectibles.",
              "Completes the first draft with a bounded survival timer.",
            ],
            supported_capabilities: [
              "avoidance",
              "bounded-single-scene",
              "collection",
              "collectible-pickups",
              "falling-objects",
              "top-down-movement",
            ],
          }),
          expect.objectContaining({
            starter_family: "maze-dot-collector",
            template_id: "pixi-maze-dot-collector",
            primary_category: "arcade-action",
            name: "Pixi Maze Dot Collector",
            summary:
              "Make a small maze arcade game where the player collects dots or themed pickups while avoiding simple patrol hazards.",
            constraints: [
              "Uses the current Pixi V1 top-down engine with terrain walkability.",
              "Keeps the first draft to one small original maze, three dot pickups, and one simple patrol hazard.",
              "Does not copy protected maze layouts or full chase behavior.",
              "Does not add power states, complex enemy AI, leaderboards, or multiplayer.",
            ],
            supported_capabilities: [
              "avoidance",
              "bounded-single-scene",
              "collection",
              "maze-dot-collection",
              "patrol-hazards",
              "top-down-movement",
            ],
          }),
        ]);

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_CLASSIFIER_TOOL_NAME,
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
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await starterAnthropicCapabilityClassifierClient({
      prompt:
        "Make a game where you drive a submarine and try to collect sea gems while avoiding sharks.",
      ageBand: "8-10",
      availableTemplateIds: [
        "pixi-dodge-collect-arcade",
        "pixi-maze-dot-collector",
      ],
    });
  });

  it("forces the structured classifier tool and returns validated classification data", async () => {
    const prompt =
      "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.";
    const classification = {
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
    };
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        const userContent = JSON.parse(request.messages[0].content);

        expect(request.tool_choice).toEqual({
          type: "tool",
          name: STARTER_CLASSIFIER_TOOL_NAME,
        });
        expect(request.temperature).toBe(0);
        expect(request.tools).toEqual([
          expect.objectContaining({
            name: STARTER_CLASSIFIER_TOOL_NAME,
            input_schema: expect.objectContaining({
              additionalProperties: false,
              required: [
                "supportLevel",
                "starterFamily",
                "requiredCapabilities",
                "unsupportedCapabilities",
                "recommendedTemplateId",
                "normalizedStarterGoal",
              ],
            }),
          }),
        ]);
        expect(userContent).toEqual(
          expect.objectContaining({
            prompt,
            age_band: "8-10",
            available_template_ids: [
              "pixi-catch-avoid-arcade",
              "pixi-top-down-adventure",
            ],
          }),
        );

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_CLASSIFIER_TOOL_NAME,
                input: classification,
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicCapabilityClassifierClient({
        prompt,
        ageBand: "8-10",
        availableTemplateIds: [
          "pixi-catch-avoid-arcade",
          "pixi-top-down-adventure",
        ],
      }),
    ).resolves.toEqual({
      kind: "classification",
      classification,
    });
  });
});

describe("validateStarterPlannerProposal", () => {
  it("rejects unbounded proposal fields", () => {
    expect(
      validateStarterPlannerProposal({
        recommendedGameName: "Laundry Castle Rescue",
        customizations: {
          paletteThemeId: "lava",
          entityLabels: {
            player: "Robot Dog",
            arbitrarySlot: "Sneaky",
          },
        },
        code: "alert(1)",
      }),
    ).toEqual({
      ok: false,
      issues: expect.arrayContaining([
        expect.objectContaining({ path: "code" }),
        expect.objectContaining({ path: "customizations.paletteThemeId" }),
        expect.objectContaining({
          path: "customizations.entityLabels.arbitrarySlot",
        }),
      ]),
    });
  });
});

describe("starterAnthropicPlannerClient", () => {
  it("instructs submarine planning to avoid strict output-only movement promises", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));

        expect(request.system).toContain(
          "Do not repeat unsupported movement promises from the raw prompt",
        );
        expect(request.system).toContain("drive, race, fly, swim, jump, hop, or drift");
        expect(request.system).toContain(
          'For pixi-dodge-collect-arcade, set childFacingSummary exactly to "I can make a small collection-and-avoidance arcade game."',
        );
        expect(request.tools[0].input_schema).toEqual(
          expect.objectContaining({
            properties: expect.objectContaining({
              interpretation: expect.objectContaining({
                properties: {
                  theme: { enum: ["collection-and-avoidance arcade"] },
                  playerRole: { enum: ["player"] },
                  objective: {
                    enum: ["Collect treasures while avoiding hazards."],
                  },
                  requestedAssets: { enum: [["treasures", "hazards"]] },
                },
              }),
              childFacingSummary: {
                enum: [
                  "I can make a small collection-and-avoidance arcade game.",
                ],
              },
            }),
          }),
        );

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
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
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient({
        prompt:
          "Make a game where you drive a submarine and try to collect sea gems while avoiding sharks.",
        ageBand: "8-10",
        classification: {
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
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        kind: "plan",
        childFacingSummary:
          "I can make a small collection-and-avoidance arcade game.",
        plan: expect.objectContaining({
          childFacingSummary:
            "I can make a small collection-and-avoidance arcade game.",
          intentFrame: expect.objectContaining({
            theme: "collection-and-avoidance arcade",
            playerRole: "player",
            objective: "Collect treasures while avoiding hazards.",
            requestedAssets: ["treasures", "hazards"],
          }),
        }),
      }),
    );
  });

  it("uses the fake planner when FMS_FAKE_STARTER_PLANNER is set", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");

    const result = await starterAnthropicPlannerClient(livePlannerInput);

    expect(result).toEqual(
      expect.objectContaining({
        kind: "plan",
        proposal: expect.objectContaining({
          recommendedGameName: "Laundry Castle Rescue",
        }),
      }),
    );
  });

  it("sends the selected template and prior classification to the live planner", async () => {
    const catchAvoidPlannerInput = {
      prompt:
        "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.",
      ageBand: "8-10" as const,
      classification: {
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
      } satisfies StarterCapabilityClassification,
    };
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        const userContent = JSON.parse(request.messages[0].content);

        expect(userContent).toEqual(
          expect.objectContaining({
            prompt: catchAvoidPlannerInput.prompt,
            capability_classification: catchAvoidPlannerInput.classification,
            selected_template: expect.objectContaining({
              id: "pixi-catch-avoid-arcade",
              name: "Pixi Catch/Avoid Arcade",
              category_ids: expect.arrayContaining(["arcade-action"]),
              capability_ids: expect.arrayContaining([
                "arcade-catch-avoid-loop",
              ]),
              summary: expect.stringContaining("catches good falling objects"),
              constraints: expect.arrayContaining([
                expect.stringContaining("catch/avoid scene"),
              ]),
            }),
          }),
        );
        expect(userContent).not.toHaveProperty("available_templates");
        expect(userContent).not.toHaveProperty("repair_guidance");

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: "I cannot fit that into the available starter templates.",
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(catchAvoidPlannerInput),
    ).resolves.toEqual({
      kind: "decline",
      reason: "planner_declined",
    });
  });

  it("sends only bounded validation identifiers as planner repair guidance", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    const rawDiagnosticValue = "raw child text must not be returned";
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        const userContent = JSON.parse(request.messages[0].content);

        expect(userContent.repair_guidance).toEqual({
          stage: "interpretation_contract",
          codes: ["$unknown"],
          paths: ["interpretation.$unknown"],
        });
        expect(JSON.stringify(userContent.repair_guidance)).not.toContain(
          rawDiagnosticValue,
        );

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: plannerToolInputFromResult(fakeResult),
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient({
        ...livePlannerInput,
        repairGuidance: {
          stage: "interpretation_contract",
          codes: [rawDiagnosticValue],
          paths: [`interpretation.${rawDiagnosticValue}`],
        },
      }),
    ).resolves.toEqual(fakeResult);
  });

  it("returns validated plan and proposal data from one tool call", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        expect(request.tool_choice).toEqual({
          type: "tool",
          name: STARTER_PLANNER_TOOL_NAME,
        });

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: plannerToolInputFromResult(fakeResult),
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    const result = await starterAnthropicPlannerClient(livePlannerInput);

    expect(result).toEqual(fakeResult);
    if (result.kind !== "plan") {
      throw new Error("Expected live planner adapter to assemble a plan.");
    }
    const template = STARTER_TEMPLATE_CATALOG.find(
      (candidate) => candidate.id === "pixi-top-down-adventure",
    );
    expect(result.plan.templateId).toBe("pixi-top-down-adventure");
    expect(result.plan.intentFrame.primaryCategory).toBe("story-adventure-rpg");
    expect(result.plan.intentFrame.secondaryFacets).toEqual([
      "platformer-obstacle",
      "puzzle-logic",
    ]);
    expect(result.plan.capabilityIds).toEqual(template?.capabilityIds);
    expect(result.plan.intentFrame.constraints).toEqual(template?.constraints);
    expect(result.plan.intentFrame).toEqual(
      expect.objectContaining({
        playerRole: "robot dog",
        requestedAssets: expect.arrayContaining(["lost socks"]),
      }),
    );
  });

  it("accepts bounded interpretation fields without a model-authored plan or repeated classification", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        expect(request.temperature).toBe(0);
        expect(request.tools[0].input_schema.required).not.toContain("plan");
        expect(request.tools[0].input_schema.required).not.toContain(
          "capabilityClassification",
        );

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {
                  interpretation: {
                    theme: fakeResult.plan.intentFrame.theme,
                    playerRole: fakeResult.plan.intentFrame.playerRole,
                    objective: fakeResult.plan.intentFrame.objective,
                    requestedAssets:
                      fakeResult.plan.intentFrame.requestedAssets,
                  },
                  childFacingSummary: fakeResult.childFacingSummary,
                  proposal: fakeResult.proposal,
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual(fakeResult);
  });

  it("uses the selected template environment without asking the planner to author it", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        const interpretationSchema =
          request.tools[0].input_schema.properties.interpretation;

        expect(interpretationSchema.required).not.toContain("environment");
        expect(interpretationSchema.properties).not.toHaveProperty(
          "environment",
        );

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {
                  interpretation: {
                    theme: fakeResult.plan.intentFrame.theme,
                    playerRole: fakeResult.plan.intentFrame.playerRole,
                    objective: fakeResult.plan.intentFrame.objective,
                    requestedAssets:
                      fakeResult.plan.intentFrame.requestedAssets,
                  },
                  childFacingSummary: fakeResult.childFacingSummary,
                  proposal: fakeResult.proposal,
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    const result = await starterAnthropicPlannerClient(livePlannerInput);

    expect(result).toEqual(
      expect.objectContaining({
        kind: "plan",
        plan: expect.objectContaining({
          intentFrame: expect.objectContaining({
            environment: "small forest scene",
          }),
        }),
      }),
    );
  });

  it("declines responses that omit the forced planner tool payload", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const request = JSON.parse(String((init as RequestInit).body));
        expect(request.tool_choice).toEqual({
          type: "tool",
          name: STARTER_PLANNER_TOOL_NAME,
        });

        return new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: "I cannot fit that into the available starter templates.",
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual({
      kind: "decline",
      reason: "planner_declined",
    });
  });

  it("declines malformed tool payloads instead of surfacing raw model errors", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {
                  ...plannerToolInputFromResult(fakeResult),
                  proposal: {
                    ...fakeResult.proposal,
                    recommendedGameName: "x".repeat(61),
                  },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "proposal_contract",
        codes: ["invalid_proposal"],
        paths: ["recommendedGameName"],
      },
    });
  });

  it("reports maximum-token truncation before validating a partial tool payload", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            stop_reason: "max_tokens",
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {},
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "max_tokens",
        codes: ["max_tokens"],
        paths: [],
      },
    });
  });

  it("does not expose model-supplied property names in diagnostics", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    const modelSuppliedProperty = "raw child text must not be logged";
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {
                  ...plannerToolInputFromResult(fakeResult),
                  interpretation: {
                    ...plannerToolInputFromResult(fakeResult).interpretation,
                    [modelSuppliedProperty]: true,
                  },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    const result = await starterAnthropicPlannerClient(livePlannerInput);

    expect(result).toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "interpretation_contract",
        codes: ["invalid_interpretation"],
        paths: ["interpretation.$unknown"],
      },
    });
    expect(JSON.stringify(result)).not.toContain(modelSuppliedProperty);
  });

  it("preserves bounded interpretation paths in diagnostics", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {
                  ...plannerToolInputFromResult(fakeResult),
                  interpretation: {
                    ...plannerToolInputFromResult(fakeResult).interpretation,
                    requestedAssets: [
                      ...fakeResult.plan.intentFrame.requestedAssets,
                      42,
                    ],
                  },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "interpretation_contract",
        codes: ["invalid_interpretation"],
        paths: ["interpretation.requestedAssets.$index"],
      },
    });
  });

  it("declines planner payloads without bounded interpretation", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {
                  childFacingSummary: fakeResult.childFacingSummary,
                  proposal: fakeResult.proposal,
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "interpretation_contract",
        codes: ["invalid_interpretation"],
        paths: ["interpretation"],
      },
    });
  });

  it("declines oversized interpretation fields", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {
                  ...plannerToolInputFromResult(fakeResult),
                  interpretation: {
                    ...plannerToolInputFromResult(fakeResult).interpretation,
                    objective: "x".repeat(141),
                  },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "interpretation_contract",
        codes: ["invalid_interpretation"],
        paths: ["interpretation.objective"],
      },
    });
  });

  it("normalizes whitespace in bounded interpretation fields", async () => {
    const fakeResult = await fakeStarterPlannerClient(plannerInput);
    if (fakeResult.kind !== "plan") {
      throw new Error("Expected fake planner to produce a plan.");
    }
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: STARTER_PLANNER_TOOL_NAME,
                input: {
                  ...plannerToolInputFromResult(fakeResult),
                  interpretation: {
                    ...plannerToolInputFromResult(fakeResult).interpretation,
                    theme: `  ${fakeResult.plan.intentFrame.theme}  `,
                  },
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual(fakeResult);
  });

  it("declines invalid JSON responses instead of throwing parser errors", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("not json", { status: 200 })),
    );

    await expect(
      starterAnthropicPlannerClient(livePlannerInput),
    ).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "response_json",
        codes: ["invalid_json"],
        paths: [],
      },
    });
  });
});
