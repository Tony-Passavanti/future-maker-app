"use server";

import { revalidatePath } from "next/cache";

import {
  addHazardTypeToSavedGame,
  resolveRuntimeHazardTypeAsset,
} from "@/lib/chatty/hazardTypeAddition.server";
import type { ImagePreviewAssetKind } from "@/lib/chatty/imageAssetKinds";
import {
  acceptPixiChattyImagePreviewForUser,
  generateChattyImagePreviewForUser,
  rejectChattyImagePreviewForUser,
  type AcceptPixiChattyImagePreviewResult,
  type GenerateChattyImagePreviewResult,
  type RejectChattyImagePreviewResult,
} from "@/lib/chatty/imagePreview";
import {
  isPixiChattyInvalidEditError,
  pixiAnthropicChattyModelClient,
} from "@/lib/chatty/pixiAnthropic";
import { filterChattyPrompt } from "@/lib/chatty/promptFilter";
import { activeScopesForChild } from "@/lib/consent/activeScopes";
import {
  filterDomainOperationsForAgePolicy,
  YOUNG_ARCADE_POLICY_GUIDANCE,
} from "@/lib/game-engine/agePolicy";
import {
  logV1BlockedPrompt,
  logV1ChattyOperations,
} from "@/lib/game-engine/chattyLogging";
import {
  PIXI_CHATTY_INVALID_EDIT_FEEDBACK,
  pixiChattyValidationFeedbackForIssues,
  type PixiChattyValidationFeedback,
} from "@/lib/game-engine/chattyValidationFeedback";
import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import { normalizeGameDocument } from "@/lib/game-engine/document";
import {
  convertDomainOperationsToDocumentOperations,
  type DomainOperationResult,
} from "@/lib/game-engine/domainOperations";
import {
  logV1GameSave,
  logV1ManualOperation,
  logV1PlayEvent,
  type LogV1PlayEventInput,
  type LogV1PlayOutcomeMetadata,
  type LogV1ManualOperationInput,
} from "@/lib/game-engine/logging";
import { applyGameDocumentOperations } from "@/lib/game-engine/operations";
import {
  restoreGameDocumentVersionForUser,
  type RestoreGameDocumentVersionResult,
} from "@/lib/game-engine/restoreDocument";
import {
  GAME_DOCUMENT_CHANGED_ERROR,
  loadGameDocumentForUser,
  saveGameDocumentForUser,
  type SaveGameDocumentResult,
} from "@/lib/game-engine/saveDocument";
import type {
  GameDocument,
  GameDocumentOperation,
  GameDocumentOperationEnvelope,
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
import {
  type StarterChildProfile,
  validatedStarterAgeBandFromChild,
} from "@/lib/starter-prompts/ageBand";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type { PixiChattyValidationFeedback } from "@/lib/game-engine/chattyValidationFeedback";

export type LogV1GameEventResult = { ok: true } | { ok: false; error: string };
export type SendPixiChattyMessageResult =
  | {
      ok: true;
      reply: string;
      document: GameDocument;
      responseDisposition: "accepted";
      savedVersion: { versionId: string; version: number };
    }
  | {
      ok: true;
      reply: string;
      document: GameDocument;
      responseDisposition: "unsupported";
    }
  | {
      ok: true;
      reply: string;
      document: GameDocument;
      responseDisposition: "unchanged";
    }
  | {
      ok: false;
      error: string;
      validationFeedback?: PixiChattyValidationFeedback;
    };
export type RepairPixiKeyDoorQuestResult =
  | {
      ok: true;
      reply: string;
      document: GameDocument;
      savedVersion: { versionId: string; version: number };
    }
  | {
      ok: false;
      error: string;
      validationFeedback?: PixiChattyValidationFeedback;
    };

export async function generatePixiChattyImagePreview(
  projectId: string,
  prompt: string,
  sessionId: string | null = null,
  assetKind: ImagePreviewAssetKind = "pixi-prop",
  expectedVersionId?: string | null,
): Promise<GenerateChattyImagePreviewResult> {
  if (expectedVersionId === undefined) {
    return { ok: false, error: GAME_DOCUMENT_CHANGED_ERROR };
  }
  const supabase = await createClient();
  const admin = createAdminClient();
  return generateChattyImagePreviewForUser(supabase, admin, {
    projectId,
    prompt,
    expectedVersionId,
    assetKind,
    sessionId,
  });
}

export async function acceptPixiChattyImagePreview(
  projectId: string,
  previewToken: string,
  document: GameDocument,
  sessionId: string | null = null,
): Promise<AcceptPixiChattyImagePreviewResult> {
  const supabase = await createClient();
  const admin = createAdminClient();
  const result = await acceptPixiChattyImagePreviewForUser(supabase, admin, {
    projectId,
    previewToken,
    document,
    sessionId,
  });
  if (result.ok) {
    revalidatePath("/my-games");
  }
  return result;
}

export async function rejectPixiChattyImagePreview(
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

const V1_PLAY_EVENT_TYPES = new Set(["v1_play_started", "v1_play_ended"]);

export async function saveGameDocument(
  projectId: string,
  document: GameDocument,
  expectedVersionId: string | null,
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
    expectedVersionId,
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

export async function restoreGameDocumentVersion(
  projectId: string,
  versionId: string,
  sessionId: string | null = null,
  expectedVersionId?: string,
): Promise<RestoreGameDocumentVersionResult> {
  if (!expectedVersionId) {
    return { ok: false, error: GAME_DOCUMENT_CHANGED_ERROR };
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

  const result = await restoreGameDocumentVersionForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
    versionId,
    expectedVersionId,
    sessionId: activeSession.sessionId,
  });
  if (result.ok) {
    revalidatePath(`/games/${projectId}`);
    revalidatePath("/my-games");
  }

  return result;
}

export async function sendPixiChattyMessage(
  projectId: string,
  _document: GameDocument,
  prompt: string,
  sessionId: string | null = null,
  expectedVersionId?: string | null,
): Promise<SendPixiChattyMessageResult> {
  if (expectedVersionId === undefined) {
    return { ok: false, error: GAME_DOCUMENT_CHANGED_ERROR };
  }
  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    return { ok: false, error: "Ask Chatty for a change first." };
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
  const activeScopes = await activeScopesForChild(admin, activeChildId);
  if (!activeScopes.has("ai_logging")) {
    return {
      ok: false,
      error: "Chatty is disabled until AI logging consent is granted.",
    };
  }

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

  const promptSafety = filterChattyPrompt(trimmedPrompt);
  if (!promptSafety.allowed) {
    const safetyLog = await logV1BlockedPrompt(admin, {
      authUserId: userData.user.id,
      activeChildId,
      projectId,
      sessionId: activeSession.sessionId,
      prompt: trimmedPrompt,
      activeScopes,
    });
    if (!safetyLog.ok) {
      return safetyLog;
    }

    return { ok: false, error: promptSafety.systemResponse };
  }

  const loadedDocument = await loadGameDocumentForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
  });
  if (!loadedDocument.ok) {
    return loadedDocument;
  }
  if (loadedDocument.versionId !== expectedVersionId) {
    return { ok: false, error: GAME_DOCUMENT_CHANGED_ERROR };
  }
  const authoritativeDocument =
    loadedDocument.document ?? createDefaultGameDocument();
  const { data: childProfile, error: childProfileError } = await admin
    .from("child_profiles")
    .select("age_bracket, birth_year")
    .eq("id", activeChildId)
    .maybeSingle();
  if (childProfileError || !childProfile) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  const ageBand = validatedStarterAgeBandFromChild(
    childProfile as StarterChildProfile,
  );
  if (!ageBand) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }

  let modelResult;
  try {
    modelResult = await pixiAnthropicChattyModelClient({
      prompt: trimmedPrompt,
      document: authoritativeDocument,
    });
  } catch (error) {
    if (isPixiChattyInvalidEditError(error)) {
      return {
        ok: false,
        error: PIXI_CHATTY_INVALID_EDIT_FEEDBACK.title,
        validationFeedback: PIXI_CHATTY_INVALID_EDIT_FEEDBACK,
      };
    }

    return {
      ok: false,
      error: error instanceof Error ? error.message : "Chatty failed.",
    };
  }

  if (modelResult.kind === "decline") {
    const logResult = await logV1ChattyOperations(admin, {
      authUserId: userData.user.id,
      activeChildId,
      projectId,
      sessionId: activeSession.sessionId,
      promptText: trimmedPrompt,
      responseText: modelResult.reply,
      proposedOperations: [],
      appliedOperations: [],
      responseDisposition: "unsupported",
    });
    if (!logResult.ok) {
      return logResult;
    }

    return {
      ok: true,
      reply: modelResult.reply,
      document: authoritativeDocument,
      responseDisposition: "unsupported",
    };
  }

  const hazardTypeAddition = modelResult.envelope.operations.find(
    (operation) => operation.type === "add-arcade-hazard-type",
  );
  if (hazardTypeAddition?.type === "add-arcade-hazard-type") {
    const addition = await addHazardTypeToSavedGame({
      admin,
      userClient: supabase,
      authUserId: userData.user.id,
      activeChildId,
      projectId,
      expectedVersionId,
      authoritativeDocument,
      descriptionTerms: hazardTypeAddition.descriptionTerms,
      resolveAsset: resolveRuntimeHazardTypeAsset,
    });
    if (!addition.ok) return addition;
    if (!addition.changed) {
      return {
        ok: true,
        reply: addition.guidance,
        document: addition.document,
        responseDisposition: "unchanged",
      };
    }
    const responseText = `I added ${addition.label} as another hazard.`;
    try {
      const logResult = await logV1ChattyOperations(admin, {
        authUserId: userData.user.id,
        activeChildId,
        projectId,
        sessionId: activeSession.sessionId,
        promptText: trimmedPrompt,
        responseText,
        proposedOperations: [],
        appliedOperations: [],
        domainOperationSummary: {
          operationType: "add-arcade-hazard-type",
          resultingHazardTypeCount: addition.resultingHazardTypeCount,
        },
        responseDisposition: "accepted",
      });
      if (!logResult.ok) {
        console.warn(
          "Failed to log V1 Chatty hazard type addition:",
          logResult.error,
        );
      }
    } catch (error) {
      console.warn("Failed to log V1 Chatty hazard type addition:", error);
    }
    revalidatePath("/my-games");
    return {
      ok: true,
      reply: responseText,
      document: addition.document,
      responseDisposition: "accepted",
      savedVersion: {
        versionId: addition.versionId,
        version: addition.version,
      },
    };
  }

  const agePolicy = filterDomainOperationsForAgePolicy(
    modelResult.envelope,
    ageBand,
    authoritativeDocument,
  );
  if (!agePolicy.envelope) {
    return {
      ok: true,
      reply: agePolicy.guidance ?? YOUNG_ARCADE_POLICY_GUIDANCE,
      document: authoritativeDocument,
      responseDisposition: "unchanged",
    };
  }

  const conversion = convertDomainOperationsToDocumentOperations(
    authoritativeDocument,
    agePolicy.envelope,
  );
  if (!conversion.ok) {
    const validationFeedback = pixiChattyValidationFeedbackWithRepairProposal(
      pixiChattyValidationFeedbackForIssues(conversion.issues),
      conversion.operations,
    );
    return {
      ok: false,
      error: validationFeedback.title,
      validationFeedback,
    };
  }

  const applied = applyGameDocumentOperations(authoritativeDocument, {
    schemaVersion: 1,
    operations: conversion.operations,
  });
  if (!applied.ok) {
    const validationFeedback = pixiChattyValidationFeedbackWithRepairProposal(
      pixiChattyValidationFeedbackForIssues(applied.issues),
      conversion.operations,
    );
    return {
      ok: false,
      error: validationFeedback.title,
      validationFeedback,
    };
  }

  const operationChanges =
    applied.operationChanges ?? conversion.operations.map(() => true);
  const hasBoundaryNoOp = operationChanges.some((changed) => !changed);
  const responseText = agePolicy.blocked
    ? [applied.summary?.join(" "), agePolicy.guidance].filter(Boolean).join(" ")
    : hasBoundaryNoOp || applied.authoritativeSummary
      ? applied.summary?.join(" ") || modelResult.reply
      : modelResult.reply;
  const appliedOperations = conversion.operations.filter(
    (_, index) => operationChanges[index] !== false,
  );

  if (applied.changed === false) {
    return {
      ok: true,
      reply: responseText,
      document: applied.document,
      responseDisposition: "unchanged",
    };
  }

  const saveResult = await saveGameDocumentForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
    document: applied.document,
    expectedVersionId,
  });
  if (!saveResult.ok) {
    return saveResult;
  }

  try {
    const logResult = await logV1ChattyOperations(admin, {
      authUserId: userData.user.id,
      activeChildId,
      projectId,
      sessionId: activeSession.sessionId,
      promptText: trimmedPrompt,
      responseText,
      proposedOperations: conversion.operations,
      appliedOperations,
      responseDisposition: "accepted",
    });
    if (!logResult.ok) {
      console.warn("Failed to log V1 Chatty edit:", logResult.error);
    }
  } catch (error) {
    console.warn("Failed to log V1 Chatty edit:", error);
  }

  revalidatePath("/my-games");
  return {
    ok: true,
    reply: responseText,
    document: saveResult.document,
    responseDisposition: "accepted",
    savedVersion: {
      versionId: saveResult.versionId,
      version: saveResult.version,
    },
  };
}

