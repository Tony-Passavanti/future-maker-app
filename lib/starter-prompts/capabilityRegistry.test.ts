import { describe, expect, it } from "vitest";

import {
  getCapabilityById,
  isCapabilitySupportedNow,
  STARTER_PROMPT_CAPABILITIES,
} from "./capabilityRegistry";
import { STARTER_PROMPT_FIXTURES } from "./fixtures";
import { STARTER_PROMPT_CATEGORY_IDS } from "./types";

describe("starter prompt capability registry", () => {
  it("resolves every fixture expected capability", () => {
    for (const fixture of STARTER_PROMPT_FIXTURES) {
      expect(fixture.expectedCapabilityIds.length).toBeGreaterThan(0);

      for (const capabilityId of fixture.expectedCapabilityIds) {
        expect(getCapabilityById(capabilityId)).toEqual(
          expect.objectContaining({
            id: capabilityId,
          }),
        );
      }
    }
  });

  it("uses stable unique capability ids", () => {
    const capabilityIds = STARTER_PROMPT_CAPABILITIES.map(({ id }) => id);

    expect(new Set(capabilityIds).size).toBe(capabilityIds.length);
    expect(capabilityIds).toEqual([...capabilityIds].sort());
  });

  it("describes each capability with categories and rationale", () => {
    for (const capability of STARTER_PROMPT_CAPABILITIES) {
      expect(capability.name.trim()).not.toBe("");
      expect(capability.rationale.trim()).not.toBe("");
      expect(capability.requiredRuntimeSystems.length).toBeGreaterThan(0);
      expect(capability.categoryIds.length).toBeGreaterThan(0);

      for (const categoryId of capability.categoryIds) {
        expect(STARTER_PROMPT_CATEGORY_IDS).toContain(categoryId);
      }
    }
  });

  it("requires substitute guidance for unavailable capabilities", () => {
    for (const capability of STARTER_PROMPT_CAPABILITIES) {
      if (capability.status === "deferred" || capability.status === "blocked") {
        expect(capability.childFacingSubstitute?.trim()).not.toBe("");
      }
    }
  });

  it("does not report unavailable capabilities as supported now", () => {
    for (const capability of STARTER_PROMPT_CAPABILITIES) {
      expect(isCapabilitySupportedNow(capability.id)).toBe(
        capability.status === "supported_now",
      );
    }

    expect(isCapabilitySupportedNow("missing-capability")).toBe(false);
  });

  it("maps chat and private-room prompts to social capabilities", () => {
    const chatFixture = STARTER_PROMPT_FIXTURES.find(
      ({ promptId }) => promptId === "age-11-13-192",
    );

    expect(chatFixture?.expectedCapabilityIds).toEqual(
      expect.arrayContaining([
        "child-safe-social-sharing",
        "direct-online-chat",
      ]),
    );
    expect(chatFixture?.expectedCapabilityIds).not.toContain(
      "safe-item-trading",
    );
  });

  it("keeps current Pixi V1 capabilities separate from planned future capabilities", () => {
    const supportedNowIds = STARTER_PROMPT_CAPABILITIES.filter(
      ({ status }) => status === "supported_now",
    ).map(({ id }) => id);
    const unavailableIds = STARTER_PROMPT_CAPABILITIES.filter(
      ({ status }) => status === "deferred" || status === "blocked",
    ).map(({ id }) => id);

    expect(supportedNowIds).toEqual(
      expect.arrayContaining([
        "arcade-catch-avoid-loop",
        "arcade-dodge-collect-loop",
        "arcade-soft-shooter-loop",
        "pixi-approved-generated-prop-assets",
        "pixi-basic-collection",
        "pixi-basic-interaction",
        "pixi-basic-movement",
        "pixi-bundled-asset-library",
        "pixi-container-rewards",
        "pixi-scene-transitions",
        "pixi-top-down-adventure-shell",
      ]),
    );
    expect(unavailableIds).toEqual(
      expect.arrayContaining([
        "arcade-score-timer-loop",
        "child-safe-social-sharing",
        "direct-online-chat",
        "sandbox-building-systems",
      ]),
    );
  });

  it("keeps first arcade support narrower than timer and sharing capabilities", () => {
    expect(getCapabilityById("arcade-catch-avoid-loop")).toEqual(
      expect.objectContaining({
        status: "supported_now",
        requiredRuntimeSystems: expect.arrayContaining([
          "arcade-loop",
          "score",
          "lives",
          "retry",
        ]),
      }),
    );
    expect(isCapabilitySupportedNow("arcade-score-timer-loop")).toBe(false);
    expect(isCapabilitySupportedNow("child-safe-social-sharing")).toBe(false);
  });

  it("tracks planned arcade family capabilities separately from supported catch/avoid", () => {
    expect(getCapabilityById("arcade-dodge-collect-loop")).toEqual(
      expect.objectContaining({
        status: "supported_now",
        requiredRuntimeSystems: expect.arrayContaining([
          "falling-motion",
          "optional-collectibles",
          "survival-goals",
        ]),
      }),
    );
    expect(getCapabilityById("arcade-flappy-runner-loop")).toEqual(
      expect.objectContaining({
        status: "deferred",
        requiredRuntimeSystems: expect.arrayContaining([
          "side-scroll-motion",
          "timing-obstacles",
          "lane-or-flight-controls",
        ]),
      }),
    );
    expect(getCapabilityById("arcade-soft-shooter-loop")).toEqual(
      expect.objectContaining({
        status: "supported_now",
        requiredRuntimeSystems: expect.arrayContaining([
          "projectiles",
          "wave-spawning",
          "cooldowns",
          "safe-hit-outcomes",
        ]),
      }),
    );
    expect(getCapabilityById("arcade-maze-dot-loop")).toEqual(
      expect.objectContaining({
        status: "supported_now",
        requiredRuntimeSystems: expect.arrayContaining([
          "grid-validation",
          "dot-collection",
          "patrol-hazards",
        ]),
      }),
    );
    expect(getCapabilityById("arcade-physics-toy-loop")).toEqual(
      expect.objectContaining({
        status: "deferred",
        requiredRuntimeSystems: expect.arrayContaining([
          "bounded-physics",
          "aim-or-balance-controls",
          "fairness-validation",
        ]),
      }),
    );

    expect(isCapabilitySupportedNow("arcade-dodge-collect-loop")).toBe(true);
    expect(isCapabilitySupportedNow("arcade-flappy-runner-loop")).toBe(false);
    expect(isCapabilitySupportedNow("arcade-soft-shooter-loop")).toBe(true);
    expect(isCapabilitySupportedNow("arcade-maze-dot-loop")).toBe(true);
    expect(isCapabilitySupportedNow("arcade-physics-toy-loop")).toBe(false);
  });
});
