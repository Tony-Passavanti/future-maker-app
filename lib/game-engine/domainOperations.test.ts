import { describe, expect, it } from "vitest";

import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import { createDefaultGameDocument } from "./defaultDocument";
import {
  convertDomainOperationsToDocumentOperations,
  parseDomainOperationEnvelope,
} from "./domainOperations";
import { applyGameDocumentOperations } from "./operations";

describe("V1 domain operation helpers", () => {
  it("makes the character move faster", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "make-player-move-faster",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "set-player-move-speed",
        entityId: "player",
        speed: 275,
      },
    ]);
  });

  it("changes arcade starting lives with a bounded domain operation", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-lives",
            lives: 5,
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "set-arcade-lives",
        lives: 5,
      },
    ]);
  });

  it("rejects arcade lives changes outside the bounded range", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-lives",
            lives: 10,
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected out-of-range lives to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].lives",
        }),
      ]),
    );
  });

  it("rejects arcade lives changes when no arcade loop exists", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-lives",
            lives: 5,
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected non-arcade documents to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].arcade-loop",
        }),
      ]),
    );
  });

  it("changes arcade timer duration with a bounded domain operation", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-timer",
            durationSeconds: 45,
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "set-arcade-timer",
        durationSeconds: 45,
        endBehavior: "game-over",
      },
    ]);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(
      applied.ok,
      applied.ok
        ? undefined
        : applied.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    expect(applied.document.systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade-loop",
          timer: {
            durationMs: 45000,
            endBehavior: "game-over",
          },
        }),
      ]),
    );
  });

  it("rejects arcade timer changes outside the bounded range", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-timer",
            durationSeconds: 301,
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected out-of-range timer to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].durationSeconds",
        }),
      ]),
    );
  });

  it("changes arcade difficulty and spawn rate with bounded domain operations", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-difficulty",
            preset: "very-hard",
          },
          {
            type: "change-arcade-difficulty",
            direction: "easier",
          },
          {
            type: "set-arcade-hazard-concurrency",
            maxConcurrent: 3,
          },
          {
            type: "change-arcade-hazard-concurrency",
            direction: "increase",
          },
          {
            type: "set-arcade-hazard-frequency",
            frequencyMultiplier: 1.4,
          },
          {
            type: "change-arcade-hazard-frequency",
            direction: "decrease",
          },
          {
            type: "set-arcade-hazard-global-speed",
            speedMultiplier: 1.2,
          },
          {
            type: "change-arcade-hazard-type-speed",
            hazardTypeId: "falling-rock-type",
            direction: "decrease",
          },
          {
            type: "set-arcade-hazard-movement-variety",
            movementVariety: "straight-only",
          },
          {
            type: "set-arcade-hazard-type-motion",
            hazardTypeId: "falling-rock-type",
            motionProfiles: ["straight"],
          },
          {
            type: "set-arcade-spawn-rate",
            spawnRateMultiplier: 1.25,
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "set-arcade-difficulty",
        preset: "very-hard",
      },
      {
        type: "change-arcade-difficulty",
        direction: "easier",
      },
      {
        type: "set-arcade-hazard-concurrency",
        maxConcurrent: 3,
      },
      {
        type: "change-arcade-hazard-concurrency",
        direction: "increase",
      },
      {
        type: "set-arcade-hazard-frequency",
        frequencyMultiplier: 1.4,
      },
      {
        type: "change-arcade-hazard-frequency",
        direction: "decrease",
      },
      {
        type: "set-arcade-hazard-global-speed",
        speedMultiplier: 1.2,
      },
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: "falling-rock-type",
        direction: "decrease",
      },
      {
        type: "set-arcade-hazard-movement-variety",
        movementVariety: "straight-only",
      },
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: "falling-rock-type",
        motionProfiles: ["straight"],
      },
      {
        type: "set-arcade-spawn-rate",
        spawnRateMultiplier: 1.25,
      },
    ]);
  });

  it("maps relative Chatty difficulty without erasing explicit hazard tuning", () => {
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
    if (!arcade || arcade.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const hazardTypeId = arcade.hazards.types[0]!.id;
    arcade.hazards.types[0]!.spawnWeight = 2;
    arcade.hazards.tuning = {
      maxConcurrent: 3,
      frequencyMultiplier: 1.4,
      globalSpeedMultiplier: 1.2,
      movementVariety: "straight-only",
      types: {
        [hazardTypeId]: {
          speedMultiplier: 0.8,
          motionProfiles: ["straight"],
        },
      },
    };
    const tuningBefore = structuredClone(arcade.hazards.tuning);

    const converted = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [{ type: "change-arcade-difficulty", direction: "harder" }],
      },
    );
    expect(
      converted.ok,
      converted.ok
        ? undefined
        : converted.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
    if (!converted.ok) {
      throw new Error(
        converted.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: converted.operations,
    });
    expect(
      applied.ok,
      applied.ok
        ? undefined
        : applied.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const updatedArcade = applied.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(updatedArcade).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "hard",
          speedMultiplier: 1.25,
          spawnRateMultiplier: 1.25,
        },
        hazards: expect.objectContaining({ tuning: tuningBefore }),
      }),
    );
    expect(updatedArcade?.hazards?.types[0]?.spawnWeight).toBe(2);
  });

  it("applies both global motion-variety steps to a deterministic starter pool", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    let document = outcome.document;

    for (const movementVariety of ["mixed", "varied"] as const) {
      const converted = convertDomainOperationsToDocumentOperations(document, {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-movement-variety",
            movementVariety,
          },
        ],
      });
      if (!converted.ok) {
        throw new Error(
          converted.issues.map((issue) => issue.message).join("\n"),
        );
      }
      const applied = applyGameDocumentOperations(document, {
        schemaVersion: 1,
        operations: converted.operations,
      });
      expect(applied.ok).toBe(true);
      if (!applied.ok) {
        throw new Error(
          applied.issues.map((issue) => issue.message).join("\n"),
        );
      }
      document = applied.document;
    }
  });

  it("maps add more of a named hazard to its weight without adding a type", () => {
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
    if (!arcade || arcade.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const rocks = arcade.hazards.types[0]!;
    const snowballs = {
      ...structuredClone(rocks),
      id: "snowball-type",
      label: "Snowballs",
    };
    arcade.hazards.types.push(snowballs);
    arcade.hazards.pool[1]!.hazardTypeId = snowballs.id;

    const converted = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "increase-arcade-hazard-type-abundance",
            hazardTypeId: snowballs.id,
          },
        ],
      },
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
    const updatedArcade = applied.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(updatedArcade?.hazards?.types).toHaveLength(2);
    expect(
      updatedArcade?.hazards?.tuning?.types?.[snowballs.id]?.spawnWeight,
    ).toBe(2);
    expect(updatedArcade?.hazards?.tuning?.maxConcurrent).toBeUndefined();
  });

  it("maps one-type abundance to one additional concurrent pool member", () => {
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
      arcade?.id === "arcade-loop" ? arcade.hazards?.types[0] : undefined;
    if (!hazardType) {
      throw new Error("Expected configured arcade hazard.");
    }

    const converted = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "increase-arcade-hazard-type-abundance",
            hazardTypeId: hazardType.id,
          },
        ],
      },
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
    const updatedArcade = applied.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(updatedArcade?.hazards?.tuning?.maxConcurrent).toBe(3);
    expect(
      updatedArcade?.hazards?.tuning?.types?.[hazardType.id]?.spawnWeight,
    ).toBeUndefined();
  });

  it("accepts one bounded descriptive request for server-owned hazard type addition", () => {
    const result = parseDomainOperationEnvelope({
      schemaVersion: 1,
      operations: [
        {
          type: "add-arcade-hazard-type",
          descriptionTerms: ["falling branches", "leafy branches"],
        },
      ],
    });

    expect(result).toEqual({
      ok: true,
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "add-arcade-hazard-type",
            descriptionTerms: ["falling branches", "leafy branches"],
          },
        ],
      },
    });
  });

  it.each([
    [[]],
    [["one", "two", "three", "four"]],
    [["https://example.test/branch.png"]],
    [["snowy-summit-courier-snow-clump-01"]],
  ])(
    "rejects unsafe or unbounded hazard type terms: %j",
    (descriptionTerms) => {
      const result = parseDomainOperationEnvelope({
        schemaVersion: 1,
        operations: [{ type: "add-arcade-hazard-type", descriptionTerms }],
      });

      expect(result.ok).toBe(false);
    },
  );

  it.each(["assetId", "entityId", "trustedBaseline"])(
    "rejects model-supplied hazard type addition field %s",
    (field) => {
      const result = parseDomainOperationEnvelope({
        schemaVersion: 1,
        operations: [
          {
            type: "add-arcade-hazard-type",
            descriptionTerms: ["falling branches"],
            [field]: "forged-value",
          },
        ],
      });

      expect(result.ok).toBe(false);
    },
  );

  it("maps add more hazards to concurrency only", () => {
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
    if (!arcade || arcade.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const hazardTypeId = arcade.hazards.types[0]!.id;
    arcade.hazards.types[0]!.spawnWeight = 2;
    arcade.hazards.tuning = {
      maxConcurrent: 1,
      frequencyMultiplier: 1.4,
      globalSpeedMultiplier: 1.2,
      movementVariety: "straight-only",
      types: {
        [hazardTypeId]: {
          speedMultiplier: 0.8,
          motionProfiles: ["straight"],
        },
      },
    };
    const difficultyBefore = structuredClone(arcade.difficulty);
    const tuningBefore = structuredClone(arcade.hazards.tuning);

    const converted = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "change-arcade-hazard-concurrency",
            direction: "increase",
          },
        ],
      },
    );
    expect(
      converted.ok,
      converted.ok
        ? undefined
        : converted.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
    if (!converted.ok) {
      throw new Error(
        converted.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: converted.operations,
    });
    expect(
      applied.ok,
      applied.ok
        ? undefined
        : applied.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const updatedArcade = applied.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(updatedArcade).toEqual(
      expect.objectContaining({
        difficulty: difficultyBefore,
        hazards: expect.objectContaining({
          tuning: { ...tuningBefore, maxConcurrent: 2 },
        }),
      }),
    );
    expect(updatedArcade?.hazards?.types[0]?.spawnWeight).toBe(2);
  });

  it("maps spawn more hazards to frequency only at the domain boundary", () => {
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
    if (!arcade || arcade.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const hazardTypeId = arcade.hazards.types[0]!.id;
    arcade.hazards.types[0]!.spawnWeight = 2;
    arcade.hazards.tuning = {
      maxConcurrent: 3,
      frequencyMultiplier: 1.4,
      globalSpeedMultiplier: 1.2,
      movementVariety: "straight-only",
      types: {
        [hazardTypeId]: {
          speedMultiplier: 0.8,
          motionProfiles: ["straight"],
        },
      },
    };
    const difficultyBefore = structuredClone(arcade.difficulty);
    const tuningBefore = structuredClone(arcade.hazards.tuning);

    const converted = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          { type: "change-arcade-hazard-frequency", direction: "increase" },
        ],
      },
    );
    expect(
      converted.ok,
      converted.ok
        ? undefined
        : converted.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
    if (!converted.ok) {
      throw new Error(
        converted.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: converted.operations,
    });
    expect(
      applied.ok,
      applied.ok
        ? undefined
        : applied.issues.map((issue) => issue.message).join("\n"),
    ).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const updatedArcade = applied.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(updatedArcade).toEqual(
      expect.objectContaining({
        difficulty: difficultyBefore,
        hazards: expect.objectContaining({
          tuning: { ...tuningBefore, frequencyMultiplier: 1.5 },
        }),
      }),
    );
    expect(updatedArcade?.hazards?.types[0]?.spawnWeight).toBe(2);
  });

  it("rejects invalid named and imprecise hazard speed operations", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const unknownType = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-type-speed",
            hazardTypeId: "missing-type",
            speedMultiplier: 1.2,
          },
        ],
      },
    );
    expect(unknownType).toEqual(
      expect.objectContaining({
        ok: false,
        issues: expect.arrayContaining([
          expect.objectContaining({ path: "operations[0].hazardTypeId" }),
        ]),
      }),
    );

    const invalidPrecision = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-global-speed",
            speedMultiplier: 1.95,
          },
        ],
      },
    );
    expect(invalidPrecision.ok).toBe(false);
  });

  it("rejects arcade spawn rate changes when no spawners exist", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected maze-dot arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-spawn-rate",
            spawnRateMultiplier: 0.75,
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected spawn-rate edit without spawners to fail.");
    }
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "invalid_domain_operation",
        path: "operations[0].spawnRateMultiplier",
        message: "Arcade spawn rate changes require spawned arcade objects.",
      }),
    ]);
  });

  it("rejects arcade difficulty changes with unsupported presets", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-difficulty",
            preset: "nightmare",
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected unsupported difficulty to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].preset",
        }),
      ]),
    );
  });

  it("adds arcade checkpoints with a bounded domain operation", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-arcade-checkpoint",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      expect.objectContaining({
        type: "add-arcade-checkpoint",
        sceneId: "arcade-field",
        checkpointId: "arcade-checkpoint-01",
        spawnId: "arcade-checkpoint-spawn-01",
        size: { width: 40, height: 40 },
      }),
    ]);
  });

  it("changes arcade object labels with bounded domain operations", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "Cupcakes",
          },
          {
            type: "set-arcade-object-label",
            role: "avoid",
            label: "Storm Clouds",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "renameEntity",
        entityId: "falling-star",
        name: "Cupcakes",
      },
      {
        type: "renameEntity",
        entityId: "falling-rock",
        name: "Storm Clouds",
      },
      ...[2, 3, 4, 5].map((poolIndex) => ({
        type: "renameEntity" as const,
        entityId: `falling-rock-pool-${poolIndex}`,
        name: "Storm Clouds",
      })),
    ]);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    const entities = applied.document.scenes[0].entities;
    expect(entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "falling-star",
          name: "Cupcakes",
          components: expect.objectContaining({
            arcadeObject: {
              role: "catch",
              scoreDelta: 10,
              lifeDelta: 0,
              resetOnContact: true,
            },
          }),
        }),
        expect.objectContaining({
          id: "falling-rock",
          name: "Storm Clouds",
          components: expect.objectContaining({
            arcadeObject: {
              role: "avoid",
              scoreDelta: 0,
              lifeDelta: -1,
              resetOnContact: true,
            },
          }),
        }),
      ]),
    );
    expect(
      applied.document.systems.find((system) => system.id === "arcade-loop")
        ?.hazards?.types,
    ).toEqual([
      expect.objectContaining({
        id: "falling-rock-type",
        label: "Storm Clouds",
      }),
    ]);
  });

  it("keeps every member of a pooled hazard type aligned after one entity rename", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        {
          type: "renameEntity",
          entityId: "falling-rock-pool-2",
          name: "Storm Clouds",
        },
      ],
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    const arcadeSystem = applied.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const pooledEntityIds = new Set(
      arcadeSystem?.id === "arcade-loop"
        ? arcadeSystem.hazards?.pool.map((member) => member.entityId)
        : [],
    );
    expect(
      applied.document.scenes[0].entities
        .filter((entity) => pooledEntityIds.has(entity.id))
        .map((entity) => entity.name),
    ).toEqual(Array.from({ length: 5 }, () => "Storm Clouds"));
    expect(
      arcadeSystem?.id === "arcade-loop"
        ? arcadeSystem.hazards?.types[0]?.label
        : undefined,
    ).toBe("Storm Clouds");
  });

  it("rejects gameplay-only arcade object labels", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    for (const label of [
      "Worth Ten Points Each",
      "Worth A Lot Of Points",
      "Worth Lots Of Points",
      "Worth The Most Points",
      "Worth Five Points Per Catch",
      "Worth Maximum Points",
      "Worth Bonus Points",
      "Worth Twice As Many Points",
      "10 Points In The Game",
      "10 Points When Caught",
      "10 Points On Hit",
      "Safer To Avoid",
      "More Common",
    ]) {
      const result = convertDomainOperationsToDocumentOperations(
        outcome.document,
        {
          schemaVersion: 1,
          operations: [
            {
              type: "set-arcade-object-label",
              role: "catch",
              label,
            },
          ],
        },
      );

      expect(result).toEqual({
        ok: false,
        issues: [
          {
            path: "operations[0].label",
            code: "invalid_domain_operation",
            message:
              "Domain operation arcade object label must describe the object, not gameplay tuning.",
          },
        ],
      });
    }
  });

  it("allows score-adjacent visual arcade object labels", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "Many Points Of Light",
          },
        ],
      },
    );

    expect(result).toEqual({
      ok: true,
      operations: [
        {
          type: "renameEntity",
          entityId: "falling-star",
          name: "Many Points Of Light",
        },
      ],
    });

    const scoresResult = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "Musical Scores For Piano",
          },
        ],
      },
    );

    expect(scoresResult).toEqual({
      ok: true,
      operations: [
        {
          type: "renameEntity",
          entityId: "falling-star",
          name: "Musical Scores For Piano",
        },
      ],
    });

    const pointShapeResult = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "5 Points Star",
          },
        ],
      },
    );

    expect(pointShapeResult).toEqual({
      ok: true,
      operations: [
        {
          type: "renameEntity",
          entityId: "falling-star",
          name: "5 Points Star",
        },
      ],
    });

    const contextualPointShapeResult =
      convertDomainOperationsToDocumentOperations(outcome.document, {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "5 Points On The Star",
          },
        ],
      });

    expect(contextualPointShapeResult).toEqual({
      ok: true,
      operations: [
        {
          type: "renameEntity",
          entityId: "falling-star",
          name: "5 Points On The Star",
        },
      ],
    });
  });

  it("renames all arcade objects for a requested role", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Tiny Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected maze-dot starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "catch",
            label: "Cupcakes",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "renameEntity",
        entityId: "dot-pellet-a",
        name: "Cupcakes",
      },
      {
        type: "renameEntity",
        entityId: "dot-pellet-b",
        name: "Cupcakes",
      },
      {
        type: "renameEntity",
        entityId: "dot-pellet-c",
        name: "Cupcakes",
      },
    ]);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    const renamedCatchObjects = applied.document.scenes[0].entities.filter(
      (entity) => entity.components.arcadeObject?.role === "catch",
    );
    expect(renamedCatchObjects).toHaveLength(3);
    expect(
      renamedCatchObjects.every((entity) => entity.name === "Cupcakes"),
    ).toBe(true);
  });

  it("makes the character jump higher", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "make-player-jump-higher",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "set-player-jump-height",
        entityId: "player",
        jumpVisualHeight: 96,
      },
    ]);
  });

  it("adds a treasure chest containing a gem", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-treasure-chest-containing-gem",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "add-container",
          sceneId: "forest-crossing",
          closedAssetId: "treasure-chest-closed",
          openAssetId: "treasure-chest-open",
          prompt: "Press Enter to Open",
          rewardItemIds: ["gem-01"],
        }),
      ]),
    );
  });

  it("places a shared catalog decoration in a safe open location", () => {
    const document = createDefaultGameDocument();
    document.assets = document.assets.filter(
      (asset) => asset.id !== "mushroom-cluster-01",
    );
    document.scenes = document.scenes.map((scene) => ({
      ...scene,
      entities: scene.entities.filter(
        (entity) =>
          entity.components.visual?.mode !== "asset" ||
          entity.components.visual.assetId !== "mushroom-cluster-01",
      ),
    }));

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "add-shared-catalog-decoration",
          tags: ["mushroom"],
          aliases: ["mushroom"],
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: "mushroom-cluster-01",
      },
      expect.objectContaining({
        type: "add-asset-decoration",
        sceneId: "forest-crossing",
        entityId: "mushroom-cluster-01-decoration-01",
        assetId: "mushroom-cluster-01",
        name: "Mushroom Cluster",
        size: { width: 48, height: 40 },
      }),
    ]);

    const applied = applyGameDocumentOperations(document, {
      schemaVersion: 1,
      operations: result.operations,
    });

    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    expect(applied.document.assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "mushroom-cluster-01",
          source: expect.objectContaining({
            type: "shared-warehouse",
            catalogAssetId: "mushroom-cluster-01",
            role: "prop",
            styleContract: "pixi-top-down-adventure-v1",
          }),
        }),
      ]),
    );

    const startScene = applied.document.scenes.find(
      (scene) => scene.id === "forest-crossing",
    );
    const decoration = startScene?.entities.find(
      (entity) => entity.id === "mushroom-cluster-01-decoration-01",
    );
    expect(decoration).toEqual(
      expect.objectContaining({
        kind: "decoration",
        components: expect.objectContaining({
          visual: {
            mode: "asset",
            assetId: "mushroom-cluster-01",
            opacity: 1,
          },
        }),
      }),
    );
    const transform = decoration?.components.transform;
    expect(transform).toBeDefined();
    expect(transform!.position.x).toBeGreaterThanOrEqual(0);
    expect(transform!.position.y).toBeGreaterThanOrEqual(0);
    expect(transform!.position.x + transform!.size.width).toBeLessThanOrEqual(
      startScene!.world.size.width,
    );
    expect(transform!.position.y + transform!.size.height).toBeLessThanOrEqual(
      startScene!.world.size.height,
    );
    expect(
      startScene!.entities
        .filter((entity) => entity.id !== decoration!.id)
        .some((entity) =>
          rectanglesOverlap(
            transform!,
            entity.components.transform ?? {
              position: { x: 0, y: 0 },
              size: { width: 0, height: 0 },
            },
          ),
        ),
    ).toBe(false);
  });

  it("changes the player visual only when the catalog asset is a compatible player character", () => {
    const document = createDefaultGameDocument();
    document.assets = document.assets.filter(
      (asset) => asset.id !== "girl-avatar-sprite",
    );

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "change-player-avatar-from-catalog",
          tags: ["girl"],
          aliases: ["girl avatar"],
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: "girl-avatar-sprite",
      },
      {
        type: "changeEntityAsset",
        entityId: "player",
        assetId: "girl-avatar-sprite",
        animation: "idle-down",
      },
    ]);

    const applied = applyGameDocumentOperations(document, {
      schemaVersion: 1,
      operations: result.operations,
    });

    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    expect(applied.document.assets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "girl-avatar-sprite",
          source: expect.objectContaining({
            type: "shared-warehouse",
            catalogAssetId: "girl-avatar-sprite",
            role: "player-character",
            styleContract: "pixi-top-down-adventure-v1",
          }),
        }),
      ]),
    );

    const startScene = applied.document.scenes.find(
      (scene) => scene.id === "forest-crossing",
    );
    const player = startScene?.entities.find(
      (entity) => entity.kind === "player",
    );
    const guide = startScene?.entities.find(
      (entity) => entity.id === "guide-npc",
    );
    expect(player?.components.visual).toEqual({
      mode: "asset",
      assetId: "girl-avatar-sprite",
      animation: "idle-down",
      opacity: 1,
    });
    expect(guide?.components.visual).toEqual(
      expect.objectContaining({
        mode: "asset",
        assetId: "hero-sprite",
      }),
    );

    const rejected = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "change-player-avatar-from-catalog",
          tags: ["mushroom"],
          aliases: ["mushroom"],
        },
      ],
    });

    expect(rejected.ok).toBe(false);
    if (rejected.ok) {
      throw new Error("Expected prop catalog assets to be rejected.");
    }
    expect(rejected.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].catalog",
        }),
      ]),
    );
  });

  it("replaces an arcade collectible with a compatible shared warehouse asset", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const original = outcome.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.components.arcadeObject?.role === "catch");
    if (!original?.components.transform || !original.components.collider) {
      throw new Error("Expected an arcade catch object with collision data.");
    }
    const originalVisual = structuredClone(original.components.visual);

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms: ["glow gem"],
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual([
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: "glow-gem-01",
      },
      {
        type: "changeEntityAsset",
        entityId: original.id,
        assetId: "glow-gem-01",
      },
    ]);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    const changed = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === original.id);
    expect(changed?.components.visual).toEqual(
      expect.objectContaining({ assetId: "glow-gem-01" }),
    );
    expect(changed?.components.arcadeObject).toEqual(
      original.components.arcadeObject,
    );
    expect(changed?.components.collider).toEqual(original.components.collider);
    expect(changed?.components.transform).toEqual({
      ...original.components.transform,
      size: { width: 34, height: 34 },
    });
    expect(original.components.visual).toEqual(originalVisual);
  });

  it("applies compatible entries from one shared theme pack", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch cloud pearls and avoid lightning seeds",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [{ type: "apply-shared-catalog-pack", terms: ["rooftop"] }],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const copiedIds = result.operations.flatMap((operation) =>
      operation.type === "copy-shared-catalog-asset"
        ? [operation.catalogEntryId]
        : [],
    );
    expect(copiedIds).toHaveLength(8);
    expect(copiedIds).toContain("recycler-rover-01");
    expect(copiedIds).toContain("rooftop-sort-bg-01");
    expect(copiedIds.every((id) => id !== "falling-star-01")).toBe(true);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const arcadeEntities = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .filter(
        (entity) =>
          entity.components.playerControl || entity.components.arcadeObject,
      );
    const selectedPackIds = arcadeEntities.map((entity) => {
      const visual = entity.components.visual;
      const asset =
        visual?.mode === "asset"
          ? applied.document.assets.find(
              (candidate) => candidate.id === visual.assetId,
            )
          : undefined;
      return asset?.source?.packId;
    });
    expect(new Set(selectedPackIds)).toEqual(
      new Set(["rooftop-sort-arcade-pack"]),
    );
    const background = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === "generated-arcade-background");
    const backgroundVisual = background?.components.visual;
    const backgroundAsset =
      backgroundVisual?.mode === "asset"
        ? applied.document.assets.find(
            (asset) => asset.id === backgroundVisual.assetId,
          )
        : undefined;
    expect(backgroundAsset?.source?.packId).toBe("rooftop-sort-arcade-pack");
  });

  it("applies coherent presentation assets with a whole-theme replacement", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch cloud pearls and avoid lightning seeds",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const converted = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [{ type: "apply-shared-catalog-pack", terms: ["rooftop"] }],
      },
    );
    expect(converted.ok).toBe(true);
    if (!converted.ok) {
      throw new Error(
        converted.issues.map((issue) => issue.message).join("\n"),
      );
    }
    expect(converted.operations).toEqual(
      expect.arrayContaining([
        {
          type: "set-arcade-presentation",
          presentation: {
            catchEffectAssetId: "recycle-spark-effect-01",
            hazardWarningAssetId: "drop-zone-warning-marker-01",
            scoreIconAssetId: "recycle-score-icon-01",
            livesIconAssetId: "shield-badge-icon-01",
          },
        },
      ]),
    );
    expect(
      converted.operations
        .flatMap((operation) =>
          operation.type === "copy-shared-catalog-asset"
            ? [operation.catalogEntryId]
            : [],
        )
        .sort(),
    ).toEqual(
      [
        "drop-zone-warning-marker-01",
        "paper-star-01",
        "recycle-score-icon-01",
        "recycle-spark-effect-01",
        "recycler-rover-01",
        "rooftop-sort-bg-01",
        "shield-badge-icon-01",
        "sticky-goop-01",
      ].sort(),
    );

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: converted.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const arcadeSystem = applied.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(arcadeSystem).toEqual(
      expect.objectContaining({
        presentation: {
          catchEffectAssetId: "recycle-spark-effect-01",
          hazardWarningAssetId: "drop-zone-warning-marker-01",
          scoreIconAssetId: "recycle-score-icon-01",
          livesIconAssetId: "shield-badge-icon-01",
        },
      }),
    );
    const presentationAssetIds = Object.values(
      arcadeSystem?.id === "arcade-loop"
        ? (arcadeSystem.presentation ?? {})
        : {},
    );
    expect(
      presentationAssetIds.map(
        (assetId) =>
          applied.document.assets.find((asset) => asset.id === assetId)?.source
            ?.packId,
      ),
    ).toEqual(Array(4).fill("rooftop-sort-arcade-pack"));
    expect(applied.document.assets.map((asset) => asset.id)).not.toEqual(
      expect.arrayContaining([
        "sunburst-catch-effect-01",
        "storm-warning-marker-01",
        "score-sun-icon-01",
        "timer-hourglass-icon-01",
      ]),
    );
  });

  it("applies a requested reef theme without requiring optional player coverage", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const originalPlayer = outcome.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.components.playerControl);
    if (!originalPlayer) {
      throw new Error("Expected an arcade player.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "apply-shared-catalog-pack",
            terms: ["reef", "bubble reef"],
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      result.operations.flatMap((operation) =>
        operation.type === "copy-shared-catalog-asset"
          ? [operation.catalogEntryId]
          : [],
      ),
    ).toEqual(["air-bubble-01", "jellyfish-hazard-01", "reef-depth-bg-01"]);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    const changedPlayer = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === originalPlayer.id);
    expect(changedPlayer?.components.visual).toEqual(
      originalPlayer.components.visual,
    );
    const changedThemeEntities = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .filter(
        (entity) =>
          entity.components.arcadeObject ||
          entity.id === "generated-arcade-background",
      );
    expect(changedThemeEntities).toHaveLength(7);
    expect(
      changedThemeEntities.map((entity) => {
        const visual = entity.components.visual;
        return visual?.mode === "asset"
          ? applied.document.assets.find((asset) => asset.id === visual.assetId)
              ?.source?.packId
          : undefined;
      }),
    ).toEqual(Array(7).fill("bubble-reef-arcade-pack"));
  });

  it("adds a shared arcade background when the document has no background entity", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    expect(
      outcome.document.scenes
        .flatMap((scene) => scene.entities)
        .some((entity) => entity.id === "generated-arcade-background"),
    ).toBe(false);

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "background",
            terms: ["crystal cave"],
          },
        ],
      },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual([
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: "crystal-cave-bg-01",
      },
      expect.objectContaining({
        type: "add-asset-decoration",
        entityId: "generated-arcade-background",
        assetId: "crystal-cave-bg-01",
      }),
    ]);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const scene = applied.document.scenes.find(
      (candidate) => candidate.id === applied.document.startSceneId,
    );
    const background = scene?.entities.find(
      (entity) => entity.id === "generated-arcade-background",
    );
    expect(background?.components.visual).toEqual(
      expect.objectContaining({ assetId: "crystal-cave-bg-01" }),
    );
    expect(background?.components.transform).toEqual({
      position: { x: 0, y: 0 },
      size: scene?.world.size,
      layer: 0,
    });
  });

  it("accepts the starter arcade background id for a shared visual replacement", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch cloud pearls and avoid lightning seeds",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    expect(
      outcome.document.scenes
        .flatMap((scene) => scene.entities)
        .some((entity) => entity.id === "arcade-background"),
    ).toBe(true);

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "background",
            entityId: "arcade-background",
            terms: ["crystal cave"],
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual([
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: "crystal-cave-bg-01",
      },
      expect.objectContaining({
        type: "add-asset-decoration",
        entityId: "generated-arcade-background",
        assetId: "crystal-cave-bg-01",
      }),
    ]);
  });

  it("rejects a wrong background entity id when no arcade background exists", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const original = structuredClone(outcome.document);

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "background",
            entityId: "falling-star",
            terms: ["crystal cave"],
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    expect(result).not.toHaveProperty("operations");
    expect(outcome.document).toEqual(original);
    expect(
      outcome.document.scenes
        .flatMap((scene) => scene.entities)
        .filter((entity) => entity.id === "generated-arcade-background"),
    ).toHaveLength(0);
  });

  it("rejects a wrong background entity id when the reserved background exists", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const seed = convertDomainOperationsToDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        {
          type: "replace-visual-from-shared-catalog",
          role: "background",
          terms: ["crystal cave"],
        },
      ],
    });
    if (!seed.ok) {
      throw new Error(seed.issues.map((issue) => issue.message).join("\n"));
    }
    const seeded = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: seed.operations,
    });
    if (!seeded.ok) {
      throw new Error(seeded.issues.map((issue) => issue.message).join("\n"));
    }
    const original = structuredClone(seeded.document);

    const result = convertDomainOperationsToDocumentOperations(
      seeded.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "background",
            entityId: "falling-star",
            terms: ["rooftop"],
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    expect(result).not.toHaveProperty("operations");
    expect(seeded.document).toEqual(original);
    expect(
      seeded.document.scenes
        .flatMap((scene) => scene.entities)
        .filter((entity) => entity.id === "generated-arcade-background"),
    ).toHaveLength(1);
  });

  it("leaves the document unchanged when no compatible shared visual exists", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const original = structuredClone(outcome.document);

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms: ["purple dragon bicycle"],
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    expect(outcome.document).toEqual(original);
  });

  it("rejects asset ids and URLs as shared visual intent", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    for (const term of ["glow-gem-01", "https://example.com/collectible.png"]) {
      const result = convertDomainOperationsToDocumentOperations(
        outcome.document,
        {
          schemaVersion: 1,
          operations: [
            {
              type: "replace-visual-from-shared-catalog",
              role: "collectible",
              terms: [term],
            },
          ],
        },
      );
      expect(result.ok).toBe(false);
    }
  });

  it.each([
    ["collectible", "glow gem 01"],
    ["collectible", "glow_gem_01"],
    ["collectible", "glow gem 01 please"],
    ["collectible", "please glow_gem_01"],
    ["collectible", "glow gem 001"],
    ["collectible", "glow_gem_0001"],
    ["arcade-player-object", "recycler rover 01"],
    ["arcade-player-object", "recycler_rover_01 art"],
    ["arcade-player-object", "recycler rover 00001"],
    ["background", "rooftop_sort_bg_01"],
    ["background", "rooftop sort bg 001 please"],
  ] as const)(
    "rejects normalized catalog id intent for %s: %s",
    (role, term) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "make a game where I catch stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }

      const result = convertDomainOperationsToDocumentOperations(
        outcome.document,
        {
          schemaVersion: 1,
          operations: [
            {
              type: "replace-visual-from-shared-catalog",
              role,
              terms: [term],
            },
          ],
        },
      );

      expect(result.ok).toBe(false);
      expect(result).not.toHaveProperty("operations");
    },
  );

  it.each([
    { label: "3 stars", terms: ["3 stars"] },
    { label: "level 2", terms: ["level 2", "glow gem"] },
  ])("allows legitimate numeric visual descriptions: $label", ({ terms }) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms,
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "copy-shared-catalog-asset" }),
      ]),
    );
  });

  it("preserves the original s-ending background intent", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "background",
            terms: ["flowers"],
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual(
      expect.arrayContaining([
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "garden-lanes-bg-01",
        },
      ]),
    );
  });

  it("matches a shared visual for an ies plural intent", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms: ["berries"],
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual(
      expect.arrayContaining([
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "berry-bloom-01",
        },
      ]),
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
  ])("rejects bare provenance term %s as shared visual intent", (term) => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms: [term],
          },
        ],
      },
    );
    expect(result.ok).toBe(false);
  });

  it.each([undefined, "walk-left"])(
    "rejects arcade player swaps without a compatible current animation (%s)",
    (animation) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "make a game where I catch stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const player = outcome.document.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.components.playerControl);
      if (player?.components.visual?.mode !== "asset") {
        throw new Error("Expected an asset-backed arcade player.");
      }
      player.components.visual = {
        ...player.components.visual,
        ...(animation ? { animation } : {}),
      };
      if (!animation) {
        delete player.components.visual.animation;
      }

      const result = convertDomainOperationsToDocumentOperations(
        outcome.document,
        {
          schemaVersion: 1,
          operations: [
            {
              type: "replace-visual-from-shared-catalog",
              role: "arcade-player-object",
              terms: ["recycler rover"],
            },
          ],
        },
      );
      expect(result.ok).toBe(false);
    },
  );

  it.each([
    [
      "direct replacement",
      {
        type: "replace-visual-from-shared-catalog",
        role: "background",
        terms: ["rooftop"],
      },
    ],
    [
      "whole-theme replacement",
      { type: "apply-shared-catalog-pack", terms: ["rooftop"] },
    ],
  ] as const)(
    "preserves a full-scene reserved background size during %s",
    (_label, operation) => {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Star Catcher",
        prompt: "make a game where I catch stars and avoid rocks",
        ageBand: "8-10",
      });
      if (outcome.kind !== "create") {
        throw new Error("Expected arcade starter prompt creation.");
      }
      const startScene = outcome.document.scenes.find(
        (scene) => scene.id === outcome.document.startSceneId,
      );
      if (!startScene) {
        throw new Error("Expected arcade start scene.");
      }
      startScene.world.size = { width: 900, height: 700 };

      const seed = convertDomainOperationsToDocumentOperations(
        outcome.document,
        {
          schemaVersion: 1,
          operations: [
            {
              type: "replace-visual-from-shared-catalog",
              role: "background",
              terms: ["crystal cave"],
            },
          ],
        },
      );
      if (!seed.ok) {
        throw new Error(seed.issues.map((issue) => issue.message).join("\n"));
      }
      const seeded = applyGameDocumentOperations(outcome.document, {
        schemaVersion: 1,
        operations: seed.operations,
      });
      if (!seeded.ok) {
        throw new Error(seeded.issues.map((issue) => issue.message).join("\n"));
      }

      const converted = convertDomainOperationsToDocumentOperations(
        seeded.document,
        { schemaVersion: 1, operations: [operation] },
      );
      expect(converted.ok).toBe(true);
      if (!converted.ok) {
        throw new Error(
          converted.issues.map((issue) => issue.message).join("\n"),
        );
      }
      const applied = applyGameDocumentOperations(seeded.document, {
        schemaVersion: 1,
        operations: converted.operations,
      });
      expect(applied.ok).toBe(true);
      if (!applied.ok) {
        throw new Error(
          applied.issues.map((issue) => issue.message).join("\n"),
        );
      }
      const background = applied.document.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.id === "generated-arcade-background");
      expect(background?.components.transform).toEqual({
        position: { x: 0, y: 0 },
        size: { width: 900, height: 700 },
        layer: 0,
      });
    },
  );

  it("still applies trusted catalog size to a non-background shared swap", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "make a game where I catch stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const collectible = outcome.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.components.arcadeObject?.role === "catch");
    if (!collectible?.components.transform) {
      throw new Error("Expected an arcade collectible target.");
    }
    collectible.components.transform.size = { width: 99, height: 77 };

    const converted = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "collectible",
            terms: ["glow gem"],
          },
        ],
      },
    );
    if (!converted.ok) {
      throw new Error(
        converted.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: converted.operations,
    });
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const changed = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === collectible.id);
    expect(changed?.components.transform?.size).toEqual({
      width: 34,
      height: 34,
    });
  });

  it("replaces the adventure player with the advertised animated reef diver", () => {
    const document = createDefaultGameDocument();
    const originalPlayer = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "player");
    expect(originalPlayer?.components.visual).toEqual(
      expect.objectContaining({ animation: "idle-down" }),
    );

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "replace-visual-from-shared-catalog",
          role: "player-character",
          terms: ["reef diver"],
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual([
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: "coral-cove-diver-01",
      },
      {
        type: "changeEntityAsset",
        entityId: originalPlayer?.id,
        assetId: "coral-cove-diver-01",
        animation: "idle-down",
      },
    ]);

    const applied = applyGameDocumentOperations(document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const changedPlayer = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === originalPlayer?.id);
    expect(changedPlayer?.components.visual).toEqual(
      expect.objectContaining({
        assetId: "coral-cove-diver-01",
        animation: "idle-down",
      }),
    );
  });

  it("replaces a named bundled adventure decoration with a compatible shared prop", () => {
    const document = createDefaultGameDocument();
    const originalBush = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === "bush-01");
    const untouchedBush = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === "bush-02");
    expect(originalBush?.components.visual).toEqual(
      expect.objectContaining({ assetId: "bush-01" }),
    );

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "replace-visual-from-shared-catalog",
          role: "prop",
          entityId: "bush-01",
          terms: ["coral lantern"],
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual([
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: "coral-lantern-01",
      },
      {
        type: "changeEntityAsset",
        entityId: "bush-01",
        assetId: "coral-lantern-01",
      },
    ]);

    const applied = applyGameDocumentOperations(document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const changedBush = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === "bush-01");
    const stillUntouchedBush = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === "bush-02");
    expect(changedBush?.components.visual).toEqual(
      expect.objectContaining({ assetId: "coral-lantern-01" }),
    );
    expect(stillUntouchedBush).toEqual(untouchedBush);
  });

  it("replaces a shared prop visual attached to an adventure goal entity", () => {
    const copied = applyGameDocumentOperations(createDefaultGameDocument(), {
      schemaVersion: 1,
      operations: [
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "tide-door-01",
        },
      ],
    });
    expect(copied.ok).toBe(true);
    if (!copied.ok) {
      throw new Error(copied.issues.map((issue) => issue.message).join("\n"));
    }
    const goal = copied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "goal");
    if (!goal) {
      throw new Error("Expected an adventure goal entity.");
    }
    goal.components.visual = {
      mode: "asset",
      assetId: "tide-door-01",
      opacity: 1,
    };

    const result = convertDomainOperationsToDocumentOperations(
      copied.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "replace-visual-from-shared-catalog",
            role: "prop",
            entityId: goal.id,
            terms: ["moon gate"],
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    expect(result.operations).toEqual([
      {
        type: "copy-shared-catalog-asset",
        catalogEntryId: "moon-gate-01",
      },
      {
        type: "changeEntityAsset",
        entityId: goal.id,
        assetId: "moon-gate-01",
      },
    ]);
  });

  it("replaces only the named compatible adventure NPC visual", () => {
    const document = createDefaultGameDocument();
    const guide = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === "guide-npc");
    if (!guide?.components.collider || !guide.components.transform) {
      throw new Error("Expected the default guide NPC.");
    }
    const originalCollider = structuredClone(guide.components.collider);

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "replace-visual-from-shared-catalog",
          role: "npc",
          entityId: "guide-npc",
          terms: ["garden robot"],
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const applied = applyGameDocumentOperations(document, {
      schemaVersion: 1,
      operations: result.operations,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const changedGuide = applied.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === "guide-npc");
    expect(changedGuide?.components.visual).toEqual(
      expect.objectContaining({ assetId: "garden-helper-robot-01" }),
    );
    expect(changedGuide?.components.transform?.size).toEqual({
      width: 42,
      height: 48,
    });
    expect(changedGuide?.components.collider).toEqual(originalCollider);
  });

  it("adds a key-door quest with a bounded domain operation", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dragon Fire",
      prompt: "make a story game about a dragon who lost its fire",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected supported starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-key-door-quest",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "add-inventory-item",
        itemId: "quest-key-01",
        name: "Quest Key",
        assetId: "gem-01",
        description: "A key that opens the locked gate.",
      },
      expect.objectContaining({
        type: "add-inventory-pickup",
        sceneId: "story-starter",
        entityId: "key-pickup-01",
        itemId: "quest-key-01",
        prompt: "Pick up Quest Key",
      }),
      {
        type: "set-goal-required-item",
        sceneId: "story-starter",
        entityId: "story-goal",
        requiredItemId: "quest-key-01",
        lockedPrompt: "The locked gate needs the Quest Key.",
        successPrompt: "You opened the locked gate.",
        visualAssetId: "signpost-01",
      },
    ]);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });

    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    expect(applied.document.inventory.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "quest-key-01",
          name: "Quest Key",
        }),
      ]),
    );
    expect(applied.document.scenes[0].entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "key-pickup-01",
          components: expect.objectContaining({
            inventoryPickup: { itemId: "quest-key-01" },
          }),
        }),
        expect.objectContaining({
          id: "story-goal",
          components: expect.objectContaining({
            visual: expect.objectContaining({
              mode: "asset",
              assetId: "signpost-01",
            }),
            goal: expect.objectContaining({
              requiredItemId: "quest-key-01",
            }),
          }),
        }),
      ]),
    );
  });

  it("sets key-door support text on the existing guide", () => {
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

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "set-key-door-support-text",
            lines: [
              "Look for the Silver Key near the path.",
              "Bring it back to the Garden Gate.",
            ],
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "set-dialogue-lines",
        sceneId: "key-door-starter",
        entityId: "key-door-guide",
        lines: [
          "Look for the Silver Key near the path.",
          "Bring it back to the Garden Gate.",
        ],
      },
    ]);

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });

    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    expect(
      applied.document.scenes[0].entities.find(
        (entity) => entity.id === "key-door-guide",
      )?.components.dialogue?.lines,
    ).toEqual([
      "Look for the Silver Key near the path.",
      "Bring it back to the Garden Gate.",
    ]);
  });

  it("falls back when fixed key-door quest pickup slots are occupied", () => {
    const document = createDefaultGameDocument();
    const startScene = document.scenes[0];
    const fixedKeySlots = [
      { x: 320, y: 224 },
      { x: 256, y: 288 },
      { x: 384, y: 288 },
      { x: 224, y: 160 },
      { x: 448, y: 160 },
    ];

    startScene.entities.push(
      ...fixedKeySlots.map((position, index) => ({
        id: `key-slot-blocker-${index + 1}`,
        name: "Key Slot Blocker",
        kind: "solid" as const,
        components: {
          transform: {
            position,
            size: { width: 32, height: 32 },
            layer: 10,
          },
          visual: {
            mode: "primitive" as const,
            shape: "rectangle" as const,
            color: "#111827",
            opacity: 1,
          },
          collider: {
            shape: "rectangle" as const,
            offset: { x: 0, y: 0 },
            isTrigger: false,
          },
          solid: {
            blocksMovement: true as const,
          },
        },
      })),
    );

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "add-key-door-quest",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const pickupOperation = result.operations.find(
      (operation) => operation.type === "add-inventory-pickup",
    );
    expect(pickupOperation?.type).toBe("add-inventory-pickup");
    if (pickupOperation?.type !== "add-inventory-pickup") {
      throw new Error("Expected add-inventory-pickup operation.");
    }

    expect(fixedKeySlots).not.toContainEqual(pickupOperation.position);
  });

  it("returns a repair proposal when an existing key is unavailable", () => {
    const document = createDefaultGameDocument();
    document.inventory.items.push({
      id: "moon-key",
      name: "Moon Key",
      assetId: "gem-01",
    });

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "set-goal-required-existing-item",
          itemId: "moon-key",
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected unavailable key operation to fail.");
    }
    expect(result.operations).toEqual([
      {
        type: "set-goal-required-item",
        sceneId: "forest-crossing",
        entityId: "northeast-exit",
        requiredItemId: "moon-key",
        lockedPrompt: "The locked gate needs the Moon Key.",
        successPrompt: "You opened the locked gate.",
        visualAssetId: "signpost-01",
      },
    ]);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_required_item_source",
        }),
      ]),
    );
  });

  it("repairs a broken key-door loop with a bounded domain operation", () => {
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

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "repair-missing-key-for-goal",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      expect.objectContaining({
        type: "repair-missing-key-for-goal",
        sceneId: "forest-crossing",
        entityId: "northeast-exit",
        pickupEntityId: "key-pickup-01",
        prompt: "Pick up Moon Key",
      }),
    ]);

    const applied = applyGameDocumentOperations(document, {
      schemaVersion: 1,
      operations: result.operations,
    });

    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    expect(applied.document.scenes[0].entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "key-pickup-01",
          components: expect.objectContaining({
            inventoryPickup: { itemId: "moon-key" },
          }),
        }),
      ]),
    );
  });

  it("repairs a missing key item when a matching pickup already exists", () => {
    const document = createDefaultGameDocument();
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
    document.scenes[0].entities.push({
      id: "existing-moon-key-pickup",
      name: "Moon Key",
      kind: "item",
      components: {
        transform: {
          position: { x: 96, y: 1056 },
          size: { width: 32, height: 32 },
          layer: 10,
        },
        visual: {
          mode: "asset",
          assetId: "gem-01",
          opacity: 1,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        interaction: {
          prompt: "Pick up Moon Key",
          action: "collectItem",
        },
        inventoryPickup: {
          itemId: "moon-key",
        },
      },
    });

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "repair-missing-key-for-goal",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "repair-missing-key-for-goal",
        sceneId: "forest-crossing",
        entityId: "northeast-exit",
        itemName: "Moon Key",
        assetId: "gem-01",
      },
    ]);
  });

  it("rejects proposal repairs when the source already has a broken key-door issue", () => {
    const document = createDefaultGameDocument();
    document.inventory.items.push({
      id: "moon-key",
      name: "Moon Key",
      assetId: "gem-01",
    });
    const existingGoal = document.scenes[0].entities.find(
      (entity) => entity.id === "northeast-exit",
    );
    if (!existingGoal?.components.goal) {
      throw new Error("Default document is missing the northeast goal.");
    }
    existingGoal.components.goal = {
      ...existingGoal.components.goal,
      requiredItemId: "moon-key",
      lockedPrompt: "The locked gate needs the Moon Key.",
    };
    document.scenes[0].entities.push({
      id: "south-exit",
      name: "South Exit",
      kind: "goal",
      components: {
        transform: {
          position: { x: 96, y: 1184 },
          size: { width: 64, height: 64 },
          layer: 8,
        },
        collider: {
          shape: "rectangle",
          offset: { x: 0, y: 0 },
          isTrigger: true,
        },
        goal: {},
      },
    });

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "repair-missing-key-for-goal",
          sceneId: "forest-crossing",
          goalEntityId: "south-exit",
          requiredItemId: "moon-key",
          lockedPrompt: "The locked gate needs the Moon Key.",
          successPrompt: "You opened the locked gate.",
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected forged proposal repair to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "missing_required_item_source",
        }),
      ]),
    );
    expect(result).not.toHaveProperty("operations");
  });

  it("falls back to existing assets when generated chest assets are absent", () => {
    const document = createDefaultGameDocument();
    document.scenes = document.scenes.map((scene) => ({
      ...scene,
      entities: scene.entities.filter(
        (entity) => entity.id !== "treasure-chest-01",
      ),
    }));
    document.assets = document.assets.filter(
      (asset) =>
        !["treasure-chest-closed", "treasure-chest-open"].includes(asset.id),
    );

    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "add-treasure-chest-containing-gem",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "add-container",
          closedAssetId: "hero-sprite",
          openAssetId: "hero-sprite",
        }),
      ]),
    );
  });

  it("places a generated treasure chest away from existing interactables", () => {
    const document = createDefaultGameDocument();
    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "add-treasure-chest-containing-gem",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const addContainerOperation = result.operations.find(
      (operation) => operation.type === "add-container",
    );
    expect(addContainerOperation?.type).toBe("add-container");
    if (addContainerOperation?.type !== "add-container") {
      throw new Error("Expected an add-container operation.");
    }

    const generatedBounds = {
      position: addContainerOperation.position,
      size: { width: 56, height: 40 },
    };
    const existingInteractionBounds = document.scenes[0].entities
      .filter((entity) => entity.components.interaction)
      .map((entity) => ({
        position: entity.components.transform!.position,
        size: entity.components.transform!.size,
      }));

    expect(
      existingInteractionBounds.some((bounds) =>
        rectanglesOverlap(generatedBounds, bounds),
      ),
    ).toBe(false);
  });

  it("places generated treasure chests away from solid colliders", () => {
    const document = createDefaultGameDocument();
    const result = convertDomainOperationsToDocumentOperations(document, {
      schemaVersion: 1,
      operations: [
        {
          type: "add-treasure-chest-containing-gem",
        },
        {
          type: "add-treasure-chest-containing-gem",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const addContainerOperations = result.operations.filter(
      (operation) => operation.type === "add-container",
    );
    const solidBounds = document.scenes[0].entities
      .filter((entity) => entity.components.solid)
      .map((entity) => {
        const transform = entity.components.transform!;
        const collider = entity.components.collider;

        return {
          position: {
            x: transform.position.x + (collider?.offset.x ?? 0),
            y: transform.position.y + (collider?.offset.y ?? 0),
          },
          size:
            collider?.shape === "rectangle" && collider.size
              ? collider.size
              : transform.size,
        };
      });

    expect(
      addContainerOperations.some((operation) =>
        solidBounds.some((bounds) =>
          rectanglesOverlap(
            { position: operation.position, size: { width: 56, height: 40 } },
            bounds,
          ),
        ),
      ),
    ).toBe(false);
  });

  it("places generated treasure chests inside small prompt-built worlds", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dragon Rescue",
      prompt: "make a story game about a dragon who lost its fire",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected supported starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-treasure-chest-containing-gem",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const applied = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: result.operations,
    });

    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }

    const startScene = applied.document.scenes.find(
      (scene) => scene.id === applied.document.startSceneId,
    );
    const treasureChest = startScene?.entities.find(
      (entity) => entity.kind === "container",
    );
    const transform = treasureChest?.components.transform;

    expect(transform).toBeDefined();
    if (!startScene || !transform) {
      throw new Error(
        "Expected a generated treasure chest in the start scene.",
      );
    }

    expect(transform.position.x).toBeGreaterThanOrEqual(0);
    expect(transform.position.y).toBeGreaterThanOrEqual(0);
    expect(transform.position.x + transform.size.width).toBeLessThanOrEqual(
      startScene.world.size.width,
    );
    expect(transform.position.y + transform.size.height).toBeLessThanOrEqual(
      startScene.world.size.height,
    );
  });

  it("rejects treasure chest placement when no safe candidate remains", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: Array.from({ length: 7 }, () => ({
          type: "add-treasure-chest-containing-gem" as const,
        })),
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected occupied chest candidates to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: expect.stringMatching(/^operations\[\d+\]\.position$/),
        }),
      ]),
    );
  });

  it("adds a new level that looks like a night time forest", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-night-forest-scene",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "add-scene-from-template",
        sceneId: "night-forest-01",
        name: "Night Forest",
        themeId: "night-forest",
        sourceSceneId: "forest-crossing",
      },
      {
        type: "connect-scenes",
        fromSceneId: "forest-crossing",
        exitId: "northeast-exit",
        toSceneId: "night-forest-01",
        targetSpawnId: "player-start",
      },
    ]);
  });

  it("adds a night forest scene from prompt-built starter documents", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dragon Fire",
      prompt: "make a story game about a dragon who lost its fire",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected supported starter prompt creation.");
    }

    const result = convertDomainOperationsToDocumentOperations(
      outcome.document,
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-night-forest-scene",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    expect(result.operations).toEqual([
      {
        type: "add-scene-from-template",
        sceneId: "night-forest-01",
        name: "Night Forest",
        themeId: "night-forest",
        sourceSceneId: "story-starter",
      },
      {
        type: "connect-scenes",
        fromSceneId: "story-starter",
        exitId: "story-exit",
        toSceneId: "night-forest-01",
        targetSpawnId: "player-start",
      },
    ]);
  });

  it("rejects unsupported domain operations without throwing", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "write-arbitrary-script",
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected unsupported domain operations to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].type",
        }),
      ]),
    );
  });

  it("rejects malformed optional scene ids", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-treasure-chest-containing-gem",
            sceneId: 42,
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected malformed scene ids to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].sceneId",
        }),
      ]),
    );
  });

  it("rejects blank optional scene ids", () => {
    const sceneResult = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-treasure-chest-containing-gem",
            sceneId: "",
          },
        ],
      },
    );

    expect(sceneResult.ok).toBe(false);
    if (sceneResult.ok) {
      throw new Error("Expected blank scene ids to fail.");
    }

    expect(sceneResult.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].sceneId",
        }),
      ]),
    );

    const fromSceneResult = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-night-forest-scene",
            fromSceneId: " ",
          },
        ],
      },
    );

    expect(fromSceneResult.ok).toBe(false);
    if (fromSceneResult.ok) {
      throw new Error("Expected blank fromScene ids to fail.");
    }

    expect(fromSceneResult.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[0].fromSceneId",
        }),
      ]),
    );
  });

  it("rejects night forest connections when no unconnected exit remains", () => {
    const result = convertDomainOperationsToDocumentOperations(
      createDefaultGameDocument(),
      {
        schemaVersion: 1,
        operations: [
          {
            type: "add-night-forest-scene",
          },
          {
            type: "add-night-forest-scene",
          },
        ],
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected already-connected exits to fail.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_domain_operation",
          path: "operations[1].exitId",
        }),
      ]),
    );
  });
});

const rectanglesOverlap = (
  first: {
    position: { x: number; y: number };
    size: { width: number; height: number };
  },
  second: {
    position: { x: number; y: number };
    size: { width: number; height: number };
  },
) =>
  first.position.x < second.position.x + second.size.width &&
  first.position.x + first.size.width > second.position.x &&
  first.position.y < second.position.y + second.size.height &&
  first.position.y + first.size.height > second.position.y;
