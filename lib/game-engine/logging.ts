import type { SupabaseClient } from "@supabase/supabase-js";

import type { GameDocumentOperation } from "@/lib/game-engine/types";
import { logEvent, type LogEventResult } from "@/lib/logEvent";

const ENGINE_ID = "new-engine-v1";

export type LogV1GameSaveInput = {
  childProfileId: string;
  projectId: string;
  sessionId: string;
  gameDocumentId: string;
  version: number;
};

export type LogV1ManualOperationInput = {
  childProfileId: string;
  projectId: string;
  sessionId: string;
  operation: GameDocumentOperation;
};

export type LogV1GameVersionRestoreInput = {
  childProfileId: string;
  projectId: string;
  sessionId: string | null;
  gameDocumentId: string;
  restoredVersionId: string;
  newVersionId: string;
  restoredFromVersion: number;
  newVersion: number;
};

export type LogV1PlayEventInput = {
  childProfileId: string;
  projectId: string;
  sessionId: string;
  eventType: "v1_play_started" | "v1_play_ended";
  outcome?: LogV1PlayOutcomeMetadata;
};

export type LogV1PlayOutcomeMetadata = {
  templateId: string;
  completed: boolean;
  retryCount: number;
  finalScore: number | null;
  livesRemaining: number | null;
  elapsedMs: number;
};

export const logV1GameSave = (
  supabase: SupabaseClient,
  input: LogV1GameSaveInput,
): Promise<LogEventResult> =>
  logEvent(supabase, {
    childProfileId: input.childProfileId,
    eventType: "v1_game_saved",
    sessionId: input.sessionId,
    payload: {
      project_id: input.projectId,
      game_document_id: input.gameDocumentId,
      version: input.version,
      engine: ENGINE_ID,
    },
  });

export const logV1ManualOperation = (
  supabase: SupabaseClient,
  input: LogV1ManualOperationInput,
): Promise<LogEventResult> =>
  logEvent(supabase, {
    childProfileId: input.childProfileId,
    eventType: "v1_manual_operation",
    sessionId: input.sessionId,
    payload: {
      project_id: input.projectId,
      operation_type: input.operation.type,
      operation: summarizeGameDocumentOperation(input.operation),
      engine: ENGINE_ID,
    },
  });

export const logV1GameVersionRestore = (
  supabase: SupabaseClient,
  input: LogV1GameVersionRestoreInput,
): Promise<LogEventResult> =>
  logEvent(supabase, {
    childProfileId: input.childProfileId,
    eventType: "v1_game_version_restored",
    sessionId: input.sessionId,
    payload: {
      project_id: input.projectId,
      game_document_id: input.gameDocumentId,
      restored_version_id: input.restoredVersionId,
      new_version_id: input.newVersionId,
      restored_from_version: input.restoredFromVersion,
      new_version: input.newVersion,
      engine: ENGINE_ID,
    },
  });

export const logV1PlayEvent = (
  supabase: SupabaseClient,
  input: LogV1PlayEventInput,
): Promise<LogEventResult> =>
  logEvent(supabase, {
    childProfileId: input.childProfileId,
    eventType: input.eventType,
    sessionId: input.sessionId,
    payload: buildV1PlayEventPayload(input),
  });

export const buildV1PlayEventPayload = (
  input: Pick<LogV1PlayEventInput, "eventType" | "outcome" | "projectId">,
): Record<string, unknown> => {
  const payload: Record<string, unknown> = {
    project_id: input.projectId,
    engine: ENGINE_ID,
  };

  if (input.eventType === "v1_play_ended" && input.outcome) {
    payload.play_outcome = {
      template_id: sanitizeTemplateId(input.outcome.templateId),
      completed: input.outcome.completed === true,
      retry_count: normalizeTelemetryInteger(input.outcome.retryCount, {
        min: 0,
        max: 999,
      }),
      final_score: normalizeNullableTelemetryInteger(input.outcome.finalScore, {
        min: -999999,
        max: 999999,
      }),
      lives_remaining: normalizeNullableTelemetryInteger(
        input.outcome.livesRemaining,
        {
          min: 0,
          max: 999,
        },
      ),
      elapsed_ms: normalizeTelemetryInteger(input.outcome.elapsedMs, {
        min: 0,
        max: 24 * 60 * 60 * 1000,
      }),
    };
  }

  return payload;
};

