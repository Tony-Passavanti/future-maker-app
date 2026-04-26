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
  characterNameLength: { min: 1, max: 40 },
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
) {
  return isFiniteNumber(value) && value >= min && value <= max;
}

function isIntegerInRange(
  value: unknown,
  { min, max }: { min: number; max: number },
) {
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
) {
  return (
    typeof value === "string" &&
    value.trim().length >= min &&
    value.length <= max
  );
}

function isHexColor(value: unknown) {
  return typeof value === "string" && HEX_COLOR_RE.test(value);
}

function isRect(value: unknown): value is PlatformerRect {
  return (
    isRecord(value) &&
    isStringInRange(value.id, LIMITS.entityIdLength) &&
    isNumberInRange(value.x, LIMITS.coordinate) &&
    isNumberInRange(value.y, LIMITS.coordinate) &&
    isNumberInRange(value.width, LIMITS.rectSize) &&
    isNumberInRange(value.height, LIMITS.rectSize)
  );
}

function isCollectible(value: unknown): value is PlatformerCollectible {
  return (
    isRecord(value) &&
    isStringInRange(value.id, LIMITS.entityIdLength) &&
    isNumberInRange(value.x, LIMITS.coordinate) &&
    isNumberInRange(value.y, LIMITS.coordinate) &&
    isNumberInRange(value.radius, LIMITS.collectibleRadius)
  );
}

function isLevel(value: unknown): value is PlatformerLevel {
  return (
    isRecord(value) &&
    isStringInRange(value.id, LIMITS.entityIdLength) &&
    isStringInRange(value.name, LIMITS.levelNameLength) &&
    isRecord(value.start) &&
    isNumberInRange(value.start.x, LIMITS.coordinate) &&
    isNumberInRange(value.start.y, LIMITS.coordinate) &&
    isRect(value.goal) &&
    Array.isArray(value.platforms) &&
    value.platforms.length <= LIMITS.platforms.max &&
    value.platforms.every(isRect) &&
    Array.isArray(value.hazards) &&
    value.hazards.length <= LIMITS.hazards.max &&
    value.hazards.every(isRect) &&
    Array.isArray(value.collectibles) &&
    value.collectibles.length <= LIMITS.collectibles.max &&
    value.collectibles.every(isCollectible)
  );
}

export function isPlatformerConfig(value: unknown): value is PlatformerConfig {
  return (
    isRecord(value) &&
    isRecord(value.world) &&
    isIntegerInRange(value.world.width, LIMITS.worldWidth) &&
    isIntegerInRange(value.world.height, LIMITS.worldHeight) &&
    isNumberInRange(value.world.gravity, LIMITS.gravity) &&
    isHexColor(value.world.backgroundColor) &&
    isRecord(value.character) &&
    isStringInRange(value.character.name, LIMITS.characterNameLength) &&
    isHexColor(value.character.color) &&
    isNumberInRange(value.character.width, LIMITS.characterWidth) &&
    isNumberInRange(value.character.height, LIMITS.characterHeight) &&
    isNumberInRange(value.character.speed, LIMITS.characterSpeed) &&
    isNumberInRange(
      value.character.jumpVelocity,
      LIMITS.characterJumpVelocity,
    ) &&
    Array.isArray(value.levels) &&
    value.levels.length >= LIMITS.levels.min &&
    value.levels.length <= LIMITS.levels.max &&
    value.levels.every(isLevel)
  );
}

export function resolvePlatformerConfig(value: unknown): PlatformerConfig {
  return isPlatformerConfig(value) ? value : DEFAULT_PLATFORMER_CONFIG;
}
