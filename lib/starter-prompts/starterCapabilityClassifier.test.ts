import { describe, expect, it } from "vitest";

import {
  STARTER_CAPABILITY_MATRIX,
  getStarterCapabilityMatrixEntryByTemplateId,
  validateStarterCapabilityClassification,
} from "./starterCapabilityClassifier";
import { STARTER_TEMPLATE_CATALOG } from "./templateCatalog";

describe("validateStarterCapabilityClassification", () => {
  it("maps every available template to exactly one capability family", () => {
    const availableTemplates = STARTER_TEMPLATE_CATALOG.filter(
      (template) => template.availability === "available",
    );
    const mappings = availableTemplates.map((template) =>
      getStarterCapabilityMatrixEntryByTemplateId(template.id),
    );

    expect(
      new Set(STARTER_CAPABILITY_MATRIX.map((entry) => entry.templateId)).size,
    ).toBe(STARTER_CAPABILITY_MATRIX.length);
    expect(
      new Set(STARTER_CAPABILITY_MATRIX.map((entry) => entry.starterFamily))
        .size,
    ).toBe(STARTER_CAPABILITY_MATRIX.length);
    expect(mappings).not.toContain(null);
  });

  it("validates a submarine dodge-collect classification without maze patrol hazards", () => {
    expect(
      validateStarterCapabilityClassification({
        supportLevel: "supported_now",
        starterFamily: "dodge-collect-arcade",
        requiredCapabilities: [
          "avoidance",
          "bounded-single-scene",
          "collection",
          "collectible-pickups",
          "top-down-movement",
        ],
        unsupportedCapabilities: [],
        recommendedTemplateId: "pixi-dodge-collect-arcade",
        normalizedStarterGoal:
          "Collect sea gems while avoiding sharks in a submarine.",
      }),
    ).toEqual({
      ok: true,
      classification: expect.objectContaining({
        starterFamily: "dodge-collect-arcade",
        requiredCapabilities: expect.not.arrayContaining(["patrol-hazards"]),
        recommendedTemplateId: "pixi-dodge-collect-arcade",
      }),
      issues: [],
    });
  });

  it("validates supported collection-avoidance and rejects unsupported capability combinations", () => {
    expect(
      validateStarterCapabilityClassification({
        supportLevel: "supported_now",
        starterFamily: "collection-avoidance-arcade",
        requiredCapabilities: [
          "collection",
          "collectible-pickups",
          "avoidance",
          "falling-objects",
          "top-down-movement",
        ],
        unsupportedCapabilities: [],
        recommendedTemplateId: "pixi-catch-avoid-arcade",
        normalizedStarterGoal: "Catch stars and dodge asteroids.",
      }),
    ).toEqual({
      ok: true,
      classification: expect.objectContaining({
        starterFamily: "collection-avoidance-arcade",
        recommendedTemplateId: "pixi-catch-avoid-arcade",
      }),
      issues: [],
    });

    expect(
      validateStarterCapabilityClassification({
        supportLevel: "supported_now",
        starterFamily: "soft-shooter-arcade",
        requiredCapabilities: [
          "soft-shooting",
          "collectible-pickups",
          "top-down-movement",
        ],
        unsupportedCapabilities: [],
        recommendedTemplateId: "pixi-soft-shooter-arcade",
        normalizedStarterGoal: "Shoot bubbles and collect star pickups.",
      }),
    ).toEqual({
      ok: false,
      issues: expect.arrayContaining([
        expect.objectContaining({
          code: "unsupported_capability_combination",
          path: "requiredCapabilities",
        }),
      ]),
    });

    expect(
      validateStarterCapabilityClassification({
        supportLevel: "supported_now",
        starterFamily: "key-door-story-puzzle",
        requiredCapabilities: [
          "visible-key-door-unlocking",
          "keypad-code-door-unlocking",
          "top-down-movement",
        ],
        unsupportedCapabilities: [],
        recommendedTemplateId: "pixi-key-door-story-puzzle",
        normalizedStarterGoal: "Use a keypad code to open a door.",
      }),
    ).toEqual({
      ok: false,
      issues: expect.arrayContaining([
        expect.objectContaining({
          code: "unsupported_capability_combination",
          path: "requiredCapabilities",
        }),
      ]),
    });
  });
});