export const summarizeGameDocumentOperation = (
  operation: GameDocumentOperation,
): Record<string, unknown> => {
  switch (operation.type) {
    case "set-player-move-speed":
      return {
        ...(operation.entityId ? { entity_id: operation.entityId } : {}),
        speed: operation.speed,
      };
    case "set-player-jump-height":
      return {
        ...(operation.entityId ? { entity_id: operation.entityId } : {}),
        jump_visual_height: operation.jumpVisualHeight,
      };
    case "set-arcade-lives":
      return {
        lives: operation.lives,
      };
    case "set-arcade-presentation":
      return {
        presentation_asset_count: Object.values(operation.presentation).length,
      };
    case "set-arcade-timer":
      return {
        duration_seconds: operation.durationSeconds,
        end_behavior: operation.endBehavior,
      };
    case "set-arcade-difficulty":
      return {
        preset: operation.preset,
      };
    case "change-arcade-difficulty":
      return {
        direction: operation.direction,
      };
    case "increase-arcade-hazard-type-abundance":
      return {
        hazard_type_id: operation.hazardTypeId,
      };
    case "set-arcade-hazard-concurrency":
      return {
        max_concurrent: operation.maxConcurrent,
      };
    case "change-arcade-hazard-concurrency":
      return {
        direction: operation.direction,
      };
    case "set-arcade-hazard-frequency":
      return {
        frequency_multiplier: operation.frequencyMultiplier,
      };
    case "change-arcade-hazard-frequency":
      return {
        direction: operation.direction,
      };
    case "set-arcade-hazard-global-speed":
      return { speed_multiplier: operation.speedMultiplier };
    case "change-arcade-hazard-global-speed":
      return { direction: operation.direction };
    case "set-arcade-hazard-type-speed":
      return {
        hazard_type_id: operation.hazardTypeId,
        speed_multiplier: operation.speedMultiplier,
      };
    case "change-arcade-hazard-type-speed":
      return {
        hazard_type_id: operation.hazardTypeId,
        direction: operation.direction,
      };
    case "set-arcade-hazard-movement-variety":
      return { movement_variety: operation.movementVariety };
    case "set-arcade-hazard-type-motion":
      return {
        hazard_type_id: operation.hazardTypeId,
        motion_profiles: operation.motionProfiles,
      };
    case "set-arcade-spawn-rate":
      return {
        spawn_rate_multiplier: operation.spawnRateMultiplier,
      };
    case "add-arcade-checkpoint":
      return {
        scene_id: operation.sceneId,
        checkpoint_id: operation.checkpointId,
        spawn_id: operation.spawnId,
      };
    case "add-inventory-item":
      return {
        item_id: operation.itemId,
        asset_id: operation.assetId,
        text_length: operation.name.trim().length,
      };
    case "add-container":
      return {
        scene_id: operation.sceneId,
        entity_id: operation.entityId,
        closed_asset_id: operation.closedAssetId,
        open_asset_id: operation.openAssetId,
        reward_count: operation.rewardItemIds.length,
      };
    case "add-inventory-pickup":
      return {
        scene_id: operation.sceneId,
        entity_id: operation.entityId,
        item_id: operation.itemId,
      };
    case "copy-shared-catalog-asset":
      return {
        catalog_entry_id: operation.catalogEntryId,
      };
    case "add-asset-decoration":
      return {
        scene_id: operation.sceneId,
        entity_id: operation.entityId,
        asset_id: operation.assetId,
        text_length: operation.name.trim().length,
      };
    case "set-goal-required-item":
      return {
        scene_id: operation.sceneId,
        entity_id: operation.entityId,
        required_item_id: operation.requiredItemId,
        locked_prompt_length: operation.lockedPrompt.trim().length,
        ...(operation.successPrompt
          ? { success_prompt_length: operation.successPrompt.trim().length }
          : {}),
      };
    case "repair-missing-key-for-goal":
      return {
        scene_id: operation.sceneId,
        entity_id: operation.entityId,
        ...(operation.requiredItemId
          ? { required_item_id: operation.requiredItemId, sets_goal_key: true }
          : {}),
        ...(operation.pickupEntityId
          ? { pickup_entity_id: operation.pickupEntityId }
          : {}),
        ...(operation.prompt
          ? { prompt_length: operation.prompt.trim().length }
          : {}),
        adds_item: Boolean(operation.itemName && operation.assetId),
        ...(operation.assetId ? { asset_id: operation.assetId } : {}),
      };
    case "set-dialogue-lines":
      return {
        scene_id: operation.sceneId,
        entity_id: operation.entityId,
        line_count: operation.lines.length,
        max_line_length: Math.max(
          ...operation.lines.map((line) => line.trim().length),
        ),
        total_text_length: operation.lines.reduce(
          (total, line) => total + line.trim().length,
          0,
        ),
      };
    case "add-scene-from-template":
      return {
        scene_id: operation.sceneId,
        theme_id: operation.themeId,
        ...(operation.sourceSceneId
          ? { source_scene_id: operation.sourceSceneId }
          : {}),
      };
    case "connect-scenes":
      return {
        from_scene_id: operation.fromSceneId,
        exit_id: operation.exitId,
        to_scene_id: operation.toSceneId,
        target_spawn_id: operation.targetSpawnId,
      };
    case "set-scene-theme":
      return {
        scene_id: operation.sceneId,
        theme_id: operation.themeId,
      };
    case "move-entity":
      return {
        scene_id: operation.sceneId,
        entity_id: operation.entityId,
        position: operation.position,
      };
    case "renameGame":
      return {
        target: "game",
        text_length: operation.title.trim().length,
      };
    case "renameScene":
      return {
        scene_id: operation.sceneId,
        text_length: operation.name.trim().length,
      };
    case "renameEntity":
      return {
        entity_id: operation.entityId,
        text_length: operation.name.trim().length,
      };
    case "moveEntity":
      return {
        entity_id: operation.entityId,
        position: operation.position,
      };
    case "changeEntityColor":
      return {
        entity_id: operation.entityId,
        color: operation.color,
      };
    case "changeEntityAsset":
      return {
        entity_id: operation.entityId,
        asset_id: operation.assetId,
        ...(operation.animation ? { animation: operation.animation } : {}),
        ...(operation.tint ? { tint: operation.tint } : {}),
        ...(operation.opacity === undefined
          ? {}
          : { opacity: operation.opacity }),
      };
    case "changePlayerSpeed":
      return {
        ...(operation.entityId ? { entity_id: operation.entityId } : {}),
        speed: operation.speed,
      };
    case "changeWorldBackground":
      return {
        scene_id: operation.sceneId,
        background_color: operation.backgroundColor,
      };
  }
};

