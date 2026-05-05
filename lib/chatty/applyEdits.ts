import { normalizePlatformerConfig } from "@/lib/platformer/config";
import type { PlatformerConfig } from "@/lib/platformer/types";

type ChattyEdit =
  | { type: "set_character_color"; color: string }
  | { type: "set_character_name"; name: string }
  | { type: "set_character_speed"; speed: number }
  | { type: "set_character_jump_velocity"; jump_velocity: number }
  | { type: "set_world_background_color"; color: string }
  | { type: "set_level_name"; level_id: string; name: string }
  | { type: "set_coin_count"; level_id: string; count: number }
  | { type: "set_platform_count"; level_id: string; count: number }
  | {
      type: "move_goal";
      level_id: string;
      placement: "low" | "middle" | "high";
    }
  | { type: "add_level" }
  | { type: "set_starting_lives"; count: number };

export type ChattyEditPayload = {
  schema_version: 1;
  edits: ChattyEdit[];
};

const MAX_LEVELS = 50;
const MAX_PLATFORMS = 40;
const MAX_COLLECTIBLES = 80;
const MIN_STARTING_LIVES = 1;
const MAX_STARTING_LIVES = 9;
const MIN_ELEVATED_GOAL_PLATFORM_COUNT = 5;
const GOAL_PLACEMENTS = ["low", "middle", "high"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isIntegerInRange(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

function isGoalPlacement(
  value: unknown,
): value is (typeof GOAL_PLACEMENTS)[number] {
  return (
    typeof value === "string" &&
    GOAL_PLACEMENTS.includes(value as (typeof GOAL_PLACEMENTS)[number])
  );
}

function parseEdit(value: unknown): ChattyEdit | null {
  if (!isRecord(value) || typeof value.type !== "string") {
    return null;
  }

  switch (value.type) {
    case "set_character_color":
      return typeof value.color === "string"
        ? { type: value.type, color: value.color }
        : null;
    case "set_character_name":
      return typeof value.name === "string"
        ? { type: value.type, name: value.name }
        : null;
    case "set_character_speed":
      return typeof value.speed === "number"
        ? { type: value.type, speed: value.speed }
        : null;
    case "set_character_jump_velocity":
      return typeof value.jump_velocity === "number"
        ? { type: value.type, jump_velocity: value.jump_velocity }
        : null;
    case "set_world_background_color":
      return typeof value.color === "string"
        ? { type: value.type, color: value.color }
        : null;
    case "set_level_name":
      return typeof value.level_id === "string" &&
        typeof value.name === "string"
        ? { type: value.type, level_id: value.level_id, name: value.name }
        : null;
    case "set_coin_count":
      return typeof value.level_id === "string" &&
        isIntegerInRange(value.count, 0, MAX_COLLECTIBLES)
        ? { type: value.type, level_id: value.level_id, count: value.count }
        : null;
    case "set_platform_count":
      return typeof value.level_id === "string" &&
        isIntegerInRange(value.count, 1, MAX_PLATFORMS)
        ? { type: value.type, level_id: value.level_id, count: value.count }
        : null;
    case "move_goal":
      return typeof value.level_id === "string" &&
        isGoalPlacement(value.placement)
        ? {
            type: value.type,
            level_id: value.level_id,
            placement: value.placement,
          }
        : null;
    case "add_level":
      return { type: value.type };
    case "set_starting_lives":
      return isIntegerInRange(
        value.count,
        MIN_STARTING_LIVES,
        MAX_STARTING_LIVES,
      )
        ? { type: value.type, count: value.count }
        : null;
    default:
      return null;
  }
}

function parsePayload(payload: unknown): ChattyEditPayload | null {
  if (
    !isRecord(payload) ||
    payload.schema_version !== 1 ||
    !Array.isArray(payload.edits) ||
    payload.edits.length < 1 ||
    payload.edits.length > 6
  ) {
    return null;
  }

  const edits = payload.edits.map(parseEdit);
  if (edits.some((edit) => edit === null)) {
    return null;
  }

  return { schema_version: 1, edits: edits as ChattyEdit[] };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

function levelNumberFromId(levelId: string, fallback: number) {
  const match = /^level-(\d+)$/.exec(levelId);
  return match ? Number(match[1]) : fallback;
}

function nextLevelNumber(config: PlatformerConfig) {
  return (
    Math.max(
      0,
      ...config.levels.map((level, index) =>
        levelNumberFromId(level.id, index + 1),
      ),
    ) + 1
  );
}

function buildPlatforms(
  config: PlatformerConfig,
  levelNumber: number,
  count: number,
) {
  const groundHeight = 52;
  const groundY = config.world.height - groundHeight;
  const platforms = [
    {
      id: `ground-${levelNumber}`,
      x: 0,
      y: groundY,
      width: config.world.width,
      height: groundHeight,
    },
  ];

  for (let index = 1; index < count; index += 1) {
    const column = (index - 1) % 4;
    const row = Math.floor((index - 1) / 4);
    const width = column === 3 ? 145 : 120;
    platforms.push({
      id: `platform-${levelNumber}-${index}`,
      x: clamp(170 + column * 190, 0, config.world.width - width),
      y: clamp(groundY - 64 * (column + 1) - row * 36, 80, groundY - 48),
      width,
      height: 24,
    });
  }

  return platforms;
}

function buildCollectiblesForPlatforms(
  config: PlatformerConfig,
  levelId: string,
  platforms: PlatformerConfig["levels"][number]["platforms"],
  count: number,
) {
  const levelNumber = levelNumberFromId(levelId, 1);
  const groundY = config.world.height - 52;

  return Array.from({ length: count }, (_unused, index) => {
    const platform = platforms[index % platforms.length];
    if (platform) {
      return {
        id: `coin-${levelNumber}-${index + 1}`,
        x: platform.x + platform.width / 2,
        y: platform.y - 38,
        radius: 14,
      };
    }

    return {
      id: `coin-${levelNumber}-${index + 1}`,
      x: clamp(220 + index * 90, 80, config.world.width - 80),
      y: groundY - 42,
      radius: 14,
    };
  });
}

function goalForPlacement(
  config: PlatformerConfig,
  levelId: string,
  placement: "low" | "middle" | "high",
) {
  const levelNumber = levelNumberFromId(levelId, 1);
  const yOffsets = {
    low: 182,
    middle: 262,
    high: 332,
  };

  return {
    id: `goal-${levelNumber}`,
    x: clamp(config.world.width - 108, 0, config.world.width - 54),
    y: clamp(config.world.height - yOffsets[placement], 40, 4000),
    width: 54,
    height: 82,
  };
}

function supportPlatformForGoal(
  config: PlatformerConfig,
  levelId: string,
  goal: ReturnType<typeof goalForPlacement>,
) {
  const levelNumber = levelNumberFromId(levelId, 1);
  const width = 230;

  return {
    id: `goal-support-${levelNumber}`,
    x: clamp(goal.x - 162, 0, config.world.width - width),
    y: clamp(goal.y + goal.height + 12, 80, config.world.height - 76),
    width,
    height: 24,
  };
}

function needsGoalSupport(
  config: PlatformerConfig,
  levelId: string,
  goal: ReturnType<typeof goalForPlacement>,
) {
  return (
    supportPlatformForGoal(config, levelId, goal).y < config.world.height - 120
  );
}

function platformsWithGoalSupport(
  config: PlatformerConfig,
  levelId: string,
  platforms: PlatformerConfig["levels"][number]["platforms"],
  goal: ReturnType<typeof goalForPlacement>,
) {
  const levelNumber = levelNumberFromId(levelId, 1);
  const supportPlatform = supportPlatformForGoal(config, levelId, goal);
  const requiresElevatedRoute = needsGoalSupport(config, levelId, goal);
  if (!requiresElevatedRoute) {
    return platforms;
  }

  const minimumPlatformCount = MIN_ELEVATED_GOAL_PLATFORM_COUNT;
  const basePlatforms = buildPlatforms(
    config,
    levelNumber,
    Math.max(platforms.length, minimumPlatformCount),
  );
  const existingSupportIndex = basePlatforms.findIndex(
    (platform) => platform.id === supportPlatform.id,
  );
  if (existingSupportIndex >= 0) {
    return basePlatforms.map((platform, index) =>
      index === existingSupportIndex ? supportPlatform : platform,
    );
  }

  if (
    basePlatforms.length < minimumPlatformCount &&
    basePlatforms.length < MAX_PLATFORMS
  ) {
    return [...basePlatforms, supportPlatform];
  }

  const replaceIndex = Math.max(1, basePlatforms.length - 1);
  return basePlatforms.map((platform, index) =>
    index === replaceIndex ? supportPlatform : platform,
  );
}

function samePlatformGeometry(
  left: PlatformerConfig["levels"][number]["platforms"],
  right: PlatformerConfig["levels"][number]["platforms"],
) {
  return (
    left.length === right.length &&
    left.every((platform, index) => {
      const other = right[index];
      return (
        other &&
        platform.id === other.id &&
        platform.x === other.x &&
        platform.y === other.y &&
        platform.width === other.width &&
        platform.height === other.height
      );
    })
  );
}

function addGeneratedLevel(config: PlatformerConfig): PlatformerConfig {
  if (config.levels.length >= MAX_LEVELS) {
    throw new Error("Cannot add more than 50 levels.");
  }

  const previousLevel = config.levels[config.levels.length - 1];
  const levelNumber = nextLevelNumber(config);
  const platformCount = Math.min(
    previousLevel.platforms.length + 1,
    MAX_PLATFORMS,
  );
  const collectibleCount = Math.min(
    previousLevel.collectibles.length + 1,
    MAX_COLLECTIBLES,
  );
  const levelId = `level-${levelNumber}`;
  const goalPlacement =
    platformCount >= MIN_ELEVATED_GOAL_PLATFORM_COUNT ? "high" : "low";
  const goal = goalForPlacement(config, levelId, goalPlacement);
  const platforms = platformsWithGoalSupport(
    config,
    levelId,
    buildPlatforms(config, levelNumber, platformCount),
    goal,
  );

  return {
    ...config,
    levels: [
      ...config.levels,
      {
        id: levelId,
        name: `Level ${levelNumber}`,
        start: {
          x: 72,
          y: clamp(config.world.height - 110, 40, config.world.height - 1),
        },
        goal,
        platforms,
        hazards: previousLevel.hazards.map((hazard, index) => ({
          ...hazard,
          id: `spike-${levelNumber}-${index + 1}`,
        })),
        collectibles: buildCollectiblesForPlatforms(
          config,
          levelId,
          platforms.slice(1),
          collectibleCount,
        ),
      },
    ],
  };
}

export function applyChattyEdits(
  config: PlatformerConfig,
  payload: unknown,
): PlatformerConfig {
  const parsed = parsePayload(payload);
  if (!parsed) {
    throw new Error("Invalid Chatty edit payload.");
  }

  let nextConfig: PlatformerConfig = structuredClone(config);
  for (const edit of parsed.edits) {
    switch (edit.type) {
      case "set_character_color":
        nextConfig.character.color = edit.color;
        break;
      case "set_character_name":
        nextConfig.character.name = edit.name;
        break;
      case "set_character_speed":
        nextConfig.character.speed = edit.speed;
        break;
      case "set_character_jump_velocity":
        nextConfig.character.jumpVelocity = edit.jump_velocity;
        break;
      case "set_world_background_color":
        nextConfig.world.backgroundColor = edit.color;
        break;
      case "set_level_name":
        nextConfig.levels = nextConfig.levels.map((level) =>
          level.id === edit.level_id ? { ...level, name: edit.name } : level,
        );
        break;
      case "set_coin_count":
        nextConfig.levels = nextConfig.levels.map((level) =>
          level.id === edit.level_id
            ? {
                ...level,
                collectibles: buildCollectiblesForPlatforms(
                  nextConfig,
                  level.id,
                  level.platforms.slice(1),
                  edit.count,
                ),
              }
            : level,
        );
        break;
      case "set_platform_count":
        nextConfig.levels = nextConfig.levels.map((level, index) =>
          level.id === edit.level_id
            ? (() => {
                const platforms = buildPlatforms(
                  nextConfig,
                  levelNumberFromId(level.id, index + 1),
                  edit.count,
                );
                const safePlatforms = needsGoalSupport(
                  nextConfig,
                  level.id,
                  level.goal,
                )
                  ? platformsWithGoalSupport(
                      nextConfig,
                      level.id,
                      platforms,
                      level.goal,
                    )
                  : platforms;

                return {
                  ...level,
                  platforms: safePlatforms,
                  collectibles: buildCollectiblesForPlatforms(
                    nextConfig,
                    level.id,
                    safePlatforms.slice(1),
                    level.collectibles.length,
                  ),
                };
              })()
            : level,
        );
        break;
      case "move_goal":
        nextConfig.levels = nextConfig.levels.map((level) =>
          level.id === edit.level_id
            ? (() => {
                const goal = goalForPlacement(
                  nextConfig,
                  level.id,
                  edit.placement,
                );
                const safePlatforms = platformsWithGoalSupport(
                  nextConfig,
                  level.id,
                  level.platforms,
                  goal,
                );
                const platformGeometryChanged = !samePlatformGeometry(
                  safePlatforms,
                  level.platforms,
                );
                return {
                  ...level,
                  goal,
                  platforms: safePlatforms,
                  collectibles: platformGeometryChanged
                    ? buildCollectiblesForPlatforms(
                        nextConfig,
                        level.id,
                        safePlatforms.slice(1),
                        level.collectibles.length,
                      )
                    : level.collectibles,
                };
              })()
            : level,
        );
        break;
      case "add_level":
        nextConfig = addGeneratedLevel(nextConfig);
        break;
      case "set_starting_lives":
        nextConfig.rules.startingLives = edit.count;
        break;
    }
  }

  const normalized = normalizePlatformerConfig(nextConfig);
  if (!normalized) {
    throw new Error("Invalid Chatty edit payload.");
  }

  return normalized;
}
