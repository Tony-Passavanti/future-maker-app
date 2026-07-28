import type { SupabaseClient } from "@supabase/supabase-js";

import { filterChattyPrompt } from "@/lib/chatty/promptFilter";
import { writeSafetyEvent } from "@/lib/chatty/safetyEvent";
import { logEvent, type LogEventResult } from "@/lib/logEvent";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { validateActiveSessionForPseudonym } from "@/lib/sessions/validateActiveSession";

import { summarizeGameDocumentOperation } from "./logging";
import type { GameDocumentOperation } from "./types";

export type LogV1BlockedPromptInput = {
  authUserId: string;
  activeChildId: string;
  projectId: string;
  sessionId: string;
  prompt: string;
  activeScopes: Set<string>;
};

export type LogV1ChattyOperationsInput = {
  authUserId: string;
  activeChildId: string;
  projectId: string;
  sessionId: string;
  promptText: string;
  responseText: string;
  proposedOperations: GameDocumentOperation[];
  appliedOperations: GameDocumentOperation[];
  domainOperationSummary?: {
    operationType: "add-arcade-hazard-type";
    resultingHazardTypeCount: number;
  };
  responseDisposition: "accepted" | "unsupported";
};

export type LogV1ChattyOperationsResult =
  | ({ ok: true } & LogEventResult)
  | { ok: false; error: string };

export const logV1BlockedPrompt = async (
  admin: SupabaseClient,
  input: LogV1BlockedPromptInput,
): Promise<{ ok: true } | { ok: false; error: string }> => {
  const promptSafety = filterChattyPrompt(input.prompt);
  if (promptSafety.allowed) {
    return { ok: false, error: "Prompt was not blocked." };
  }

  return writeSafetyEvent({
    admin,
    authUserId: input.authUserId,
    activeChildId: input.activeChildId,
    projectId: input.projectId,
    triggerContent: input.prompt,
    sessionId: input.sessionId,
    requireSession: true,
    activeScopes: input.activeScopes,
    guardrailType: promptSafety.guardrailType,
    layer: "v1_chatty_prompt",
    severity: promptSafety.severity,
    systemResponse: promptSafety.systemResponse,
  });
};

export const logV1ChattyOperations = async (
  admin: SupabaseClient,
  input: LogV1ChattyOperationsInput,
): Promise<LogV1ChattyOperationsResult> => {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: input.authUserId,
    activeChildId: input.activeChildId,
  });
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId: input.sessionId,
    pseudonymId,
    projectId: input.projectId,
    requireSession: true,
  });
  if (!activeSession.ok) {
    return activeSession;
  }

  const event = await logEvent(admin, {
    childProfileId: input.activeChildId,
    eventType: "ai_interaction",
    sessionId: activeSession.sessionId,
    payload: {
      project_id: input.projectId,
      prompt_text: input.promptText,
      prompt_origin: "free_form",
      response_text: input.responseText,
      response_disposition: input.responseDisposition,
      model: "v1-chatty-operations",
      edit_delta: {
        engine: "new-engine-v1",
        proposed_operations: input.proposedOperations.map(
          summarizeGameDocumentOperation,
        ),
        applied_operations: input.appliedOperations.map(
          summarizeGameDocumentOperation,
        ),
        ...(input.domainOperationSummary
          ? {
              domain_operation: {
                operation_type: input.domainOperationSummary.operationType,
                resulting_hazard_type_count:
                  input.domainOperationSummary.resultingHazardTypeCount,
              },
            }
          : {}),
      },
      game_context: {
        engine: "new-engine-v1",
      },
      safety_flags: [],
    },
  });

  return { ok: true, ...event };
};
