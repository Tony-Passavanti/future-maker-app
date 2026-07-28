import Ajv from "ajv";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import { convertDomainOperationsToDocumentOperations } from "@/lib/game-engine/domainOperations";
import { applyGameDocumentOperations } from "@/lib/game-engine/operations";
import type { GameDocument } from "@/lib/game-engine/types";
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

const stubAnthropicToolOperations = (
  operations: Array<Record<string, unknown>>,
) => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            content: [
              {
                type: "tool_use",
                name: "apply_pixi_domain_operations",
                input: { schemaVersion: 1, operations },
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
};

const configureStarterHazardMotionSupport = (document: GameDocument) => {
  const arcade = document.systems.find((system) => system.id === "arcade-loop");
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) return;
  const typeById = new Map(
    arcade.hazards.types.map((hazardType) => [hazardType.id, hazardType]),
  );
  const entityById = new Map(
    document.scenes
      .flatMap((scene) => scene.entities)
      .map((entity) => [entity.id, entity]),
  );
  for (const member of arcade.hazards.pool) {
    const hazardType = typeById.get(member.hazardTypeId);
    const spawner = entityById.get(member.entityId)?.components.spawner;
    if (hazardType && spawner) {
      spawner.allowedEntries = [...hazardType.allowedEntries];
      spawner.motionProfiles = [...hazardType.motionProfiles];
    }
  }
};

