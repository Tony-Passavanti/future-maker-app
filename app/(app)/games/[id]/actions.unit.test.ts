import { beforeEach, describe, expect, it, vi } from "vitest";

import { normalizeGameDocument } from "@/lib/game-engine/document";
import type { DomainOperation } from "@/lib/game-engine/domainOperations";
import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

const mocks = vi.hoisted(() => ({
  activeScopesForChild: vi.fn(),
  createAdminClient: vi.fn(),
  createClient: vi.fn(),
  filterChattyPrompt: vi.fn(),
  logV1ChattyOperations: vi.fn(),
  modelClient: vi.fn(),
  resolveActivePseudonym: vi.fn(),
  saveGameDocumentForUser: vi.fn(),
  validateActiveSessionForPseudonym: vi.fn(),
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
    mocks.createAdminClient.mockReturnValue({});
    mocks.activeScopesForChild.mockResolvedValue(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValue("pseudonym-1");
    mocks.validateActiveSessionForPseudonym.mockResolvedValue({
      ok: true,
      sessionId: "session-1",
    });
    mocks.filterChattyPrompt.mockReturnValue({ allowed: true });
    mocks.logV1ChattyOperations.mockResolvedValue({ ok: true });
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
      name: "hazard frequency request at the maximum",
      operation: {
        type: "change-arcade-hazard-frequency",
        direction: "increase",
      } satisfies DomainOperation,
      document: () => starterDocumentWithFrequency(2),
      guidance: "Arcade hazard frequency is already at maximum.",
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
  ])(
    "returns authoritative guidance without saving: $name",
    async (example) => {
      const document = example.document();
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

  it("excludes a boundary no-op from a mixed envelope's applied log", async () => {
    const document = starterDocument(2);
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
      error: "This game changed while you were editing. Reload it and try again.",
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
      error: "This game changed while you were editing. Reload it and try again.",
    });
    expect(mocks.saveGameDocumentForUser).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ expectedVersionId: "version-1" }),
    );
    expect(mocks.logV1ChattyOperations).not.toHaveBeenCalled();
  });

  it("forwards an explicit null precondition for a project's first Chatty save", async () => {
    const document = starterDocument();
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
});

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
