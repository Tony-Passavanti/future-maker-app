"use server";

import { revalidatePath } from "next/cache";

import {
  logV1GameSave,
  logV1ManualOperation,
  logV1PlayEvent,
  type LogV1PlayEventInput,
  type LogV1ManualOperationInput,
} from "@/lib/game-engine/logging";
import {
  saveGameDocumentForUser,
  type SaveGameDocumentResult,
} from "@/lib/game-engine/saveDocument";
import type {
  GameDocument,
  GameDocumentOperation,
} from "@/lib/game-engine/types";
import { logEvent } from "@/lib/logEvent";
import {
  renameProjectForUser,
  type RenameProjectResult,
} from "@/lib/projects/renameProject";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import {
  closeSessionForUser,
  type CloseSessionResult,
} from "@/lib/sessions/closeSession";
import {
  openSessionForUser,
  type OpenSessionResult,
} from "@/lib/sessions/openSession";
import { validateActiveSessionForPseudonym } from "@/lib/sessions/validateActiveSession";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type LogV1GameEventResult = { ok: true } | { ok: false; error: string };

const V1_PLAY_EVENT_TYPES = new Set(["v1_play_started", "v1_play_ended"]);

export async function saveGameDocument(
  projectId: string,
  document: GameDocument,
  sessionId: string | null = null,
): Promise<SaveGameDocumentResult> {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, error: "Not authenticated." };
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return { ok: false, error: "No active child profile." };
  }

  const admin = createAdminClient();
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId,
    pseudonymId,
    projectId,
    requireSession: true,
  });
  if (!activeSession.ok) {
    return activeSession;
  }
  if (!activeSession.sessionId) {
    return { ok: false, error: "Active session not found." };
  }

  const result = await saveGameDocumentForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
    document,
  });
  if (!result.ok) {
    return result;
  }

  try {
    await logV1GameSave(admin, {
      childProfileId: activeChildId,
      sessionId: activeSession.sessionId,
      projectId,
      gameDocumentId: result.gameDocumentId,
      version: result.version,
    });
    await logEvent(admin, {
      childProfileId: activeChildId,
      eventType: "project_saved",
      sessionId: activeSession.sessionId,
      payload: { project_id: projectId },
    });
  } catch (error) {
    console.warn("Failed to log V1 game document save:", error);
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}

type ActiveEditorEventContext =
  | {
      ok: true;
      admin: ReturnType<typeof createAdminClient>;
      activeChildId: string;
      sessionId: string;
    }
  | { ok: false; error: string };

async function resolveActiveEditorEventContext(
  projectId: string,
  sessionId: string | null,
): Promise<ActiveEditorEventContext> {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, error: "Not authenticated." };
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return { ok: false, error: "No active child profile." };
  }

  const admin = createAdminClient();
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId,
    pseudonymId,
    projectId,
    requireSession: true,
  });
  if (!activeSession.ok || !activeSession.sessionId) {
    return activeSession.ok
      ? { ok: false, error: "Active session not found." }
      : activeSession;
  }

  return {
    ok: true,
    admin,
    activeChildId,
    sessionId: activeSession.sessionId,
  };
}

export async function logV1ManualOperationEvent(
  projectId: string,
  operation: GameDocumentOperation,
  sessionId: string | null,
): Promise<LogV1GameEventResult> {
  const context = await resolveActiveEditorEventContext(projectId, sessionId);
  if (!context.ok) {
    return context;
  }

  const input: LogV1ManualOperationInput = {
    childProfileId: context.activeChildId,
    projectId,
    sessionId: context.sessionId,
    operation,
  };
  await logV1ManualOperation(context.admin, input);
  return { ok: true };
}

export async function logV1PlayModeEvent(
  projectId: string,
  eventType: string,
  sessionId: string | null,
): Promise<LogV1GameEventResult> {
  if (!V1_PLAY_EVENT_TYPES.has(eventType)) {
    return { ok: false, error: "Invalid V1 play event type." };
  }

  const context = await resolveActiveEditorEventContext(projectId, sessionId);
  if (!context.ok) {
    return context;
  }

  const input: LogV1PlayEventInput = {
    childProfileId: context.activeChildId,
    projectId,
    sessionId: context.sessionId,
    eventType: eventType as LogV1PlayEventInput["eventType"],
  };
  await logV1PlayEvent(context.admin, input);
  return { ok: true };
}

export async function renameProject(
  projectId: string,
  name: string,
): Promise<RenameProjectResult> {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, error: "Not authenticated." };
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return { ok: false, error: "No active child profile." };
  }

  const admin = createAdminClient();
  const result = await renameProjectForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
    name,
  });
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}

export async function openEditorSession(
  projectId: string,
): Promise<OpenSessionResult> {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, error: "Not authenticated." };
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return { ok: false, error: "No active child profile." };
  }

  const admin = createAdminClient();
  return openSessionForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
  });
}

export async function closeEditorSession(
  sessionId: string,
): Promise<CloseSessionResult> {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, error: "Not authenticated." };
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return { ok: false, error: "No active child profile." };
  }

  const admin = createAdminClient();
  return closeSessionForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    sessionId,
  });
}
