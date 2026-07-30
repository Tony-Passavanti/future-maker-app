import { beforeEach, describe, expect, it, vi } from "vitest";

import { normalizeGameDocument } from "@/lib/game-engine/document";
import type { DomainOperation } from "@/lib/game-engine/domainOperations";
import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

const mocks = vi.hoisted(() => ({
  activeScopesForChild: vi.fn(),
  addHazardTypeToSavedGame: vi.fn(),
  createAdminClient: vi.fn(),
  createClient: vi.fn(),
  filterChattyPrompt: vi.fn(),
  logV1ChattyOperations: vi.fn(),
  loadGameDocumentForUser: vi.fn(),
  modelClient: vi.fn(),
  resolveActivePseudonym: vi.fn(),
  saveGameDocumentForUser: vi.fn(),
  validateActiveSessionForPseudonym: vi.fn(),
  childProfile: { age_bracket: "10-12", birth_year: 2014 } as {
    age_bracket: string;
    birth_year: number;
  } | null,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/consent/activeScopes", () => ({
  activeScopesForChild: mocks.activeScopesForChild,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/chatty/promptFilter", () => ({
  filterChattyPrompt: mocks.filterChattyPrompt,
}));
vi.mock("@/lib/chatty/pixiAnthropic", () => ({
  isPixiChattyInvalidEditError: vi.fn(() => false),
  pixiAnthropicChattyModelClient: mocks.modelClient,
}));
vi.mock("@/lib/chatty/hazardTypeAddition.server", () => ({
  addHazardTypeToSavedGame: mocks.addHazardTypeToSavedGame,
  resolveRuntimeHazardTypeAsset: vi.fn(),
}));
vi.mock("@/lib/game-engine/chattyLogging", () => ({
  logV1BlockedPrompt: vi.fn(),
  logV1ChattyOperations: mocks.logV1ChattyOperations,
}));
vi.mock("@/lib/projects/resolveActivePseudonym", () => ({
  resolveActivePseudonym: mocks.resolveActivePseudonym,
}));
vi.mock("@/lib/sessions/validateActiveSession", () => ({
  validateActiveSessionForPseudonym: mocks.validateActiveSessionForPseudonym,
}));
vi.mock("@/lib/game-engine/saveDocument", () => ({
  GAME_DOCUMENT_CHANGED_ERROR:
    "This game changed while you were editing. Reload it and try again.",
  loadGameDocumentForUser: mocks.loadGameDocumentForUser,
  saveGameDocumentForUser: mocks.saveGameDocumentForUser,
}));

import { sendPixiChattyMessage } from "./actions";

