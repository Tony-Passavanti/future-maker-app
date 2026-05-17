import { DEFAULT_PLATFORMER_CONFIG } from "./defaultConfig";
import type {
  PlatformerCollectible,
  PlatformerConfig,
  PlatformerLevel,
  PlatformerRect,
} from "./types";

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const LIMITS = {
  worldWidth: { min: 320, max: 1_920 },
  worldHeight: { min: 240, max: 1_080 },
  gravity: { min: 100, max: 4_000 },
  startingLives: { min: 1, max: 9 },
  characterNameLength: { min: 1, max: 40 },
  characterSpriteUrlLength: { min: 1, max: 2_048 },
  characterWidth: { min: 8, max: 128 },
  characterHeight: { min: 8, max: 160 },
  characterSpeed: { min: 50, max: 1_000 },
  characterJumpVelocity: { min: 100, max: 2_000 },
  levels: { min: 1, max: 50 },
  entityIdLength: { min: 1, max: 64 },
  levelNameLength: { min: 1, max: 60 },
  coordinate: { min: -2_000, max: 4_000 },
  rectSize: { min: 1, max: 2_000 },
  collectibleRadius: { min: 1, max: 200 },
  platforms: { max: 40 },
  hazards: { max: 40 },
  collectibles: { max: 80 },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNumberInRange(
  value: unknown,
  { min, max }: { min: number; max: number },
): value is number {
  return isFiniteNumber(value) && value >= min && value <= max;
}

function isIntegerInRange(
  value: unknown,
  { min, max }: { min: number; max: number },
): value is number {
  return (
    isFiniteNumber(value) &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

function isStringInRange(
  value: unknown,
  { min, max }: { min: number; max: number },
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= min &&
    value.length <= max
  );
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR_RE.test(value);
}

function isGameAssetUrl(value: unknown): value is string {
  if (!isStringInRange(value, LIMITS.characterSpriteUrlLength)) {
    return false;
  }

  try {
    const url = new URL(value);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) {
      return false;
    }
    const expectedOrigin = new URL(supabaseUrl).origin;
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.origin === expectedOrigin &&
      url.pathname.includes("/storage/v1/object/public/game-assets/")
    );
  } catch {
    return false;
  }
}

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}

function normalizeRect(value: unknown): PlatformerRect | null {
  if (!isRecord(value)) {
    return null;
  }

  const { id, x, y, width, height } = value;
  if (
    !isStringInRange(id, LIMITS.entityIdLength) ||
    !isNumberInRange(x, LIMITS.coordinate) ||
    !isNumberInRange(y, LIMITS.coordinate) ||
    !isNumberInRange(width, LIMITS.rectSize) ||
    !isNumberInRange(height, LIMITS.rectSize)
  ) {
    return null;
  }

  return { id, x, y, width, height };
}

function normalizeCollectible(value: unknown): PlatformerCollectible | null {
  if (!isRecord(value)) {
    return null;
  }

  const { id, x, y, radius } = value;
  if (
    !isStringInRange(id, LIMITS.entityIdLength) ||
    !isNumberInRange(x, LIMITS.coordinate) ||
    !isNumberInRange(y, LIMITS.coordinate) ||
    !isNumberInRange(radius, LIMITS.collectibleRadius)
  ) {
    return null;
  }

  return { id, x, y, radius };
}

function normalizeLevel(value: unknown): PlatformerLevel | null {
  if (!isRecord(value)) {
    return null;
  }

  const { id, name, start, goal: rawGoal } = value;
  if (
    !isStringInRange(id, LIMITS.entityIdLength) ||
    !isStringInRange(name, LIMITS.levelNameLength) ||
    !isRecord(start) ||
    !isNumberInRange(start.x, LIMITS.coordinate) ||
    !isNumberInRange(start.y, LIMITS.coordinate) ||
    !Array.isArray(value.platforms) ||
    value.platforms.length > LIMITS.platforms.max ||
    !Array.isArray(value.hazards) ||
    value.hazards.length > LIMITS.hazards.max ||
    !Array.isArray(value.collectibles) ||
    value.collectibles.length > LIMITS.collectibles.max
  ) {
    return null;
  }

  const goal = normalizeRect(rawGoal);
  const platforms = value.platforms.map(normalizeRect);
  const hazards = value.hazards.map(normalizeRect);
  const collectibles = value.collectibles.map(normalizeCollectible);

  if (
    goal === null ||
    !platforms.every(isPresent) ||
    !hazards.every(isPresent) ||
    !collectibles.every(isPresent)
  ) {
    return null;
  }

  return {
    id,
    name,
    start: {
      x: start.x,
      y: start.y,
    },
    goal,
    platforms,
    hazards,
    collectibles,
  };
}

export function normalizePlatformerConfig(
  value: unknown,
): PlatformerConfig | null {
  if (
    !isRecord(value) ||
    !isRecord(value.world) ||
    !isRecord(value.character)
  ) {
    return null;
  }
  if (value.rules !== undefined && !isRecord(value.rules)) {
    return null;
  }

  const {
    width: worldWidth,
    height: worldHeight,
    gravity,
    backgroundColor,
  } = value.world;
  const startingLives =
    value.rules === undefined
      ? DEFAULT_PLATFORMER_CONFIG.rules.startingLives
      : value.rules.startingLives;
  const {
    name,
    color,
    spriteUrl,
    width: characterWidth,
    height: characterHeight,
    speed,
    jumpVelocity,
  } = value.character;

  if (
    !isIntegerInRange(worldWidth, LIMITS.worldWidth) ||
    !isIntegerInRange(worldHeight, LIMITS.worldHeight) ||
    !isNumberInRange(gravity, LIMITS.gravity) ||
    !isIntegerInRange(startingLives, LIMITS.startingLives) ||
    !isHexColor(backgroundColor) ||
    !isStringInRange(name, LIMITS.characterNameLength) ||
    !isHexColor(color) ||
    (spriteUrl !== undefined && !isGameAssetUrl(spriteUrl)) ||
    !isNumberInRange(characterWidth, LIMITS.characterWidth) ||
    !isNumberInRange(characterHeight, LIMITS.characterHeight) ||
    !isNumberInRange(speed, LIMITS.characterSpeed) ||
    !isNumberInRange(jumpVelocity, LIMITS.characterJumpVelocity) ||
    !Array.isArray(value.levels) ||
    value.levels.length < LIMITS.levels.min ||
    value.levels.length > LIMITS.levels.max
  ) {
    return null;
  }

  const levels = value.levels.map(normalizeLevel);
  if (!levels.every(isPresent)) {
    return null;
  }

  return {
    world: {
      width: worldWidth,
      height: worldHeight,
      gravity,
      backgroundColor,
    },
    rules: {
      startingLives,
    },
    character: {
      name,
      color,
      ...(spriteUrl === undefined ? {} : { spriteUrl }),
      width: characterWidth,
      height: characterHeight,
      speed,
      jumpVelocity,
    },
    levels,
  };
}

export function isPlatformerConfig(value: unknown): value is PlatformerConfig {
  return normalizePlatformerConfig(value) !== null;
}

export function resolvePlatformerConfig(value: unknown): PlatformerConfig {
  return normalizePlatformerConfig(value) ?? DEFAULT_PLATFORMER_CONFIG;
}
