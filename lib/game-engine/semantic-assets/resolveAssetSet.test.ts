import { describe, expect, it } from "vitest";

import type {
  CatchAvoidSemanticIntent,
  DodgeCollectSemanticIntent,
  SemanticDescription,
  SoftShooterSemanticIntent,
} from "../../starter-prompts/semanticIntent";
import type { SharedAssetCatalogEntry } from "../assetCatalog";
import { findSharedAssetCatalogEntries } from "../assets";
import { loadGeneratedSemanticAssetIndex } from "./generatedIndex.server";
import {
  resolveSemanticArcadeAssetSet,
  resolveSemanticAssetSet,
  resolveSemanticCatchAvoidAssetSet,
  resolveSemanticHazardAsset,
  resolveSemanticRoleAssetSet,
  resolveSemanticSoftShooterAssetSet,
} from "./resolveAssetSet";

const intent: DodgeCollectSemanticIntent = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "dodge_collect",
  suggestedGameName: "Snowy Courier",
  childFacingSummary: "Collect lanterns and avoid snow clumps.",
  theme: description("snowy mountain"),
  environment: description("snowy summit trail"),
  player: description("sled courier"),
  collectible: description("lantern token"),
  requestedHazardCount: 1,
  hazards: [{ ...description("snow clump"), key: "snow-clump" }],
};