describe("sendPixiChattyMessage no-op guidance", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "auth-user-1",
              app_metadata: { active_child_profile_id: "child-1" },
            },
          },
          error: null,
        }),
      },
    });
    mocks.childProfile = { age_bracket: "10-12", birth_year: 2014 };
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({
              data: mocks.childProfile,
              error: null,
            })),
          })),
        })),
      })),
    });
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValue("pseudonym-1");
    mocks.validateActiveSessionForPseudonym.mockResolvedValue({
      ok: true,
      sessionId: "session-1",
    });
    mocks.filterChattyPrompt.mockReturnValue({ allowed: true });
    mocks.logV1ChattyOperations.mockResolvedValue({ ok: true });
    mocks.addHazardTypeToSavedGame.mockResolvedValue({
      ok: false,
      error: "Unexpected hazard type addition.",
    });
    setLoadedDocument(starterDocument());
    mocks.saveGameDocumentForUser.mockResolvedValue({
      ok: true,
      document: starterDocument(),
      gameDocumentId: "document-1",
      versionId: "version-2",
      version: 2,
    });
  });

  it.each([
    {
      name: "exact request above the pool",
      operation: {
        type: "set-arcade-hazard-concurrency",
        maxConcurrent: 3,
      } satisfies DomainOperation,
      document: () => starterDocument(2),
      guidance:
        "Arcade hazard concurrency is already at maximum for this game.",
    },
    {
      name: "relative request at the maximum",
      operation: {
        type: "change-arcade-hazard-concurrency",
        direction: "increase",
      } satisfies DomainOperation,
      document: () => starterDocument(5, "very-hard"),
      guidance:
        "Arcade hazard concurrency is already at maximum for this game.",
    },
    {
      name: "relative request at a legacy one-member pool maximum",
      operation: {
        type: "change-arcade-hazard-concurrency",
        direction: "increase",
      } satisfies DomainOperation,
      document: () => starterDocument(1),
      guidance:
        "Arcade hazard concurrency is already at maximum for this game.",
    },
    {
      name: "hazard frequency request at the maximum",
      operation: {
        type: "change-arcade-hazard-frequency",
        direction: "increase",
      } satisfies DomainOperation,
      document: () => starterDocumentWithFrequency(2),
      guidance: "Arcade hazard frequency is already at maximum.",
    },
    {
      name: "hazard frequency request at the minimum",
      operation: {
        type: "change-arcade-hazard-frequency",
        direction: "decrease",
      } satisfies DomainOperation,
      document: () => starterDocumentWithFrequency(0.5),
      guidance: "Arcade hazard frequency is already at minimum.",
    },
    {
      name: "one-type abundance request at the pool maximum",
      operation: {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: "falling-rock-type",
      } satisfies DomainOperation,
      document: () => starterDocument(1),
      guidance: "Arcade hazard abundance is already at maximum for this game.",
    },
    {
      name: "multi-type abundance request at the weight maximum",
      operation: {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: "snowball-type",
      } satisfies DomainOperation,
      document: () => starterDocumentWithSecondHazardWeight(5),
      guidance: "Snowballs are already at maximum abundance.",
    },
    {
      name: "global hazard speed request at the maximum",
      operation: {
        type: "change-arcade-hazard-global-speed",
        direction: "increase",
      } satisfies DomainOperation,
      document: () => starterDocumentWithGlobalSpeed(2),
      guidance: "Global arcade hazard speed is already at maximum.",
    },
    {
      name: "relative difficulty request at the maximum",
      operation: {
        type: "change-arcade-difficulty",
        direction: "harder",
      } satisfies DomainOperation,
      document: () => starterDocument(5, "very-hard"),
      guidance: "Arcade difficulty is already at maximum.",
    },
    {
      name: "exact difficulty request at the maximum",
      operation: {
        type: "set-arcade-difficulty",
        preset: "very-hard",
      } satisfies DomainOperation,
      document: () => starterDocument(5, "very-hard"),
      guidance: "Arcade difficulty is already at maximum.",
    },
    {
      name: "relative difficulty request at the minimum",
      operation: {
        type: "change-arcade-difficulty",
        direction: "easier",
      } satisfies DomainOperation,
      document: () => starterDocumentAtMinimumDifficulty(),
      guidance: "Arcade difficulty is already at minimum.",
    },
    {
      name: "exact difficulty request at the minimum",
      operation: {
        type: "set-arcade-difficulty",
        preset: "very-easy",
      } satisfies DomainOperation,
      document: () => starterDocumentAtMinimumDifficulty(),
      guidance: "Arcade difficulty is already at minimum.",
    },
  ])(
    "returns authoritative guidance without saving: $name",
    async (example) => {
      const document = example.document();
      setLoadedDocument(document);
      mocks.modelClient.mockResolvedValue({
        kind: "operations",
        reply: "I changed the hazard concurrency.",
        envelope: { schemaVersion: 1, operations: [example.operation] },
      });

      const result = await sendPixiChattyMessage(
        "project-1",
        document,
        "change the hazards",
        "session-1",
        "version-1",
      );

      expect(result).toEqual({
        ok: true,
        reply: example.guidance,
        document,
        responseDisposition: "unchanged",
      });
      expect(mocks.saveGameDocumentForUser).not.toHaveBeenCalled();
      expect(mocks.logV1ChattyOperations).not.toHaveBeenCalled();
    },
  );

  it("changes only difficulty and logs the accepted relative operation", async () => {
    const document = starterDocumentWithAllHazardTuning();
    const sourceArcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (sourceArcade?.id !== "arcade-loop" || !sourceArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const tuningBefore = structuredClone(sourceArcade.hazards.tuning);
    const weightsBefore = sourceArcade.hazards.types.map(
      (type) => type.spawnWeight,
    );
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I made the arcade difficulty harder.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "change-arcade-difficulty", direction: "harder" }],
      },
    });
    mocks.saveGameDocumentForUser.mockImplementationOnce(
      async (_admin, input) => ({
        ok: true,
        document: input.document,
        gameDocumentId: "document-1",
        versionId: "version-2",
        version: 2,
      }),
    );

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "make the arcade harder",
      "session-1",
      "version-1",
    );

    expect(result).toMatchObject({
      ok: true,
      reply: "I made the arcade difficulty harder.",
      responseDisposition: "accepted",
    });
    const savedInput = mocks.saveGameDocumentForUser.mock.calls[0]?.[1] as
      | { document: ReturnType<typeof starterDocument> }
      | undefined;
    const savedArcade = savedInput?.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(savedArcade).toEqual(
      expect.objectContaining({
        difficulty: {
          preset: "hard",
          speedMultiplier: 1.25,
          spawnRateMultiplier: 1.25,
        },
        hazards: expect.objectContaining({ tuning: tuningBefore }),
      }),
    );
    expect(savedArcade?.hazards?.types.map((type) => type.spawnWeight)).toEqual(
      weightsBefore,
    );
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        responseText: "I made the arcade difficulty harder.",
        proposedOperations: [
          { type: "change-arcade-difficulty", direction: "harder" },
        ],
        appliedOperations: [
          { type: "change-arcade-difficulty", direction: "harder" },
        ],
        responseDisposition: "accepted",
      }),
    );
  });

  it("increases only simultaneous density and logs the accepted relative operation", async () => {
    const document = starterDocumentWithAllHazardTuning();
    const sourceArcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (sourceArcade?.id !== "arcade-loop" || !sourceArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    sourceArcade.hazards.tuning = {
      ...sourceArcade.hazards.tuning,
      maxConcurrent: 1,
    };
    const difficultyBefore = structuredClone(sourceArcade.difficulty);
    const tuningBefore = structuredClone(sourceArcade.hazards.tuning);
    const weightsBefore = sourceArcade.hazards.types.map(
      (type) => type.spawnWeight,
    );
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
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
    mocks.saveGameDocumentForUser.mockImplementationOnce(
      async (_admin, input) => ({
        ok: true,
        document: input.document,
        gameDocumentId: "document-1",
        versionId: "version-2",
        version: 2,
      }),
    );

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "add more hazards",
      "session-1",
      "version-1",
    );

    expect(result).toMatchObject({
      ok: true,
      reply: "I made one more hazard appear at the same time.",
      responseDisposition: "accepted",
    });
    const savedInput = mocks.saveGameDocumentForUser.mock.calls[0]?.[1] as
      | { document: ReturnType<typeof starterDocument> }
      | undefined;
    const savedArcade = savedInput?.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(savedArcade).toEqual(
      expect.objectContaining({
        difficulty: difficultyBefore,
        hazards: expect.objectContaining({
          tuning: { ...tuningBefore, maxConcurrent: 2 },
        }),
      }),
    );
    expect(savedArcade?.hazards?.types.map((type) => type.spawnWeight)).toEqual(
      weightsBefore,
    );
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        responseText: "I made one more hazard appear at the same time.",
        proposedOperations: [
          {
            type: "change-arcade-hazard-concurrency",
            direction: "increase",
          },
        ],
        appliedOperations: [
          {
            type: "change-arcade-hazard-concurrency",
            direction: "increase",
          },
        ],
        responseDisposition: "accepted",
      }),
    );
  });

  it("changes only spawn frequency and logs the accepted relative operation", async () => {
    const document = starterDocumentWithAllHazardTuning();
    const sourceArcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (sourceArcade?.id !== "arcade-loop" || !sourceArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const difficultyBefore = structuredClone(sourceArcade.difficulty);
    const tuningBefore = structuredClone(sourceArcade.hazards.tuning);
    const weightsBefore = sourceArcade.hazards.types.map(
      (type) => type.spawnWeight,
    );
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I made hazards spawn more often.",
      envelope: {
        schemaVersion: 1,
        operations: [
          { type: "change-arcade-hazard-frequency", direction: "increase" },
        ],
      },
    });
    mocks.saveGameDocumentForUser.mockImplementationOnce(
      async (_admin, input) => ({
        ok: true,
        document: input.document,
        gameDocumentId: "document-1",
        versionId: "version-2",
        version: 2,
      }),
    );

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "spawn hazards more often",
      "session-1",
      "version-1",
    );

    expect(result).toMatchObject({
      ok: true,
      reply: "I made hazards spawn more often.",
      responseDisposition: "accepted",
    });
    const savedInput = mocks.saveGameDocumentForUser.mock.calls[0]?.[1] as
      | { document: ReturnType<typeof starterDocument> }
      | undefined;
    const savedArcade = savedInput?.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(savedArcade).toEqual(
      expect.objectContaining({
        difficulty: difficultyBefore,
        hazards: expect.objectContaining({
          tuning: { ...tuningBefore, frequencyMultiplier: 1.5 },
        }),
      }),
    );
    expect(savedArcade?.hazards?.types.map((type) => type.spawnWeight)).toEqual(
      weightsBefore,
    );
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        responseText: "I made hazards spawn more often.",
        proposedOperations: [
          { type: "change-arcade-hazard-frequency", direction: "increase" },
        ],
        appliedOperations: [
          { type: "change-arcade-hazard-frequency", direction: "increase" },
        ],
        responseDisposition: "accepted",
      }),
    );
  });

  it("changes only one named hazard speed and logs the accepted operation", async () => {
    const document = starterDocumentWithAllHazardTuning();
    const sourceArcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (sourceArcade?.id !== "arcade-loop" || !sourceArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const hazardType = sourceArcade.hazards.types[0]!;
    const difficultyBefore = structuredClone(sourceArcade.difficulty);
    const tuningBefore = structuredClone(sourceArcade.hazards.tuning);
    if (!tuningBefore) {
      throw new Error("Expected explicit arcade hazard tuning.");
    }
    const weightsBefore = sourceArcade.hazards.types.map(
      (type) => type.spawnWeight,
    );
    const operation = {
      type: "change-arcade-hazard-type-speed",
      hazardTypeId: hazardType.id,
      direction: "decrease",
    } satisfies DomainOperation;
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: `I made ${hazardType.label} move slower.`,
      envelope: { schemaVersion: 1, operations: [operation] },
    });
    mocks.saveGameDocumentForUser.mockImplementationOnce(
      async (_admin, input) => ({
        ok: true,
        document: input.document,
        gameDocumentId: "document-1",
        versionId: "version-2",
        version: 2,
      }),
    );

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      `make the ${hazardType.label.toLowerCase()} slower`,
      "session-1",
      "version-1",
    );

    expect(result).toMatchObject({
      ok: true,
      reply: `I made ${hazardType.label} move slower.`,
      responseDisposition: "accepted",
    });
    const savedInput = mocks.saveGameDocumentForUser.mock.calls[0]?.[1] as
      | { document: ReturnType<typeof starterDocument> }
      | undefined;
    const savedArcade = savedInput?.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(savedArcade).toEqual(
      expect.objectContaining({
        difficulty: difficultyBefore,
        hazards: expect.objectContaining({
          tuning: {
            ...tuningBefore,
            types: {
              ...tuningBefore.types,
              [hazardType.id]: {
                ...tuningBefore.types?.[hazardType.id],
                speedMultiplier: 0.7,
              },
            },
          },
        }),
      }),
    );
    expect(savedArcade?.hazards?.types.map((type) => type.spawnWeight)).toEqual(
      weightsBefore,
    );
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        responseText: `I made ${hazardType.label} move slower.`,
        proposedOperations: [operation],
        appliedOperations: [operation],
        responseDisposition: "accepted",
      }),
    );
  });

  it("changes only one named hazard motion profile and logs the accepted operation", async () => {
    const document = starterDocumentWithAllHazardTuning();
    configureStarterHazardMotionSupport(document);
    const sourceArcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (sourceArcade?.id !== "arcade-loop" || !sourceArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const hazardType = sourceArcade.hazards.types[0]!;
    const difficultyBefore = structuredClone(sourceArcade.difficulty);
    const tuningBefore = structuredClone(sourceArcade.hazards.tuning);
    if (!tuningBefore) {
      throw new Error("Expected explicit arcade hazard tuning.");
    }
    const operation = {
      type: "set-arcade-hazard-type-motion",
      hazardTypeId: hazardType.id,
      motionProfiles: ["straight", "weave"],
    } satisfies DomainOperation;
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: `I made ${hazardType.label} move in a gentle weave.`,
      envelope: { schemaVersion: 1, operations: [operation] },
    });
    mocks.saveGameDocumentForUser.mockImplementationOnce(
      async (_admin, input) => ({
        ok: true,
        document: input.document,
        gameDocumentId: "document-1",
        versionId: "version-2",
        version: 2,
      }),
    );

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      `make the ${hazardType.label.toLowerCase()} zigzag`,
      "session-1",
      "version-1",
    );

    expect(result).toMatchObject({
      ok: true,
      reply: `I made ${hazardType.label} move in a gentle weave.`,
      responseDisposition: "accepted",
    });
    const savedInput = mocks.saveGameDocumentForUser.mock.calls[0]?.[1] as
      | { document: ReturnType<typeof starterDocument> }
      | undefined;
    const savedArcade = savedInput?.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(savedArcade).toEqual(
      expect.objectContaining({
        difficulty: difficultyBefore,
        hazards: expect.objectContaining({
          tuning: {
            ...tuningBefore,
            types: {
              ...tuningBefore.types,
              [hazardType.id]: {
                ...tuningBefore.types?.[hazardType.id],
                motionProfiles: ["straight", "weave"],
              },
            },
          },
        }),
      }),
    );
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        proposedOperations: [operation],
        appliedOperations: [operation],
        responseDisposition: "accepted",
      }),
    );
  });

  it("increases only one named hazard type weight and logs the accepted operation", async () => {
    const document = starterDocumentWithAllHazardTuning();
    const sourceArcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (sourceArcade?.id !== "arcade-loop" || !sourceArcade.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    const secondType = {
      ...structuredClone(sourceArcade.hazards.types[0]!),
      id: "snowball-type",
      label: "Snowballs",
      spawnWeight: 1,
    };
    sourceArcade.hazards.types.push(secondType);
    sourceArcade.hazards.pool[1]!.hazardTypeId = secondType.id;
    const difficultyBefore = structuredClone(sourceArcade.difficulty);
    const tuningBefore = structuredClone(sourceArcade.hazards.tuning);
    const operation = {
      type: "increase-arcade-hazard-type-abundance",
      hazardTypeId: secondType.id,
    } satisfies DomainOperation;
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: `I added more ${secondType.label}.`,
      envelope: { schemaVersion: 1, operations: [operation] },
    });
    mocks.saveGameDocumentForUser.mockImplementationOnce(
      async (_admin, input) => ({
        ok: true,
        document: input.document,
        gameDocumentId: "document-1",
        versionId: "version-2",
        version: 2,
      }),
    );

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "add more snowballs",
      "session-1",
      "version-1",
    );

    expect(result).toMatchObject({
      ok: true,
      reply: `I added more ${secondType.label}.`,
      responseDisposition: "accepted",
    });
    const savedInput = mocks.saveGameDocumentForUser.mock.calls[0]?.[1] as
      | { document: ReturnType<typeof starterDocument> }
      | undefined;
    const savedArcade = savedInput?.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(savedArcade).toEqual(
      expect.objectContaining({
        difficulty: difficultyBefore,
        hazards: expect.objectContaining({
          types: sourceArcade.hazards.types,
          tuning: {
            ...tuningBefore,
            types: {
              ...tuningBefore?.types,
              [secondType.id]: { spawnWeight: 2 },
            },
          },
        }),
      }),
    );
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        responseText: `I added more ${secondType.label}.`,
        proposedOperations: [operation],
        appliedOperations: [operation],
        responseDisposition: "accepted",
      }),
    );
  });

  it("routes one distinct hazard request through the server-owned atomic path", async () => {
    const document = starterDocument();
    const savedDocument = structuredClone(document);
    const operation = {
      type: "add-arcade-hazard-type",
      descriptionTerms: ["falling branches"],
    } satisfies DomainOperation;
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
    mocks.addHazardTypeToSavedGame.mockResolvedValueOnce({
      ok: true,
      changed: true,
      document: savedDocument,
      versionId: "version-2",
      version: 2,
      label: "Falling Branches",
      resultingHazardTypeCount: 2,
    });

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "Add falling branches as another hazard.",
      "session-1",
      "version-1",
    );

    expect(mocks.addHazardTypeToSavedGame).toHaveBeenCalledWith(
      expect.objectContaining({
        authUserId: "auth-user-1",
        activeChildId: "child-1",
        projectId: "project-1",
        expectedVersionId: "version-1",
        authoritativeDocument: document,
        descriptionTerms: ["falling branches"],
      }),
    );
    expect(result).toEqual({
      ok: true,
      reply: "I added Falling Branches as another hazard.",
      document: savedDocument,
      responseDisposition: "accepted",
      savedVersion: { versionId: "version-2", version: 2 },
    });
    expect(mocks.saveGameDocumentForUser).not.toHaveBeenCalled();
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        proposedOperations: [],
        appliedOperations: [],
        domainOperationSummary: {
          operationType: "add-arcade-hazard-type",
          resultingHazardTypeCount: 2,
        },
      }),
    );
  });

  it("returns bounded guidance without logging when a fourth hazard type is requested", async () => {
    const document = starterDocument();
    const operation = {
      type: "add-arcade-hazard-type",
      descriptionTerms: ["falling branches"],
    } satisfies DomainOperation;
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I updated your game.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
    mocks.addHazardTypeToSavedGame.mockResolvedValueOnce({
      ok: true,
      changed: false,
      document,
      guidance: "This game already has the maximum of three hazard types.",
    });

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "Add falling branches as another hazard.",
      "session-1",
      "version-1",
    );

    expect(result).toEqual({
      ok: true,
      reply: "This game already has the maximum of three hazard types.",
      document,
      responseDisposition: "unchanged",
    });
    expect(mocks.logV1ChattyOperations).not.toHaveBeenCalled();
  });

  it("excludes a boundary no-op from a mixed envelope's applied log", async () => {
    const document = starterDocument(2);
    setLoadedDocument(document);
    const savedDocument = structuredClone(document);
    const arcadeSystem = savedDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop") {
      throw new Error("Expected arcade system.");
    }
    arcadeSystem.lives = { ...arcadeSystem.lives, start: 4, max: 4 };
    mocks.saveGameDocumentForUser.mockResolvedValueOnce({
      ok: true,
      document: savedDocument,
      gameDocumentId: "document-1",
      versionId: "version-2",
      version: 2,
    });
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I made both changes.",
      envelope: {
        schemaVersion: 1,
        operations: [
          { type: "set-arcade-lives", lives: 4 },
          { type: "set-arcade-hazard-concurrency", maxConcurrent: 3 },
        ],
      },
    });

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "make two changes",
      "session-1",
      "version-1",
    );

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        reply:
          "Set arcade lives to 4. Arcade hazard concurrency is already at maximum for this game.",
        responseDisposition: "accepted",
      }),
    );
    expect(mocks.saveGameDocumentForUser).toHaveBeenCalledTimes(1);
    expect(mocks.saveGameDocumentForUser).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ expectedVersionId: "version-1" }),
    );
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        responseText:
          "Set arcade lives to 4. Arcade hazard concurrency is already at maximum for this game.",
        proposedOperations: [
          { type: "set-arcade-lives", lives: 4 },
          { type: "set-arcade-hazard-concurrency", maxConcurrent: 3 },
        ],
        appliedOperations: [{ type: "set-arcade-lives", lives: 4 }],
      }),
    );
  });

  it("returns authoritative safe-speed guidance for an accepted clamped edit", async () => {
    const document = starterDocument(5, "very-hard");
    setLoadedDocument(document);
    const arcadeSystem = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected configured arcade hazards.");
    }
    arcadeSystem.hazards.types[0].baseSpeed = 500;
    arcadeSystem.hazards.types[0].speedVariation = 0.25;
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I changed the hazard speed.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-hazard-global-speed",
            speedMultiplier: 2,
          },
        ],
      },
    });

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "make every hazard much faster",
      "session-1",
      "version-1",
    );

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        reply: expect.stringContaining("limited to the safe maximum"),
        responseDisposition: "accepted",
      }),
    );
    expect(mocks.saveGameDocumentForUser).toHaveBeenCalledTimes(1);
    expect(mocks.saveGameDocumentForUser).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ expectedVersionId: "version-1" }),
    );
    expect(mocks.logV1ChattyOperations).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        responseText: expect.stringContaining("limited to the safe maximum"),
        appliedOperations: [
          {
            type: "set-arcade-hazard-global-speed",
            speedMultiplier: 2,
          },
        ],
        responseDisposition: "accepted",
      }),
    );
  });

  it("returns a stale save without logging an applied Chatty edit", async () => {
    const document = starterDocument();
    setLoadedDocument(document);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I added a life.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "set-arcade-lives", lives: 4 }],
      },
    });
    mocks.saveGameDocumentForUser.mockResolvedValueOnce({
      ok: false,
      error:
        "This game changed while you were editing. Reload it and try again.",
    });

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "add a life",
      "session-1",
      "version-1",
    );

    expect(result).toEqual({
      ok: false,
      error:
        "This game changed while you were editing. Reload it and try again.",
    });
    expect(mocks.saveGameDocumentForUser).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ expectedVersionId: "version-1" }),
    );
    expect(mocks.logV1ChattyOperations).not.toHaveBeenCalled();
  });

  it("forwards an explicit null precondition for a project's first Chatty save", async () => {
    const document = starterDocument();
    setLoadedDocument(document, null);
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I added a life.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "set-arcade-lives", lives: 4 }],
      },
    });

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "add a life",
      "session-1",
      null,
    );

    expect(result).toMatchObject({ ok: true, responseDisposition: "accepted" });
    expect(mocks.saveGameDocumentForUser).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ expectedVersionId: null }),
    );
  });

  it.each([
    [
      "add more hazards",
      { type: "change-arcade-hazard-concurrency", direction: "increase" },
    ],
    ["make the player faster", { type: "make-player-move-faster" }],
    [
      "make the arcade harder",
      { type: "change-arcade-difficulty", direction: "harder" },
    ],
    [
      "spawn objects faster",
      { type: "set-arcade-spawn-rate", spawnRateMultiplier: 1.5 },
    ],
    [
      "spawn hazards more often",
      { type: "change-arcade-hazard-frequency", direction: "increase" },
    ],
    [
      "spawn hazards less often",
      { type: "change-arcade-hazard-frequency", direction: "decrease" },
    ],
    [
      "make hazards faster",
      { type: "change-arcade-hazard-global-speed", direction: "increase" },
    ],
    [
      "make the rocks slower",
      {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: "falling-rock-type",
        direction: "decrease",
      },
    ],
    [
      "make movement less predictable",
      {
        type: "set-arcade-hazard-movement-variety",
        movementVariety: "mixed",
      },
    ],
    [
      "make the rocks zigzag",
      {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: "falling-rock-type",
        motionProfiles: ["straight", "weave"],
      },
    ],
    [
      "add more rocks",
      {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: "falling-rock-type",
      },
    ],
  ] satisfies Array<[string, DomainOperation]>)(
    "returns friendly unchanged guidance for a protected young arcade edit: %s",
    async (prompt, operation) => {
      const document = youngStarterDocument();
      mocks.childProfile = {
        age_bracket: "7-9",
        birth_year: new Date().getUTCFullYear() - 6,
      };
      setLoadedDocument(document);
      mocks.modelClient.mockResolvedValue({
        kind: "operations",
        reply: "I changed the game.",
        envelope: {
          schemaVersion: 1,
          operations: [operation],
        },
      });

      const result = await sendPixiChattyMessage(
        "project-1",
        starterDocument(5, "very-hard"),
        prompt,
        "session-1",
        "version-1",
      );

      expect(result).toEqual({
        ok: true,
        reply: "I kept this game comfortable and easy to follow.",
        document,
        responseDisposition: "unchanged",
      });
      expect(mocks.modelClient).toHaveBeenCalledWith({
        prompt,
        document,
      });
      expect(mocks.saveGameDocumentForUser).not.toHaveBeenCalled();
    },
  );

  it("allows bounded multi-type abundance for a young arcade game", async () => {
    const document = youngStarterDocument();
    const arcade = document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
      throw new Error("Expected configured young arcade hazards.");
    }
    const secondType = {
      ...structuredClone(arcade.hazards.types[0]!),
      id: "snowball-type",
      label: "Snowballs",
      spawnWeight: 1,
    };
    arcade.hazards.types.push(secondType);
    arcade.hazards.pool[1]!.hazardTypeId = secondType.id;
    mocks.childProfile = {
      age_bracket: "7-9",
      birth_year: new Date().getUTCFullYear() - 6,
    };
    setLoadedDocument(document);
    const operation = {
      type: "increase-arcade-hazard-type-abundance",
      hazardTypeId: secondType.id,
    } satisfies DomainOperation;
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I added more Snowballs.",
      envelope: { schemaVersion: 1, operations: [operation] },
    });
    mocks.saveGameDocumentForUser.mockImplementationOnce(
      async (_admin, input) => ({
        ok: true,
        document: input.document,
        gameDocumentId: "document-1",
        versionId: "version-2",
        version: 2,
      }),
    );

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "add more snowballs",
      "session-1",
      "version-1",
    );

    expect(result).toMatchObject({
      ok: true,
      reply: "I added more Snowballs.",
      responseDisposition: "accepted",
    });
    const savedInput = mocks.saveGameDocumentForUser.mock.calls[0]?.[1] as
      | { document: ReturnType<typeof youngStarterDocument> }
      | undefined;
    const savedArcade = savedInput?.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(savedArcade?.hazards?.tuning).toEqual({
      maxConcurrent: 1,
      movementVariety: "straight-only",
      types: { [secondType.id]: { spawnWeight: 2 } },
    });
  });

  it("fails closed for a malformed server-owned child profile", async () => {
    const document = youngStarterDocument();
    mocks.childProfile = {
      age_bracket: "7-9",
      birth_year: new Date().getUTCFullYear() + 1,
    };
    setLoadedDocument(document);

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "add a life",
      "session-1",
      "version-1",
    );

    expect(result).toEqual({
      ok: false,
      error: "Could not verify this game's age settings.",
    });
    expect(mocks.modelClient).not.toHaveBeenCalled();
    expect(mocks.saveGameDocumentForUser).not.toHaveBeenCalled();
  });

  it("fails closed when the server-owned child profile is missing", async () => {
    const document = starterDocument();
    mocks.childProfile = null;
    setLoadedDocument(document);

    const result = await sendPixiChattyMessage(
      "project-1",
      document,
      "make the arcade harder",
      "session-1",
      "version-1",
    );

    expect(result).toEqual({
      ok: false,
      error: "Could not verify this game's age settings.",
    });
    expect(mocks.modelClient).not.toHaveBeenCalled();
    expect(mocks.saveGameDocumentForUser).not.toHaveBeenCalled();
  });

  it("rejects a stale client version before calling the model", async () => {
    const authoritative = starterDocument();
    setLoadedDocument(authoritative, "version-2");

    const result = await sendPixiChattyMessage(
      "project-1",
      starterDocument(),
      "add a life",
      "session-1",
      "version-1",
    );

    expect(result).toEqual({
      ok: false,
      error:
        "This game changed while you were editing. Reload it and try again.",
    });
    expect(mocks.modelClient).not.toHaveBeenCalled();
    expect(mocks.saveGameDocumentForUser).not.toHaveBeenCalled();
  });
});