const sanitizeTemplateId = (templateId: string): string => {
  const trimmed = typeof templateId === "string" ? templateId.trim() : "";
  return SAFE_V1_PLAY_TEMPLATE_IDS.has(trimmed) ? trimmed : "unknown";
};

const SAFE_V1_PLAY_TEMPLATE_IDS = new Set([
  "forest-crossing",
  "pixi-catch-avoid-arcade",
  "pixi-customization-room",
  "pixi-dodge-collect-arcade",
  "pixi-flappy-runner-arcade",
  "pixi-key-door-story-puzzle",
  "pixi-maze-dot-collector",
  "pixi-physics-toy-arcade",
  "pixi-soft-shooter-arcade",
  "pixi-top-down-adventure",
  "planned-arcade-loop",
  "planned-customization-room",
  "planned-management-room",
  "planned-pet-room",
  "planned-puzzle-room",
  "planned-racing-loop",
  "planned-rhythm-room",
  "planned-safe-arena",
  "planned-sandbox-room",
]);

const normalizeTelemetryInteger = (
  value: number,
  bounds: { min: number; max: number },
): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return bounds.min;
  }

  return Math.min(bounds.max, Math.max(bounds.min, Math.round(value)));
};

const normalizeNullableTelemetryInteger = (
  value: number | null,
  bounds: { min: number; max: number },
): number | null => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  return normalizeTelemetryInteger(value, bounds);
};