const addSecondStarterHazardType = (document: GameDocument) => {
  const arcade = document.systems.find((system) => system.id === "arcade-loop");
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
    throw new Error("Expected configured arcade hazards.");
  }
  const secondType = {
    ...structuredClone(arcade.hazards.types[0]!),
    id: "snowball-type",
    label: "Snowballs",
  };
  arcade.hazards.types.push(secondType);
  arcade.hazards.pool[1]!.hazardTypeId = secondType.id;
  return secondType;
};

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

  it("preserves an explicit player-jump request with hazard-speed context", async () => {
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the player jump higher so they can dodge hazards faster.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I made the character jump higher.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "make-player-jump-higher" }],
      },
    });
  });

  it("preserves a first-person player-jump purpose clause", async () => {
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the player jump higher so I can dodge hazards faster.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I made the character jump higher.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "make-player-jump-higher" }],
      },
    });
  });

  it("declines hazard speed when player jump is only contextual", async () => {
    await expect(
      fakePixiChattyModelClient({
        prompt: "I saw the player jump. Make the hazards faster.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("declines a separate hazard-speed command after a player-jump command", async () => {
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the player jump higher. Make the hazards faster.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("declines a hazard-speed effect in a player-jump purpose clause", async () => {
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the player jump higher so hazards move faster.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("declines an extra hazard-speed command after a valid jump-purpose clause", async () => {
    await expect(
      fakePixiChattyModelClient({
        prompt:
          "Make the player jump higher so they can dodge hazards faster. Make the hazards faster.",
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it.each([
    "Make the player faster so they can dodge hazards.",
    "Increase the player speed so hazards are easier to dodge.",
    "Increase the speed of the player so hazards are easier to dodge.",
    "Increase movement speed so the player can avoid hazards.",
  ])(
    "preserves an explicit player-speed request that mentions hazards as context: %s",
    async (prompt) => {
      await expect(
        fakePixiChattyModelClient({
          prompt,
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
    },
  );

  it.each([
    "Set movement speed so the player can avoid hazards.",
    "Reduce movement speed so the player can avoid hazards.",
    "Lower movement speed so the player can avoid hazards.",
    "Decrease movement speed so the player can avoid hazards.",
    "Decrease the player speed to avoid hazards.",
    "Lower the character movement speed to dodge hazards.",
  ])("declines an unsupported player-speed request: %s", async (prompt) => {
    await expect(
      fakePixiChattyModelClient({
        prompt,
        document: createDefaultGameDocument(),
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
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
      reply: "I made the arcade difficulty harder.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "change-arcade-difficulty", direction: "harder" }],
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

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make hazards spawn faster.",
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

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make hazards spawn more quickly.",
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

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make hazards spawn at a faster rate.",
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

    await expect(
      fakePixiChattyModelClient({
        prompt: "Increase hazard spawn speed.",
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

  it("maps add more hazards to one simultaneous-concurrency increase", async () => {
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
      prompt: "Add more hazards.",
      document: outcome.document,
    });

    expect(result).toEqual({
      kind: "operations",
      reply: "I made one more hazard appear at the same time.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "change-arcade-hazard-concurrency",
            direction: "increase",
          },
        ],
      },
    });
  });

  it("maps spawn more hazards to frequency only", async () => {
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
        prompt: "Spawn more hazards.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I made hazards spawn more often.",
      envelope: {
        schemaVersion: 1,
        operations: [
          { type: "change-arcade-hazard-frequency", direction: "increase" },
        ],
      },
    });
  });

  it.each([
    ["Spawn hazards more often.", "increase"],
    ["Spawn hazards less often.", "decrease"],
    ["Make hazards spawn slower.", "decrease"],
  ] as const)(
    "maps canonical frequency request %s to one relative operation",
    async (prompt, direction) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }

      await expect(
        fakePixiChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual({
        kind: "operations",
        reply:
          direction === "increase"
            ? "I made hazards spawn more often."
            : "I made hazards spawn less often.",
        envelope: {
          schemaVersion: 1,
          operations: [{ type: "change-arcade-hazard-frequency", direction }],
        },
      });
    },
  );

  it("preserves legacy spawn-rate edits without a configured hazard pool", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcade || arcade.id !== "arcade-loop") {
      throw new Error("Expected configured arcade system.");
    }
    delete arcade.hazards;
    const avoidEntities = outcome.document.scenes
      .flatMap((scene) => scene.entities)
      .filter((entity) => entity.components.arcadeObject?.role === "avoid");
    for (const entity of avoidEntities) {
      delete entity.components.spawner;
    }
    const legacyHazard = avoidEntities[0];
    if (!legacyHazard) {
      throw new Error("Expected legacy arcade hazard.");
    }
    legacyHazard.components.spawner = {
      seed: "legacy-hazard-spawner",
      intervalMs: 1_000,
      maxActive: 1,
      lanes: [120, 320, 520],
      objectRole: "avoid",
    };
    const legacyConversion = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          { type: "set-arcade-spawn-rate", spawnRateMultiplier: 0.8 },
        ],
      },
    );
    if (!legacyConversion.ok) {
      throw new Error(
        legacyConversion.issues.map((issue) => issue.message).join("\n"),
      );
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make hazards spawn slower.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I changed the arcade spawn rate to 0.8.",
      envelope: {
        schemaVersion: 1,
        operations: [
          { type: "set-arcade-spawn-rate", spawnRateMultiplier: 0.8 },
        ],
      },
    });
  });

  it("maps a named hazard speed request to only that type", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: `Make the ${hazardType.label.toLowerCase()} slower.`,
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: `I made ${hazardType.label} move slower.`,
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "change-arcade-hazard-type-speed",
            hazardTypeId: hazardType.id,
            direction: "decrease",
          },
        ],
      },
    });
  });

  it.each([
    ["Make hazards faster.", "increase", "I made hazards faster."],
    ["Make hazards slower.", "decrease", "I made hazards slower."],
  ] as const)(
    "maps canonical global speed request %s to one relative operation",
    async (prompt, direction, reply) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }

      await expect(
        fakePixiChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual({
        kind: "operations",
        reply,
        envelope: {
          schemaVersion: 1,
          operations: [
            { type: "change-arcade-hazard-global-speed", direction },
          ],
        },
      });
    },
  );

  it("declines an unknown named hazard speed target", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the icicles slower.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("maps canonical global hazard motion variety", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make movement less predictable.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I made hazard movement more varied.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-movement-variety",
            movementVariety: "mixed",
          },
        ],
      },
    });
  });

  it("maps a canonical named hazard motion request to only that type", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    await expect(
      fakePixiChattyModelClient({
        prompt: `Make the ${hazardType.label.toLowerCase()} zigzag.`,
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: `I made ${hazardType.label} move in a gentle weave.`,
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-type-motion",
            hazardTypeId: hazardType.id,
            motionProfiles: ["straight", "weave"],
          },
        ],
      },
    });
  });

  it("maps canonical named same-type abundance", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const snowballs = addSecondStarterHazardType(outcome.document);

    await expect(
      fakePixiChattyModelClient({
        prompt: "Add more snowballs.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I added more Snowballs.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "increase-arcade-hazard-type-abundance",
            hazardTypeId: snowballs.id,
          },
        ],
      },
    });
  });

  it("maps the canonical distinct hazard fixture without supplying asset ids", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: "Add falling branches as another hazard.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I added falling branches as another hazard.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "add-arcade-hazard-type",
            descriptionTerms: ["falling branches"],
          },
        ],
      },
    });
  });

  it("declines unknown and maximum hazard-motion requests", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make the icicles zigzag.",
        document: outcome.document,
      }),
    ).resolves.toMatchObject({ kind: "decline" });

    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    arcade.hazards.tuning = { movementVariety: "varied" };
    await expect(
      fakePixiChattyModelClient({
        prompt: "Make movement less predictable.",
        document: outcome.document,
      }),
    ).resolves.toMatchObject({ kind: "decline" });
  });

  it.each([
    "Add more hazards on screen after they spawn.",
    "Add more hazards to my new game.",
    "Add more hazards once the player reaches level 2.",
    "Add more hazards, each with a warning.",
    "At level 2, add more hazards.",
    "Add more hazards so the player must react quickly.",
    "Add more hazards because I only see one hazard.",
    "I have one hazard. Add more hazards.",
    "There are two hazards. Add more hazards.",
    "Add more hazards because there are only two hazards.",
    "There are two hazards total. Add more hazards.",
    "Add more hazards because there are only two hazards total.",
    "There are two hazards on screen. Add more hazards.",
    "So there are two hazards on screen. Add more hazards.",
    "Add more hazards so level 2 has them active.",
    "Add more hazards so level 2 shows them together.",
    "Add more hazards for 8-year-olds.",
    "Add more hazards to this game for kids who are eight years old.",
  ])("keeps contextual wording on the density path: %s", async (prompt) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const result = await fakePixiChattyModelClient({
      prompt,
      document: outcome.document,
    });

    expect(result).toEqual(
      expect.objectContaining({
        kind: "operations",
        envelope: {
          schemaVersion: 1,
          operations: [
            {
              type: "change-arcade-hazard-concurrency",
              direction: "increase",
            },
          ],
        },
      }),
    );
  });

  it.each([
    "Spawn more hazards.",
    "Make more hazards spawn.",
    "Add another hazard type.",
    "Add more types of hazards.",
    "Add an extra kind of hazard.",
    "Add more rock hazards.",
    "Add more hazards at a faster rate.",
    "Add more hazards every second.",
    "Add more hazards per second.",
    "Add more hazards every hour.",
    "Add more hazards every year.",
    "Add more hazards every two seconds.",
    "Add more hazards twice a second.",
    "Add more hazards four times a second.",
    "Add more hazards once an hour.",
    "Add more hazards once a second.",
    "Add more hazards of the rock type.",
    "Add falling branches as another hazard.",
    "Add more hazards one at a time.",
  ])("does not map %s to simultaneous concurrency", async (prompt) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = await fakePixiChattyModelClient({
      prompt,
      document: outcome.document,
    });

    if (result.kind === "operations") {
      expect(result.envelope.operations).not.toContainEqual(
        expect.objectContaining({
          type: "change-arcade-hazard-concurrency",
        }),
      );
    } else {
      expect(result.kind).toBe("decline");
    }
  });

  it("declines speed-qualified density before unrelated fallback operations", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: "Add more hazards faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it.each([
    "Make the hazards go faster.",
    "Hazards should move faster.",
    "The hazard needs to move faster.",
    "Increase the hazards' speed.",
    "I want the hazards to move faster.",
    "Make the hazards accelerate faster.",
  ])(
    "declines a hazard-subject speed request before player fallback: %s",
    async (prompt) => {
      await expect(
        fakePixiChattyModelClient({
          prompt,
          document: createDefaultGameDocument(),
        }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    },
  );

  it("declines a hazard movement-rate request before arcade spawn mapping", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: "Make hazards move at a faster rate.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it("declines unsupported spawn-speed verbs before player-speed fallback", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt: "Reduce hazard spawn speed.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it.each([
    "Add two hazards.",
    "Have two hazards on screen.",
    "Make sure there are two hazards.",
    "Make it two hazards total.",
    "Add more hazards until there are four hazards.",
    "Add more hazards until four hazards are active.",
    "Add more hazards until a dozen are on screen.",
    "Add more hazards so there are four on screen.",
    "Add more hazards so that four are on screen.",
    "Add more hazards so four appear at once.",
    "Add more hazards so four stay active.",
    "Add more hazards so we see four at once.",
    "Add more hazards so only four are active.",
    "Add more hazards so there are exactly four on screen.",
    "Add more hazards so we see exactly four at once.",
    "Add more hazards, two at a time.",
  ])("declines an exact hazard count: %s", async (prompt) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    await expect(
      fakePixiChattyModelClient({
        prompt,
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
  });

  it.each(["four", "eleven"])(
    "declines an exact on-screen hazard target: %s",
    async (count) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }

      await expect(
        fakePixiChattyModelClient({
          prompt: `Add more hazards until ${count} are on screen.`,
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      });
    },
  );

  it.each([
    [
      "Make the arcade easier.",
      "change-arcade-difficulty",
      "easier",
      "I made the arcade difficulty easier.",
    ],
    [
      "Set the arcade to very easy.",
      "set-arcade-difficulty",
      "very-easy",
      "I changed the arcade difficulty to very easy.",
    ],
    [
      "Set the arcade to easy.",
      "set-arcade-difficulty",
      "easy",
      "I changed the arcade difficulty to easy.",
    ],
    [
      "Set the arcade to normal.",
      "set-arcade-difficulty",
      "normal",
      "I changed the arcade difficulty to normal.",
    ],
    [
      "Set the arcade to hard.",
      "set-arcade-difficulty",
      "hard",
      "I changed the arcade difficulty to hard.",
    ],
    [
      "Set the arcade to very hard.",
      "set-arcade-difficulty",
      "very-hard",
      "I changed the arcade difficulty to very hard.",
    ],
  ])(
    "maps closed difficulty request %s",
    async (prompt, type, value, reply) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }

      const result = await fakePixiChattyModelClient({
        prompt,
        document: outcome.document,
      });

      expect(result).toEqual({
        kind: "operations",
        reply,
        envelope: {
          schemaVersion: 1,
          operations: [
            type === "change-arcade-difficulty"
              ? { type, direction: value }
              : { type, preset: value },
          ],
        },
      });
    },
  );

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
          required: ["type", "preset"],
          properties: expect.objectContaining({
            type: { const: "set-arcade-difficulty" },
            preset: {
              enum: ["very-easy", "easy", "normal", "hard", "very-hard"],
            },
          }),
        }),
        expect.objectContaining({
          required: ["type", "direction"],
          properties: expect.objectContaining({
            type: { const: "change-arcade-difficulty" },
            direction: { enum: ["harder", "easier"] },
          }),
        }),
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

  it("exposes only H10-authorized relative hazard-speed operations", () => {
    const validate = new Ajv().compile(PIXI_CHATTY_OPERATION_TOOL_SCHEMA);
    const envelope = (operation: Record<string, unknown>) => ({
      schemaVersion: 1,
      operations: [operation],
    });

    expect(
      validate(
        envelope({
          type: "set-arcade-hazard-global-speed",
          speedMultiplier: 1.5,
        }),
      ),
    ).toBe(false);
    expect(
      validate(
        envelope({
          type: "change-arcade-hazard-global-speed",
          direction: "increase",
        }),
      ),
    ).toBe(true);
    expect(
      validate(
        envelope({
          type: "change-arcade-hazard-type-speed",
          direction: "decrease",
        }),
      ),
    ).toBe(false);
    expect(
      validate(
        envelope({
          type: "change-arcade-hazard-type-speed",
          hazardTypeId: "falling-rock-type",
          direction: "decrease",
        }),
      ),
    ).toBe(true);
  });

  it("exposes only the H8-authorized concurrency increase", () => {
    const validate = new Ajv().compile(PIXI_CHATTY_OPERATION_TOOL_SCHEMA);
    const envelope = (operation: Record<string, unknown>) => ({
      schemaVersion: 1,
      operations: [operation],
    });

    expect(
      validate(
        envelope({ type: "set-arcade-hazard-concurrency", maxConcurrent: 4 }),
      ),
    ).toBe(false);
    expect(
      validate(
        envelope({
          type: "change-arcade-hazard-concurrency",
          direction: "decrease",
        }),
      ),
    ).toBe(false);
    expect(
      validate(
        envelope({
          type: "change-arcade-hazard-concurrency",
          direction: "increase",
        }),
      ),
    ).toBe(true);
  });

  it("exposes only H9-authorized relative hazard-frequency changes", () => {
    const validate = new Ajv().compile(PIXI_CHATTY_OPERATION_TOOL_SCHEMA);
    const envelope = (operation: Record<string, unknown>) => ({
      schemaVersion: 1,
      operations: [operation],
    });

    expect(
      validate(
        envelope({
          type: "set-arcade-hazard-frequency",
          frequencyMultiplier: 1.5,
        }),
      ),
    ).toBe(false);
    expect(
      validate(
        envelope({
          type: "change-arcade-hazard-frequency",
          direction: "increase",
        }),
      ),
    ).toBe(true);
    expect(
      validate(
        envelope({
          type: "change-arcade-hazard-frequency",
          direction: "decrease",
        }),
      ),
    ).toBe(true);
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
  it("accepts one structurally bounded distinct hazard tool output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const operation = {
      type: "add-arcade-hazard-type",
      descriptionTerms: ["falling branches", "leafy branches"],
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Add falling branches as another hazard.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it("rejects a provider-supplied asset id for distinct hazard addition", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([
      {
        type: "add-arcade-hazard-type",
        descriptionTerms: ["falling branches"],
        assetId: "forged-provider-asset",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Add falling branches as another hazard.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects distinct hazard output for a known non-addition command", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([
      {
        type: "add-arcade-hazard-type",
        descriptionTerms: ["falling branches"],
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Set lives to 5.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("instructs the provider to map named same-type abundance", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const fetchSpy = vi.fn(async (...args: Parameters<typeof fetch>) => {
      void args;
      return new Response(
        JSON.stringify({
          content: [{ type: "text", text: "Sorry, I can't do that yet." }],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    await pixiAnthropicChattyModelClient({
      prompt: "Add more snowballs.",
      document: createDefaultGameDocument(),
    });

    const request = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(request.system).toContain(
      "Emit exactly one increase-arcade-hazard-type-abundance operation",
    );
    expect(request.system).toContain("This operation adds no new hazard type");
  });

  it("instructs the provider to map global and named hazard-motion requests", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const fetchSpy = vi.fn(async (...args: Parameters<typeof fetch>) => {
      void args;
      return new Response(
        JSON.stringify({
          content: [{ type: "text", text: "Sorry, I can't do that yet." }],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    await pixiAnthropicChattyModelClient({
      prompt: "Make the rocks zigzag.",
      document: createDefaultGameDocument(),
    });

    const request = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(request.system).toContain(
      "Map make movement less predictable to one set-arcade-hazard-movement-variety operation",
    );
    expect(request.system).toContain(
      "For one unambiguous existing hazard label that supports weave, map a named zigzag request to one set-arcade-hazard-type-motion operation",
    );
    expect(request.system).toContain(
      "Never emit unseeded randomness or more than one hazard-motion operation",
    );
  });

  it("instructs the provider to map global and named hazard-speed requests", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const fetchSpy = vi.fn(async (...args: Parameters<typeof fetch>) => {
      void args;
      return new Response(
        JSON.stringify({
          content: [{ type: "text", text: "Sorry, I can't do that yet." }],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    await pixiAnthropicChattyModelClient({
      prompt: "Make the rocks slower.",
      document: createDefaultGameDocument(),
    });

    const request = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(request.system).toContain(
      "Map make hazards faster or slower to one change-arcade-hazard-global-speed operation",
    );
    expect(request.system).toContain(
      "For one unambiguous existing hazard label, map a named faster or slower request to one change-arcade-hazard-type-speed operation using that type's exact id from current_document",
    );
    expect(request.system).toContain(
      "Decline exact hazard-speed multipliers and ambiguous or unknown named targets",
    );
  });

  it("instructs the provider to map relative spawn-frequency requests", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const fetchSpy = vi.fn(async (...args: Parameters<typeof fetch>) => {
      void args;
      return new Response(
        JSON.stringify({
          content: [{ type: "text", text: "Sorry, I can't do that yet." }],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    await pixiAnthropicChattyModelClient({
      prompt: "Spawn hazards more often.",
      document: createDefaultGameDocument(),
    });

    const request = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(request.system).toContain(
      "Only when current_document has an arcade-loop with configured hazards, map spawn more hazards or spawn hazards more often to one change-arcade-hazard-frequency increase operation",
    );
    expect(request.system).toContain(
      "Map spawn hazards less often or make hazards spawn slower to one change-arcade-hazard-frequency decrease operation",
    );
    expect(request.system).toContain("Decline exact hazard-frequency requests");
    expect(request.system).toContain(
      "For an arcade-loop without configured hazards, keep supported legacy spawn-rate requests on set-arcade-spawn-rate",
    );
  });

  it("instructs the provider to separate simultaneous density from spawn frequency", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const fetchSpy = vi.fn(async (...args: Parameters<typeof fetch>) => {
      void args;
      return new Response(
        JSON.stringify({
          content: [{ type: "text", text: "Sorry, I can't do that yet." }],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    await pixiAnthropicChattyModelClient({
      prompt: "Add more hazards.",
      document: createDefaultGameDocument(),
    });

    const request = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(request.system).toContain(
      "Map add more hazards to one change-arcade-hazard-concurrency increase operation",
    );
    expect(request.system).toContain(
      "Do not map spawn more hazards to concurrency; it refers to spawn frequency",
    );
    expect(request.system).toContain(
      "Do not map requests for a new, different, type, or kind of hazard to concurrency",
    );
    expect(request.system).toContain(
      "Do not map named or qualified hazard requests such as add more rock hazards to concurrency",
    );
    expect(request.system).toContain(
      "Do not map hazard rate, frequency, or more-often requests to concurrency",
    );
    expect(request.system).toContain(
      "Do not map hazard interval requests such as every second or per second to concurrency",
    );
    expect(request.system).toContain(
      "Qualified requests include both more rock hazards and more hazards of the rock type",
    );
    expect(request.system).toContain(
      "Do not map add falling branches as another hazard to concurrency",
    );
    expect(request.system).toContain(
      "Do not increase concurrency for one-at-a-time, singly, or individually wording",
    );
    expect(request.system).toContain(
      "For hazard concurrency, emit only change-arcade-hazard-concurrency with direction increase",
    );
    expect(request.system).toContain(
      "Decline exact concurrency and fewer-hazard requests",
    );
    expect(request.system).toContain(
      "Do not map hazard-relative speed wording such as faster, slower, speed, quickly, or rapidly to concurrency",
    );
  });

  it("instructs the provider to distinguish relative and exact difficulty requests", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const fetchSpy = vi.fn(async (...args: Parameters<typeof fetch>) => {
      void args;
      return new Response(
        JSON.stringify({
          content: [{ type: "text", text: "Sorry, I can't do that yet." }],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    await pixiAnthropicChattyModelClient({
      prompt: "Make the arcade harder.",
      document: createDefaultGameDocument(),
    });

    const request = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(request.system).toContain(
      "Map relative difficulty wording such as make it harder or make it easier to one change-arcade-difficulty operation",
    );
    expect(request.system).toContain(
      "Map an exact supported difficulty label to set-arcade-difficulty",
    );
  });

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

  it("rejects hazard speed tool input before Chatty H10", async () => {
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
                      type: "set-arcade-hazard-global-speed",
                      speedMultiplier: 1.2,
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
        prompt: "Make the hazards faster.",
        document: createDefaultGameDocument(),
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each(["increase", "decrease"] as const)(
    "accepts relative hazard-frequency tool output: %s",
    async (direction) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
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
                  name: "apply_pixi_domain_operations",
                  input: {
                    schemaVersion: 1,
                    operations: [
                      { type: "change-arcade-hazard-frequency", direction },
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
          prompt:
            direction === "increase"
              ? "Spawn hazards more often."
              : "Spawn hazards less often.",
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "operations",
        reply: "I updated your game.",
        envelope: {
          schemaVersion: 1,
          operations: [{ type: "change-arcade-hazard-frequency", direction }],
        },
      });
    },
  );

  it("rejects exact hazard-frequency tool output", async () => {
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
                      type: "set-arcade-hazard-frequency",
                      frequencyMultiplier: 1.5,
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
        prompt: "Set hazard frequency to 1.5.",
        document: createDefaultGameDocument(),
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects multiple relative hazard-frequency changes in one response", async () => {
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
                      type: "change-arcade-hazard-frequency",
                      direction: "increase",
                    },
                    {
                      type: "change-arcade-hazard-frequency",
                      direction: "increase",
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
        prompt: "Spawn hazards much more often.",
        document: createDefaultGameDocument(),
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects pooled hazard-frequency output for a legacy arcade spawner", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcade || arcade.id !== "arcade-loop") {
      throw new Error("Expected configured arcade system.");
    }
    delete arcade.hazards;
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
                      type: "change-arcade-hazard-frequency",
                      direction: "decrease",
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
        prompt: "Make hazards spawn slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects hazard-frequency output for a disabled arcade loop", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcade || arcade.id !== "arcade-loop") {
      throw new Error("Expected configured arcade system.");
    }
    arcade.enabled = false;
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
                      type: "change-arcade-hazard-frequency",
                      direction: "increase",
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
        prompt: "Spawn hazards more often.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects mixed pooled-frequency and legacy spawn-rate output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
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
                name: "apply_pixi_domain_operations",
                input: {
                  schemaVersion: 1,
                  operations: [
                    {
                      type: "change-arcade-hazard-frequency",
                      direction: "increase",
                    },
                    {
                      type: "set-arcade-spawn-rate",
                      spawnRateMultiplier: 1.25,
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
        prompt: "Spawn hazards more often.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each(["global", "named"] as const)(
    "accepts a relative %s hazard-speed tool output",
    async (target) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const arcade = outcome.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const hazardType =
        arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
      if (!hazardType) {
        throw new Error("Expected configured arcade hazard type.");
      }
      if (target === "named") {
        hazardType.label = "Mr. Freeze";
      }
      const operation =
        target === "global"
          ? {
              type: "change-arcade-hazard-global-speed",
              direction: "increase",
            }
          : {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: hazardType.id,
              direction: "decrease",
            };
      stubAnthropicToolOperations([operation]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt:
            target === "global"
              ? "Hazards should then move faster!!"
              : `Make the ${hazardType.label.toLowerCase()} slower.`,
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "operations",
        reply: "I updated your game.",
        envelope: { schemaVersion: 1, operations: [operation] },
      });
    },
  );

  it("accepts a named hazard motion tool output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    const operation = {
      type: "set-arcade-hazard-type-motion",
      hazardTypeId: hazardType.id,
      motionProfiles: ["straight", "weave"],
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Could you make the rocks weave side to side?",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it("accepts a named same-type abundance tool output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const snowballs = addSecondStarterHazardType(outcome.document);
    const operation = {
      type: "increase-arcade-hazard-type-abundance",
      hazardTypeId: snowballs.id,
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Please add more snowballs.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it("rejects same-type abundance output for a different configured label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const snowballs = addSecondStarterHazardType(outcome.document);
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const rocks =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : undefined;
    if (!rocks) {
      throw new Error("Expected configured arcade hazards.");
    }
    stubAnthropicToolOperations([
      {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: rocks.id,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: `Add more ${snowballs.label.toLowerCase()}.`,
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects same-type abundance output for an existing non-abundance command", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const snowballs = addSecondStarterHazardType(outcome.document);
    stubAnthropicToolOperations([
      {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: snowballs.id,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the snowballs slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects abundance output for a capitalized named-label edit", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const snowballs = addSecondStarterHazardType(outcome.document);
    stubAnthropicToolOperations([
      {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: snowballs.id,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Rename the Snowballs hazard to Icicles.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects abundance output when the prompt names two distinct configured types", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const fallingSnowballs = addSecondStarterHazardType(outcome.document);
    fallingSnowballs.label = "Falling Snowballs";
    stubAnthropicToolOperations([
      {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: fallingSnowballs.id,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Add more rocks and falling snowballs.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects ambiguous same-type abundance labels", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const duplicate = addSecondStarterHazardType(outcome.document);
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    arcade.hazards.types[0]!.label = duplicate.label;
    stubAnthropicToolOperations([
      {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: duplicate.id,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Add more snowballs.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects multiple same-type abundance operations", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const snowballs = addSecondStarterHazardType(outcome.document);
    stubAnthropicToolOperations([
      {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: snowballs.id,
      },
      {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: snowballs.id,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Add more snowballs.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("does not treat words inside a configured hazard label as another command", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Checkpoint Rocks";
    const operation = {
      type: "set-arcade-hazard-type-motion",
      hazardTypeId: hazardType.id,
      motionProfiles: ["straight", "weave"],
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Could you make the checkpoint rocks weave side to side?",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it("targets the longest overlapping configured hazard label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const rocks = arcade.hazards.types[0]!;
    const fallingRocks = {
      ...rocks,
      id: "falling-rocks-type",
      label: "Falling Rocks",
    };
    arcade.hazards.types.push(fallingRocks);
    arcade.hazards.pool[1]!.hazardTypeId = fallingRocks.id;
    configureStarterHazardMotionSupport(outcome.document);
    const operation = {
      type: "set-arcade-hazard-type-motion",
      hazardTypeId: fallingRocks.id,
      motionProfiles: ["straight", "weave"],
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Could you make the falling rocks weave side to side?",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it("accepts the closed named motion subset in either order", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    const operation = {
      type: "set-arcade-hazard-type-motion",
      hazardTypeId: hazardType.id,
      motionProfiles: ["weave", "straight"],
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Could you make the rocks weave side to side?",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it("preserves a non-motion command when it matches a single-token hazard label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Lives";
    stubAnthropicToolOperations([
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: hazardType.id,
        motionProfiles: ["straight", "weave"],
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Set lives to 5.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("accepts the next global hazard-motion tool output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    const operation = {
      type: "set-arcade-hazard-movement-variety",
      movementVariety: "mixed",
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make movement less predictable.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it("rejects a hazard-motion operation for an explicitly negated request", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    stubAnthropicToolOperations([
      {
        type: "set-arcade-hazard-movement-variety",
        movementVariety: "mixed",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Do not make movement less predictable.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects multiple hazard-motion operations", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    stubAnthropicToolOperations([
      {
        type: "set-arcade-hazard-movement-variety",
        movementVariety: "mixed",
      },
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: hazardType.id,
        motionProfiles: ["straight", "weave"],
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make movement less predictable.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each(["Set lives to 5.", "Rename the hazard to icicles."])(
    "rejects hazard-motion output for a known non-motion command: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      configureStarterHazardMotionSupport(outcome.document);
      stubAnthropicToolOperations([
        {
          type: "set-arcade-hazard-movement-variety",
          movementVariety: "mixed",
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({ prompt, document: outcome.document }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it.each([
    [
      "Make movement less predictable.",
      {
        type: "set-arcade-hazard-movement-variety",
        movementVariety: "varied",
      },
    ],
    [
      "Make the rocks zigzag.",
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: "unknown-hazard-type",
        motionProfiles: ["straight", "weave"],
      },
    ],
    [
      "Make the rocks zigzag.",
      {
        type: "set-arcade-hazard-movement-variety",
        movementVariety: "mixed",
      },
    ],
  ])(
    "rejects hazard-motion output that contradicts the document-aware request: %s",
    async (prompt, operation) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      configureStarterHazardMotionSupport(outcome.document);
      stubAnthropicToolOperations([operation]);

      await expect(
        pixiAnthropicChattyModelClient({ prompt, document: outcome.document }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it("rejects a named hazard-motion operation for a different configured label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const rocks = arcade.hazards.types[0]!;
    const icicles = { ...rocks, id: "icicle-type", label: "Icicles" };
    arcade.hazards.types.push(icicles);
    arcade.hazards.pool[1]!.hazardTypeId = icicles.id;
    configureStarterHazardMotionSupport(outcome.document);
    stubAnthropicToolOperations([
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: icicles.id,
        motionProfiles: ["straight", "weave"],
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Could you make the rocks weave side to side?",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects a repeated named hazard-motion subset regardless of profile order", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    configureStarterHazardMotionSupport(outcome.document);
    arcade.hazards.tuning = {
      types: {
        [hazardType.id]: { motionProfiles: ["weave", "straight"] },
      },
    };
    stubAnthropicToolOperations([
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: hazardType.id,
        motionProfiles: ["straight", "weave"],
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Could you make the rocks weave side to side?",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("accepts both as a global hazard-speed quantifier", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    arcade.hazards.types.push({
      ...structuredClone(hazardType),
      id: "second-hazard-type",
      label: "Icicles",
    });
    const operation = {
      type: "change-arcade-hazard-global-speed",
      direction: "increase",
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make both hazards faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it.each([
    "After that increase hazards speed please.",
    "Increase the hazards' movement speed.",
    "Increase the speed of hazards.",
    "Increase hazards speed without changing frequency.",
    "Speed up the hazards please.",
    "Speed up the hazards without changing frequency.",
  ])("accepts one global speed command: %s", async (prompt) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const operation = {
      type: "change-arcade-hazard-global-speed",
      direction: "increase",
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt,
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it.each(["Make both hazards faster.", "Make both of the hazards faster."])(
    "rejects both as a global quantifier when three hazard types exist: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const arcade = outcome.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const hazardType =
        arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
      if (!hazardType || arcade?.id !== "arcade-loop" || !arcade.hazards) {
        throw new Error("Expected configured arcade hazard type.");
      }
      arcade.hazards.types.push(
        {
          ...structuredClone(hazardType),
          id: "second-hazard-type",
          label: "Icicles",
        },
        {
          ...structuredClone(hazardType),
          id: "third-hazard-type",
          label: "Snowballs",
        },
      );
      stubAnthropicToolOperations([
        {
          type: "change-arcade-hazard-global-speed",
          direction: "increase",
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it("rejects a named speed operation for an exact multiplier request", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "increase",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: `Set ${hazardType.label.toLowerCase()} speed to 1.5.`,
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    "Make falling rocks slower near the player.",
    "Make falling rocks near the player slower.",
    "Make falling hazards with rocks slower.",
  ])(
    "rejects a bounded qualifier on a named speed target: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const arcade = outcome.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const hazardType =
        arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
      if (!hazardType) {
        throw new Error("Expected configured arcade hazard type.");
      }
      hazardType.label = "Falling Rocks";
      stubAnthropicToolOperations([
        {
          type: "change-arcade-hazard-type-speed",
          hazardTypeId: hazardType.id,
          direction: "decrease",
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it("rejects a qualifier before a configured hazard label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "increase",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make icy rocks faster.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each(["frequency-only", "speed-plus-frequency"] as const)(
    "rejects %s operations for a pure global speed request",
    async (operationCase) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([
        ...(operationCase === "speed-plus-frequency"
          ? [
              {
                type: "change-arcade-hazard-global-speed",
                direction: "increase",
              },
            ]
          : []),
        {
          type: "change-arcade-hazard-frequency",
          direction: "increase",
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt: "Make hazards faster.",
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it("rejects combined speed and frequency output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const operations = [
      {
        type: "change-arcade-hazard-global-speed",
        direction: "increase",
      },
      {
        type: "change-arcade-hazard-frequency",
        direction: "increase",
      },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazards faster and spawn more often.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects an extra lives operation when a connector has no supported intent", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-global-speed",
        direction: "increase",
      },
      {
        type: "set-arcade-lives",
        lives: 9,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazards faster and make it fun.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    "Make hazards faster. Add a checkpoint.",
    "Add a checkpoint\nMake hazards faster.",
    "Add a checkpoint, then make hazards faster.",
    "Add a checkpoint, make hazards faster.",
    "Add a checkpoint then make hazards faster.",
    "Make hazards faster then add a checkpoint.",
    "Before you add a checkpoint make hazards faster.",
    "Before you increase lives make hazards faster.",
  ])("rejects a combined speed and checkpoint request: %s", async (prompt) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const operations = [
      {
        type: "change-arcade-hazard-global-speed",
        direction: "increase",
      },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt,
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects combined hazard and player speed output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const operations = [
      {
        type: "change-arcade-hazard-global-speed",
        direction: "decrease",
      },
      { type: "make-player-move-faster" },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazards slower and make the player faster.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    "Make the player faster and make the icicles slower.",
    "Make the player faster while the icicles move slower.",
    "Make the player faster then make the icicles slower.",
  ])(
    "rejects partial player output when a hazard speed target is unknown: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([{ type: "make-player-move-faster" }]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it("rejects combined speed and labeled checkpoint output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const operations = [
      {
        type: "change-arcade-hazard-global-speed",
        direction: "increase",
      },
      { type: "add-arcade-checkpoint" },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazards faster and add a checkpoint near the rocks.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects combined named speed and visual output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const rocks =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!rocks || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    const icicles = {
      ...structuredClone(rocks),
      id: "icicle-type",
      label: "Icicles",
    };
    arcade.hazards.types.push(icicles);
    const operations: Array<Record<string, unknown>> = [
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: icicles.id,
        direction: "decrease",
      },
      {
        type: "set-arcade-object-label",
        role: "avoid",
        label: "Bats",
      },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Change the rocks to bats and make icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects coordinated named hazard targets sharing one direction", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const rocks =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!rocks || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    const icicles = {
      ...structuredClone(rocks),
      id: "icicle-type",
      label: "Icicles",
    };
    arcade.hazards.types.push(icicles);
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: icicles.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the rock and icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects a coordinated pair introduced by a target quantifier", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const rocks =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!rocks || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    const icicles = {
      ...structuredClone(rocks),
      id: "icicle-type",
      label: "Icicles",
    };
    arcade.hazards.types.push(icicles);
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: icicles.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make all rocks and icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("preserves connectors inside one configured hazard label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Glass and Shards";
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the glass and shards slower.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "change-arcade-hazard-type-speed",
            hazardTypeId: hazardType.id,
            direction: "decrease",
          },
        ],
      },
    });
  });

  it("does not treat a user-written clause placeholder as a configured label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Fire and Ice";
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazardlabel0token slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("keeps clause placeholders distinct from configured hazard labels", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const fireAndIce =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!fireAndIce || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    fireAndIce.label = "Glowing Fire and Freezing Ice";
    const sentinelNamedType = {
      ...structuredClone(fireAndIce),
      id: "sentinel-named-type",
      label: "Hazardlabel0token",
    };
    arcade.hazards.types.push(sentinelNamedType);
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: sentinelNamedType.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make glowing fire and freezing ice slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects a combined visual and speed request", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const rocks =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!rocks || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    const blue = {
      ...structuredClone(rocks),
      id: "blue-type",
      label: "Blue",
    };
    const icicles = {
      ...structuredClone(rocks),
      id: "icicle-type",
      label: "Icicles",
    };
    arcade.hazards.types.push(blue, icicles);
    const operations: Array<Record<string, unknown>> = [
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: icicles.id,
        direction: "decrease",
      },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Please, make rocks blue, and make icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects an exact speed request hidden beside a relative speed request", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const rocks =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!rocks || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    const icicles = {
      ...structuredClone(rocks),
      id: "icicle-type",
      label: "Icicles",
    };
    arcade.hazards.types.push(icicles);
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: icicles.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Set rocks speed to 1.5 and make icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    "Do not make hazards faster.",
    "Don't make hazards faster.",
    "You mustn't make the hazards faster.",
    "You couldn't make the hazards faster.",
    "Making rocks faster is not allowed.",
    "Making rocks faster isn't allowed.",
    "Make hazards two times faster.",
    "Make hazards twenty times faster.",
    "Make hazards twenty percent faster.",
    "Make hazards faster by fifty percent.",
  ])("rejects unsupported relative speed wording: %s", async (prompt) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    stubAnthropicToolOperations([
      prompt.includes("rocks")
        ? {
            type: "change-arcade-hazard-type-speed",
            hazardTypeId: hazardType.id,
            direction: "increase",
          }
        : {
            type: "change-arcade-hazard-global-speed",
            direction: "increase",
          },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt,
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    "Make hazards two times faster.",
    "Make hazards two times as fast.",
    "Make hazards twice as fast.",
    "Make hazards fifty percent as fast.",
    "Make hazards 150% as fast.",
    "Make hazards 2x as fast.",
    "Make hazards half as fast.",
    "Hazards should be 2x as fast.",
    "Double the hazards speed.",
    "Halve the hazards speed.",
    "Set rocks speed to two times as fast.",
    "Set the speed of rocks to twice as fast.",
    "Set hazards speed to fifty percent.",
    "Set hazards speed to half.",
    "Set icicles speed to 2.",
    "Set the speed of rocks to 2.",
    "Make hazards a quarter as fast.",
    "Set hazards speed to a quarter.",
  ])(
    "rejects unrelated output for an unsupported exact speed request: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([
        {
          type: "set-arcade-lives",
          lives: 9,
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it("rejects unrelated output for a polite global speed request", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([{ type: "set-arcade-lives", lives: 9 }]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazards be faster please.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    "The hazards should not move faster.",
    "The hazards should not go any faster.",
  ])(
    "rejects unrelated output for a negated global speed request: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([{ type: "set-arcade-lives", lives: 9 }]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it("rejects global speed output when the direction verb belongs to lives", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([
      { type: "change-arcade-hazard-global-speed", direction: "increase" },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Increase lives because of the speed of hazards.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("accepts a polite global speed request with matching output", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const operation = {
      type: "change-arcade-hazard-global-speed",
      direction: "increase",
    } as const;
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazards be faster please.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it("rejects unrelated output for an exact named speed request using equals", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([
      {
        type: "set-arcade-lives",
        lives: 9,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Set rocks speed = 1.5.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects unrelated output for an unknown relative speed target", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([
      {
        type: "set-arcade-lives",
        lives: 9,
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    "Increase the hazards' speed.",
    "Change the hazards' speed.",
    "Speed up the hazards.",
    "Increase the rocks' speed.",
    "Speed up the rocks.",
  ])(
    "rejects unrelated output for a noun-form hazard speed request: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([
        {
          type: "set-arcade-lives",
          lives: 9,
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it.each(["Speed up the player.", "Speed up the player named Alex."])(
    "rejects unrelated output for an explicit player speed request: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([
        {
          type: "set-arcade-lives",
          lives: 9,
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it.each([
    {
      prompt: "Rename the rocks to Slower Rocks.",
      label: "Slower Rocks",
    },
    {
      prompt: "Make the rocks be Slower Rocks.",
      label: "Slower Rocks",
    },
    {
      prompt: "Make the rocks be Faster Than Light.",
      label: "Faster Than Light",
    },
    {
      prompt: "Rename the hazards to Slower Hazards.",
      label: "Slower Hazards",
    },
    {
      prompt: "Rename the hazards to Twice as Fast Rocks.",
      label: "Twice As Fast Rocks",
    },
    {
      prompt: "Rename the rocks to Fast and Slower Hazards.",
      label: "Fast and Slower Hazards",
    },
    {
      prompt: "Rename the hazards to Spawn Faster.",
      label: "Spawn Faster",
    },
    {
      prompt: "Rename the hazards to Speed Up the Player.",
      label: "Speed Up the Player",
    },
    {
      prompt: "Change the hazards to Speed Up the Player.",
      label: "Speed Up the Player",
    },
  ])(
    "accepts a supported rename whose new label contains relative-speed wording: $prompt",
    async ({ prompt, label }) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const operations: Array<Record<string, unknown>> = [
        {
          type: "set-arcade-object-label",
          role: "avoid",
          label,
        },
      ];
      stubAnthropicToolOperations(operations);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "operations",
        reply: "I updated your game.",
        envelope: { schemaVersion: 1, operations },
      });
    },
  );

  it.each([
    "Rename the stars to moons and make the icicles slower.",
    "Rename the stars to moons. Make the icicles slower.",
    "Rename the stars to moons, make the icicles slower.",
    "Rename the stars to moons. Increase the hazards' speed.",
  ])(
    "rejects a rename output that omits a separate unknown speed target: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([
        {
          type: "set-arcade-object-label",
          role: "catch",
          label: "Moons",
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it.each([
    "Make hazards faster without changing frequency.",
    "Make hazards faster, not the player.",
  ])(
    "keeps negation after the speed request scoped separately: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const operations: Array<Record<string, unknown>> = [
        {
          type: "change-arcade-hazard-global-speed",
          direction: "increase",
        },
      ];
      stubAnthropicToolOperations(operations);

      await expect(
        pixiAnthropicChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual({
        kind: "operations",
        reply: "I updated your game.",
        envelope: { schemaVersion: 1, operations },
      });
    },
  );

  it("rejects a coordinated list of more than two named hazard targets", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const rocks =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!rocks || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    const icicles = {
      ...structuredClone(rocks),
      id: "icicle-type",
      label: "Icicles",
    };
    const spikes = {
      ...structuredClone(rocks),
      id: "spike-type",
      label: "Spikes",
    };
    arcade.hazards.types.push(icicles, spikes);
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: spikes.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make rocks, icicles, and spikes slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects frequency output when spawn belongs to another object", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-global-speed",
        direction: "increase",
      },
      {
        type: "change-arcade-hazard-frequency",
        direction: "increase",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazards faster and spawn a treasure chest.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each(["wrong-direction", "missing-frequency"] as const)(
    "rejects %s for an explicit speed and frequency request",
    async (outputCase) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([
        {
          type: "change-arcade-hazard-global-speed",
          direction: "increase",
        },
        ...(outputCase === "wrong-direction"
          ? [
              {
                type: "change-arcade-hazard-frequency",
                direction: "increase",
              },
            ]
          : []),
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt: "Make hazards faster and spawn hazards less often.",
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it.each(["move", "fall"])(
    "accepts explicit %s-rate wording for global hazard speed",
    async (movementVerb) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const operation = {
        type: "change-arcade-hazard-global-speed",
        direction: "increase",
      };
      stubAnthropicToolOperations([operation]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt: `Make hazards ${movementVerb} at a faster rate, please.`,
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "operations",
        reply: "I updated your game.",
        envelope: { schemaVersion: 1, operations: [operation] },
      });
    },
  );

  it("accepts an explicit all-kinds global hazard target", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const operation = {
      type: "change-arcade-hazard-global-speed",
      direction: "decrease",
    };
    stubAnthropicToolOperations([operation]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make hazards of every kind move slower.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
  });

  it.each(["global", "named"] as const)(
    "rejects a reversed direction for a %s hazard-speed prompt",
    async (target) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const arcade = outcome.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const hazardType =
        arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
      if (!hazardType) {
        throw new Error("Expected configured arcade hazard type.");
      }
      const operation =
        target === "global"
          ? {
              type: "change-arcade-hazard-global-speed",
              direction: "increase",
            }
          : {
              type: "change-arcade-hazard-type-speed",
              hazardTypeId: hazardType.id,
              direction: "increase",
            };
      stubAnthropicToolOperations([operation]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt:
            target === "global"
              ? "Make hazards slower."
              : `Make the ${hazardType.label.toLowerCase()} slower.`,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it.each([
    {
      name: "unknown named target",
      operations: [
        {
          type: "change-arcade-hazard-type-speed",
          hazardTypeId: "unknown-hazard-type",
          direction: "decrease",
        },
      ],
    },
    {
      name: "multiple speed changes",
      operations: [
        {
          type: "change-arcade-hazard-global-speed",
          direction: "increase",
        },
        {
          type: "change-arcade-hazard-global-speed",
          direction: "increase",
        },
      ],
    },
    {
      name: "invalid global speed direction",
      operations: [
        {
          type: "change-arcade-hazard-global-speed",
          direction: "sideways",
        },
      ],
    },
    {
      name: "invalid named speed direction",
      operations: [
        {
          type: "change-arcade-hazard-type-speed",
          hazardTypeId: "falling-rock-type",
          direction: "sideways",
        },
      ],
    },
  ])("rejects $name from live hazard-speed output", async ({ operations }) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Change hazard speed.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects a named speed output when configured hazard labels are ambiguous", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    arcade.hazards.types.push({
      ...structuredClone(hazardType),
      id: `${hazardType.id}-duplicate-label`,
    });
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: `Make the ${hazardType.label.toLowerCase()} slower.`,
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("prefers the longest contiguous configured hazard label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const rocks =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!rocks || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    rocks.label = "Rocks";
    const fallingRocks = {
      ...structuredClone(rocks),
      id: "falling-rocks-type",
      label: "Falling Rocks",
    };
    arcade.hazards.types.push(fallingRocks);
    const operations: Array<Record<string, unknown>> = [
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: fallingRocks.id,
        direction: "decrease",
      },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make falling rocks slower.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations },
    });
  });

  it("excludes a configured label from the requested speed direction", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Slower Rocks";
    const operations: Array<Record<string, unknown>> = [
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "increase",
      },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the slower rocks faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations },
    });
  });

  it("accepts a named speed request for a short configured label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Ox";
    const operations: Array<Record<string, unknown>> = [
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "increase",
      },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the ox faster.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations },
    });
  });

  it.each(["Speed up the rocks.", "Increase the rocks' speed."])(
    "accepts a named noun-form speed request: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const arcade = outcome.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const hazardType =
        arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
      if (!hazardType) {
        throw new Error("Expected configured arcade hazard type.");
      }
      const operation = {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "increase",
      } as const;
      stubAnthropicToolOperations([operation]);

      await expect(
        pixiAnthropicChattyModelClient({ prompt, document: outcome.document }),
      ).resolves.toEqual({
        kind: "operations",
        reply: "I updated your game.",
        envelope: { schemaVersion: 1, operations: [operation] },
      });
    },
  );

  it.each([
    ["Berries", "berry"],
    ["Cookies", "cookie"],
    ["Shoes", "shoe"],
    ["Toys", "toy"],
  ])(
    "accepts singular %s reference %s",
    async (configuredLabel, singularReference) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid berries",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const arcade = outcome.document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const hazardType =
        arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
      if (!hazardType) {
        throw new Error("Expected configured arcade hazard type.");
      }
      hazardType.label = configuredLabel;
      const operation = {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "increase",
      } as const;
      stubAnthropicToolOperations([operation]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt: `Make the ${singularReference} faster.`,
          document: outcome.document,
        }),
      ).resolves.toEqual({
        kind: "operations",
        reply: "I updated your game.",
        envelope: { schemaVersion: 1, operations: [operation] },
      });
    },
  );

  it("does not turn a short hazard stem into a grammar-word target", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid toys",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Toys";
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "increase",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "I want to go faster.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("accepts a comma inside one configured hazard label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Rocks, Paper";
    const operations: Array<Record<string, unknown>> = [
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "decrease",
      },
    ];
    stubAnthropicToolOperations(operations);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make rock, paper slower.",
        document: outcome.document,
      }),
    ).resolves.toEqual({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations },
    });
  });

  it("rejects non-overlapping configured hazard labels in one speed request", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Icicles";
    const fallingRocks = {
      ...structuredClone(hazardType),
      id: "falling-rocks-type",
      label: "Falling Rocks",
    };
    arcade.hazards.types.push(fallingRocks);
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: fallingRocks.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make icicles, falling rocks slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects a named speed output when configured labels differ only by plural form", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType || arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Rocks";
    arcade.hazards.types.push({
      ...structuredClone(hazardType),
      id: `${hazardType.id}-singular-label`,
      label: "Rock",
    });
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the rocks slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects a named speed output whose valid type ID does not match the prompt", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects a global speed output for a prompt naming one configured type", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-global-speed",
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: `Make the ${hazardType.label.toLowerCase()} slower.`,
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it("rejects a global speed output for an unknown named target", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-global-speed",
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    "Make hazards spawn slower.",
    "Make the icicle hazards slower.",
    "Make those hazards slower.",
    "Make hazards of the icicle type slower.",
    "Make hazards near the player slower.",
    "Make hazards with spikes slower.",
    "Make hazards slower near the player.",
  ])(
    "rejects global speed output for non-global intent: %s",
    async (prompt) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "catch falling stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      stubAnthropicToolOperations([
        {
          type: "change-arcade-hazard-global-speed",
          direction: "decrease",
        },
      ]);

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: outcome.document,
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

  it("rejects a named speed output that matches only part of a configured label", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcade = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const hazardType =
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : null;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard type.");
    }
    hazardType.label = "Falling Rocks";
    stubAnthropicToolOperations([
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: hazardType.id,
        direction: "decrease",
      },
    ]);

    await expect(
      pixiAnthropicChattyModelClient({
        prompt: "Make the falling icicles slower.",
        document: outcome.document,
      }),
    ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
  });

  it.each([
    [
      "Set four simultaneous hazards.",
      { type: "set-arcade-hazard-concurrency", maxConcurrent: 4 },
    ],
    [
      "Show fewer hazards.",
      { type: "change-arcade-hazard-concurrency", direction: "decrease" },
    ],
  ])(
    "rejects unsupported live concurrency output for %s",
    async (prompt, operation) => {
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
                  input: { schemaVersion: 1, operations: [operation] },
                },
              ],
            }),
            { status: 200 },
          );
        }),
      );

      await expect(
        pixiAnthropicChattyModelClient({
          prompt,
          document: createDefaultGameDocument(),
        }),
      ).rejects.toMatchObject({ name: "PixiChattyInvalidEditError" });
    },
  );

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
