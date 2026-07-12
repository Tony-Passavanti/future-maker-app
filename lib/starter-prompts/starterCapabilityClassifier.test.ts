import { describe, expect, it } from "vitest";

import { validateStarterCapabilityClassification } from "./starterCapabilityClassifier";

describe("validateStarterCapabilityClassification", () => {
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