describe("resolveSemanticAssetSet", () => {
  it("resolves a coherent role set for non-arcade starter families", () => {
    const catalog = [
      entry(
        "coral-diver",
        "coral-pack",
        "player-character",
        ["reef diver"],
        "pixi-top-down-adventure-v1",
      ),
      entry(
        "reef-guide",
        "coral-pack",
        "npc",
        ["reef guide"],
        "pixi-top-down-adventure-v1",
      ),
      entry(
        "pearl-shell",
        "coral-pack",
        "collectible",
        ["pearl shell"],
        "pixi-top-down-adventure-v1",
      ),
      entry(
        "tide-door",
        "coral-pack",
        "prop",
        ["tide door"],
        "pixi-top-down-adventure-v1",
      ),
    ];
    const result = resolveSemanticRoleAssetSet({
      theme: description("coral reef adventure"),
      styleContract: "pixi-top-down-adventure-v1",
      slots: [
        {
          slot: "player",
          role: "player-character",
          description: description("reef diver"),
        },
        {
          slot: "guide",
          role: "npc",
          description: description("reef guide"),
        },
        {
          slot: "questItem",
          role: "collectible",
          description: description("pearl shell"),
        },
        {
          slot: "goal",
          role: "prop",
          description: description("tide door"),
        },
      ],
      catalog,
      vectorsByCatalogEntryId: new Map(
        catalog.map((candidate) => [candidate.id, [1, 0]]),
      ),
      queryVectors: {
        player: [1, 0],
        guide: [1, 0],
        questItem: [1, 0],
        goal: [1, 0],
      },
    });

    expect(result.preferredPackId).toBe("coral-pack");
    expect(
      Object.fromEntries(
        Object.entries(result.resolutions).map(([slot, resolution]) => [
          slot,
          resolution.selected?.id,
        ]),
      ),
    ).toEqual({
      player: "coral-diver",
      guide: "reef-guide",
      questItem: "pearl-shell",
      goal: "tide-door",
    });
  });

  it("resolves typed soft-shooter player projectile target and environment roles", () => {
    const shooterIntent: SoftShooterSemanticIntent = {
      schemaVersion: 1,
      supportDisposition: "supported",
      family: "soft_shooter",
      suggestedGameName: "Bubble Comet Patrol",
      childFacingSummary:
        "Guide a moon rover and launch soap bubbles at incoming comets.",
      theme: description("playful space patrol"),
      environment: description("moonlit starfield"),
      player: description("moon rover"),
      projectile: description("soap bubble"),
      target: description("incoming comet"),
    };
    const catalog = [
      entry("starfield", "space", "background", ["moonlit starfield"]),
      entry("moon-rover", "space", "arcade-player-object", ["moon rover"]),
      entry("soap-bubble", "space", "projectile", ["soap bubble"]),
      entry("comet", "space", "hazard", ["incoming comet"]),
    ];

    const result = resolveSemanticSoftShooterAssetSet({
      intent: shooterIntent,
      catalog,
      vectorsByCatalogEntryId: new Map(
        catalog.map((candidate) => [candidate.id, [1, 0]]),
      ),
      queryVectors: {
        environment: [1, 0],
        player: [1, 0],
        projectile: [1, 0],
        target: [1, 0],
      },
    });

    expect(result.preferredPackId).toBe("space");
    expect(result.environment.selected?.id).toBe("starfield");
    expect(result.player.selected?.id).toBe("moon-rover");
    expect(result.projectile.selected?.id).toBe("soap-bubble");
    expect(result.target.selected?.id).toBe("comet");
  });

  it("selects a confident distinct hazard after excluding configured asset ids", () => {
    const toast = entry("burnt-toast", "bakery", "hazard", ["burnt toast"]);
    const branches = entry("falling-branches", "forest", "hazard", [
      "falling branches",
      "leafy branches",
    ]);

    const result = resolveSemanticHazardAsset({
      description: description("falling branches"),
      catalog: [toast, branches],
      vectorsByCatalogEntryId: new Map([
        [toast.id, [0, 1]],
        [branches.id, [1, 0]],
      ]),
      queryVector: [1, 0],
      excludedCatalogEntryIds: new Set([toast.id]),
    });

    expect(result).toMatchObject({
      confidence: "confident",
      selected: { id: "falling-branches" },
    });
  });

  it("resolves every distinct hazard to a distinct safe asset", () => {
    const catchIntent: CatchAvoidSemanticIntent = {
      schemaVersion: 1,
      supportDisposition: "supported",
      family: "catch_avoid",
      suggestedGameName: "Berry Tart Catch",
      childFacingSummary: "Catch tarts and avoid toast and flour.",
      theme: description("bakery"),
      environment: description("bakery lane"),
      player: description("mixing bowl"),
      catchObject: description("berry tart"),
      requestedHazardCount: 2,
      hazards: [
        { ...description("burnt toast"), key: "burnt-toast" },
        { ...description("flour puff"), key: "flour-puff" },
      ],
    };
    const catalog = [
      entry("bakery-background", "bakery", "background", ["bakery lane"]),
      entry("bakery-player", "bakery", "arcade-player-object", ["mixing bowl"]),
      entry("berry-tart", "bakery", "collectible", ["berry tart"]),
      entry("burnt-toast", "bakery", "hazard", ["burnt toast"]),
      entry("flour-puff", "bakery", "hazard", ["flour puff"]),
    ];

    const result = resolveSemanticArcadeAssetSet({
      intent: catchIntent,
      catalog,
      vectorsByCatalogEntryId: new Map(
        catalog.map((candidate) => [candidate.id, [1, 0]]),
      ),
      queryVectors: {
        environment: [1, 0],
        player: [1, 0],
        positive: [1, 0],
        hazards: { "burnt-toast": [1, 0], "flour-puff": [1, 0] },
      },
    });

    expect(result.family).toBe("catch_avoid");
    if (result.family !== "catch_avoid") return;
    expect(result.catchObject.selected?.id).toBe("berry-tart");
    expect(
      result.hazards.map((hazard) => hazard.resolution.selected?.id),
    ).toEqual(["burnt-toast", "flour-puff"]);
    expect(
      new Set(result.hazards.map((hazard) => hazard.resolution.selected?.id))
        .size,
    ).toBe(2);
  });

  it("prefers distinct confident hazards from the retained shared-asset pack", () => {
    const catchIntent: CatchAvoidSemanticIntent = {
      schemaVersion: 1,
      supportDisposition: "supported",
      family: "catch_avoid",
      suggestedGameName: "Bakery Catch",
      childFacingSummary: "Catch tarts and avoid toast and flour.",
      theme: description("bakery"),
      environment: description("bakery lane"),
      player: description("mixing bowl"),
      catchObject: description("berry tart"),
      requestedHazardCount: 2,
      hazards: [
        { ...description("burnt toast"), key: "burnt-toast" },
        { ...description("flour puff"), key: "flour-puff" },
      ],
    };
    const catalog = [
      entry("a-background", "pack-a", "background", ["bakery lane"]),
      entry("a-player", "pack-a", "arcade-player-object", ["mixing bowl"]),
      entry("a-tart", "pack-a", "collectible", ["berry tart"]),
      entry("a-toast", "pack-a", "hazard", ["burnt toast"]),
      entry("a-flour", "pack-a", "hazard", ["powder cloud"]),
      entry("b-background", "pack-b", "background", ["bakery lane"]),
      entry("b-player", "pack-b", "arcade-player-object", ["mixing bowl"]),
      entry("b-tart", "pack-b", "collectible", ["berry tart"]),
      entry("b-toast", "pack-b", "hazard", ["charred bread"]),
      entry("b-flour", "pack-b", "hazard", ["flour puff"]),
    ];

    const result = resolveSemanticArcadeAssetSet({
      intent: catchIntent,
      catalog,
      vectorsByCatalogEntryId: new Map(
        catalog.map((candidate) => [candidate.id, [1, 0]]),
      ),
      queryVectors: {
        environment: [1, 0],
        player: [1, 0],
        positive: [1, 0],
        hazards: { "burnt-toast": [1, 0], "flour-puff": [1, 0] },
      },
    });

    expect(result.preferredPackId).toBe("pack-a");
    expect(
      result.hazards.map((hazard) => hazard.resolution.selected?.id),
    ).toEqual(["a-toast", "a-flour"]);
  });

  it("selects the pack with a confident complete set across every hazard", () => {
    const catchIntent: CatchAvoidSemanticIntent = {
      schemaVersion: 1,
      supportDisposition: "supported",
      family: "catch_avoid",
      suggestedGameName: "Bakery Catch",
      childFacingSummary: "Catch tarts and avoid toast and flour.",
      theme: description("bakery"),
      environment: description("bakery lane"),
      player: description("mixing bowl"),
      catchObject: description("berry tart"),
      requestedHazardCount: 2,
      hazards: [
        { ...description("burnt toast"), key: "burnt-toast" },
        { ...description("flour puff"), key: "flour-puff" },
      ],
    };
    const catalog = [
      entry("a-background", "pack-a", "background", ["bakery lane"]),
      entry("a-player", "pack-a", "arcade-player-object", ["mixing bowl"]),
      entry("a-tart", "pack-a", "collectible", ["berry tart"]),
      entry("a-toast", "pack-a", "hazard", ["burnt toast"]),
      entry("b-background", "pack-b", "background", ["bakery lane"]),
      entry("b-player", "pack-b", "arcade-player-object", ["mixing bowl"]),
      entry("b-tart", "pack-b", "collectible", ["berry tart"]),
      entry("b-toast", "pack-b", "hazard", ["charred bread"]),
      entry("b-flour", "pack-b", "hazard", ["flour puff"]),
    ];

    const result = resolveSemanticArcadeAssetSet({
      intent: catchIntent,
      catalog,
      vectorsByCatalogEntryId: new Map(
        catalog.map((candidate) => [candidate.id, [1, 0]]),
      ),
      queryVectors: {
        environment: [1, 0],
        player: [1, 0],
        positive: [1, 0],
        hazards: { "burnt-toast": [1, 0], "flour-puff": [1, 0] },
      },
    });

    expect(result.preferredPackId).toBe("pack-b");
    expect(result.environment.selected?.id).toBe("b-background");
    expect(result.player.selected?.id).toBe("b-player");
    expect(
      result.family === "catch_avoid"
        ? result.catchObject.selected?.id
        : undefined,
    ).toBe("b-tart");
    expect(
      result.hazards.map((hazard) => hazard.resolution.selected?.id),
    ).toEqual(["b-toast", "b-flour"]);
  });

  it("finds a complete distinct assignment when mixed-pack fallback candidates overlap", () => {
    const mixedIntent: DodgeCollectSemanticIntent = {
      ...intent,
      requestedHazardCount: 2,
      hazards: [
        { ...description("red rock"), key: "red-rock" },
        { ...description("round rock"), key: "round-rock" },
      ],
    };
    const catalog = [
      entry("shared-background", "shared-pack", "background", [
        "snowy summit trail",
      ]),
      entry("shared-player", "shared-pack", "arcade-player-object", [
        "sled courier",
      ]),
      entry("shared-item", "shared-pack", "collectible", ["lantern token"]),
      entry("a-overlap", "hazard-pack", "hazard", ["red rock", "round rock"]),
      entry("b-alternative", "hazard-pack", "hazard", ["red rock"]),
    ];

    const result = resolveSemanticArcadeAssetSet({
      intent: mixedIntent,
      catalog,
      vectorsByCatalogEntryId: new Map([
        ["shared-background", [1, 0]],
        ["shared-player", [1, 0]],
        ["shared-item", [1, 0]],
        ["a-overlap", [1, 0]],
        ["b-alternative", [0, 1]],
      ]),
      queryVectors: {
        environment: [1, 0],
        player: [1, 0],
        positive: [1, 0],
        hazards: {
          "red-rock": [Math.SQRT1_2, Math.SQRT1_2],
          "round-rock": [1, 0],
        },
      },
    });

    expect(
      result.hazards.map((hazard) => hazard.resolution.selected?.id),
    ).toEqual(["b-alternative", "a-overlap"]);
    expect(
      result.hazards.every(
        (hazard) => hazard.resolution.confidence === "confident",
      ),
    ).toBe(true);
  });

  it("maps catchObject only to the catch/avoid positive asset role", () => {
    const catchIntent: CatchAvoidSemanticIntent = {
      schemaVersion: 1,
      supportDisposition: "supported",
      family: "catch_avoid",
      suggestedGameName: "Berry Tart Catch",
      childFacingSummary: "Catch berry tarts and avoid burnt toast.",
      theme: description("bakery"),
      environment: description("bakery lane"),
      player: description("mixing bowl"),
      catchObject: description("berry tart"),
      requestedHazardCount: 1,
      hazards: [{ ...description("burnt toast"), key: "burnt-toast" }],
    };
    const catalog = [
      entry("bakery-background", "bakery", "background", ["bakery lane"]),
      entry("bakery-player", "bakery", "arcade-player-object", ["mixing bowl"]),
      entry("berry-tart", "bakery", "collectible", ["berry tart"]),
      entry("burnt-toast", "bakery", "hazard", ["burnt toast"]),
    ];

    const result = resolveSemanticCatchAvoidAssetSet({
      intent: catchIntent,
      catalog,
      vectorsByCatalogEntryId: new Map(
        catalog.map((candidate) => [candidate.id, [1, 0]]),
      ),
      queryVectors: {
        environment: [1, 0],
        player: [1, 0],
        catchObject: [1, 0],
        hazard: [1, 0],
      },
    });

    expect(result.slots.catchObject.selected?.id).toBe("berry-tart");
    expect(result.slots.hazard.selected?.id).toBe("burnt-toast");
    expect(result.slots).not.toHaveProperty("collectible");
  });

  it("resolves the snowy sled-courier anchor to the accepted catalog pack", () => {
    const catalog = findSharedAssetCatalogEntries({});
    const index = loadGeneratedSemanticAssetIndex();
    const vectors = new Map(
      index.entries.map((indexedEntry) => [
        indexedEntry.catalogEntryId,
        indexedEntry.vector,
      ]),
    );
    const vectorFor = (id: string) => {
      const vector = vectors.get(id);
      if (!vector) throw new Error(`Missing fixture vector for ${id}.`);
      return vector;
    };

    const result = resolveSemanticAssetSet({
      intent,
      catalog,
      vectorsByCatalogEntryId: vectors,
      queryVectors: {
        environment: vectorFor("snowy-summit-courier-summit-trail-01"),
        player: vectorFor("snowy-summit-courier-sled-courier-01"),
        collectible: vectorFor("snowy-summit-courier-lantern-token-01"),
        hazard: vectorFor("snowy-summit-courier-snow-clump-01"),
      },
    });

    expect(result.preferredPackId).toBe("snowy-summit-courier-arcade-pack");
    expect(SEMANTIC_SLOT_IDS(result)).toEqual([
      "snowy-summit-courier-summit-trail-01",
      "snowy-summit-courier-sled-courier-01",
      "snowy-summit-courier-lantern-token-01",
      "snowy-summit-courier-snow-clump-01",
    ]);
  });

  it("selects a coherent snowy set for semantically described dodge/collect slots", () => {
    const catalog = [
      entry("snowy-background", "snowy-pack", "background", ["summit trail"]),
      entry("snowy-player", "snowy-pack", "arcade-player-object", [
        "sled courier",
      ]),
      entry("snowy-collectible", "snowy-pack", "collectible", [
        "lantern token",
      ]),
      entry("snowy-hazard", "snowy-pack", "hazard", ["snow clump"]),
      entry("forest-background", "forest-pack", "background", [
        "woodland trail",
      ]),
    ];

    const result = resolveSemanticAssetSet({
      intent,
      catalog,
      vectorsByCatalogEntryId: new Map(
        catalog.map((candidate) => [candidate.id, [1, 0]]),
      ),
      queryVectors: {
        environment: [1, 0],
        player: [1, 0],
        collectible: [1, 0],
        hazard: [1, 0],
      },
    });

    expect(result.preferredPackId).toBe("snowy-pack");
    expect(
      Object.fromEntries(
        Object.entries(result.slots).map(([slot, resolution]) => [
          slot,
          resolution.selected?.id,
        ]),
      ),
    ).toEqual({
      environment: "snowy-background",
      player: "snowy-player",
      collectible: "snowy-collectible",
      hazard: "snowy-hazard",
    });
  });

  it("filters candidates by role, style, usage eligibility, and player animation", () => {
    const compatible = entry(
      "compatible-player",
      "pack",
      "arcade-player-object",
      ["sled courier"],
    );
    const wrongRole = entry("wrong-role", "pack", "collectible", [
      "sled courier",
    ]);
    const wrongStyle = {
      ...compatible,
      id: "wrong-style",
      styleContract: "pixi-top-down-adventure-v1" as const,
    };
    const wrongUsage = {
      ...compatible,
      id: "wrong-usage",
      usageEligibility: undefined,
    };
    const wrongAnimation = {
      ...compatible,
      id: "wrong-animation",
      animationContract: undefined,
    };
    const missingProvenance = {
      ...compatible,
      id: "missing-provenance",
      batchId: undefined,
      licenseType: undefined,
    };

    const result = resolve({
      catalog: [
        wrongRole,
        wrongStyle,
        wrongUsage,
        wrongAnimation,
        missingProvenance,
        compatible,
      ],
      intentOverride: { player: description("sled courier") },
      queryVector: [1, 0],
    });

    expect(result.slots.player.selected?.id).toBe("compatible-player");
    expect(result.diagnostics.consideredCandidateIdsBySlot.player).toEqual([
      "compatible-player",
    ]);
    expect(result.diagnostics.candidatesBySlot.player[0]).toMatchObject({
      catalogEntryId: "compatible-player",
      components: {
        lexical: expect.any(Number),
        vector: expect.any(Number),
        themePackAffinity: expect.any(Number),
      },
      total: expect.any(Number),
    });
  });

  it("prefers an exact multiword alias over a vector-only candidate", () => {
    const exact = entry("exact", "pack-a", "collectible", ["lantern token"]);
    const vectorOnly = entry("vector-only", "pack-b", "collectible", [
      "bright prize",
    ]);
    const result = resolve({
      catalog: [exact, vectorOnly],
      vectors: new Map([
        [exact.id, [-1, 0]],
        [vectorOnly.id, [1, 0]],
      ]),
      queryVector: [1, 0],
    });

    expect(result.slots.collectible.selected?.id).toBe("exact");
  });

  it("scores theme synonyms as alternatives instead of one diluted phrase", () => {
    const themed = entry("themed", "snowy", "collectible", ["lantern token"]);
    const unrelated = entry("unrelated", "plain", "collectible", [
      "lantern token",
    ]);
    const result = resolve({
      catalog: [themed, unrelated],
      intentOverride: {
        theme: {
          description: "winter",
          synonyms: ["snowy", "icy"],
          visualQualifiers: [],
        },
      },
      vectors: new Map([
        [themed.id, [0.9, 0.4358899]],
        [unrelated.id, [1, 0]],
      ]),
      queryVector: [1, 0],
    });

    expect(result.slots.collectible.selected?.id).toBe("themed");
  });

  it("recovers a synonym through vector similarity without exact vocabulary", () => {
    const semanticMatch = entry("lantern", "pack", "collectible", [
      "portable lamp",
    ]);
    const unrelated = entry("acorn", "pack", "collectible", ["forest acorn"]);
    const result = resolve({
      catalog: [semanticMatch, unrelated],
      intentOverride: { collectible: description("glowing beacon") },
      vectors: new Map([
        [semanticMatch.id, [0.8, 0.6]],
        [unrelated.id, [-1, 0]],
      ]),
      queryVector: [1, 0],
    });

    expect(result.slots.collectible).toMatchObject({
      selected: { id: "lantern" },
      confidence: "confident",
      reason: "semantic_match",
    });
  });

  it("keeps orthogonal vectors with weak generic overlap below confidence", () => {
    const weakMatch = entry("weak", "plain-pack", "collectible", [
      "plain blue token",
    ]);
    const result = resolve({
      catalog: [weakMatch],
      intentOverride: { collectible: description("glowing red token") },
      vectors: new Map([[weakMatch.id, [0, 1]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.collectible).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("normalizes an ies plural to its singular y form", () => {
    const berry = entry("berry", "bakery", "collectible", ["berry"]);
    const result = resolve({
      catalog: [berry],
      intentOverride: { collectible: description("berries") },
      vectors: new Map([[berry.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.collectible.selected?.id).toBe("berry");
  });

  it("normalizes a ves plural to its singular f form", () => {
    const leaf = entry("leaf", "jungle", "background", ["leaf"]);
    const result = resolve({
      catalog: [leaf],
      intentOverride: { environment: description("leaves") },
      vectors: new Map([[leaf.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment.selected?.id).toBe("leaf");
  });

  it("does not invent an irregular singular for every ves ending", () => {
    const cafe = entry("cafe", "city", "background", ["cafe"]);
    const result = resolve({
      catalog: [cafe],
      intentOverride: { environment: description("caves") },
      vectors: new Map([[cafe.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("preserves terminal e when comparing an inflected word", () => {
    const house = entry("house", "village", "background", ["house"]);
    const result = resolve({
      catalog: [house],
      intentOverride: { environment: description("houses") },
      vectors: new Map([[house.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment.selected?.id).toBe("house");
  });

  it("does not expand a controlled catalog noun into an unrelated request", () => {
    const seed = entry("seed", "garden", "hazard", ["seed"]);
    const result = resolve({
      catalog: [seed],
      intentOverride: { hazard: description("see") },
      vectors: new Map([[seed.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.hazard).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("collapses a doubled consonant in a past-tense request", () => {
    const starPage = entry("star-page", "library", "collectible", [
      "star page",
    ]);
    const result = resolve({
      catalog: [starPage],
      intentOverride: { collectible: description("starred page") },
      vectors: new Map([[starPage.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.collectible.selected?.id).toBe("star-page");
  });

  it("matches a singular request token to a plural controlled alias", () => {
    const lanes = entry("lanes", "garden", "background", [
      "garden lanes background",
    ]);
    const result = resolve({
      catalog: [lanes],
      intentOverride: { environment: description("garden lane") },
      vectors: new Map([[lanes.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment.selected?.id).toBe("lanes");
  });

  it("does not treat a terminal-s catalog word as a confident plural match", () => {
    const news = entry("news", "studio", "collectible", ["news"]);
    const result = resolve({
      catalog: [news],
      intentOverride: { collectible: description("new") },
      vectors: new Map([[news.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.collectible).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("does not treat a terminal-s request word as a confident plural match", () => {
    const gardenNew = entry("garden-new", "garden", "background", [
      "garden new",
    ]);
    const result = resolve({
      catalog: [gardenNew],
      intentOverride: { environment: description("garden news") },
      vectors: new Map([[gardenNew.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("does not derive an unrelated dropped-e verb from every ing word", () => {
    const ice = entry("aurora-ice-puff", "aurora", "hazard", ["ice"]);
    const result = resolve({
      catalog: [ice],
      intentOverride: { hazard: description("icing") },
      vectors: new Map([[ice.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.hazard).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("uses a dropped-e ing form as weak evidence when context agrees", () => {
    const glide = entry("garden-glide", "garden", "background", [
      "garden glide",
    ]);
    const result = resolve({
      catalog: [glide],
      intentOverride: { environment: description("garden gliding") },
      vectors: new Map([[glide.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment.selected?.id).toBe("garden-glide");
  });

  it("chooses a coherent pack when mixed candidates are only slightly stronger individually", () => {
    const catalog = [
      entry("snow-bg", "snow-pack", "background", ["snowy summit trail"]),
      entry("snow-player", "snow-pack", "arcade-player-object", [
        "sled courier",
      ]),
      entry("snow-item", "snow-pack", "collectible", ["lantern token"]),
      entry("snow-hazard", "snow-pack", "hazard", ["snow clump"]),
      entry("mixed-bg", "mixed-a", "background", ["snowy summit trail"]),
      entry("mixed-player", "mixed-b", "arcade-player-object", [
        "sled courier",
      ]),
      entry("mixed-item", "mixed-c", "collectible", ["lantern token"]),
      entry("mixed-hazard", "mixed-d", "hazard", ["snow clump"]),
    ];
    const vectors = new Map(
      catalog.map((candidate) => [
        candidate.id,
        candidate.id.startsWith("mixed") ? [1, 0] : [0.98, 0.1989975],
      ]),
    );

    const result = resolve({ catalog, vectors, queryVector: [1, 0] });

    expect(result.preferredPackId).toBe("snow-pack");
    expect(SEMANTIC_SLOT_IDS(result)).toEqual([
      "snow-bg",
      "snow-player",
      "snow-item",
      "snow-hazard",
    ]);

    const arcadeResult = resolveSemanticArcadeAssetSet({
      intent,
      catalog,
      vectorsByCatalogEntryId: vectors,
      queryVectors: {
        environment: [1, 0],
        player: [1, 0],
        positive: [1, 0],
        hazards: { "snow-clump": [1, 0] },
      },
    });
    expect(arcadeResult.environment.selected?.id).toBe("snow-bg");
    expect(arcadeResult.player.selected?.id).toBe("snow-player");
    expect(
      arcadeResult.family === "dodge_collect"
        ? arcadeResult.collectible.selected?.id
        : undefined,
    ).toBe("snow-item");
    expect(arcadeResult.hazards[0]?.resolution.selected?.id).toBe(
      "snow-hazard",
    );
  });

  it("retains a coherent pack representative beyond the six strongest slot candidates", () => {
    const slotDefinitions = [
      ["environment", "background", "snowy summit trail"],
      ["player", "arcade-player-object", "sled courier"],
      ["collectible", "collectible", "lantern token"],
      ["hazard", "hazard", "snow clump"],
    ] as const;
    const coherentEntries = slotDefinitions.map(([slot, role, alias]) =>
      entry(`coherent-${slot}`, "coherent-pack", role, [alias]),
    );
    const distractors = slotDefinitions.flatMap(([slot, role, alias]) =>
      Array.from({ length: 6 }, (_, index) =>
        entry(
          `distractor-${slot}-${index}`,
          `unrelated-${slot}-${index}`,
          role,
          [alias],
        ),
      ),
    );
    const catalog = [...distractors, ...coherentEntries];
    const vectors = new Map(
      catalog.map((candidate) => [
        candidate.id,
        candidate.id.startsWith("coherent") ? [0.98, 0.1989975] : [1, 0],
      ]),
    );

    const result = resolve({ catalog, vectors, queryVector: [1, 0] });

    expect(result.preferredPackId).toBe("coherent-pack");
    expect(SEMANTIC_SLOT_IDS(result)).toEqual([
      "coherent-environment",
      "coherent-player",
      "coherent-collectible",
      "coherent-hazard",
    ]);
  });

  it("bounds joint coherence patterns as the catalog gains many packs", () => {
    const slotDefinitions = [
      ["environment", "background", "snowy summit trail"],
      ["player", "arcade-player-object", "sled courier"],
      ["collectible", "collectible", "lantern token"],
      ["hazard", "hazard", "snow clump"],
    ] as const;
    const catalog = Array.from({ length: 30 }, (_, packIndex) =>
      slotDefinitions.map(([slot, role, alias]) =>
        entry(
          `candidate-${slot}-${String(packIndex).padStart(2, "0")}`,
          `pack-${String(packIndex).padStart(2, "0")}`,
          role,
          [alias],
        ),
      ),
    ).flat();

    const result = resolve({ catalog, queryVector: [1, 0] });

    expect(result.diagnostics.evaluatedCoherencePatterns).toBe(15);
    expect(result.preferredPackId).toBe("pack-00");
  });

  it("keeps an eleventh-ranked pack that wins through partial coherence", () => {
    const external = [
      entry("external-bg", "external-bg", "background", ["snowy summit trail"]),
      entry("external-player", "external-player", "arcade-player-object", [
        "sled courier",
      ]),
    ];
    const target = [
      entry("target-item", "target-pack", "collectible", ["lantern token"]),
      entry("target-hazard", "target-pack", "hazard", ["snow clump"]),
    ];
    const strongerHazards = Array.from({ length: 6 }, (_, index) =>
      entry(`stronger-hazard-${index}`, `mixed-${index}`, "hazard", [
        "snow clump",
      ]),
    );
    const mediocrePacks = Array.from({ length: 10 }, (_, index) => [
      entry(`mediocre-bg-${index}`, `snowy-${index}`, "background", [
        "plain scene",
      ]),
      entry(
        `mediocre-player-${index}`,
        `snowy-${index}`,
        "arcade-player-object",
        ["plain mover"],
      ),
      entry(`mediocre-item-${index}`, `snowy-${index}`, "collectible", [
        "plain prize",
      ]),
      entry(`mediocre-hazard-${index}`, `snowy-${index}`, "hazard", [
        "plain obstacle",
      ]),
    ]).flat();
    const catalog = [
      ...external,
      ...target,
      ...strongerHazards,
      ...mediocrePacks,
    ];
    const vectors = new Map(
      catalog.map((candidate) => [
        candidate.id,
        candidate.id.startsWith("target") ? [0.98, 0.1989975] : [1, 0],
      ]),
    );

    const result = resolve({ catalog, vectors, queryVector: [1, 0] });

    expect(SEMANTIC_SLOT_IDS(result)).toEqual([
      "external-bg",
      "external-player",
      "target-item",
      "target-hazard",
    ]);
  });

  it("returns an explicit low-confidence result instead of pretending an unrelated match", () => {
    const unrelated = entry("ocean-item", "ocean", "collectible", [
      "sea shell",
    ]);
    const result = resolve({
      catalog: [unrelated],
      intentOverride: { collectible: description("lantern token") },
      vectors: new Map([[unrelated.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.collectible).toEqual({
      selected: null,
      confidence: "low_confidence",
      score: 0,
      reason: "below_confidence_threshold",
    });
  });

  it("does not treat generic role labels as confident asset evidence", () => {
    const catalog = [
      entry("background", "generic", "background", ["background"]),
      entry("player", "generic", "arcade-player-object", ["player"]),
      entry("collectible", "generic", "collectible", ["collectible"]),
      entry("hazard", "generic", "hazard", ["hazard"]),
    ];
    const result = resolve({
      catalog,
      intentOverride: {
        environment: description("background"),
        player: description("player"),
        collectible: description("collectible"),
        hazard: description("hazard"),
      },
      vectors: new Map(catalog.map((candidate) => [candidate.id, [-1, 0]])),
      queryVector: [1, 0],
    });

    expect(SEMANTIC_SLOT_IDS(result)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("does not treat plural generic role labels as confident asset evidence", () => {
    const catalog = [
      entry("backgrounds", "generic", "background", ["backgrounds"]),
      entry("players", "generic", "arcade-player-object", ["players"]),
      entry("prizes", "generic", "collectible", ["prizes"]),
      entry("hazards", "generic", "hazard", ["hazards"]),
    ];
    const result = resolve({
      catalog,
      intentOverride: {
        environment: description("backgrounds"),
        player: description("players"),
        collectible: description("prizes"),
        hazard: description("hazards"),
      },
      vectors: new Map(catalog.map((candidate) => [candidate.id, [-1, 0]])),
      queryVector: [1, 0],
    });

    expect(SEMANTIC_SLOT_IDS(result)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("does not treat catalog-wide metadata as asset-specific evidence", () => {
    const arcadePlayer = entry(
      "generic-arcade-player",
      "generic",
      "arcade-player-object",
      ["arcade", "overhead", "child-safe"],
    );
    const result = resolve({
      catalog: [arcadePlayer],
      intentOverride: { player: description("arcade player") },
      vectors: new Map([[arcadePlayer.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.player).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("does not treat procedural role metadata as specific evidence", () => {
    const hazards = [
      entry("snow-clump", "snow", "hazard", ["snow clump", "avoid"]),
    ];
    const result = resolve({
      catalog: hazards,
      intentOverride: { hazard: description("avoid") },
      vectors: new Map(hazards.map((hazard) => [hazard.id, [-1, 0]])),
      queryVector: [1, 0],
    });

    expect(result.slots.hazard).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("does not treat main-object player metadata as specific evidence", () => {
    const player = entry(
      "generic-main-object",
      "generic",
      "arcade-player-object",
      ["main object"],
    );
    const result = resolve({
      catalog: [player],
      intentOverride: { player: description("main character") },
      vectors: new Map([[player.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.player).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("does not treat connective words as asset-specific evidence", () => {
    const background = entry(
      "generic-with-background",
      "generic",
      "background",
      ["with"],
    );
    const result = resolve({
      catalog: [background],
      intentOverride: {
        environment: description("environment with obstacles"),
      },
      vectors: new Map([[background.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it.each(["but", "near", "over", "under", "around", "through", "between"])(
    "does not treat function word %s as asset-specific evidence",
    (functionWord) => {
      const background = entry(
        `generic-${functionWord}-background`,
        "generic",
        "background",
        [functionWord],
      );
      const result = resolve({
        catalog: [background],
        intentOverride: {
          environment: description(`environment ${functionWord} obstacles`),
        },
        vectors: new Map([[background.id, [-1, 0]]]),
        queryVector: [1, 0],
      });

      expect(result.slots.environment).toMatchObject({
        selected: null,
        confidence: "low_confidence",
      });
    },
  );

  it.each(["no", "not", "never"])(
    "does not treat negation %s as asset-specific evidence",
    (negation) => {
      const background = entry(
        `generic-${negation}-background`,
        "generic",
        "background",
        [`${negation} text`],
      );
      const result = resolve({
        catalog: [background],
        intentOverride: {
          environment: description(`background with ${negation} obstacles`),
        },
        vectors: new Map([[background.id, [-1, 0]]]),
        queryVector: [1, 0],
      });

      expect(result.slots.environment).toMatchObject({
        selected: null,
        confidence: "low_confidence",
      });
    },
  );

  it.each([
    ["no", "snow"],
    ["not", "ice"],
  ])(
    "does not invert negated request %s %s into a positive match",
    (negation, subject) => {
      const background = entry(`${subject}-background`, subject, "background", [
        subject,
      ]);
      const result = resolve({
        catalog: [background],
        intentOverride: {
          environment: description(`${negation} ${subject}`),
        },
        vectors: new Map([[background.id, [-1, 0]]]),
        queryVector: [1, 0],
      });

      expect(result.slots.environment).toMatchObject({
        selected: null,
        confidence: "low_confidence",
      });
    },
  );

  it("does not use a negated catalog phrase as positive lexical evidence", () => {
    const background = entry("quiet-library", "library", "background", [
      "quiet magical library playfield with blank book spines and no readable text",
    ]);
    const result = resolve({
      catalog: [background],
      intentOverride: { environment: description("readable text") },
      vectors: new Map([[background.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("preserves affirmative evidence before a negated clause", () => {
    const background = entry("bakery-counters", "bakery", "background", [
      "tidy bakery counters with no readable labels",
    ]);
    const result = resolve({
      catalog: [background],
      intentOverride: {
        environment: description(
          "tidy bakery counters with no readable labels",
        ),
      },
      vectors: new Map([[background.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment.selected?.id).toBe("bakery-counters");
  });

  it("does not invert a request using without into a positive match", () => {
    const background = entry("snow-background", "snow", "background", ["snow"]);
    const result = resolve({
      catalog: [background],
      intentOverride: { environment: description("without snow") },
      vectors: new Map([[background.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("does not use a catalog phrase with without as positive evidence", () => {
    const background = entry("clear-background", "clear", "background", [
      "without snow",
    ]);
    const result = resolve({
      catalog: [background],
      intentOverride: { environment: description("snow") },
      vectors: new Map([[background.id, [-1, 0]]]),
      queryVector: [1, 0],
    });

    expect(result.slots.environment).toMatchObject({
      selected: null,
      confidence: "low_confidence",
    });
  });

  it("preserves meaningful theme evidence shared by role candidates", () => {
    const hazards = [
      entry("snow-clump", "snow", "hazard", ["snow", "clump"]),
      entry("snow-boulder", "snow", "hazard", ["snow", "boulder"]),
    ];
    const result = resolve({
      catalog: hazards,
      intentOverride: { hazard: description("snow") },
      vectors: new Map(hazards.map((hazard) => [hazard.id, [-1, 0]])),
      queryVector: [1, 0],
    });

    expect(result.slots.hazard).toMatchObject({
      confidence: "confident",
      reason: "semantic_match",
    });
  });

  it("does not let a below-threshold candidate displace a confident match through pack coherence", () => {
    const catalog = [
      entry("other-bg", "other-pack", "background", ["snowy summit trail"]),
      entry("other-player", "other-pack", "arcade-player-object", [
        "sled courier",
      ]),
      entry("other-hazard", "other-pack", "hazard", ["snow clump"]),
      entry("low-item", "other-pack", "collectible", ["unrelated prize"]),
      entry("confident-item", "snowy", "collectible", ["unrelated prize"]),
    ];
    const vectors = new Map(
      catalog.map((candidate) => [
        candidate.id,
        candidate.id === "low-item"
          ? [0.75, 0.6614378]
          : candidate.id === "confident-item"
            ? [0.7, 0.7141428]
            : [1, 0],
      ]),
    );

    const result = resolve({ catalog, vectors, queryVector: [1, 0] });

    expect(result.slots.collectible).toMatchObject({
      selected: { id: "confident-item" },
      confidence: "confident",
    });
  });

  it("treats overflowing cosine calculations as low confidence", () => {
    const candidate = entry("extreme", "pack", "collectible", [
      "unrelated prize",
    ]);
    const result = resolve({
      catalog: [candidate],
      vectors: new Map([[candidate.id, [1e308, 1e308]]]),
      queryVector: [1e308, 1e308],
    });

    expect(result.slots.collectible).toMatchObject({
      selected: null,
      confidence: "low_confidence",
      reason: "below_confidence_threshold",
    });
    expect(Number.isFinite(result.slots.collectible.score)).toBe(true);
  });

  it("breaks equal-score ties by stable catalog id", () => {
    const alpha = entry("alpha", "pack", "hazard", ["snow clump"]);
    const zeta = entry("zeta", "pack", "hazard", ["snow clump"]);
    const first = resolve({ catalog: [zeta, alpha], queryVector: [1, 0] });
    const second = resolve({ catalog: [alpha, zeta], queryVector: [1, 0] });

    expect(first.slots.hazard.selected?.id).toBe("alpha");
    expect(second.slots.hazard.selected?.id).toBe("alpha");
  });
});

function resolve({
  catalog,
  intentOverride = {},
  vectors,
  queryVector,
}: {
  catalog: SharedAssetCatalogEntry[];
  intentOverride?: Omit<Partial<DodgeCollectSemanticIntent>, "hazards"> & {
    hazard?: SemanticDescription;
    hazards?: DodgeCollectSemanticIntent["hazards"];
  };
  vectors?: ReadonlyMap<string, readonly number[]>;
  queryVector: readonly number[];
}) {
  const { hazard, ...rest } = intentOverride;
  return resolveSemanticAssetSet({
    intent: {
      ...intent,
      ...rest,
      ...(hazard ? { hazards: [{ ...hazard, key: "override-hazard" }] } : {}),
    },
    catalog,
    vectorsByCatalogEntryId:
      vectors ??
      new Map(catalog.map((candidate) => [candidate.id, queryVector])),
    queryVectors: {
      environment: queryVector,
      player: queryVector,
      collectible: queryVector,
      hazard: queryVector,
    },
  });
}

function SEMANTIC_SLOT_IDS(result: ReturnType<typeof resolveSemanticAssetSet>) {
  return [
    result.slots.environment.selected?.id,
    result.slots.player.selected?.id,
    result.slots.collectible.selected?.id,
    result.slots.hazard.selected?.id,
  ];
}

function description(descriptionText: string) {
  return {
    description: descriptionText,
    synonyms: [],
    visualQualifiers: [],
  };
}

function entry(
  id: string,
  packId: string,
  role: SharedAssetCatalogEntry["roles"][number],
  aliases: string[],
  styleContract: SharedAssetCatalogEntry["styleContract"] = "pixi-overhead-arcade-v1",
): SharedAssetCatalogEntry {
  return {
    id,
    assetIds: [id],
    packId,
    roles: [role],
    tags: aliases,
    aliases,
    styleContract,
    defaultSize: { width: 64, height: 64 },
    defaultAnchor: { x: 0.5, y: 0.5 },
    usageEligibility: "internal-prototype",
    batchId: "test-batch",
    licenseType: "internal-prototype-test-license",
    ...(role === "arcade-player-object"
      ? {
          animationContract: {
            kind: "arcade-profile" as const,
            profile: "arcade-catcher" as const,
            states: ["idle"],
            directions: ["none"],
            framesPerAnimation: { idle: 1 },
          },
        }
      : role === "player-character"
        ? {
            animationContract: {
              kind: "adventure-character" as const,
              states: ["idle", "walk"],
              directions: ["up", "down", "left", "right"],
              framesPerAnimation: {
                "idle-down": 1,
                "walk-down": 1,
              },
            },
          }
        : {}),
  };
}
