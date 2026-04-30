import { normalizePlatformerConfig } from "@/lib/platformer/config";
import type { PlatformerConfig } from "@/lib/platformer/types";

type ChattyEdit =
  | { type: "set_character_color"; color: string }
  | { type: "set_character_name"; name: string }
  | { type: "set_character_speed"; speed: number }
  | { type: "set_character_jump_velocity"; jump_velocity: number }
  | { type: "set_world_background_color"; color: string }
  | { type: "set_level_name"; level_id: string; name: string };

export type ChattyEditPayload = {
  schema_version: 1;
  edits: ChattyEdit[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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

export function applyChattyEdits(
  config: PlatformerConfig,
  payload: unknown,
): PlatformerConfig {
  const parsed = parsePayload(payload);
  if (!parsed) {
    throw new Error("Invalid Chatty edit payload.");
  }

  const nextConfig: PlatformerConfig = structuredClone(config);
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
    }
  }

  const normalized = normalizePlatformerConfig(nextConfig);
  if (!normalized) {
    throw new Error("Invalid Chatty edit payload.");
  }

  return normalized;
}
