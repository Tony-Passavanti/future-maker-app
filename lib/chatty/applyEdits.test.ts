import { describe, expect, test } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";

import { applyChattyEdits } from "./applyEdits";

describe("applyChattyEdits", () => {
  test("applies bounded character and level edits", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [
        { type: "set_character_color", color: "#2563eb" },
        { type: "set_level_name", level_id: "level-1", name: "Blue Base" },
      ],
    });

    expect(result.character.color).toBe("#2563eb");
    expect(result.levels[0]).toMatchObject({
      id: "level-1",
      name: "Blue Base",
    });
  });

  test("applies bounded layout edit commands", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [
        { type: "set_coin_count", level_id: "level-1", count: 4 },
        { type: "set_platform_count", level_id: "level-1", count: 5 },
        { type: "move_goal", level_id: "level-1", placement: "high" },
      ],
    });

    expect(result.levels[0].collectibles).toHaveLength(4);
    expect(result.levels[0].platforms).toHaveLength(5);
    expect(result.levels[0].goal).toMatchObject({
      id: "goal-1",
      x: 852,
      y: 208,
    });
  });

  test("adds a level with one more coin and platform than the previous highest level", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [{ type: "add_level" }],
    });

    const addedLevel = result.levels[3];

    expect(result.levels).toHaveLength(4);
    expect(addedLevel).toMatchObject({
      id: "level-4",
      name: "Level 4",
      start: { x: 72, y: 430 },
    });
    expect(addedLevel.collectibles).toHaveLength(3);
    expect(addedLevel.platforms).toHaveLength(6);
    expect(addedLevel.goal).toMatchObject({
      id: "goal-4",
      x: 852,
      y: 208,
    });
  });

  test("rejects add_level when the level cap is reached", () => {
    const fullConfig = {
      ...DEFAULT_PLATFORMER_CONFIG,
      levels: Array.from({ length: 50 }, (_unused, index) => {
        const levelNumber = index + 1;
        const sourceLevel =
          DEFAULT_PLATFORMER_CONFIG.levels[
            index % DEFAULT_PLATFORMER_CONFIG.levels.length
          ];

        return {
          ...sourceLevel,
          id: `level-${levelNumber}`,
          name: `Level ${levelNumber}`,
        };
      }),
    };

    expect(() =>
      applyChattyEdits(fullConfig, {
        schema_version: 1,
        edits: [{ type: "add_level" }],
      }),
    ).toThrow("Cannot add more than 50 levels.");
  });

  test("adds a reachable level after the previous level has a low platform count", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [
        { type: "move_goal", level_id: "level-3", placement: "low" },
        { type: "set_platform_count", level_id: "level-3", count: 1 },
        { type: "add_level" },
      ],
    });

    const addedLevel = result.levels[3];
    const platformIds = addedLevel.platforms.map((platform) => platform.id);

    expect(addedLevel.goal).toMatchObject({
      id: "goal-4",
      x: 852,
      y: 358,
    });
    expect(platformIds).toEqual(["ground-4", "platform-4-1"]);
    expect(addedLevel.collectibles).toHaveLength(3);
  });

  test("moving a door higher adds reachable support geometry", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [{ type: "move_goal", level_id: "level-1", placement: "high" }],
    });

    const level = result.levels[0];
    const supportPlatform = level.platforms.find(
      (platform) => platform.id === "goal-support-1",
    );

    expect(level.goal).toMatchObject({
      id: "goal-1",
      x: 852,
      y: 208,
    });
    expect(supportPlatform).toMatchObject({
      x: 690,
      y: 302,
      width: 230,
      height: 24,
    });
  });

  test("moving a door lower preserves existing platforms", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [{ type: "move_goal", level_id: "level-3", placement: "low" }],
    });

    expect(result.levels[2].platforms).toEqual(
      DEFAULT_PLATFORMER_CONFIG.levels[2].platforms,
    );
  });

  test("moving a door lower preserves existing collectible placement", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [{ type: "move_goal", level_id: "level-3", placement: "low" }],
    });

    expect(result.levels[2].collectibles).toEqual(
      DEFAULT_PLATFORMER_CONFIG.levels[2].collectibles,
    );
  });

  test("moving a door to the same elevated placement preserves existing collectible placement", () => {
    const configured = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [{ type: "move_goal", level_id: "level-1", placement: "high" }],
    });
    const customCollectibles = [
      { id: "custom-coin", x: 444, y: 222, radius: 14 },
    ];
    const configuredWithCustomCoins = {
      ...configured,
      levels: configured.levels.map((level) =>
        level.id === "level-1"
          ? { ...level, collectibles: customCollectibles }
          : level,
      ),
    };

    const result = applyChattyEdits(configuredWithCustomCoins, {
      schema_version: 1,
      edits: [{ type: "move_goal", level_id: "level-1", placement: "high" }],
    });

    expect(result.levels[0].collectibles).toEqual(customCollectibles);
  });

  test("moving a door recomputes collectibles for rewritten support geometry", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [
        { type: "set_coin_count", level_id: "level-1", count: 4 },
        { type: "set_platform_count", level_id: "level-1", count: 5 },
        { type: "move_goal", level_id: "level-1", placement: "high" },
      ],
    });

    expect(result.levels[0].collectibles[3]).toMatchObject({
      x: 805,
      y: 264,
    });
  });

  test("coin edits use existing support geometry after a door move", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [
        { type: "move_goal", level_id: "level-1", placement: "high" },
        { type: "set_coin_count", level_id: "level-1", count: 4 },
      ],
    });

    expect(result.levels[0].collectibles[3]).toMatchObject({
      x: 805,
      y: 264,
    });
  });

  test("preserves a reachable high-door route when platform count is low", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [
        { type: "set_platform_count", level_id: "level-1", count: 1 },
        { type: "move_goal", level_id: "level-1", placement: "high" },
      ],
    });

    const platformIds = result.levels[0].platforms.map(
      (platform) => platform.id,
    );

    expect(platformIds).toEqual([
      "ground-1",
      "platform-1-1",
      "platform-1-2",
      "platform-1-3",
      "goal-support-1",
    ]);
  });

  test("preserves high-door support when platform count runs after the door move", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [
        { type: "move_goal", level_id: "level-1", placement: "high" },
        { type: "set_platform_count", level_id: "level-1", count: 1 },
      ],
    });

    const platformIds = result.levels[0].platforms.map(
      (platform) => platform.id,
    );

    expect(platformIds).toEqual([
      "ground-1",
      "platform-1-1",
      "platform-1-2",
      "platform-1-3",
      "goal-support-1",
    ]);
  });

  test("applies a starting lives edit", () => {
    const result = applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
      schema_version: 1,
      edits: [{ type: "set_starting_lives", count: 5 }],
    });

    expect(result.rules.startingLives).toBe(5);
  });

  test("rejects edits outside the bounded schema", () => {
    expect(() =>
      applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
        schema_version: 1,
        edits: [{ type: "set_character_color", color: "javascript:alert(1)" }],
      }),
    ).toThrow("Invalid Chatty edit payload.");
  });

  test("rejects empty edit arrays", () => {
    expect(() =>
      applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
        schema_version: 1,
        edits: [],
      }),
    ).toThrow("Invalid Chatty edit payload.");
  });

  test("rejects edit arrays over the tool schema limit", () => {
    expect(() =>
      applyChattyEdits(DEFAULT_PLATFORMER_CONFIG, {
        schema_version: 1,
        edits: Array.from({ length: 7 }, () => ({
          type: "set_character_color",
          color: "#2563eb",
        })),
      }),
    ).toThrow("Invalid Chatty edit payload.");
  });
});
