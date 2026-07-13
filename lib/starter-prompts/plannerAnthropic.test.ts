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
          environment: "laundry castle",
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
  it("uses a closed schema that enumerates available starter templates", () => {
    const availableTemplateIds = STARTER_TEMPLATE_CATALOG.filter(
      (template) => template.availability === "available",
    ).map((template) => template.id);

    expect(STARTER_PLANNER_TOOL_SCHEMA.additionalProperties).toBe(false);
    expect(
      STARTER_PLANNER_TOOL_SCHEMA.properties.plan.additionalProperties,
    ).toBe(false);
    expect(
      STARTER_PLANNER_TOOL_SCHEMA.properties.proposal.additionalProperties,
    ).toBe(false);
    expect(STARTER_PLANNER_TOOL_SCHEMA.required).toEqual(
      expect.arrayContaining(["capabilityClassification"]),
    );
    expect(
      STARTER_PLANNER_TOOL_SCHEMA.properties.capabilityClassification
        .additionalProperties,
    ).toBe(false);
    expect(
      STARTER_PLANNER_TOOL_SCHEMA.properties.capabilityClassification.properties
        .requiredCapabilities.items.enum,
    ).toEqual(expect.arrayContaining(["collection", "avoidance"]));
    expect(
      STARTER_PLANNER_TOOL_SCHEMA.properties.plan.properties.templateId.enum,
    ).toEqual(expect.arrayContaining(availableTemplateIds));
  });
});

describe("starterAnthropicCapabilityClassifierClient", () => {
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
  it("uses the fake planner when FMS_FAKE_STARTER_PLANNER is set", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");

    const result = await starterAnthropicPlannerClient(plannerInput);

    expect(result).toEqual(
      expect.objectContaining({
        kind: "plan",
        proposal: expect.objectContaining({
          recommendedGameName: "Laundry Castle Rescue",
        }),
      }),
    );
  });

  it("sends available template context to the live planner", async () => {
    const catchAvoidPlannerInput = {
      prompt:
        "Create a game where I'm a rocket ship catching stars in space. I also need to dodge asteroids.",
      ageBand: "8-10" as const,
      availableTemplateIds: [
        "pixi-catch-avoid-arcade",
        "pixi-top-down-adventure",
      ],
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
            available_template_ids: catchAvoidPlannerInput.availableTemplateIds,
            available_templates: expect.arrayContaining([
              expect.objectContaining({
                id: "pixi-catch-avoid-arcade",
                name: "Pixi Catch/Avoid Arcade",
                category_ids: expect.arrayContaining(["arcade-action"]),
                capability_ids: expect.arrayContaining([
                  "arcade-catch-avoid-loop",
                ]),
                summary: expect.stringContaining(
                  "catches good falling objects",
                ),
                constraints: expect.arrayContaining([
                  expect.stringContaining("catch/avoid scene"),
                ]),
              }),
            ]),
          }),
        );
        expect(userContent.available_templates).not.toEqual(
          expect.arrayContaining([
            expect.objectContaining({ id: "planned-arcade-loop" }),
          ]),
        );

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
                input: {
                  plan: fakeResult.plan,
                  capabilityClassification: fakeResult.capabilityClassification,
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

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual(
      fakeResult,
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

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual({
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
                  plan: fakeResult.plan,
                  capabilityClassification: fakeResult.capabilityClassification,
                  childFacingSummary: fakeResult.childFacingSummary,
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

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual({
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

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual({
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
                  plan: {
                    ...fakeResult.plan,
                    [modelSuppliedProperty]: true,
                  },
                  capabilityClassification: fakeResult.capabilityClassification,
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

    const result = await starterAnthropicPlannerClient(plannerInput);

    expect(result).toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "plan_contract",
        codes: ["arbitrary-code-operation"],
        paths: ["$unknown"],
      },
    });
    expect(JSON.stringify(result)).not.toContain(modelSuppliedProperty);
  });

  it("preserves bounded intent-frame paths in diagnostics", async () => {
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
                  plan: {
                    ...fakeResult.plan,
                    intentFrame: {
                      ...fakeResult.plan.intentFrame,
                      requestedAssets: [
                        ...fakeResult.plan.intentFrame.requestedAssets,
                        42,
                      ],
                    },
                  },
                  capabilityClassification: fakeResult.capabilityClassification,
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

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "plan_contract",
        codes: ["invalid-plan-shape"],
        paths: ["intentFrame.requestedAssets.$index"],
      },
    });
  });

  it("declines planner payloads without structured capability classification", async () => {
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
                  plan: fakeResult.plan,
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

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "classification_contract",
        codes: ["missing_field"],
        paths: ["classification"],
      },
    });
  });

  it("declines oversized plan fields even when the starter plan contract accepts the shape", async () => {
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
                  plan: {
                    ...fakeResult.plan,
                    childFacingSummary: "x".repeat(281),
                  },
                  capabilityClassification: fakeResult.capabilityClassification,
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

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "bounds",
        codes: ["out_of_bounds"],
        paths: ["plan.childFacingSummary"],
      },
    });
  });

  it("declines whitespace-padded plan fields that exceed raw bounds", async () => {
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
                  plan: {
                    ...fakeResult.plan,
                    childFacingSummary: `${fakeResult.plan.childFacingSummary}${" ".repeat(281)}`,
                  },
                  capabilityClassification: fakeResult.capabilityClassification,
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

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual({
      kind: "decline",
      reason: "invalid_planner_output",
      diagnostic: {
        stage: "bounds",
        codes: ["out_of_bounds"],
        paths: ["plan.childFacingSummary"],
      },
    });
  });

  it("declines invalid JSON responses instead of throwing parser errors", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("not json", { status: 200 })),
    );

    await expect(starterAnthropicPlannerClient(plannerInput)).resolves.toEqual({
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
