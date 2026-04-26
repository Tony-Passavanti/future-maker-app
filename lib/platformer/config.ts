import { DEFAULT_PLATFORMER_CONFIG } from "./defaultConfig";
import type {
  PlatformerCollectible,
  PlatformerConfig,
  PlatformerLevel,
  PlatformerRect,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isRect(value: unknown): value is PlatformerRect {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.width) &&
    isFiniteNumber(value.height)
  );
}

function isCollectible(value: unknown): value is PlatformerCollectible {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.radius)
  );
}

function isLevel(value: unknown): value is PlatformerLevel {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    isRecord(value.start) &&
    isFiniteNumber(value.start.x) &&
    isFiniteNumber(value.start.y) &&
    isRect(value.goal) &&
    Array.isArray(value.platforms) &&
    value.platforms.every(isRect) &&
    Array.isArray(value.hazards) &&
    value.hazards.every(isRect) &&
    Array.isArray(value.collectibles) &&
    value.collectibles.every(isCollectible)
  );
}

export function isPlatformerConfig(value: unknown): value is PlatformerConfig {
  return (
    isRecord(value) &&
    isRecord(value.world) &&
    isFiniteNumber(value.world.width) &&
    isFiniteNumber(value.world.height) &&
    isFiniteNumber(value.world.gravity) &&
    typeof value.world.backgroundColor === "string" &&
    isRecord(value.character) &&
    typeof value.character.name === "string" &&
    typeof value.character.color === "string" &&
    isFiniteNumber(value.character.width) &&
    isFiniteNumber(value.character.height) &&
    isFiniteNumber(value.character.speed) &&
    isFiniteNumber(value.character.jumpVelocity) &&
    Array.isArray(value.levels) &&
    value.levels.length > 0 &&
    value.levels.every(isLevel)
  );
}

export function resolvePlatformerConfig(value: unknown): PlatformerConfig {
  return isPlatformerConfig(value) ? value : DEFAULT_PLATFORMER_CONFIG;
}
