import { describe, expect, it } from "vitest";

import { normalizeGameDocument } from "@/lib/game-engine/document";

import { applyPlanCustomizations } from "./applyPlanCustomizations";
import { buildStarterPromptCreationOutcome } from "./starterGeneration";

function createStoryDocument() {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Reviewed Laundry Adventure",
    prompt: "a fairy adventure where i save a lost teddy",
    ageBand: "8-10",
  });

  if (outcome.kind !== "create") {
    throw new Error("Expected supported story starter document.");
  }

  return outcome.document;
}

describe("applyPlanCustomizations", () => {
  it("applies safe palette and role labels without changing the reviewed game title", () => {
    const source = createStoryDocument();

    const customized = applyPlanCustomizations(source, {
      paletteThemeId: "laundry-castle",
      entityLabels: {
        player: "Robot Dog",
        helper: "Laundry Helper",
        questItem: "Lost Socks",
        goal: "Sock Portal",
        scene: "Laundry Castle",
      },
    });

    expect(customized.title).toBe("Reviewed Laundry Adventure");
    expect(source.title).toBe("Reviewed Laundry Adventure");
    expect(source.scenes[0]?.name).not.toBe("Laundry Castle");

    const scene = customized.scenes[0];
    expect(scene).toEqual(
      expect.objectContaining({
        name: "Laundry Castle",
        themeId: "laundry-castle",
        world: expect.objectContaining({
          backgroundColor: "#efe7ff",
        }),
      }),
    );
    expect(scene?.entities.find((entity) => entity.id === "player")?.name).toBe(
      "Robot Dog",
    );
    expect(
      scene?.entities.find((entity) => entity.id === "helper-npc")?.name,
    ).toBe("Laundry Helper");
    expect(
      scene?.entities.find((entity) => entity.id === "quest-item")?.name,
    ).toBe("Lost Socks");
    expect(
      scene?.entities.find((entity) => entity.id === "story-goal")?.name,
    ).toBe("Sock Portal");
    expect(customized.inventory.items[0]?.name).toBe("Lost Socks");
    expect(normalizeGameDocument(customized).ok).toBe(true);
  });

  it("drops unsafe or over-limit labels in favor of template defaults", () => {
    const source = createStoryDocument();
    const originalPlayerName = source.scenes[0]?.entities.find(
      (entity) => entity.id === "player",
    )?.name;
    const originalHelperName = source.scenes[0]?.entities.find(
      (entity) => entity.id === "helper-npc",
    )?.name;

    const customized = applyPlanCustomizations(source, {
      entityLabels: {
        player: "naked dragon",
        helper: "x".repeat(41),
        questItem: "Lost Socks",
      },
    });

    const scene = customized.scenes[0];
    expect(scene?.entities.find((entity) => entity.id === "player")?.name).toBe(
      originalPlayerName,
    );
    expect(
      scene?.entities.find((entity) => entity.id === "helper-npc")?.name,
    ).toBe(originalHelperName);
    expect(
      scene?.entities.find((entity) => entity.id === "quest-item")?.name,
    ).toBe("Lost Socks");
    expect(normalizeGameDocument(customized).ok).toBe(true);
  });
});
