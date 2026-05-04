"use server";

import { revalidatePath } from "next/cache";

import {
  acceptChattyImagePreviewForUser,
  type AcceptChattyImagePreviewResult,
  generateChattyImagePreviewForUser,
  type GenerateChattyImagePreviewResult,
  rejectChattyImagePreviewForUser,
  type RejectChattyImagePreviewResult,
} from "@/lib/chatty/imagePreview";
import { sendChattyMessageForUser } from "@/lib/chatty/sendMessage";
import {
  saveGameDocumentForUser,
  type SaveGameDocumentResult,
} from "@/lib/game-engine/saveDocument";
import type { GameDocument } from "@/lib/game-engine/types";
import { logEvent } from "@/lib/logEvent";
import {
  savePlatformerConfigForUser,
  type SavePlatformerConfigResult,
} from "@/lib/platformer/saveConfig";
import type { PlatformerConfig } from "@/lib/platformer/types";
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

export type LogPlatformerPlayModeEventResult =
  | { ok: true }
  | { ok: false; error: string };

const PLAY_MODE_EVENT_TYPES = new Set(["play_started", "play_ended"]);

export async function savePlatformerConfig(
  projectId: string,
  config: PlatformerConfig,
  sessionId: string | null = null,
): Promise<SavePlatformerConfigResult> {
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

  const result = await savePlatformerConfigForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
    config,
  });
  if (!result.ok) {
    return result;
  }

  await logEvent(admin, {
    childProfileId: activeChildId,
    eventType: "project_saved",
    sessionId: activeSession.sessionId,
    payload: { project_id: projectId },
  });

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}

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
    await logEvent(admin, {
      childProfileId: activeChildId,
      eventType: "project_saved",
      sessionId: activeSession.sessionId,
      payload: {
        project_id: projectId,
        game_document_id: result.gameDocumentId,
        version: result.version,
      },
    });
  } catch (error) {
    console.warn("Failed to log V1 game document save:", error);
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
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

export async function logPlatformerPlayModeEvent(
  projectId: string,
  eventType: string,
  sessionId: string | null,
): Promise<LogPlatformerPlayModeEventResult> {
  if (!PLAY_MODE_EVENT_TYPES.has(eventType)) {
    return { ok: false, error: "Invalid play event type." };
  }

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

  const { data: project, error: projectError } = await admin
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("pseudonym_id", pseudonymId)
    .maybeSingle();
  if (projectError) {
    return {
      ok: false,
      error: `Failed to load project: ${projectError.message}`,
    };
  }
  if (!project) {
    return { ok: false, error: "Project not found." };
  }

  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId,
    pseudonymId,
    projectId,
    requireSession: true,
  });
  if (!activeSession.ok) {
    return activeSession;
  }

  await logEvent(admin, {
    childProfileId: activeChildId,
    eventType,
    sessionId: activeSession.sessionId,
    payload: { project_id: projectId },
  });

  return { ok: true };
}

export async function generateChattyImagePreview(
  projectId: string,
  prompt: string,
  sessionId: string | null = null,
): Promise<GenerateChattyImagePreviewResult> {
  const supabase = await createClient();
  const admin = createAdminClient();
  return generateChattyImagePreviewForUser(supabase, admin, {
    projectId,
    prompt,
    sessionId,
  });
}

export async function acceptChattyImagePreview(
  projectId: string,
  previewToken: string,
  sessionId: string | null = null,
): Promise<AcceptChattyImagePreviewResult> {
  const supabase = await createClient();
  const admin = createAdminClient();
  const result = await acceptChattyImagePreviewForUser(supabase, admin, {
    projectId,
    previewToken,
    sessionId,
  });
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}

export async function rejectChattyImagePreview(
  projectId: string,
  previewToken: string,
  sessionId: string | null = null,
): Promise<RejectChattyImagePreviewResult> {
  const supabase = await createClient();
  const admin = createAdminClient();
  return rejectChattyImagePreviewForUser(supabase, admin, {
    projectId,
    previewToken,
    sessionId,
  });
}

export async function sendChattyMessage(
  projectId: string,
  prompt: string,
  sessionId: string | null = null,
): Promise<Awaited<ReturnType<typeof sendChattyMessageForUser>>> {
  const supabase = await createClient();
  const admin = createAdminClient();
  const result = await sendChattyMessageForUser(supabase, admin, {
    projectId,
    prompt,
    sessionId,
  });
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return result;
}
