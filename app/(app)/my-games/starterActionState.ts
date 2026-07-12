import type { StarterPromptClassification } from "@/lib/starter-prompts/starterGeneration";

type StarterProjectResult =
  | {
      ok: true;
      projectId: string;
      name: string;
    }
  | {
      ok: false;
      reason: "needs_new_prompt";
      classification: StarterPromptClassification | null;
      message?: string | null;
    }
  | {
      ok: false;
      reason: "invalid_input" | "server_error";
      error: string;
    };

export type CreateStarterProjectState = {
  status: "idle" | "error" | "needs_new_prompt" | "plan_ready";
  message: string | null;
  classification: StarterPromptClassification | null;
  plan: StarterPlanCardState | null;
  submissionId: number;
};

export type StarterPlanCardState = {
  childFacingSummary: string;
  classification: StarterPromptClassification;
  origin: "ai" | "deterministic";
  recommendedGameName: string;
  starterPrompt: string;
  token: string;
};

const genericStarterProjectError =
  "Game creation is temporarily unavailable. Please try again.";

export function starterProjectStateFromResult(
  result: Exclude<StarterProjectResult, { ok: true }>,
  submissionId: number,
): CreateStarterProjectState {
  if (result.reason === "needs_new_prompt") {
    return {
      status: "needs_new_prompt",
      message: result.message ?? null,
      classification: result.classification ?? null,
      plan: null,
      submissionId,
    };
  }

  return {
    status: "error",
    message:
      result.reason === "server_error"
        ? genericStarterProjectError
        : result.error,
    classification: null,
    plan: null,
    submissionId,
  };
}

export function starterProjectStateFromPlan(
  plan: StarterPlanCardState,
  submissionId: number,
): CreateStarterProjectState {
  return {
    status: "plan_ready",
    message: null,
    classification: null,
    plan,
    submissionId,
  };
}

export function starterProjectStateFromUnknownError(
  error: unknown,
  submissionId: number,
): CreateStarterProjectState {
  console.error("Starter prompt project creation failed", error);

  return {
    status: "error",
    message: genericStarterProjectError,
    classification: null,
    plan: null,
    submissionId,
  };
}
