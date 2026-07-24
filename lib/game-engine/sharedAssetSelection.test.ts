import { describe, expect, it } from "vitest";

import {
  selectSharedAssetSet,
  type SharedAssetSelectionRequest,
} from "./sharedAssetSelection";

describe("selectSharedAssetSet", () => {
  it("selects a coherent accepted arcade pack with a stable compatible fallback", () => {
    const request = createArcadeRequest({
      stableSeed: "sky-harvest-seed",
      intentTerms: ["sun", "sky", "harvest"],
    });

    const first = selectSharedAssetSet(request);
    const retry = selectSharedAssetSet(request);

    expect(retry).toEqual(first);
    expect(first.preferredPackId).toBe("sky-harvest-arcade-pack");
    expect(Object.values(first.selectedBySlot)).toHaveLength(4);
    expect(
      new Set(Object.values(first.selectedBySlot).map((entry) => entry.packId)),
    ).toEqual(new Set(["sky-harvest-arcade-pack"]));
    expect(first.unmatchedRequiredSlots).toEqual([]);
    expect(
      Object.values(first.selectedBySlot).every(
        (entry) => entry.usageEligibility === "internal-prototype",
      ),
    ).toBe(true);
  });

  it("selects an explicitly requested compatible player from another pack without replacing unrelated roles", () => {
    const result = selectSharedAssetSet(
      createArcadeRequest({
        stableSeed: "garden-support-seed",
        intentTerms: ["garden", "picnic", "leaves"],
        playerIntent: ["submarine"],
      }),
    );

    expect(result.preferredPackId).toBe("garden-picnic-arcade-pack");
    expect(result.selectedBySlot.player?.id).toBe("bubble-submarine-01");
    expect(result.selectedBySlot.collectible?.packId).toBe(
      "garden-picnic-arcade-pack",
    );
    expect(result.selectedBySlot.hazard?.packId).toBe(
      "garden-picnic-arcade-pack",
    );
    expect(result.selectedBySlot.background?.packId).toBe(
      "garden-picnic-arcade-pack",
    );
  });

  it("hard-filters animation compatibility before scoring text intent", () => {
    const result = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "8-10",
      stableSeed: "catcher-contract",
      usageScope: "internal-prototype",
      intentTerms: ["submarine", "star"],
      slots: [
        {
          id: "player",
          role: "arcade-player-object",
          required: true,
          explicitIntentTerms: ["submarine"],
          compatibleAnimation: {
            kind: "arcade-profile",
            requiredState: "catch",
            requiredDirection: "none",
          },
        },
      ],
    });

    expect(result.selectedBySlot.player?.id).not.toBe("bubble-submarine-01");
    expect(result.selectedBySlot.player?.animationContract).toEqual(
      expect.objectContaining({
        kind: "arcade-profile",
        states: expect.arrayContaining(["catch"]),
        directions: expect.arrayContaining(["none"]),
      }),
    );
  });

  it("returns a structured miss for required slots and omits missing optional slots", () => {
    const result = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "5-7",
      stableSeed: "missing-contract",
      usageScope: "internal-prototype",
      intentTerms: ["garden"],
      slots: [
        {
          id: "required-player",
          role: "arcade-player-object",
          required: true,
          compatibleAnimation: {
            kind: "adventure-character",
            requiredState: "walk",
            requiredDirection: "down",
          },
        },
        {
          id: "optional-player",
          role: "arcade-player-object",
          required: false,
          compatibleAnimation: {
            kind: "adventure-character",
            requiredState: "walk",
            requiredDirection: "down",
          },
        },
      ],
    });

    expect(result.selectedBySlot).toEqual({});
    expect(result.unmatchedRequiredSlots).toEqual(["required-player"]);
  });

  it("treats required tags as hard constraints", () => {
    const result = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "11-13",
      stableSeed: "sky-warning",
      usageScope: "internal-prototype",
      intentTerms: ["sky", "storm"],
      slots: [
        {
          id: "warning",
          role: "effect",
          required: true,
          requiredTags: ["warning-marker"],
        },
      ],
    });

    expect(result.selectedBySlot.warning?.id).toBe("storm-warning-marker-01");
    expect(result.selectedBySlot.warning?.tags).toContain("warning-marker");
  });

  it("matches required presentation tags within descriptive tag phrases", () => {
    const result = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "8-10",
      stableSeed: "bakery-presentation-tags",
      usageScope: "internal-prototype",
      intentTerms: ["bakery", "pastry"],
      slots: [
        {
          id: "score",
          role: "ui-icon",
          required: true,
          requiredTags: ["score"],
        },
        {
          id: "timer",
          role: "ui-icon",
          required: true,
          requiredTags: ["timer"],
        },
      ],
    });

    expect(result.selectedBySlot.score?.id).toBe(
      "bakery-parade-cupcake-score-icon-01",
    );
    expect(result.selectedBySlot.timer?.id).toBe(
      "bakery-parade-oven-timer-icon-01",
    );
    expect(result.unmatchedRequiredSlots).toEqual([]);
  });

  it("accepts a candidate matching any one bounded alternative tag", () => {
    const result = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "11-13",
      stableSeed: "any-3",
      usageScope: "internal-prototype",
      intentTerms: [],
      slots: [
        {
          id: "effect",
          role: "effect",
          required: true,
          requiredAnyTags: ["catch", "spawn"],
        },
      ],
    });

    expect(result.selectedBySlot.effect?.id).not.toBe("bubble-pop-effect-01");
    expect(
      result.selectedBySlot.effect?.tags.some((tag) =>
        ["catch", "spawn"].includes(tag),
      ),
    ).toBe(true);
  });

  it("uses the stable seed to distribute equally suitable assets within a pack", () => {
    const selectedIds = new Set(
      Array.from(
        { length: 24 },
        (_, index) =>
          selectSharedAssetSet({
            styleContract: "pixi-overhead-arcade-v1",
            templateId: "pixi-catch-avoid-arcade",
            ageBand: "8-10",
            stableSeed: `garden-seed-${index}`,
            usageScope: "internal-prototype",
            intentTerms: ["garden", "picnic"],
            slots: [{ id: "collectible", role: "collectible", required: true }],
          }).selectedBySlot.collectible?.id,
      ),
    );

    expect(selectedIds).toEqual(new Set(["berry-bloom-01", "golden-acorn-01"]));
  });

  it("does not let an explicit player request steer the supporting pack", () => {
    const result = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "8-10",
      stableSeed: "submarine-with-crystal-ui",
      usageScope: "internal-prototype",
      intentTerms: ["crystal", "timer"],
      slots: [
        {
          id: "player",
          role: "arcade-player-object",
          required: true,
          requiredTags: ["submarine"],
          explicitIntentTerms: ["submarine"],
        },
        { id: "timer", role: "ui-icon", required: false },
      ],
    });

    expect(result.preferredPackId).toBe("crystal-glowfall-arcade-pack");
    expect(result.selectedBySlot.player?.id).toBe("bubble-submarine-01");
    expect(result.selectedBySlot.timer?.id).toBe("timer-crystal-icon-01");
  });

  it("keeps unmatched requested space objects on known-good starter fallbacks", () => {
    const result = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-dodge-collect-arcade",
      ageBand: "5-7",
      stableSeed: "age-5-7-061|space gems dash arcade|arcade field",
      usageScope: "internal-prototype",
      intentTerms: ["space gems dash arcade", "arcade field"],
      slots: [
        {
          id: "player",
          role: "arcade-player-object",
          required: true,
          explicitIntentTerms: ["rocket"],
        },
        {
          id: "positive",
          role: "collectible",
          required: true,
          explicitIntentTerms: ["space gems"],
        },
        {
          id: "negative",
          role: "hazard",
          required: true,
          explicitIntentTerms: ["astroids"],
        },
        {
          id: "background",
          role: "background",
          required: false,
          explicitIntentTerms: [],
        },
      ],
    });

    expect(Object.keys(result.selectedBySlot)).toEqual(["background"]);
    expect(result.selectedBySlot.background).toEqual(
      expect.objectContaining({ roles: ["background"] }),
    );
    expect(result.preferredPackId).toBe(
      result.selectedBySlot.background?.packId,
    );
    expect(result.unmatchedRequiredSlots).toEqual([
      "player",
      "positive",
      "negative",
    ]);
  });

  it("omits an optional slot that the preferred pack cannot fill", () => {
    const result = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "8-10",
      stableSeed: "crystal-without-warning",
      usageScope: "internal-prototype",
      intentTerms: ["crystal", "glowfall"],
      slots: [
        {
          id: "collectible",
          role: "collectible",
          required: true,
          requiredTags: ["gem"],
        },
        {
          id: "warning",
          role: "effect",
          required: false,
          requiredTags: ["warning-marker"],
        },
      ],
    });

    expect(result.preferredPackId).toBe("crystal-glowfall-arcade-pack");
    expect(result.selectedBySlot.collectible?.id).toBe("glow-gem-01");
    expect(result.selectedBySlot.warning).toBeUndefined();
    expect(result.unmatchedRequiredSlots).toEqual([]);
  });

  it("ranks exact aliases above multiple exact tags and tags above token volume", () => {
    const aliasWinner = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "11-13",
      stableSeed: "alias-precedence",
      usageScope: "internal-prototype",
      intentTerms: [],
      slots: [
        {
          id: "collectible",
          role: "collectible",
          required: true,
          explicitIntentTerms: ["falling star", "air", "reef"],
        },
      ],
    });
    const tagWinner = selectSharedAssetSet({
      styleContract: "pixi-overhead-arcade-v1",
      templateId: "pixi-catch-avoid-arcade",
      ageBand: "11-13",
      stableSeed: "tag-precedence",
      usageScope: "internal-prototype",
      intentTerms: [],
      slots: [
        {
          id: "hazard",
          role: "hazard",
          required: true,
          explicitIntentTerms: [
            "rock",
            ...Array.from(
              { length: 90 },
              (_, index) => `storm detail ${index}`,
            ),
          ],
        },
      ],
    });

    expect(aliasWinner.selectedBySlot.collectible?.id).toBe("falling-star-01");
    expect(tagWinner.selectedBySlot.hazard?.id).toBe("falling-rock-01");
  });

  it("prefers a singular exact asset match for a plural explicit phrase", () => {
    const selectedIds = new Set(
      Array.from(
        { length: 24 },
        (_, index) =>
          selectSharedAssetSet({
            styleContract: "pixi-overhead-arcade-v1",
            templateId: "pixi-catch-avoid-arcade",
            ageBand: "8-10",
            stableSeed: `berry-tarts-${index}`,
            usageScope: "internal-prototype",
            intentTerms: [],
            slots: [
              {
                id: "collectible",
                role: "collectible",
                required: true,
                explicitIntentTerms: ["berry tarts"],
              },
            ],
          }).selectedBySlot.collectible?.id,
      ),
    );

    expect(selectedIds).toEqual(new Set(["bakery-parade-berry-tart-01"]));
  });
});

const createArcadeRequest = ({
  stableSeed,
  intentTerms,
  playerIntent,
}: {
  stableSeed: string;
  intentTerms: string[];
  playerIntent?: string[];
}): SharedAssetSelectionRequest => ({
  styleContract: "pixi-overhead-arcade-v1",
  templateId: "pixi-catch-avoid-arcade",
  ageBand: "8-10",
  stableSeed,
  usageScope: "internal-prototype",
  intentTerms,
  slots: [
    {
      id: "player",
      role: "arcade-player-object",
      required: true,
      ...(playerIntent ? { explicitIntentTerms: playerIntent } : {}),
    },
    { id: "collectible", role: "collectible", required: true },
    { id: "hazard", role: "hazard", required: true },
    { id: "background", role: "background", required: false },
  ],
});
