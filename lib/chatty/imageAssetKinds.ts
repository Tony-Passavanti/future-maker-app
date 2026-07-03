import type { GameAssetSourceRole } from "@/lib/game-engine/types";

export type ArcadeGeneratedAssetRole = Extract<
  GameAssetSourceRole,
  | "arcade-player-object"
  | "collectible"
  | "hazard"
  | "projectile"
  | "effect"
  | "background"
>;

export type ImagePreviewAssetKind =
  | "character"
  | "pixi-prop"
  | ArcadeGeneratedAssetRole;

export const isArcadeGeneratedAssetRole = (
  value: unknown,
): value is ArcadeGeneratedAssetRole =>
  value === "arcade-player-object" ||
  value === "collectible" ||
  value === "hazard" ||
  value === "projectile" ||
  value === "effect" ||
  value === "background";

export const isImagePreviewAssetKind = (
  value: unknown,
): value is ImagePreviewAssetKind =>
  value === "character" ||
  value === "pixi-prop" ||
  isArcadeGeneratedAssetRole(value);