function setLoadedDocument(
  document: ReturnType<typeof starterDocument>,
  versionId: string | null = "version-1",
) {
  mocks.loadGameDocumentForUser.mockResolvedValue({
    ok: true,
    document,
    gameDocumentId: versionId ? "document-1" : null,
    versionId,
    version: versionId ? 1 : 0,
  });
}

function youngStarterDocument() {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Young Star Catcher",
    prompt: "catch falling stars and avoid rocks",
    ageBand: "5-7",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected young arcade starter document.");
  }
  return outcome.document;
}

function starterDocument(
  poolCapacity = 5,
  preset: "normal" | "very-hard" = "normal",
) {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Star Catcher",
    prompt: "catch falling stars and avoid rocks",
    ageBand: "8-10",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected arcade starter document.");
  }
  const normalized = normalizeGameDocument(outcome.document);
  if (!normalized.ok) {
    throw new Error(normalized.issues.map((issue) => issue.message).join("\n"));
  }
  const document = structuredClone(normalized.document);
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected configured arcade hazards.");
  }
  arcadeSystem.difficulty =
    preset === "very-hard"
      ? {
          preset,
          speedMultiplier: 1.5,
          spawnRateMultiplier: 1.5,
        }
      : { preset, speedMultiplier: 1, spawnRateMultiplier: 1 };
  const removedIds = new Set(
    arcadeSystem.hazards.pool
      .slice(poolCapacity)
      .map((member) => member.entityId),
  );
  arcadeSystem.hazards.pool = arcadeSystem.hazards.pool.slice(0, poolCapacity);
  arcadeSystem.hazards.poolCapacity = poolCapacity;
  for (const scene of document.scenes) {
    scene.entities = scene.entities.filter(
      (entity) => !removedIds.has(entity.id),
    );
  }
  return document;
}

