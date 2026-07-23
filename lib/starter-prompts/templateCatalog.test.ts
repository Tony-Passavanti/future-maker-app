import { describe, expect, it } from "vitest";

import {
  getCapabilityById,
  isCapabilitySupportedNow,
} from "./capabilityRegistry";
import { STARTER_PROMPT_FIXTURES } from "./fixtures";
import {
  getStarterTemplateById,
  isValidStarterTemplateEnvironment,
  STARTER_TEMPLATE_CATALOG,
} from "./templateCatalog";
import { STARTER_PROMPT_AGE_BANDS, STARTER_PROMPT_CATEGORY_IDS } from "./types";

describe("starter template catalog", () => {
  it("keeps every available template on supported-now capabilities", () => {
    const availableTemplates = STARTER_TEMPLATE_CATALOG.filter(
      ({ availability }) => availability === "available",
    );

    expect(availableTemplates.length).toBeGreaterThan(0);

    for (const template of availableTemplates) {
      for (const capabilityId of template.capabilityIds) {
        expect(isCapabilitySupportedNow(capabilityId)).toBe(true);
      }
    }
  });

  it("resolves every non-blocked fixture expected template", () => {
    for (const fixture of STARTER_PROMPT_FIXTURES) {
      if (fixture.expectedTemplateId === "no-template") {
        continue;
      }

      expect(getStarterTemplateById(fixture.expectedTemplateId)).toEqual(
        expect.objectContaining({
          id: fixture.expectedTemplateId,
        }),
      );
    }
  });

  it("marks planned templates as unavailable for live generation", () => {
    const plannedTemplates = STARTER_TEMPLATE_CATALOG.filter(
      ({ availability }) => availability === "planned",
    );

    expect(plannedTemplates.length).toBeGreaterThan(0);

    for (const template of plannedTemplates) {
      expect(template.constraints).toEqual(
        expect.arrayContaining([
          expect.stringContaining("Not available for live generation"),
        ]),
      );
    }
  });

  it("keeps the planned arcade loop independent from social sharing policy", () => {
    const arcadeTemplate = getStarterTemplateById("planned-arcade-loop");

    expect(arcadeTemplate?.capabilityIds).not.toContain(
      "child-safe-social-sharing",
    );
    expect(arcadeTemplate?.constraints.join(" ")).not.toContain(
      "sharing policy",
    );
  });

  it("exposes the first arcade templates as available", () => {
    const arcadeTemplate = getStarterTemplateById("pixi-catch-avoid-arcade");
    const dodgeTemplate = getStarterTemplateById("pixi-dodge-collect-arcade");
    const softShooterTemplate = getStarterTemplateById(
      "pixi-soft-shooter-arcade",
    );

    expect(arcadeTemplate).toEqual(
      expect.objectContaining({
        availability: "available",
        categoryIds: ["arcade-action"],
        capabilityIds: expect.arrayContaining(["arcade-catch-avoid-loop"]),
      }),
    );
    expect(arcadeTemplate?.capabilityIds).not.toContain(
      "arcade-score-timer-loop",
    );
    expect(arcadeTemplate?.capabilityIds).not.toContain(
      "child-safe-social-sharing",
    );
    expect(arcadeTemplate?.constraints).toEqual(
      expect.arrayContaining(["Uses deterministic falling-object spawners."]),
    );
    expect(arcadeTemplate?.constraints.join(" ")).not.toContain(
      "Does not add timers, spawners",
    );
    expect(dodgeTemplate).toEqual(
      expect.objectContaining({
        availability: "available",
        categoryIds: ["arcade-action"],
        capabilityIds: expect.arrayContaining(["arcade-dodge-collect-loop"]),
      }),
    );
    expect(dodgeTemplate?.constraints).toEqual(
      expect.arrayContaining([
        "Uses deterministic falling hazards and optional collectibles.",
        "Completes the first draft with a bounded survival timer.",
      ]),
    );
    expect(softShooterTemplate).toEqual(
      expect.objectContaining({
        availability: "available",
        categoryIds: ["arcade-action"],
        capabilityIds: expect.arrayContaining(["arcade-soft-shooter-loop"]),
      }),
    );
    expect(softShooterTemplate?.constraints).toEqual(
      expect.arrayContaining([
        "Uses harmless projectiles, deterministic incoming-object waves, cooldowns, and safe clear outcomes.",
      ]),
    );
  });

  it("tracks the arcade starter kit roadmap without exposing planned kits as available", () => {
    const arcadeTemplates = STARTER_TEMPLATE_CATALOG.filter(({ categoryIds }) =>
      (categoryIds as readonly string[]).includes("arcade-action"),
    );

    expect(
      arcadeTemplates
        .filter(({ availability }) => availability === "available")
        .map(({ id }) => id),
    ).toEqual([
      "pixi-catch-avoid-arcade",
      "pixi-dodge-collect-arcade",
      "pixi-maze-dot-collector",
      "pixi-soft-shooter-arcade",
    ]);
    expect(arcadeTemplates.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        "pixi-catch-avoid-arcade",
        "pixi-dodge-collect-arcade",
        "pixi-flappy-runner-arcade",
        "pixi-maze-dot-collector",
        "pixi-physics-toy-arcade",
        "pixi-soft-shooter-arcade",
      ]),
    );

    expect(getStarterTemplateById("pixi-dodge-collect-arcade")).toEqual(
      expect.objectContaining({
        availability: "available",
        capabilityIds: expect.arrayContaining(["arcade-dodge-collect-loop"]),
      }),
    );
    expect(getStarterTemplateById("pixi-flappy-runner-arcade")).toEqual(
      expect.objectContaining({
        availability: "planned",
        capabilityIds: ["arcade-flappy-runner-loop"],
      }),
    );
    expect(getStarterTemplateById("pixi-soft-shooter-arcade")).toEqual(
      expect.objectContaining({
        availability: "available",
        capabilityIds: expect.arrayContaining(["arcade-soft-shooter-loop"]),
      }),
    );
    expect(getStarterTemplateById("pixi-maze-dot-collector")).toEqual(
      expect.objectContaining({
        availability: "available",
        capabilityIds: expect.arrayContaining(["arcade-maze-dot-loop"]),
      }),
    );
    expect(getStarterTemplateById("pixi-physics-toy-arcade")).toEqual(
      expect.objectContaining({
        availability: "planned",
        capabilityIds: ["arcade-physics-toy-loop"],
      }),
    );
  });

  it("uses valid Pixi V1 template metadata", () => {
    const templateIds = STARTER_TEMPLATE_CATALOG.map(({ id }) => id);

    expect(new Set(templateIds).size).toBe(templateIds.length);
    expect(templateIds).toEqual([...templateIds].sort());

    for (const template of STARTER_TEMPLATE_CATALOG) {
      expect(template.name.trim()).not.toBe("");
      expect(template.engine).toBe("pixi-top-down-v1");
      expect(isValidStarterTemplateEnvironment(template.environment)).toBe(
        true,
      );
      expect(template.summaryPattern.trim()).not.toBe("");
      expect(template.categoryIds.length).toBeGreaterThan(0);
      expect(template.ageBands.length).toBeGreaterThan(0);
      expect(template.capabilityIds.length).toBeGreaterThan(0);

      for (const ageBand of template.ageBands) {
        expect(STARTER_PROMPT_AGE_BANDS).toContain(ageBand);
      }

      for (const categoryId of template.categoryIds) {
        expect(STARTER_PROMPT_CATEGORY_IDS).toContain(categoryId);
      }

      for (const capabilityId of template.capabilityIds) {
        expect(getCapabilityById(capabilityId)).toEqual(
          expect.objectContaining({ id: capabilityId }),
        );
      }
    }

    expect(isValidStarterTemplateEnvironment("")).toBe(false);
    expect(isValidStarterTemplateEnvironment(" padded ")).toBe(false);
    expect(isValidStarterTemplateEnvironment("x".repeat(81))).toBe(false);
  });

  it("does not expose a template for blocked outcomes", () => {
    expect(getStarterTemplateById("no-template")).toBeNull();
  });
});