export async function repairPixiKeyDoorQuest(
  projectId: string,
  document: GameDocument,
  repairProposal: GameDocumentOperationEnvelope | null = null,
  sessionId: string | null = null,
  expectedVersionId?: string | null,
): Promise<RepairPixiKeyDoorQuestResult> {
  if (expectedVersionId === undefined) {
    return { ok: false, error: GAME_DOCUMENT_CHANGED_ERROR };
  }
  const context = await resolveActiveEditorEventContext(projectId, sessionId);
  if (!context.ok) {
    return context;
  }

  const conversion = repairProposal
    ? convertRepairProposalToDocumentOperations(document, repairProposal)
    : convertDomainOperationsToDocumentOperations(document, {
        schemaVersion: 1,
        operations: [
          {
            type: "repair-missing-key-for-goal",
          },
        ],
      });
  if (!conversion.ok) {
    const validationFeedback = pixiChattyValidationFeedbackForIssues(
      conversion.issues,
    );
    return {
      ok: false,
      error: validationFeedback.title,
      validationFeedback,
    };
  }

  const applied = applyGameDocumentOperations(document, {
    schemaVersion: 1,
    operations: conversion.operations,
  });
  if (!applied.ok) {
    const validationFeedback = pixiChattyValidationFeedbackForIssues(
      applied.issues,
    );
    return {
      ok: false,
      error: validationFeedback.title,
      validationFeedback,
    };
  }

  const saveResult = await saveGameDocumentForUser(context.admin, {
    authUserId: context.authUserId,
    activeChildId: context.activeChildId,
    projectId,
    document: applied.document,
    expectedVersionId,
  });
  if (!saveResult.ok) {
    return saveResult;
  }

  try {
    for (const operation of conversion.operations) {
      await logV1ManualOperation(context.admin, {
        childProfileId: context.activeChildId,
        projectId,
        sessionId: context.sessionId,
        operation,
      });
    }
    await logV1GameSave(context.admin, {
      childProfileId: context.activeChildId,
      sessionId: context.sessionId,
      projectId,
      gameDocumentId: saveResult.gameDocumentId,
      version: saveResult.version,
    });
  } catch (error) {
    console.warn("Failed to log V1 key-door repair:", error);
  }

  revalidatePath(`/games/${projectId}`);
  revalidatePath("/my-games");
  return {
    ok: true,
    reply: "I added a visible key for the locked gate.",
    document: saveResult.document,
    savedVersion: {
      versionId: saveResult.versionId,
      version: saveResult.version,
    },
  };
}