function starterDocumentAtMinimumDifficulty() {
  const document = starterDocument();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop") {
    throw new Error("Expected configured arcade system.");
  }
  arcadeSystem.difficulty = {
    preset: "very-easy",
    speedMultiplier: 0.7,
    spawnRateMultiplier: 0.65,
  };
  return document;
}

function starterDocumentWithAllHazardTuning() {
  const document = starterDocument();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected configured arcade hazards.");
  }
  const hazardType = arcadeSystem.hazards.types[0]!;
  hazardType.spawnWeight = 2;
  arcadeSystem.hazards.tuning = {
    maxConcurrent: 3,
    frequencyMultiplier: 1.4,
    globalSpeedMultiplier: 1.2,
    movementVariety: "straight-only",
    types: {
      [hazardType.id]: {
        speedMultiplier: 0.8,
        motionProfiles: ["straight"],
      },
    },
  };
  return document;
}

function starterDocumentWithSecondHazardWeight(spawnWeight: number) {
  const document = starterDocumentWithAllHazardTuning();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected configured arcade hazards.");
  }
  const secondType = {
    ...structuredClone(arcadeSystem.hazards.types[0]!),
    id: "snowball-type",
    label: "Snowballs",
    spawnWeight: 1,
  };
  arcadeSystem.hazards.types.push(secondType);
  arcadeSystem.hazards.pool[1]!.hazardTypeId = secondType.id;
  arcadeSystem.hazards.tuning = {
    ...arcadeSystem.hazards.tuning,
    types: {
      ...arcadeSystem.hazards.tuning?.types,
      [secondType.id]: { spawnWeight },
    },
  };
  return document;
}

