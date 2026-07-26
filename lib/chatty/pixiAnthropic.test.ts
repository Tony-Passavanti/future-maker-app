import Ajv from "ajv";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import { convertDomainOperationsToDocumentOperations } from "@/lib/game-engine/domainOperations";
import { applyGameDocumentOperations } from "@/lib/game-engine/operations";
import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import {
  fakePixiChattyModelClient,
  PIXI_CHATTY_OPERATION_TOOL_SCHEMA,
  pixiAnthropicChattyModelClient,
} from "./pixiAnthropic";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("fakePixiChattyModelClient", () => {
  it("maps a jump-height request to a Pixi domain operation", async () => {
    const result = await fakePixiChattyModelClient({
      prompt: "Make the character jump higher.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I made the character jump higher.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "make-player-jump-higher" }],
      },
    });
  });

  it.each([
    ["Make the character move faster.", "make-player-move-faster"],
    [
      "Add a treasure chest to the game that has a gem inside.",
      "add-treasure-chest-containing-gem",
    ],
    [
      "Add a new level that looks like a night time forest.",
      "add-night-forest-scene",
    ],
  ])("maps %s to a bounded Pixi domain operation", async (prompt, type) => {
    const result = await fakePixiChattyModelClient({
      prompt,
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual(
      expect.objectContaining({
        kind: "operations",
        envelope: {
          schemaVersion: 1,
          operations: [expect.objectContaining({ type })],
        },
      }),
    );
  });

  it("maps an arcade lives request to a bounded Pixi domain operation", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Change lives to 5.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I changed the arcade lives to 5.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "set-arcade-lives", lives: 5 }],
      },
    });
  });

  it("declines arcade lives requests when the document has no arcade loop", async () => {
    const result = await fakePixiChattyModelClient({
      prompt: "Change lives to 5.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("maps an arcade timer request to a bounded Pixi domain operation", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Set the timer to 45 seconds.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I changed the arcade timer to 45 seconds.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "set-arcade-timer", durationSeconds: 45 }],
      },
    });
  });

  it("maps arcade difficulty and spawn rate requests to bounded Pixi domain operations", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the arcade harder.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I changed the arcade difficulty to hard.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "set-arcade-difficulty", preset: "hard" }],
      },
    });

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make rocks spawn faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I changed the arcade spawn rate to 1.25.",
      envelope: {
        schemaVersion: 1,
        operations: [
          { type: "set-arcade-spawn-rate", spawnRateMultiplier: 1.25 },
        ],
      },
    });
  });

  it("maps global and named hazard speed requests without changing player speed", async () => {
    for (const prompt of [
      "Make the hazards faster.",
      "Make the hazards go faster.",
      "Speed up the hazards.",
      "Make the rocks faster.",
    ]) {
      await expect(
        fakePixiChattyModelClient({
          prompt,
          document: createDefaultGameDocument(),
        }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    }
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the player faster so it can avoid hazards.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I made the character move faster.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "make-player-move-faster" }],
      },
    });
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make it faster.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I made the character move faster.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "make-player-move-faster" }],
      },
    });
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    for (const prompt of [
      "Make the rocks speedier.",
      "Make the hazards speedy.",
      "Make the rocks and player speedier.",
      "Rocks should be speedier.",
    ]) {
      await expect(
        fakePixiChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    }

    for (const prompt of [
      "Make the player faster so they can dodge the rocks.",
      "Make the player go faster so they can dodge the rocks.",
      "Make the player run faster so they can dodge the rocks.",
      "Speed up the player so they can dodge the rocks.",
      "Increase the player speed so they can dodge the rocks.",
      "Increase the speed of the player so they can dodge the rocks.",
      "Set the player's speed to 1.2 so they can dodge the rocks.",
      "Set the speed of the player to 1.2 so they can dodge the rocks.",
      "Make it faster.",
    ]) {
      await expect(
        fakePixiChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual({
        kind: "operations",
        reply: "I made the character move faster.",
        envelope: {
          schemaVersion: 1,
          operations: [{ type: "make-player-move-faster" }],
        },
      });
    }
    for (const prompt of [
      "Make the player faster and the rocks faster.",
      "Make the player faster and the rocks much faster.",
      "Make the player faster and set the rocks speed to 1.2.",
    ]) {
      await expect(
        fakePixiChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    }
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the rocks faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I made falling-rock-type hazards faster.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "change-arcade-hazard-type-speed",
            hazardTypeId: "falling-rock-type",
            direction: "increase",
          },
        ],
      },
    });
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the rocks faster than the player's speed.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Speed up the rocks so they fall faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Speed up the rocks a little.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Speed up the rocks, please.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Increase the rocks speed.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Increase the speed of the rocks.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Set the rocks speed to 0.8.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "set-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              speedMultiplier: 0.8,
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Set the rocks speed = 1.2.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "set-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              speedMultiplier: 1.2,
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Set the speed of the rocks to 1.2.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "set-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              speedMultiplier: 1.2,
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make all hazards slower.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-global-speed",
              direction: "decrease",
            },
          ],
        },
      }),
    );
    for (const [prompt, direction] of [
      ["Speed up the hazards.", "increase"],
      ["Slow down the hazards.", "decrease"],
    ] as const) {
      await expect(
        fakePixiChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual(
        expect.objectContaining({
          envelope: {
            schemaVersion: 1,
            operations: [
              {
                type: "change-arcade-hazard-global-speed",
                direction,
              },
            ],
          },
        }),
      );
    }
    await expect(
      fakePixiChattyModelClient({
        prompt: "Set all hazard speed to 1.4.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "set-arcade-hazard-global-speed",
              speedMultiplier: 1.4,
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Set the speed of all hazards to 1.4.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "set-arcade-hazard-global-speed",
              speedMultiplier: 1.4,
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make all the hazards faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-global-speed",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make all the rocks faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the character move faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [{ type: "make-player-move-faster" }],
        },
      }),
    );
    for (const invalidMultiplier of ["0.4", "1.25", "1.95", "2.5"]) {
      await expect(
        fakePixiChattyModelClient({
          prompt: `Set the rocks speed to ${invalidMultiplier}.`,
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    }
    for (const prompt of [
      "Make the snowballs faster.",
      "Make the snow clumps faster.",
      "Speed up the snowballs.",
      "Set the snowballs speed to 1.2.",
      "Make the rocks and snowballs faster.",
      "Speed up the rocks and snowballs.",
      "Speed up the rocks plus snowballs.",
      "Speed up the rocks, snowballs.",
      "Make the rocks & snowballs faster.",
      "Make the rocks or snowballs faster.",
      "Make the rocks along with snowballs faster.",
      "Make all hazards and snowballs faster.",
      "Speed up all hazards plus snowballs.",
      "Increase the snowballs speed.",
      "Increase the rocks speed and snowballs.",
      "Increase the speed of snowballs.",
      "Increase the speed of hazards and snowballs.",
      "Increase speed so I can dodge the rocks.",
      "Increase speed so I can dodge the hazards.",
    ]) {
      await expect(
        fakePixiChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    }
    await expect(
      fakePixiChattyModelClient({
        prompt: "Set the rocks speed to -1.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
    const numberedTypeDocument = structuredClone(outcome.document);
    const arcadeSystem = numberedTypeDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    arcadeSystem.hazards.types[0].label = "Rock 2";
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make Rock 2 faster.",
        document: numberedTypeDocument,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "falling-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    const overlappingTypeDocument = structuredClone(outcome.document);
    const overlappingArcade = overlappingTypeDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (overlappingArcade?.id !== "arcade-loop" || !overlappingArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    overlappingArcade.hazards.types[0].label = "Rock";
    overlappingArcade.hazards.types.push({
      ...structuredClone(overlappingArcade.hazards.types[0]),
      id: "red-rock-type",
      label: "Red Rock",
    });
    overlappingArcade.hazards.pool[1].hazardTypeId = "red-rock-type";
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make red rock faster.",
        document: overlappingTypeDocument,
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: "red-rock-type",
              direction: "increase",
            },
          ],
        },
      }),
    );
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make red rock and rock faster.",
        document: overlappingTypeDocument,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
    const multipleNamedTypeDocument = structuredClone(outcome.document);
    const multipleNamedArcade = multipleNamedTypeDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (
      multipleNamedArcade?.id !== "arcade-loop" ||
      !multipleNamedArcade.hazards
    ) {
      throw new Error("Expected configured arcade hazards.");
    }
    multipleNamedArcade.hazards.types[0].label = "Rocks";
    multipleNamedArcade.hazards.types.push({
      ...structuredClone(multipleNamedArcade.hazards.types[0]),
      id: "falling-branch-type",
      label: "Falling Branches",
    });
    multipleNamedArcade.hazards.pool[1].hazardTypeId = "falling-branch-type";
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make rocks and falling branches faster.",
        document: multipleNamedTypeDocument,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make rocks, falling branches faster.",
        document: multipleNamedTypeDocument,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("advertises global and named hazard speed edits to Anthropic", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        void input;
        void init;
        return new Response(
          JSON.stringify({
            content: [{ type: "text", text: "I can't do that quite yet." }],
          }),
          { status: 200 },
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    await pixiAnthropicChattyModelClient({
      prompt: "Make the rocks faster.",
      document: createDefaultGameDocument(),
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init?.body as string) as { system: string };
    expect(body.system).toContain("global hazard speed");
    expect(body.system).toContain("named hazard type");
    expect(body.system).toContain("hazardTypeId");
  });

  it("maps an arcade checkpoint request to a bounded Pixi domain operation", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Add a checkpoint.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I added an arcade checkpoint.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "add-arcade-checkpoint" }],
      },
    });
  });

  it("maps arcade object label requests to bounded Pixi domain operations", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Make the stars be cupcakes.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I renamed the catch objects to Cupcakes.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "Cupcakes",
          },
        ],
      },
    });
  });

  it("maps score-adjacent visual label requests to arcade object labels", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Make the stars be many points of light.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I renamed the catch objects to Many Points Of Light.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "Many Points Of Light",
          },
        ],
      },
    });

    const scoresResult = await fakePixiChattyModelClient({
      prompt: "Make the stars be musical scores for piano.",
      document: outcome.document,
    });

    expect(scoresResult).toEqual({
      kind: "operations",
      reply: "I renamed the catch objects to Musical Scores For Piano.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "Musical Scores For Piano",
          },
        ],
      },
    });
  });

  it("declines arcade object score requests instead of renaming labels", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make stars be worth ten points each.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make stars be worth 10 points each.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make stars be worth lots of points.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make stars be 10 points in the game.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make stars be 10 points when caught.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make stars be 10 points on hit.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });

    for (const prompt of [
      "Make stars be worth the most points.",
      "Make stars be worth five points per catch.",
      "Make stars be worth maximum points.",
      "Make stars be worth bonus points.",
      "Make stars be worth twice as many points.",
    ]) {
      await expect(
        fakePixiChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    }
  });

  it("declines arcade object gameplay-only labels", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    for (const prompt of [
      "Make rocks be safer to avoid.",
      "Make rocks be one hit.",
      "Make stars be more common.",
    ]) {
      await expect(
        fakePixiChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    }
  });

  it("maps a key-door quest request to a bounded Pixi domain operation", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dragon Fire",
      prompt: "make a story game about a dragon who lost its fire",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected supported starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Add a key and locked door quest.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I added a key-door quest.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "add-key-door-quest" }],
      },
    });
  });

  it("maps a catalog decoration request to a bounded Pixi domain operation", async () => {
    const result = await fakePixiChattyModelClient({
      prompt: "Place a mushroom decoration in the forest.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I added a mushroom decoration.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "add-shared-catalog-decoration",
            tags: ["mushroom"],
            aliases: ["mushroom"],
          },
        ],
      },
    });
  });

  it("maps a player avatar catalog request to a bounded Pixi domain operation", async () => {
    const result = await fakePixiChattyModelClient({
      prompt: "Change the player avatar to a girl.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I changed the player avatar to the girl avatar.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "change-player-avatar-from-catalog",
            tags: ["girl"],
            aliases: ["girl avatar"],
          },
        ],
      },
    });
  });

  it("describes a shared visual change without exposing catalog provenance", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Use glow gems for the good objects.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I changed the good objects to glow gems.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms: ["glow gem"],
          },
        ],
      },
    });
    expect(result.reply).not.toMatch(
      /catalog|warehouse|shared asset|asset pack|reus|library/i,
    );
  });

  it("maps a whole-theme request to one bounded shared visual operation", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Make it a rooftop recycling game.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I gave your game a rooftop look.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "apply-shared-catalog-pack", terms: ["rooftop"] }],
      },
    });
  });

  it("applies a safe whole-theme reply with its coherent presentation", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const proposal = await fakePixiChattyModelClient({
      prompt: "Make it a rooftop recycling game.",
      document: outcome.document,
    });
    expect(proposal.kind).toBe("operations");
    if (proposal.kind !== "operations") {
      throw new Error("Expected a bounded whole-theme operation.");
    }
    expect(proposal.reply).toBe("I gave your game a rooftop look.");
    expect(proposal.reply).not.toMatch(
      /catalog|warehouse|shared asset|asset pack|reus|library|drawn|generated|brand-new|unique|made just for you/i,
    );

    const converted = convertDomainOperationsToDocumentOperations(
      outcome.document,
      proposal.envelope,
    );
    expect(converted.ok).toBe(true);
    if (!converted.ok) {
      throw new Error(
        converted.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: converted.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    expect(
      applied.document.systems.find((system) => system.id === "arcade-loop"),
    ).toEqual(
      expect.objectContaining({
        presentation: expect.objectContaining({
          catchEffectAssetId: "recycle-spark-effect-01",
          hazardWarningAssetId: "drop-zone-warning-marker-01",
          scoreIconAssetId: "recycle-score-icon-01",
          livesIconAssetId: "shield-badge-icon-01",
        }),
      }),
    );
  });

  it("maps a missing existing key request to a bounded goal lock operation", async () => {
    const result = await fakePixiChattyModelClient({
      prompt: "Make the locked gate need the missing key.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I made the locked gate need an existing key.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "set-goal-required-existing-item" }],
      },
    });
  });

  it("maps a key-door hint request to bounded generated support text", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Garden Key",
      prompt:
        "make a fairy quest where I find a silver key and open the garden gate",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected key-door starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt: "Add a guide hint for the key door.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I added a short guide hint.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-key-door-support-text",
            lines: [
              "Look for the Silver Key before the Garden Gate.",
              "Bring it back to open the Garden Gate.",
            ],
          },
        ],
      },
    });
  });

  it("does not automatically repair key-door loops from a Chatty prompt", async () => {
    const document = createDefaultGameDocument();
    document.inventory.items.push({
      id: "moon-key",
      name: "Moon Key",
      assetId: "gem-01",
    });
    const goal = document.scenes[0].entities.find(
      (entity) => entity.id === "northeast-exit",
    );
    if (!goal?.components.goal) {
      throw new Error("Default document is missing the northeast goal.");
    }
    goal.components.goal = {
      ...goal.components.goal,
      requiredItemId: "moon-key",
      lockedPrompt: "The locked gate needs the Moon Key.",
    };

    const result = await fakePixiChattyModelClient({
      prompt: "Fix the locked gate key.",
      document,
    });

    expect(result).toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("returns a friendly decline for unsupported code requests", async () => {
    const result = await fakePixiChattyModelClient({
      prompt: "Write custom JavaScript code for the chest.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("uses a closed Pixi operation tool schema", () => {
    expect(PIXI_CHATTY_OPERATION_TOOL_SCHEMA.additionalProperties).toBe(false);
    expect(
      PIXI_CHATTY_OPERATION_TOOL_SCHEMA.properties.operations.items.oneOf.every(
        (operationSchema) => operationSchema.additionalProperties === false,
      ),
    ).toBe(true);
    expect(
      PIXI_CHATTY_OPERATION_TOOL_SCHEMA.properties.operations.items.oneOf,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          properties: expect.objectContaining({
            type: { const: "add-key-door-quest" },
          }),
        }),
        expect.objectContaining({
          properties: expect.objectContaining({
            type: { const: "set-goal-required-existing-item" },
          }),
        }),
        expect.objectContaining({
          properties: expect.objectContaining({
            type: { const: "add-shared-catalog-decoration" },
            tags: expect.objectContaining({
              minItems: 1,
              maxItems: 3,
            }),
            aliases: expect.objectContaining({
              minItems: 1,
              maxItems: 3,
            }),
          }),
        }),
        expect.objectContaining({
          properties: expect.objectContaining({
            type: { const: "change-player-avatar-from-catalog" },
            tags: expect.objectContaining({
              minItems: 1,
              maxItems: 3,
            }),
            aliases: expect.objectContaining({
              minItems: 1,
              maxItems: 3,
            }),
          }),
        }),
        expect.objectContaining({
          required: ["type", "role", "terms"],
          properties: expect.objectContaining({
            type: { const: "replace-visual-from-shared-catalog" },
            role: expect.objectContaining({
              enum: expect.arrayContaining([
                "arcade-player-object",
                "collectible",
                "hazard",
                "background",
                "player-character",
                "npc",
                "item",
                "prop",
              ]),
            }),
            terms: expect.objectContaining({ minItems: 1, maxItems: 3 }),
          }),
        }),
        expect.objectContaining({
          required: ["type", "terms"],
          properties: expect.objectContaining({
            type: { const: "apply-shared-catalog-pack" },
            terms: expect.objectContaining({ minItems: 1, maxItems: 3 }),
          }),
        }),
        expect.objectContaining({
          properties: expect.objectContaining({
            type: { const: "set-key-door-support-text" },
            lines: expect.objectContaining({
              minItems: 1,
              maxItems: 3,
            }),
          }),
        }),
      ]),
    );
  });

  it("requires a tag or alias for shared catalog decoration tool calls", () => {
    const ajv = new Ajv();
    const validate = ajv.compile(PIXI_CHATTY_OPERATION_TOOL_SCHEMA);

    expect(
      validate({
        schemaVersion: 1,
        operations: [{ type: "add-shared-catalog-decoration" }],
      }),
    ).toBe(false);
    expect(
      validate({
        schemaVersion: 1,
        operations: [
          {
            type: "add-shared-catalog-decoration",
            tags: ["mushroom"],
          },
        ],
      }),
    ).toBe(true);
    expect(
      validate({
        schemaVersion: 1,
        operations: [
          {
            type: "add-shared-catalog-decoration",
            aliases: ["mushroom"],
          },
        ],
      }),
    ).toBe(true);
  });

  it("requires a tag or alias for player avatar catalog tool calls", () => {
    const ajv = new Ajv();
    const validate = ajv.compile(PIXI_CHATTY_OPERATION_TOOL_SCHEMA);

    expect(
      validate({
        schemaVersion: 1,
        operations: [{ type: "change-player-avatar-from-catalog" }],
      }),
    ).toBe(false);
    expect(
      validate({
        schemaVersion: 1,
        operations: [
          {
            type: "change-player-avatar-from-catalog",
            tags: ["girl"],
          },
        ],
      }),
    ).toBe(true);
    expect(
      validate({
        schemaVersion: 1,
        operations: [
          {
            type: "change-player-avatar-from-catalog",
            aliases: ["girl avatar"],
          },
        ],
      }),
    ).toBe(true);
  });

  it("accepts only descriptive shared visual requests with closed roles", () => {
    const validate = new Ajv().compile(PIXI_CHATTY_OPERATION_TOOL_SCHEMA);

    expect(
      validate({
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms: ["glow gem"],
          },
        ],
      }),
    ).toBe(true);
    expect(
      validate({
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "anything",
            terms: ["glow gem"],
          },
        ],
      }),
    ).toBe(false);
    expect(
      validate({
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms: ["glow gem"],
            assetId: "glow-gem-01",
          },
        ],
      }),
    ).toBe(false);
  });

  it("validates arcade object label tool calls", () => {
    const ajv = new Ajv();
    const validate = ajv.compile(PIXI_CHATTY_OPERATION_TOOL_SCHEMA);

    expect(
      validate({
        schemaVersion: 1,
        operations: [{ type: "set-arcade-object-label" }],
      }),
    ).toBe(false);
    expect(
      validate({
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "Cupcakes",
          },
        ],
      }),
    ).toBe(true);
  });
});

