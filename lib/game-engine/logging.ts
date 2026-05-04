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

export type LogV1PlayEventInput = {
  childProfileId: string;
  projectId: string;
  sessionId: string;
  eventType: "v1_play_started" | "v1_play_ended";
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

export const logV1PlayEvent = (
  supabase: SupabaseClient,
  input: LogV1PlayEventInput,
): Promise<LogEventResult> =>
  logEvent(supabase, {
    childProfileId: input.childProfileId,
    eventType: input.eventType,
    sessionId: input.sessionId,
    payload: {
      project_id: input.projectId,
      engine: ENGINE_ID,
    },
  });

export const summarizeGameDocumentOperation = (
  operation: GameDocumentOperation,
): Record<string, unknown> => {
  switch (operation.type) {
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