function configureStarterHazardMotionSupport(
  document: ReturnType<typeof starterDocument>,
) {
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected configured arcade hazards.");
  }
  const typeById = new Map(
    arcadeSystem.hazards.types.map((hazardType) => [hazardType.id, hazardType]),
  );
  const entityById = new Map(
    document.scenes
      .flatMap((scene) => scene.entities)
      .map((entity) => [entity.id, entity]),
  );
  for (const member of arcadeSystem.hazards.pool) {
    const hazardType = typeById.get(member.hazardTypeId);
    const spawner = entityById.get(member.entityId)?.components.spawner;
    if (hazardType && spawner) {
      spawner.allowedEntries = [...hazardType.allowedEntries];
      spawner.motionProfiles = [...hazardType.motionProfiles];
    }
  }
}

function starterDocumentWithFrequency(frequencyMultiplier: number) {
  const document = starterDocument();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected configured arcade hazards.");
  }
  arcadeSystem.hazards.tuning = {
    ...arcadeSystem.hazards.tuning,
    frequencyMultiplier,
  };
  return document;
}

function starterDocumentWithGlobalSpeed(globalSpeedMultiplier: number) {
  const document = starterDocument();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected configured arcade hazards.");
  }
  arcadeSystem.hazards.tuning = {
    ...arcadeSystem.hazards.tuning,
    globalSpeedMultiplier,
  };
  return document;
}
