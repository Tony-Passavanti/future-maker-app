import Ajv from "ajv";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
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