function pixiChattyValidationFeedbackWithRepairProposal(
  feedback: PixiChattyValidationFeedback,
  operations?: GameDocumentOperation[],
): PixiChattyValidationFeedback {
  const proposal = repairProposalFromOperations(operations);
  if (!feedback.repair || !proposal) {
    return feedback;
  }

  return {
    ...feedback,
    repair: {
      ...feedback.repair,
      proposal,
    },
  };
}

function repairProposalFromOperations(
  operations: GameDocumentOperation[] | undefined,
): GameDocumentOperationEnvelope | null {
  if (
    operations?.length !== 1 ||
    operations[0].type !== "set-goal-required-item"
  ) {
    return null;
  }

  return {
    schemaVersion: 1,
    operations,
  };
}

function convertRepairProposalToDocumentOperations(
  document: GameDocument,
  proposal: GameDocumentOperationEnvelope,
): DomainOperationResult {
  const operation =
    proposal.schemaVersion === 1 && proposal.operations.length === 1
      ? proposal.operations[0]
      : null;
  if (!operation || operation.type !== "set-goal-required-item") {
    return {
      ok: false,
      issues: [
        {
          path: "repairProposal",
          code: "invalid_domain_operation",
          message: "Repair proposal must be a single key-door goal lock.",
        },
      ],
    };
  }

  const normalizedSource = normalizeGameDocument(document);
  if (!normalizedSource.ok) {
    return {
      ok: false,
      issues: [
        {
          path: "repairProposal",
          code: "invalid_domain_operation",
          message:
            "Repair proposal requires a valid document before the failed key-door edit.",
        },
      ],
    };
  }

  const proposalValidation = applyGameDocumentOperations(document, {
    schemaVersion: 1,
    operations: [operation],
  });
  if (
    proposalValidation.ok ||
    !proposalValidation.issues.some(isMissingKeyDoorItemSourceIssue)
  ) {
    return {
      ok: false,
      issues: [
        {
          path: "repairProposal",
          code: "invalid_domain_operation",
          message:
            "Repair proposal must describe a key-door edit with an unavailable key.",
        },
      ],
    };
  }

  return convertDomainOperationsToDocumentOperations(document, {
    schemaVersion: 1,
    operations: [
      {
        type: "repair-missing-key-for-goal",
        sceneId: operation.sceneId,
        goalEntityId: operation.entityId,
        requiredItemId: operation.requiredItemId,
        lockedPrompt: operation.lockedPrompt,
        ...(operation.successPrompt === undefined
          ? {}
          : { successPrompt: operation.successPrompt }),
        ...(operation.visualAssetId === undefined
          ? {}
          : { visualAssetId: operation.visualAssetId }),
      },
    ],
  });
}

function isMissingKeyDoorItemSourceIssue(issue: {
  code: string;
  path: string;
}): boolean {
  return (
    issue.code === "missing_required_item_source" &&
    issue.path.includes(".components.goal.requiredItemId")
  );
}

type ActiveEditorEventContext =
  | {
      ok: true;
      admin: ReturnType<typeof createAdminClient>;
      authUserId: string;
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
    authUserId: userData.user.id,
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
  outcome?: LogV1PlayOutcomeMetadata,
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
    ...(eventType === "v1_play_ended" && outcome ? { outcome } : {}),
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
