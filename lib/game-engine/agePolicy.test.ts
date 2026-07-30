import { describe, expect, it } from "vitest";

import {
  filterDomainOperationsForAgePolicy,
  prepareDocumentForAgePolicy,
  YOUNG_ARCADE_DIFFICULTY,
  YOUNG_ARCADE_POLICY_GUIDANCE,
} from "./agePolicy";
import { createDefaultGameDocument } from "./defaultDocument";
import { normalizeGameDocument } from "./document";
import type { DomainOperationEnvelope } from "./domainOperations";
import { applyGameDocumentOperation } from "./operations";
import { buildStarterPromptCreationOutcome } from "../starter-prompts/starterGeneration";

function youngArcadeDocument() {
  return youngArcadeDocumentFor(
    "Star Catcher",
    "catch falling stars and avoid rocks",
  );
}

function youngArcadeDocumentFor(gameName: string, prompt: string) {
  const outcome = buildStarterPromptCreationOutcome({
    gameName,
    prompt,
    ageBand: "5-7",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected a young arcade fixture.");
  }
  return outcome.document;
}

describe("young arcade age policy", () => {
  it("preserves structured validation issues for an invalid proposal", () => {
    const candidate = youngArcadeDocument();
    candidate.schemaVersion = "invalid" as typeof candidate.schemaVersion;

    expect(
      prepareDocumentForAgePolicy({
        candidate,
        currentDocument: null,
        ageBand: "5-7",
      }),
    ).toEqual({
      ok: false,
      error: "Invalid game document.",
      issues: expect.arrayContaining([
        expect.objectContaining({ path: "schemaVersion" }),
      ]),
    });
  });

  it("rejects an untrusted first young arcade save with forged matching geometry", () => {
    const candidate = youngArcadeDocument();
    const player = candidate.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "player");
    if (player?.components.collider?.shape !== "rectangle") {
      throw new Error("Expected a rectangular young player collider.");
    }
    if (!player.components.transform) {
      throw new Error("Expected a young player transform.");
    }
    player.components.transform.size = { width: 200, height: 200 };
    player.components.collider.size = { width: 200, height: 200 };

    expect(
      prepareDocumentForAgePolicy({
        candidate,
        currentDocument: null,
        ageBand: "5-7",
      }),
    ).toEqual({
      ok: false,
      error: "Could not verify this game's age settings.",
    });
  });

  it("accepts a first young arcade save only when it matches a trusted server baseline", () => {
    const candidate = youngArcadeDocument();
    const normalized = normalizeGameDocument(candidate);
    if (!normalized.ok) {
      throw new Error("Expected a valid young arcade fixture.");
    }

    expect(
      prepareDocumentForAgePolicy({
        candidate,
        currentDocument: null,
        ageBand: "5-7",
        trustedInitialDocument: structuredClone(candidate),
      }),
    ).toEqual({ ok: true, document: normalized.document });
  });

  it.each([
    {
      mode: "soft-shooter",
      gameName: "Bubble Patrol",
      prompt:
        "Create an arcade shooter where a spaceship shoots paint blobs at asteroids and saves stars.",
    },
    {
      mode: "maze-dot",
      gameName: "Tiny Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
    },
  ])(
    "accepts a trusted first young $mode starter",
    ({ mode, gameName, prompt }) => {
      const candidate = youngArcadeDocumentFor(gameName, prompt);

      const result = prepareDocumentForAgePolicy({
        candidate,
        currentDocument: null,
        ageBand: "5-7",
        trustedInitialDocument: structuredClone(candidate),
      });

      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error(result.error);
      }
      expect(
        result.document.systems.find((system) => system.id === "arcade-loop"),
      ).toMatchObject({ mode, difficulty: YOUNG_ARCADE_DIFFICULTY });
    },
  );

  it.each([
    {
      mode: "soft-shooter",
      gameName: "Bubble Patrol",
      prompt:
        "Create an arcade shooter where a spaceship shoots paint blobs at asteroids and saves stars.",
      tamper(candidate: ReturnType<typeof youngArcadeDocument>) {
        const projectile = candidate.scenes
          .flatMap((scene) => scene.entities)
          .find((entity) => entity.components.projectileMotion);
        const hazard = candidate.scenes
          .flatMap((scene) => scene.entities)
          .find((entity) => entity.components.arcadeObject?.role === "avoid");
        if (
          !projectile?.components.projectileMotion ||
          !hazard?.components.spawner ||
          !hazard.components.fallingMotion
        ) {
          throw new Error("Expected soft-shooter execution components.");
        }
        projectile.components.projectileMotion.speedY = -500;
        hazard.components.spawner.intervalMs = 300;
        hazard.components.fallingMotion.speedY = 500;
      },
    },
    {
      mode: "maze-dot",
      gameName: "Tiny Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      tamper(candidate: ReturnType<typeof youngArcadeDocument>) {
        const patrol = candidate.scenes
          .flatMap((scene) => scene.entities)
          .find((entity) => entity.components.patrolMotion);
        if (!patrol?.components.patrolMotion) {
          throw new Error("Expected a maze patrol component.");
        }
        patrol.components.patrolMotion.speed = 300;
      },
    },
  ])(
    "restores server-owned $mode execution fields on a later young save",
    ({ gameName, prompt, tamper }) => {
      const current = youngArcadeDocumentFor(gameName, prompt);
      const candidate = structuredClone(current);
      tamper(candidate);

      const result = prepareDocumentForAgePolicy({
        candidate,
        currentDocument: current,
        ageBand: "5-7",
      });

      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error(result.error);
      }
      for (const currentEntity of current.scenes.flatMap(
        (scene) => scene.entities,
      )) {
        const resultEntity = result.document.scenes
          .flatMap((scene) => scene.entities)
          .find((entity) => entity.id === currentEntity.id);
        expect(resultEntity?.components.projectileMotion).toEqual(
          currentEntity.components.projectileMotion,
        );
        expect(resultEntity?.components.spawner).toMatchObject(
          currentEntity.components.spawner ?? {},
        );
        expect(resultEntity?.components.fallingMotion).toEqual(
          currentEntity.components.fallingMotion,
        );
        expect(resultEntity?.components.patrolMotion).toEqual(
          currentEntity.components.patrolMotion,
        );
      }
    },
  );

  it("restores the complete server-owned young profile and protected geometry", () => {
    const current = youngArcadeDocument();
    const candidate = structuredClone(current);
    const arcade = candidate.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const currentArcade = current.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcade?.hazards || !currentArcade?.hazards) {
      throw new Error("Expected an arcade hazard fixture.");
    }
    arcade.difficulty = {
      preset: "very-hard",
      speedMultiplier: 2,
      spawnRateMultiplier: 2,
    };
    arcade.hazards.tuning = {
      maxConcurrent: 5,
      frequencyMultiplier: 2,
      globalSpeedMultiplier: 2,
      movementVariety: "straight-only",
      types: {
        [arcade.hazards.types[0].id]: {
          speedMultiplier: 2,
          motionProfiles: ["straight"],
        },
      },
    };
    arcade.hazards.types[0].baseSpeed = 500;
    arcade.hazards.types[0].speedVariation = 0.25;
    const protectedCandidate = candidate.scenes[0].entities.find(
      (entity) => entity.components.arcadeObject?.role === "avoid",
    );
    const protectedCurrent = current.scenes[0].entities.find(
      (entity) => entity.id === protectedCandidate?.id,
    );
    const player = candidate.scenes[0].entities.find(
      (entity) => entity.kind === "player",
    );
    const currentHazard = current.scenes[0].entities.find(
      (entity) => entity.components.arcadeObject?.role === "avoid",
    );
    if (
      !protectedCandidate?.components.transform ||
      !protectedCandidate.components.collider ||
      !protectedCurrent?.components.transform ||
      !player?.components.playerControl ||
      !currentHazard?.components.spawner ||
      !protectedCandidate.components.spawner ||
      !protectedCandidate.components.arcadeObject
    ) {
      throw new Error("Expected protected arcade geometry.");
    }
    protectedCandidate.components.transform.size = { width: 20, height: 20 };
    protectedCandidate.components.collider = {
      shape: "rectangle",
      size: { width: 20, height: 20 },
      offset: { x: 0, y: 0 },
      isTrigger: true,
    };
    player.components.playerControl.speed = 900;
    protectedCandidate.components.spawner.intervalMs = 300;
    protectedCandidate.components.arcadeObject.lifeDelta = -5;

    const result = prepareDocumentForAgePolicy({
      candidate,
      currentDocument: current,
      ageBand: "5-7",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.error);
    }
    const resultArcade = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const resultProtected = result.document.scenes[0].entities.find(
      (entity) => entity.id === protectedCandidate.id,
    );
    const resultPlayer = result.document.scenes[0].entities.find(
      (entity) => entity.kind === "player",
    );
    expect(resultArcade?.difficulty).toEqual(YOUNG_ARCADE_DIFFICULTY);
    expect(resultArcade?.hazards?.tuning).toEqual({
      maxConcurrent: 1,
      movementVariety: "straight-only",
    });
    expect(resultArcade?.hazards?.types[0]).toMatchObject({
      baseSpeed: currentArcade.hazards.types[0].baseSpeed,
      speedVariation: currentArcade.hazards.types[0].speedVariation,
    });
    expect(resultPlayer?.components.playerControl?.speed).toBe(220);
    expect(resultProtected?.components.transform?.size).toEqual(
      protectedCurrent.components.transform.size,
    );
    expect(resultProtected?.components.collider).toEqual(
      protectedCurrent.components.collider,
    );
    expect(resultProtected?.components.spawner).toMatchObject(
      currentHazard.components.spawner,
    );
    expect(resultProtected?.components.arcadeObject).toEqual(
      currentHazard.components.arcadeObject,
    );
  });

  it("fails closed when a protected arcade entity is removed", () => {
    const current = youngArcadeDocument();
    const candidate = structuredClone(current);
    candidate.scenes[0].entities = candidate.scenes[0].entities.filter(
      (entity) => entity.components.arcadeObject?.role !== "avoid",
    );

    expect(
      prepareDocumentForAgePolicy({
        candidate,
        currentDocument: current,
        ageBand: "5-7",
      }),
    ).toMatchObject({
      ok: false,
      error: "Invalid game document.",
    });
  });

  it("fails closed when an existing young arcade system is removed", () => {
    const current = youngArcadeDocument();
    const candidate = structuredClone(current);
    candidate.systems = candidate.systems.filter(
      (system) => system.id !== "arcade-loop",
    );
    candidate.scenes[0].entities = candidate.scenes[0].entities.filter(
      (entity) => !entity.components.arcadeObject,
    );

    expect(
      prepareDocumentForAgePolicy({
        candidate,
        currentDocument: current,
        ageBand: "5-7",
      }),
    ).toEqual({
      ok: false,
      error: "Could not verify this game's age settings.",
    });
  });

  it("materializes effective collider geometry for a persisted legacy young game", () => {
    const current = youngArcadeDocument();
    for (const entity of current.scenes
      .flatMap((scene) => scene.entities)
      .filter((candidate) => Boolean(candidate.components.arcadeObject))) {
      if (entity.components.collider?.shape === "rectangle") {
        delete entity.components.collider.size;
      } else if (entity.components.collider?.shape === "circle") {
        delete entity.components.collider.radius;
      }
    }
    const candidate = structuredClone(current);

    const result = prepareDocumentForAgePolicy({
      candidate,
      currentDocument: current,
      ageBand: "5-7",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.error);
    }
    for (const entity of result.document.scenes
      .flatMap((scene) => scene.entities)
      .filter((candidate) => Boolean(candidate.components.arcadeObject))) {
      const size = entity.components.transform?.size;
      const collider = entity.components.collider;
      if (!size || !collider) {
        throw new Error("Expected protected legacy geometry.");
      }
      if (collider.shape === "rectangle") {
        expect(collider.size).toEqual(size);
      } else {
        expect(collider.radius).toBe(Math.min(size.width, size.height) / 2);
      }
    }
  });

  it("leaves an older arcade document unchanged", () => {
    const current = youngArcadeDocument();
    const candidate = structuredClone(current);
    const arcade = candidate.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcade?.hazards) {
      throw new Error("Expected an arcade hazard fixture.");
    }
    arcade.hazards.tuning = {
      maxConcurrent: 4,
      frequencyMultiplier: 1.5,
      globalSpeedMultiplier: 1.4,
      movementVariety: "straight-only",
    };

    const result = prepareDocumentForAgePolicy({
      candidate,
      currentDocument: current,
      ageBand: "11-13",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.error);
    }
    const resultArcade = result.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(resultArcade?.hazards?.tuning).toEqual(
      expect.objectContaining({
        maxConcurrent: 4,
        frequencyMultiplier: 1.5,
        globalSpeedMultiplier: 1.4,
        movementVariety: "straight-only",
      }),
    );
  });

  it("removes protected operations while retaining safe operations", () => {
    const envelope: DomainOperationEnvelope = {
      schemaVersion: 1,
      operations: [
        { type: "change-arcade-hazard-concurrency", direction: "increase" },
        { type: "set-arcade-object-label", role: "avoid", label: "Snowball" },
      ],
    };

    expect(
      filterDomainOperationsForAgePolicy(
        envelope,
        "5-7",
        youngArcadeDocument(),
      ),
    ).toEqual({
      envelope: {
        schemaVersion: 1,
        operations: [
          { type: "set-arcade-object-label", role: "avoid", label: "Snowball" },
        ],
      },
      blocked: true,
      guidance: YOUNG_ARCADE_POLICY_GUIDANCE,
    });
  });

  it("returns a friendly no-op when every operation is protected", () => {
    const envelope: DomainOperationEnvelope = {
      schemaVersion: 1,
      operations: [
        { type: "set-arcade-hazard-frequency", frequencyMultiplier: 2 },
      ],
    };

    expect(
      filterDomainOperationsForAgePolicy(
        envelope,
        "5-7",
        youngArcadeDocument(),
      ),
    ).toEqual({
      envelope: null,
      blocked: true,
      guidance: YOUNG_ARCADE_POLICY_GUIDANCE,
    });
  });

  it("blocks one-type abundance but allows bounded multi-type weight changes for young games", () => {
    const oneTypeDocument = youngArcadeDocument();
    const oneTypeArcade = oneTypeDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const oneTypeHazard =
      oneTypeArcade?.id === "arcade-loop"
        ? oneTypeArcade.hazards?.types[0]
        : undefined;
    if (!oneTypeHazard) {
      throw new Error("Expected a young arcade hazard.");
    }
    const operation = {
      type: "increase-arcade-hazard-type-abundance",
      hazardTypeId: oneTypeHazard.id,
    } as const;

    expect(
      filterDomainOperationsForAgePolicy(
        { schemaVersion: 1, operations: [operation] },
        "5-7",
        oneTypeDocument,
      ),
    ).toEqual({
      envelope: null,
      blocked: true,
      guidance: YOUNG_ARCADE_POLICY_GUIDANCE,
    });

    const multiTypeDocument = structuredClone(oneTypeDocument);
    const multiTypeArcade = multiTypeDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (multiTypeArcade?.id !== "arcade-loop" || !multiTypeArcade.hazards) {
      throw new Error("Expected configured young arcade hazards.");
    }
    const secondType = {
      ...structuredClone(multiTypeArcade.hazards.types[0]!),
      id: "snowball-type",
      label: "Snowballs",
    };
    multiTypeArcade.hazards.types.push(secondType);
    multiTypeArcade.hazards.pool[1]!.hazardTypeId = secondType.id;
    const multiTypeOperation = {
      ...operation,
      hazardTypeId: secondType.id,
    };

    expect(
      filterDomainOperationsForAgePolicy(
        { schemaVersion: 1, operations: [multiTypeOperation] },
        "5-7",
        multiTypeDocument,
      ),
    ).toEqual({
      envelope: { schemaVersion: 1, operations: [multiTypeOperation] },
      blocked: false,
    });

    const applied = applyGameDocumentOperation(
      multiTypeDocument,
      multiTypeOperation,
    );
    expect(applied.ok).toBe(true);
    if (!applied.ok) {
      throw new Error(applied.issues.map((issue) => issue.message).join("\n"));
    }
    const prepared = prepareDocumentForAgePolicy({
      candidate: applied.document,
      currentDocument: multiTypeDocument,
      ageBand: "5-7",
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) {
      throw new Error(prepared.error);
    }
    expect(
      prepared.document.systems.find((system) => system.id === "arcade-loop")
        ?.hazards?.tuning?.types,
    ).toEqual({ [secondType.id]: { spawnWeight: 2 } });
  });

  it("leaves young non-arcade operations available", () => {
    const envelope: DomainOperationEnvelope = {
      schemaVersion: 1,
      operations: [{ type: "make-player-move-faster" }],
    };

    expect(
      filterDomainOperationsForAgePolicy(
        envelope,
        "5-7",
        createDefaultGameDocument(),
      ),
    ).toEqual({ envelope, blocked: false });
  });
});