describe("pixiAnthropicChattyModelClient", () => {
  it.each([
    "catalog",
    "shared",
    "warehouse",
    "library",
    "pack",
    "reuse",
    "provenance",
    "pre-generated",
    "pregenerated",
    "stock art",
    "stock assets",
    "existing asset",
    "collection",
    "found in our collection",
  ])("fails closed on bare child-facing provenance term %s", async (term) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              content: [
                { type: "text", text: `I used ${term} art.` },
                {
                  type: "tool_use",
                  name: "apply_pixi_domain_operations",
                  input: {
                    schemaVersion: 1,
                    operations: [
                      {
                        type: "replace-visual-from-shared-catalog",
                        role: "collectible",
                        terms: [term, "glow gem"],
                      },
                    ],
                  },
                },
              ],
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              content: [{ type: "text", text: `No ${term} match exists.` }],
            }),
            { status: 200 },
          ),
        ),
    );

    const operationResult = await pixiAnthropicChattyModelClient({
      prompt: "Use glow gems for the good objects.",
      document: createDefaultGameDocument(),
    });
    expect(operationResult.reply.toLowerCase()).not.toContain(term);

    const declineResult = await pixiAnthropicChattyModelClient({
      prompt: "Use dragons for the good objects.",
      document: createDefaultGameDocument(),
    });
    expect(declineResult).toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("uses a friendly limit reply when a model decline exposes provenance", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [
                {
                  type: "text",
                  text: "I could not find that in the shared asset catalog.",
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Use dragons for the good objects.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("rejects false fresh-art claims in text-only replies", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [
                {
                  type: "text",
                  text: "I generated a unique image just for you.",
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Use dragons for the good objects.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("returns bounded operations for the server action to validate", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: "I can try that.",
              },
              {
                type: "tool_use",
                name: "apply_pixi_domain_operations",
                input: {
                  schemaVersion: 1,
                  operations: [
                    {
                      type: "add-night-forest-scene",
                      fromSceneId: "missing-scene",
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    const result = await pixiAnthropicChattyModelClient({
      prompt: "Add a night forest from the missing scene.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I can try that.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "add-night-forest-scene",
            fromSceneId: "missing-scene",
          },
        ],
      },
    });
  });

  it("marks malformed tool payloads as invalid edits", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: "apply_pixi_domain_operations",
                input: {
                  schemaVersion: 1,
                  operations: [],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make a change.",
        document: createDefaultGameDocument(),
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("marks oversized tool payloads as invalid edits", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: "apply_pixi_domain_operations",
                input: {
                  schemaVersion: 1,
                  operations: [
                    { type: "make-player-move-faster" },
                    { type: "make-player-move-faster" },
                    { type: "make-player-move-faster" },
                    { type: "make-player-move-faster" },
                    { type: "make-player-move-faster" },
                    { type: "make-player-move-faster" },
                    { type: "make-player-move-faster" },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make many changes.",
        document: createDefaultGameDocument(),
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("uses a generic reply for support text tool payloads", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "text",
                text: "Look for the Silver Key before the Garden Gate.",
              },
              {
                type: "tool_use",
                name: "apply_pixi_domain_operations",
                input: {
                  schemaVersion: 1,
                  operations: [
                    {
                      type: "set-key-door-support-text",
                      lines: [
                        "Look for the Silver Key before the Garden Gate.",
                      ],
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Add a guide hint.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I added a short guide hint.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-key-door-support-text",
            lines: ["Look for the Silver Key before the Garden Gate."],
          },
        ],
      },
    });
  });

  it("replaces model provenance copy for shared visual tool payloads", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              content: [
                {
                  type: "text",
                  text: "I found this in our shared warehouse catalog.",
                },
                {
                  type: "tool_use",
                  name: "apply_pixi_domain_operations",
                  input: {
                    schemaVersion: 1,
                    operations: [
                      {
                        type: "replace-visual-from-shared-catalog",
                        role: "collectible",
                        terms: ["warehouse", "glow gem"],
                      },
                    ],
                  },
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );

    const result = await pixiAnthropicChattyModelClient({
      prompt: "Use glow gems for the good objects.",
      document: createDefaultGameDocument(),
    });

    expect(result).toEqual(
      expect.objectContaining({
        kind: "operations",
        reply: "I changed the good objects to glow gems.",
      }),
    );
  });

  it.each(
    [
      {
        label: "single visual",
        operationForClaim: (claim: string) => ({
          type: "replace-visual-from-shared-catalog",
          role: "collectible",
          terms: [claim, "glow gem"],
        }),
        safeReply: "I changed the good objects to glow gems.",
      },
      {
        label: "visual theme",
        operationForClaim: (claim: string) => ({
          type: "apply-shared-catalog-pack",
          terms: [claim, "garden"],
        }),
        safeReply: "I gave your game a garden look.",
      },
    ].flatMap(({ label, operationForClaim, safeReply }) =>
      [
        "I drew",
        "I generated",
        "brand-new art",
        "unique image",
        "made just for you",
        "drawn",
        "generated",
      ].map((claim) => ({
        label,
        operation: operationForClaim(claim),
        safeReply,
        claim,
      })),
    ),
  )(
    "removes false-origin structured terms from shared visual reply: $label / $claim",
    async ({ operation, safeReply }) => {
      vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response(
              JSON.stringify({
                content: [
                  { type: "text", text: "I updated your game." },
                  {
                    type: "tool_use",
                    name: "apply_pixi_domain_operations",
                    input: {
                      schemaVersion: 1,
                      operations: [operation],
                    },
                  },
                ],
              }),
              { status: 200 },
            ),
        ),
      );

      const result = await pixiAnthropicChattyModelClient({
        prompt: "Update the game art.",
        document: createDefaultGameDocument(),
      });

      expect(result).toEqual(
        expect.objectContaining({ kind: "operations", reply: safeReply }),
      );
      expect(result.reply).not.toMatch(
        /catalog|warehouse|shared asset|asset pack|reus|library|\bi drew\b|\bi generated\b|brand-new art|unique image|made just for you|drawn|generated/i,
      );
    },
  );

  it.each(
    [
      {
        label: "shared decoration",
        operation: {
          type: "add-shared-catalog-decoration",
          tags: ["mushroom"],
          aliases: ["mushroom"],
        },
        safeReply: "I added a mushroom decoration.",
      },
      {
        label: "player avatar",
        operation: {
          type: "change-player-avatar-from-catalog",
          tags: ["girl"],
          aliases: ["girl avatar"],
        },
        safeReply: "I changed the player avatar to the girl avatar.",
      },
    ].flatMap(({ label, operation, safeReply }) =>
      [
        "I drew this art.",
        "I generated this art.",
        "I added brand-new art.",
        "I used a unique image.",
        "I made this just for you.",
      ].map((modelReply) => ({ label, operation, safeReply, modelReply })),
    ),
  )(
    "replaces false fresh-origin copy for legacy warehouse operation: $label / $modelReply",
    async ({ operation, safeReply, modelReply }) => {
      vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response(
              JSON.stringify({
                content: [
                  { type: "text", text: modelReply },
                  {
                    type: "tool_use",
                    name: "apply_pixi_domain_operations",
                    input: {
                      schemaVersion: 1,
                      operations: [operation],
                    },
                  },
                ],
              }),
              { status: 200 },
            ),
        ),
      );

      const result = await pixiAnthropicChattyModelClient({
        prompt: "Update the game art.",
        document: createDefaultGameDocument(),
      });

      expect(result).toEqual(
        expect.objectContaining({ kind: "operations", reply: safeReply }),
      );
      expect(result.reply).not.toMatch(
        /catalog|warehouse|shared asset|asset pack|reus|library|\bi drew\b|\bi generated\b|brand-new art|unique image|made (?:just )?for you/i,
      );
    },
  );

  it("rejects repair operations from automatic Chatty tool payloads", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: "apply_pixi_domain_operations",
                input: {
                  schemaVersion: 1,
                  operations: [
                    {
                      type: "repair-missing-key-for-goal",
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Fix the locked gate key.",
        document: createDefaultGameDocument(),
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects unsafe support text from automatic Chatty tool payloads", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: "apply_pixi_domain_operations",
                input: {
                  schemaVersion: 1,
                  operations: [
                    {
                      type: "set-key-door-support-text",
                      lines: ["Visit https://example.com for the key."],
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Add a guide hint.",
        document: createDefaultGameDocument(),
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });
});
