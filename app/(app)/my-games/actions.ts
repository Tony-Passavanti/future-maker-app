"use server";

import { createHmac, hkdfSync, randomUUID, timingSafeEqual } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { filterChattyPrompt } from "@/lib/chatty/promptFilter";
import { activeScopesForChild } from "@/lib/consent/activeScopes";
import { encryptSafetyContent, hashSafetyContent } from "@/lib/encryption";
import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import { normalizeGameDocument } from "@/lib/game-engine/document";
import {
  createStarterProjectWithInitialDocumentForUser,
  createTrustedYoungArcadeInitialBaseline,
  saveGameDocumentForUser,
} from "@/lib/game-engine/saveDocument";
import { logEvent } from "@/lib/logEvent";
import { deleteProjectForUser } from "@/lib/projects/deleteProject";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import {
  starterAgeBandFromChild,
  type StarterChildProfile,
} from "@/lib/starter-prompts/ageBand";
import { applyPlanCustomizations } from "@/lib/starter-prompts/applyPlanCustomizations";
import {
  STARTER_PLANNER_MODEL,
  starterAnthropicCapabilityClassifierClient,
  starterAnthropicPlannerClient,
  type StarterCapabilityClassifierResult,
  type StarterClassifierInvalidOutputDiagnostic,
  type StarterPlannerInvalidOutputDiagnostic,
  type StarterPlannerClientInput,
  type StarterPlannerResult,
  validateStarterPlannerProposal,
} from "@/lib/starter-prompts/plannerAnthropic";
import { validateStarterPromptPlan } from "@/lib/starter-prompts/plannerContract";
import { verifySemanticStarterCompleteness } from "@/lib/starter-prompts/semanticCompleteness";
import { buildRuntimeSemanticArcadeDocument } from "@/lib/starter-prompts/semanticDodgeCollectGeneration.server";
import {
  validateSemanticStarterIntent,
  type SupportedSemanticStarterIntent,
} from "@/lib/starter-prompts/semanticIntent";
import {
  interpretSemanticStarterPrompt,
  type SemanticStarterInterpreterDiagnostic,
} from "@/lib/starter-prompts/semanticInterpreter";
import { starterPrimaryCategoryForCapabilityFamily } from "@/lib/starter-prompts/starterCapabilityClassifier";
import {
  buildStarterDocumentFromPlan,
  buildStarterPromptCreationOutcome,
  isAiStarterPlannerFallbackEligible,
  isSemanticStarterInterpreterInputPolicySafeText,
  isStarterPlannerInputPolicySafeText,
  isStarterPlannerOutputAggregatePolicySafeText,
  isStarterPlannerOutputPolicySafeText,
  type StarterPromptClassification,
} from "@/lib/starter-prompts/starterGeneration";
import { STARTER_TEMPLATE_CATALOG } from "@/lib/starter-prompts/templateCatalog";
import type {
  StarterPlannerProposal,
  StarterPromptAgeBand,
  StarterPromptPlan,
} from "@/lib/starter-prompts/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

import {
  starterProjectStateFromResult,
  starterProjectStateFromPlan,
  starterProjectStateFromUnknownError,
  type CreateStarterProjectState,
  type StarterPlanCardState,
} from "./starterActionState";
import { STARTER_PROMPT_MAX_LENGTH } from "./starterPromptLimits";

const V1_PROJECT_TEMPLATE_ID = "new-engine-v1";
const V1_PROJECT_NAME_PREFIX = "Adventure";
const STARTER_PLAN_TOKEN_VERSION = 1;
const STARTER_PLAN_TOKEN_TTL_MS = 10 * 60 * 1000;
const AI_STARTER_CLASSIFIER_RETRY_MESSAGE =
  "I had trouble interpreting this starter idea. Please try again.";
const SEMANTIC_STARTER_SAFETY_BLOCK_MESSAGE =
  "That starter idea includes unsafe content, so try a safer game prompt.";
const SEMANTIC_STARTER_UNSAFE_OUTPUT_MESSAGE =
  "I couldn't safely use that game description. Try describing it another way.";
const SEMANTIC_STARTER_UNSUPPORTED_MESSAGE =
  "I can currently interpret dodge-and-collect, catch-and-avoid, harmless projectile-and-target, top-down adventure, maze pickup, key-and-gate, or decoration-room games. Try describing the player, setting, and the objects used by that game.";
const SEMANTIC_ASSET_LOW_CONFIDENCE_MESSAGE =
  "I couldn't find a close enough set of art for that idea. Try describing the player, setting, goal object, and hazard another way.";
const SEMANTIC_SOFT_SHOOTER_ASSET_LOW_CONFIDENCE_MESSAGE =
  "I couldn't find a close enough set of art for that idea. Try describing the player, setting, projectile, and target another way.";
const SEMANTIC_ADVENTURE_ASSET_LOW_CONFIDENCE_MESSAGE =
  "I couldn't find a close enough set of art for that idea. Try describing the player, setting, guide, quest item, and goal another way.";
const SEMANTIC_MAZE_ASSET_LOW_CONFIDENCE_MESSAGE =
  "I couldn't find a close enough set of art for that idea. Try describing the player, setting, pickup, and patrol obstacle another way.";
const SEMANTIC_KEY_DOOR_ASSET_LOW_CONFIDENCE_MESSAGE =
  "I couldn't find a close enough set of art for that idea. Try describing the player, setting, key, and gate another way.";
const SEMANTIC_CUSTOMIZATION_ASSET_LOW_CONFIDENCE_MESSAGE =
  "I couldn't find a close enough set of art for that idea. Try describing the player, setting, and decoration another way.";
const SEMANTIC_COMPLETENESS_RETRY_MESSAGE =
  "I couldn't confirm every hazard in that idea. Try listing each thing the player should avoid.";
const SEMANTIC_TOO_MANY_HAZARDS_MESSAGE =
  "This game currently supports up to three different hazard types. Try choosing your favorite three.";
const STARTER_ROUTING_PROTECTED_IP_TERMS =
  /\b(?:among[-\s]?us|flappy|fortnite|galaga|mario|minecraft|pac[-\s]?man|pokemon|roblox|sonic|stardew|zelda)\b/;
const STARTER_ROUTING_EXPLICIT_PRODUCT_SCOPE_TERMS =
  /\b(?:accounts?|ads?|buy|buying|cash|chat|co[-\s]?op|co[-\s]?play|cooperative(?:ly)?|currency|leaderboards?|levels?|money|multiplayer|online|open[-\s]?world|openworld|paid|purchase|purchases|shop|social|teams?|together|trade|trading|upgrades?|voice)\b/;
const RECOVERABLE_STARTER_PLANNER_STAGES = new Set<
  StarterPlannerInvalidOutputDiagnostic["stage"]
>([
  "response_json",
  "response_shape",
  "max_tokens",
  "tool_payload",
  "interpretation_contract",
  "proposal_contract",
  "bounds",
]);

export type CreateV1ProjectFromStarterResult =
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

export type PrepareV1StarterPlanResult =
  | {
      ok: true;
      planCard: StarterPlanCardState;
      aiRoutingStatus?: StarterAiRoutingStatus;
    }
  | (Exclude<CreateV1ProjectFromStarterResult, { ok: true }> & {
      aiRoutingStatus?: StarterAiRoutingStatus;
    });

export type StarterAiRoutingStatus =
  | "not_attempted_ineligible"
  | "not_attempted_no_ai_logging"
  | "attempted_plan_ready"
  | "attempted_declined"
  | "attempted_unavailable"
  | "attempted_invalid_output"
  | "attempted_unsafe_output";

export type DeleteProjectActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function createV1ProjectForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
  }: {
    authUserId: string;
    activeChildId: string;
  },
): Promise<{ projectId: string; name: string }> {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });

  const { count, error: countError } = await admin
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("pseudonym_id", pseudonymId)
    .eq("template_id", V1_PROJECT_TEMPLATE_ID);
  if (countError) {
    throw new Error(`Failed to count projects: ${countError.message}`);
  }

  const next = (count ?? 0) + 1;
  const name = `${V1_PROJECT_NAME_PREFIX} ${next}`;
  const { data: created, error: insertError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name,
      genre: "top_down",
      template_id: V1_PROJECT_TEMPLATE_ID,
    })
    .select("id")
    .single();
  if (insertError || !created) {
    throw new Error(`Failed to create project: ${insertError?.message}`);
  }

  const saveResult = await saveGameDocumentForUser(admin, {
    authUserId,
    activeChildId,
    projectId: created.id,
    document: createDefaultGameDocument(),
    expectedVersionId: null,
  });
  if (!saveResult.ok) {
    await admin.from("projects").delete().eq("id", created.id);
    throw new Error(saveResult.error);
  }

  return { projectId: created.id, name };
}

export async function createV1ProjectFromStarterForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    gameName,
    starterPrompt,
  }: {
    authUserId: string;
    activeChildId: string;
    gameName: string;
    starterPrompt: string;
  },
): Promise<CreateV1ProjectFromStarterResult> {
  const trimmedPrompt = starterPrompt.trim();
  if (!trimmedPrompt) {
    return {
      ok: false,
      reason: "invalid_input",
      error: "Starter prompt is required.",
    };
  }

  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });
  const child = await loadStarterChildProfile(admin, activeChildId);
  if (!child) {
    return { ok: false, reason: "server_error", error: "No active child." };
  }

  const outcome = buildStarterPromptCreationOutcome({
    gameName,
    prompt: trimmedPrompt,
    ageBand: starterAgeBandFromChild(child),
  });

  if (outcome.kind === "needs_new_prompt") {
    if (outcome.classification.supportLevel === "blocked_for_safety") {
      await logStarterPromptSafetyEvent(admin, {
        pseudonymId,
        ageBracket: child.age_bracket,
        activeChildId,
        prompt: trimmedPrompt,
        classification: outcome.classification,
      });
    }

    return {
      ok: false,
      reason: "needs_new_prompt",
      classification: outcome.classification,
    };
  }

  const { data: created, error: insertError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name: outcome.document.title,
      genre: "top_down",
      template_id: V1_PROJECT_TEMPLATE_ID,
    })
    .select("id")
    .single();
  if (insertError || !created) {
    return {
      ok: false,
      reason: "server_error",
      error: `Failed to create project: ${insertError?.message}`,
    };
  }

  const saveResult = await saveGameDocumentForUser(admin, {
    authUserId,
    activeChildId,
    projectId: created.id,
    document: outcome.document,
    expectedVersionId: null,
    trustedYoungArcadeInitialBaseline: createTrustedYoungArcadeInitialBaseline(
      outcome.document,
    ),
  });
  if (!saveResult.ok) {
    await admin.from("projects").delete().eq("id", created.id);
    return {
      ok: false,
      reason: "server_error",
      error: saveResult.error,
    };
  }

  return { ok: true, projectId: created.id, name: outcome.document.title };
}

async function createV1ProjectFromVerifiedStarterPlanForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    gameName,
    plan,
    proposal,
    semanticIntent,
  }: {
    authUserId: string;
    activeChildId: string;
    gameName: string;
    plan: StarterPromptPlan;
    proposal?: StarterPlannerProposal;
    semanticIntent?: SupportedSemanticStarterIntent;
  },
): Promise<CreateV1ProjectFromStarterResult> {
  const semanticGeneration = semanticIntent
    ? await buildRuntimeSemanticArcadeDocument({
        gameName,
        plan,
        intent: semanticIntent,
      })
    : null;
  if (semanticGeneration?.kind === "low_confidence") {
    console.info("Semantic starter asset resolution status", {
      status: "low_confidence",
    });
    return {
      ok: false,
      reason: "needs_new_prompt",
      classification: starterClassificationFromPlan(plan),
      message: semanticAssetLowConfidenceMessage(semanticIntent),
    };
  }
  const document = semanticGeneration
    ? semanticGeneration.kind === "created"
      ? semanticGeneration.document
      : null
    : buildStarterDocumentFromPlan({ gameName, plan });
  if (!document) {
    return {
      ok: false,
      reason: "server_error",
      error: "Starter plan could not be created.",
    };
  }
  const finalDocument = proposal
    ? applyPlanCustomizations(document, proposal.customizations)
    : document;
  const normalizedDocument = normalizeGameDocument(finalDocument);
  if (!normalizedDocument.ok) {
    return {
      ok: false,
      reason: "server_error",
      error: "Starter plan produced an invalid game document.",
    };
  }

  const createResult = await createStarterProjectWithInitialDocumentForUser(
    admin,
    {
      authUserId,
      activeChildId,
      name: normalizedDocument.document.title,
      templateId: V1_PROJECT_TEMPLATE_ID,
      document: normalizedDocument.document,
      trustedYoungArcadeInitialBaseline:
        createTrustedYoungArcadeInitialBaseline(normalizedDocument.document),
    },
  );
  if (!createResult.ok) {
    return {
      ok: false,
      reason: "server_error",
      error: createResult.error,
    };
  }

  return {
    ok: true,
    projectId: createResult.projectId,
    name: normalizedDocument.document.title,
  };
}

function semanticAssetLowConfidenceMessage(
  intent: SupportedSemanticStarterIntent | undefined,
): string {
  switch (intent?.family) {
    case "soft_shooter":
      return SEMANTIC_SOFT_SHOOTER_ASSET_LOW_CONFIDENCE_MESSAGE;
    case "top_down_adventure":
      return SEMANTIC_ADVENTURE_ASSET_LOW_CONFIDENCE_MESSAGE;
    case "maze_dot_collector":
      return SEMANTIC_MAZE_ASSET_LOW_CONFIDENCE_MESSAGE;
    case "key_door_puzzle":
      return SEMANTIC_KEY_DOOR_ASSET_LOW_CONFIDENCE_MESSAGE;
    case "customization_room":
      return SEMANTIC_CUSTOMIZATION_ASSET_LOW_CONFIDENCE_MESSAGE;
    default:
      return SEMANTIC_ASSET_LOW_CONFIDENCE_MESSAGE;
  }
}

export async function prepareV1StarterPlanForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    starterPrompt,
  }: {
    authUserId: string;
    activeChildId: string;
    starterPrompt: string;
  },
): Promise<PrepareV1StarterPlanResult> {
  const trimmedPrompt = starterPrompt.trim();
  if (!trimmedPrompt) {
    return {
      ok: false,
      reason: "invalid_input",
      error: "Starter idea is required.",
    };
  }
  const promptIsOverLength = trimmedPrompt.length > STARTER_PROMPT_MAX_LENGTH;

  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });
  const child = await loadStarterChildProfile(admin, activeChildId);
  if (!child) {
    return { ok: false, reason: "server_error", error: "No active child." };
  }

  const ageBand = starterAgeBandFromChild(child);
  const promptSafety = filterChattyPrompt(trimmedPrompt);
  if (!promptSafety.allowed) {
    const blockedOutcome = buildStarterPromptCreationOutcome({
      gameName: V1_PROJECT_NAME_PREFIX,
      prompt: trimmedPrompt,
      ageBand,
    });
    if (blockedOutcome.kind !== "needs_new_prompt") {
      throw new Error("Blocked starter prompt unexpectedly produced a plan.");
    }
    await logStarterPromptSafetyEvent(admin, {
      pseudonymId,
      ageBracket: child.age_bracket,
      activeChildId,
      prompt: trimmedPrompt,
      classification: blockedOutcome.classification,
    });
    if (promptIsOverLength) {
      return {
        ok: false,
        reason: "invalid_input",
        error: `Starter idea must be ${STARTER_PROMPT_MAX_LENGTH} characters or less.`,
      };
    }
    return {
      ok: false,
      reason: "needs_new_prompt",
      classification: blockedOutcome.classification,
      aiRoutingStatus: "not_attempted_ineligible",
    };
  }

  if (promptIsOverLength) {
    return {
      ok: false,
      reason: "invalid_input",
      error: `Starter idea must be ${STARTER_PROMPT_MAX_LENGTH} characters or less.`,
    };
  }

  const outcome = buildStarterPromptCreationOutcome({
    gameName: V1_PROJECT_NAME_PREFIX,
    prompt: trimmedPrompt,
    ageBand,
  });

  if (
    promptSafety.allowed &&
    (outcome.kind === "needs_new_prompt" ||
      outcome.plan.templateId === "pixi-dodge-collect-arcade" ||
      outcome.plan.templateId === "pixi-catch-avoid-arcade" ||
      outcome.plan.templateId === "pixi-soft-shooter-arcade" ||
      outcome.plan.templateId === "pixi-top-down-adventure" ||
      outcome.plan.templateId === "pixi-maze-dot-collector" ||
      outcome.plan.templateId === "pixi-key-door-story-puzzle" ||
      outcome.plan.templateId === "pixi-customization-room") &&
    isSemanticStarterInterpreterInputEligible(trimmedPrompt) &&
    semanticStarterInterpreterIsEnabledFor(trimmedPrompt)
  ) {
    const semanticScopes = await activeScopesForChild(admin, activeChildId);
    if (semanticScopes.has("ai_logging")) {
      const semanticResult = await interpretSemanticStarterPrompt(
        { prompt: trimmedPrompt, ageBand },
        {
          isRetryAuthorized: async () => {
            const retryScopes = await activeScopesForChild(
              admin,
              activeChildId,
            );
            return retryScopes.has("ai_logging");
          },
          validateIntent: (intent) => {
            if (intent.supportDisposition !== "supported") {
              return null;
            }
            const safety = evaluateSemanticStarterIntentSafety(intent);
            return safety.safe
              ? null
              : {
                  codes: ["forbidden-content"],
                  paths: safety.diagnostic.paths,
                };
          },
        },
      );

      if (
        semanticResult.kind === "intent" &&
        semanticResult.intent.supportDisposition === "supported"
      ) {
        const semanticIntent = semanticResult.intent;
        if (
          semanticIntent.family === "dodge_collect" ||
          semanticIntent.family === "catch_avoid"
        ) {
          const completenessScopes = await activeScopesForChild(
            admin,
            activeChildId,
          );
          if (!completenessScopes.has("ai_logging")) {
            await logStarterPlannerInteraction(admin, {
              activeChildId,
              prompt: trimmedPrompt,
              status: "declined",
              routingStatus: "attempted_declined",
              reason: "semantic_completeness_consent_revoked",
              responseDisposition: "unsupported",
              attemptCount: semanticResult.attemptCount,
            });
            return {
              ok: false,
              reason: "needs_new_prompt",
              classification: null,
              message: SEMANTIC_COMPLETENESS_RETRY_MESSAGE,
              aiRoutingStatus: "attempted_declined",
            };
          }
          const completeness = await verifySemanticStarterCompleteness({
            prompt: trimmedPrompt,
            intent: semanticIntent,
          });
          if (completeness.kind !== "complete") {
            const detail =
              completeness.kind === "incomplete"
                ? completeness.reason
                : completeness.kind;
            await logStarterPlannerInteraction(admin, {
              activeChildId,
              prompt: trimmedPrompt,
              status: "declined",
              routingStatus: "attempted_declined",
              reason: `semantic_completeness_${detail}`,
              responseDisposition: "unsupported",
              attemptCount: semanticResult.attemptCount,
            });
            return {
              ok: false,
              reason: "needs_new_prompt",
              classification: null,
              message:
                detail === "too_many_hazard_types"
                  ? SEMANTIC_TOO_MANY_HAZARDS_MESSAGE
                  : SEMANTIC_COMPLETENESS_RETRY_MESSAGE,
              aiRoutingStatus: "attempted_declined",
            };
          }
        }
        const semanticPreview = semanticStarterPreview({
          prompt: trimmedPrompt,
          ageBand,
          intent: semanticIntent,
        });
        const { plan } = semanticPreview;
        const recommendedGameName = normalizeStarterGameName(
          semanticIntent.suggestedGameName,
          V1_PROJECT_NAME_PREFIX,
        );
        const proposal: StarterPlannerProposal = {
          ...semanticPreview.proposal,
          recommendedGameName,
        };
        const semanticSafety =
          evaluateSemanticStarterIntentSafety(semanticIntent);
        const planSafety = evaluateAiStarterPlannerOutputSafety({
          childFacingSummary: semanticIntent.childFacingSummary,
          plan,
          proposal,
          recommendedGameName,
          sourcePromptPolicy: "semantic",
        });
        if (!semanticSafety.safe || !planSafety.safe) {
          const diagnostic = !semanticSafety.safe
            ? semanticSafety.diagnostic
            : planSafety.diagnostic;
          await logStarterPlannerInteraction(admin, {
            activeChildId,
            prompt: trimmedPrompt,
            status: "unsafe_output",
            routingStatus: "attempted_unsafe_output",
            reason: "semantic_interpreter_output_failed_safety_policy",
            responseDisposition: "unsupported",
            attemptCount: semanticResult.attemptCount,
            safetyDiagnostic: diagnostic ?? undefined,
          });
          return {
            ok: false,
            reason: "needs_new_prompt",
            message: SEMANTIC_STARTER_UNSAFE_OUTPUT_MESSAGE,
            classification: null,
            aiRoutingStatus: "attempted_unsafe_output",
          };
        }

        await logStarterPlannerInteraction(admin, {
          activeChildId,
          prompt: trimmedPrompt,
          status: "plan_returned",
          routingStatus: "attempted_plan_ready",
          responseDisposition: "accepted",
          responseText: semanticIntent.childFacingSummary,
          recommendedGameName,
          plan,
          proposal,
          attemptCount: semanticResult.attemptCount,
        });

        return {
          ok: true,
          aiRoutingStatus: "attempted_plan_ready",
          planCard: {
            childFacingSummary: semanticIntent.childFacingSummary,
            classification: starterClassificationFromPlan(plan),
            origin: "ai",
            recommendedGameName,
            starterPrompt: trimmedPrompt,
            token: signStarterPlanToken({
              version: STARTER_PLAN_TOKEN_VERSION,
              authUserId,
              activeChildId,
              origin: "ai",
              starterPrompt: trimmedPrompt,
              recommendedGameName,
              plan,
              proposal,
              semanticIntent,
              expiresAt: Date.now() + STARTER_PLAN_TOKEN_TTL_MS,
            }),
          },
        };
      }

      if (
        semanticResult.kind === "intent" &&
        semanticResult.intent.supportDisposition === "blocked_for_safety"
      ) {
        const classification = semanticBlockedClassification(
          SEMANTIC_STARTER_SAFETY_BLOCK_MESSAGE,
        );
        await logStarterPromptSafetyEvent(admin, {
          pseudonymId,
          ageBracket: child.age_bracket,
          activeChildId,
          prompt: trimmedPrompt,
          classification,
        });
        return {
          ok: false,
          reason: "needs_new_prompt",
          classification,
          aiRoutingStatus: "attempted_declined",
        };
      }

      if (
        semanticResult.kind === "intent" &&
        semanticResult.intent.supportDisposition === "unsupported"
      ) {
        const unsupportedMessage =
          semanticResult.intent.reasonCode === "too_many_hazard_types"
            ? SEMANTIC_TOO_MANY_HAZARDS_MESSAGE
            : SEMANTIC_STARTER_UNSUPPORTED_MESSAGE;
        await logStarterPlannerInteraction(admin, {
          activeChildId,
          prompt: trimmedPrompt,
          status: "declined",
          routingStatus: "attempted_declined",
          reason: `semantic_${semanticResult.intent.reasonCode}`,
          responseDisposition: "unsupported",
          attemptCount: semanticResult.attemptCount,
        });
        return {
          ok: false,
          reason: "needs_new_prompt",
          classification: null,
          message: unsupportedMessage,
          aiRoutingStatus: "attempted_declined",
        };
      }

      if (semanticResult.kind === "unsafe_output") {
        await logStarterPlannerInteraction(admin, {
          activeChildId,
          prompt: trimmedPrompt,
          status: "unsafe_output",
          routingStatus: "attempted_unsafe_output",
          reason: "semantic_interpreter_output_failed_safety_policy",
          responseDisposition: "unsupported",
          attemptCount: semanticResult.attemptCount,
          safetyDiagnostic: {
            codes: ["output_policy"],
            paths: semanticResult.diagnostic.paths,
          },
        });
        return {
          ok: false,
          reason: "needs_new_prompt",
          message: SEMANTIC_STARTER_UNSAFE_OUTPUT_MESSAGE,
          classification: null,
          aiRoutingStatus: "attempted_unsafe_output",
        };
      }

      if (semanticResult.kind !== "intent") {
        const routingStatus =
          semanticResult.kind === "invalid_output"
            ? "attempted_invalid_output"
            : "attempted_unavailable";
        await logStarterPlannerInteraction(admin, {
          activeChildId,
          prompt: trimmedPrompt,
          status:
            semanticResult.kind === "invalid_output"
              ? "invalid_output"
              : "unavailable",
          routingStatus,
          reason:
            semanticResult.kind === "invalid_output"
              ? "invalid_semantic_interpreter_output"
              : "semantic_interpreter_unavailable",
          responseDisposition: "unsupported",
          diagnostic:
            semanticResult.kind === "invalid_output"
              ? semanticDiagnosticForPlannerLog(semanticResult.diagnostic)
              : undefined,
          attemptCount: semanticResult.attemptCount,
        });
        return {
          ok: false,
          reason: "needs_new_prompt",
          classification: null,
          message: AI_STARTER_CLASSIFIER_RETRY_MESSAGE,
          aiRoutingStatus: routingStatus,
        };
      }
    }
  }

  if (outcome.kind === "needs_new_prompt") {
    if (outcome.classification.supportLevel === "blocked_for_safety") {
      await logStarterPromptSafetyEvent(admin, {
        pseudonymId,
        ageBracket: child.age_bracket,
        activeChildId,
        prompt: trimmedPrompt,
        classification: outcome.classification,
      });
    }

    const plannerEligible =
      isAiStarterPlannerFallbackEligible(outcome.plan) &&
      trimmedPrompt.length <= STARTER_PROMPT_MAX_LENGTH;
    if (!plannerEligible) {
      await logStarterRoutingDecision(admin, {
        activeChildId,
        reason: starterRoutingIneligibilityReason(
          trimmedPrompt,
          outcome.classification,
        ),
      });
      return {
        ok: false,
        reason: "needs_new_prompt",
        classification: outcome.classification,
        aiRoutingStatus: "not_attempted_ineligible",
      };
    }

    const activeScopes = await activeScopesForChild(admin, activeChildId);
    if (!activeScopes.has("ai_logging")) {
      return {
        ok: false,
        reason: "needs_new_prompt",
        classification: outcome.classification,
        aiRoutingStatus: "not_attempted_no_ai_logging",
      };
    }

    const availableTemplateIds = availableStarterTemplateIds();
    const classifierAttempt = await safeStarterCapabilityClassifierCall(
      {
        prompt: trimmedPrompt,
        ageBand,
        availableTemplateIds,
      },
      async () => {
        const retryScopes = await activeScopesForChild(admin, activeChildId);
        return retryScopes.has("ai_logging");
      },
    );
    const classifierResult = classifierAttempt.result;
    const supportedClassifierResult =
      classifierResult?.kind === "classification" &&
      classifierResult.classification.supportLevel === "supported_now" &&
      classifierResult.classification.recommendedTemplateId !== null
        ? classifierResult
        : null;
    const selectedTemplateId =
      supportedClassifierResult?.classification.recommendedTemplateId ?? null;

    if (!supportedClassifierResult || !selectedTemplateId) {
      const classifierRetryClassification =
        classifierResult?.kind === "classification"
          ? starterClassificationFromCapabilityClassification(
              classifierResult.classification,
            )
          : null;
      await logStarterPlannerInteraction(admin, {
        activeChildId,
        prompt: trimmedPrompt,
        status: plannerLogStatusFromRoutingStatus(
          classifierAttempt.routingStatus,
        ),
        routingStatus: classifierAttempt.routingStatus,
        reason:
          classifierResult?.kind === "decline"
            ? classifierResult.reason
            : classifierResult?.kind === "classification"
              ? "classifier_unsupported"
              : "classifier_unavailable",
        responseDisposition: "unsupported",
        attemptCount: classifierAttempt.attemptCount,
        classifierAttemptCount: classifierAttempt.attemptCount,
      });

      return {
        ok: false,
        reason: "needs_new_prompt",
        classification: classifierRetryClassification,
        message:
          classifierRetryClassification === null
            ? AI_STARTER_CLASSIFIER_RETRY_MESSAGE
            : null,
        aiRoutingStatus: classifierAttempt.routingStatus,
      };
    }
    const classifierRetryClassification =
      starterClassificationFromCapabilityClassification(
        supportedClassifierResult.classification,
      ) ?? outcome.classification;

    const plannerScopes = await activeScopesForChild(admin, activeChildId);
    if (!plannerScopes.has("ai_logging")) {
      return {
        ok: false,
        reason: "needs_new_prompt",
        classification: classifierRetryClassification,
        aiRoutingStatus: "not_attempted_no_ai_logging",
      };
    }

    const plannerAttempt = await safeStarterPlannerCall(
      {
        prompt: trimmedPrompt,
        ageBand,
        classification: supportedClassifierResult.classification,
      },
      async () => {
        const retryScopes = await activeScopesForChild(admin, activeChildId);
        return retryScopes.has("ai_logging");
      },
    );
    const plannerResult = plannerAttempt.result;

    if (plannerResult?.kind === "plan") {
      const recommendedGameName = normalizeStarterGameName(
        plannerResult.proposal.recommendedGameName,
        V1_PROJECT_NAME_PREFIX,
      );
      const safetyEvaluation = evaluateAiStarterPlannerOutputSafety({
        childFacingSummary: plannerResult.childFacingSummary,
        modelChildFacingSummary: plannerResult.modelChildFacingSummary,
        modelInterpretation: plannerResult.modelInterpretation,
        plan: plannerResult.plan,
        proposal: plannerResult.proposal,
        recommendedGameName,
      });
      if (!safetyEvaluation.safe) {
        await logStarterPlannerInteraction(admin, {
          activeChildId,
          prompt: trimmedPrompt,
          status: "unsafe_output",
          routingStatus: "attempted_unsafe_output",
          reason: "planner_output_failed_safety_policy",
          responseDisposition: "unsupported",
          attemptCount: plannerAttempt.attemptCount,
          classifierAttemptCount: classifierAttempt.attemptCount,
          plannerAttemptCount: plannerAttempt.attemptCount,
          safetyDiagnostic: safetyEvaluation.diagnostic,
        });

        return {
          ok: false,
          reason: "needs_new_prompt",
          classification: classifierRetryClassification,
          aiRoutingStatus: "attempted_unsafe_output",
        };
      }

      const classification = starterClassificationFromPlan(plannerResult.plan);

      await logStarterPlannerInteraction(admin, {
        activeChildId,
        prompt: trimmedPrompt,
        status: "plan_returned",
        routingStatus: "attempted_plan_ready",
        responseDisposition: "accepted",
        responseText: plannerResult.childFacingSummary,
        recommendedGameName,
        plan: plannerResult.plan,
        proposal: plannerResult.proposal,
        attemptCount: plannerAttempt.attemptCount,
        classifierAttemptCount: classifierAttempt.attemptCount,
        plannerAttemptCount: plannerAttempt.attemptCount,
      });

      return {
        ok: true,
        aiRoutingStatus: "attempted_plan_ready",
        planCard: {
          childFacingSummary: plannerResult.childFacingSummary,
          classification,
          origin: "ai",
          recommendedGameName,
          starterPrompt: trimmedPrompt,
          token: signStarterPlanToken({
            version: STARTER_PLAN_TOKEN_VERSION,
            authUserId,
            activeChildId,
            origin: "ai",
            starterPrompt: trimmedPrompt,
            recommendedGameName,
            plan: plannerResult.plan,
            proposal: plannerResult.proposal,
            expiresAt: Date.now() + STARTER_PLAN_TOKEN_TTL_MS,
          }),
        },
      };
    }

    await logStarterPlannerInteraction(admin, {
      activeChildId,
      prompt: trimmedPrompt,
      status: plannerLogStatusFromRoutingStatus(plannerAttempt.routingStatus),
      routingStatus: plannerAttempt.routingStatus,
      reason:
        plannerResult?.kind === "decline"
          ? plannerResult.reason
          : "planner_unavailable",
      responseDisposition: "unsupported",
      diagnostic:
        plannerResult?.kind === "decline"
          ? plannerResult.diagnostic
          : undefined,
      attemptCount: plannerAttempt.attemptCount,
      classifierAttemptCount: classifierAttempt.attemptCount,
      plannerAttemptCount: plannerAttempt.attemptCount,
    });

    if (
      plannerAttempt.routingStatus === "attempted_invalid_output" &&
      plannerAttempt.attemptCount === 2
    ) {
      return {
        ok: false,
        reason: "server_error",
        error: "Starter planner returned invalid output after retry.",
        aiRoutingStatus: plannerAttempt.routingStatus,
      };
    }

    return {
      ok: false,
      reason: "needs_new_prompt",
      classification: classifierRetryClassification,
      aiRoutingStatus: plannerAttempt.routingStatus,
    };
  }

  const recommendedGameName = recommendedGameNameForStarterPlan(outcome.plan);

  return {
    ok: true,
    planCard: {
      childFacingSummary: outcome.classification.childFacingSummary,
      classification: outcome.classification,
      origin: "deterministic",
      recommendedGameName,
      starterPrompt: trimmedPrompt,
      token: signStarterPlanToken({
        version: STARTER_PLAN_TOKEN_VERSION,
        authUserId,
        activeChildId,
        origin: "deterministic",
        starterPrompt: trimmedPrompt,
        recommendedGameName,
        plan: outcome.plan,
        expiresAt: Date.now() + STARTER_PLAN_TOKEN_TTL_MS,
      }),
    },
  };
}

export async function createV1Project() {
  // Auth + active-child gates live in proxy.ts. active_child_profile_id is
  // stored on raw_app_meta_data; resolveActivePseudonym verifies the child
  // actually belongs to this auth user before returning pseudonym_id, so a
  // stale or tampered metadata value can't be used to act under another
  // parent's pseudonym (writes here go through the service role and would
  // otherwise bypass RLS).
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error("Not authenticated.");
  }
  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    throw new Error("No active child profile.");
  }

  const admin = createAdminClient();
  const created = await createV1ProjectForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });

  revalidatePath("/my-games");
  redirect(`/games/${created.projectId}`);
}

export async function deleteProject(
  projectId: string,
): Promise<DeleteProjectActionResult> {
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

  const result = await deleteProjectForUser(createAdminClient(), {
    authUserId: userData.user.id,
    activeChildId,
    projectId,
  });
  if (!result.ok) {
    return result;
  }

  revalidatePath("/my-games");
  return { ok: true };
}

function semanticStarterInterpreterIsEnabledFor(prompt: string): boolean {
  const fakeMode = process.env.FMS_FAKE_SEMANTIC_INTERPRETER;
  if (fakeMode === "unsupported") return false;
  if (fakeMode !== "snowy-anchor") {
    return Boolean(
      process.env.ANTHROPIC_API_KEY?.trim() &&
      process.env.OPENAI_API_KEY?.trim(),
    );
  }

  const normalizedPrompt = prompt.toLowerCase().trim();
  return (
    [
      "make a coral reef adventure where a diver follows a friendly guide, finds a pearl shell, and brings it to a tide door.",
      "build a bakery maze where a mixing bowl gathers berry tarts while avoiding burnt toast patrols.",
      "solve this coral cove puzzle where a reef diver finds a pearl shell key and opens a tide door.",
      "make a coral room where a reef diver decorates the space with glowing coral lanterns.",
    ].includes(normalizedPrompt) ||
    (normalizedPrompt.includes("snowy mountain") &&
      normalizedPrompt.includes("sled courier")) ||
    (normalizedPrompt.includes("moonlight music") &&
      normalizedPrompt.includes("star drum catcher")) ||
    (normalizedPrompt.includes("bakery") &&
      normalizedPrompt.includes("mixing bowl"))
  );
}

function isSemanticStarterInterpreterInputEligible(prompt: string): boolean {
  return isSemanticStarterInterpreterInputPolicySafeText(prompt);
}

export async function createV1ProjectFromStarter(
  previousState: CreateStarterProjectState,
  formData: FormData,
): Promise<CreateStarterProjectState> {
  const nextSubmissionId = previousState.submissionId + 1;
  const starterAction = String(
    formData.get("starterAction") ?? "classify",
  ).trim();
  const starterPrompt = String(formData.get("starterPrompt") ?? "").trim();

  if (starterAction === "classify" && !starterPrompt) {
    return {
      status: "error",
      message: "Starter idea is required.",
      classification: null,
      plan: null,
      submissionId: nextSubmissionId,
    };
  }
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      status: "error",
      message: "Not authenticated.",
      classification: null,
      plan: null,
      submissionId: nextSubmissionId,
    };
  }

  const activeChildId = (
    userData.user.app_metadata as { active_child_profile_id?: string } | null
  )?.active_child_profile_id;
  if (!activeChildId) {
    return {
      status: "error",
      message: "No active child profile.",
      classification: null,
      plan: null,
      submissionId: nextSubmissionId,
    };
  }

  if (starterAction === "classify") {
    try {
      const admin = createAdminClient();
      const result = await prepareV1StarterPlanForUser(admin, {
        authUserId: userData.user.id,
        activeChildId,
        starterPrompt,
      });

      if (result.ok) {
        logStarterAiRoutingStatus(result.aiRoutingStatus);
        return starterProjectStateFromPlan(result.planCard, nextSubmissionId);
      }

      if (result.reason === "server_error") {
        console.error("Starter prompt plan preparation failed", result.error);
      }

      logStarterAiRoutingStatus(result.aiRoutingStatus);
      return starterProjectStateFromResult(result, nextSubmissionId);
    } catch (error) {
      return starterProjectStateFromUnknownError(error, nextSubmissionId);
    }
  }

  if (starterAction !== "confirm") {
    return {
      status: "error",
      message: "Choose a starter idea before making the game.",
      classification: null,
      plan: null,
      submissionId: nextSubmissionId,
    };
  }

  const gameName = normalizeStarterGameName(
    String(formData.get("gameName") ?? ""),
  );
  const starterPlanToken = String(formData.get("starterPlanToken") ?? "");

  if (!gameName || !starterPlanToken) {
    return {
      status: "error",
      message: "Review the plan and game name before making the game.",
      classification: null,
      plan: null,
      submissionId: nextSubmissionId,
    };
  }

  let createdProjectId: string | null = null;

  try {
    const verifiedPlan = verifyStarterPlanToken({
      activeChildId,
      authUserId: userData.user.id,
      token: starterPlanToken,
    });
    if (!verifiedPlan) {
      return {
        status: "error",
        message: "That starter plan expired. Try your idea again.",
        classification: null,
        plan: null,
        submissionId: nextSubmissionId,
      };
    }

    const admin = createAdminClient();
    if (verifiedPlan.origin === "ai") {
      const activeScopes = await activeScopesForChild(admin, activeChildId);
      if (!activeScopes.has("ai_logging")) {
        return {
          status: "error",
          message: "AI planning consent changed. Try your idea again.",
          classification: null,
          plan: null,
          submissionId: nextSubmissionId,
        };
      }
    }

    const result = await createV1ProjectFromVerifiedStarterPlanForUser(admin, {
      authUserId: userData.user.id,
      activeChildId,
      gameName,
      plan: verifiedPlan.plan,
      proposal: verifiedPlan.proposal,
      semanticIntent: verifiedPlan.semanticIntent,
    });

    if (result.ok) {
      createdProjectId = result.projectId;
    } else {
      if (result.reason === "server_error") {
        console.error("Starter prompt project creation failed", result.error);
      }

      return starterProjectStateFromResult(result, nextSubmissionId);
    }
  } catch (error) {
    return starterProjectStateFromUnknownError(error, nextSubmissionId);
  }

  revalidatePath("/my-games");
  redirect(`/games/${createdProjectId}`);
}

type StarterPlanTokenPayload = {
  version: typeof STARTER_PLAN_TOKEN_VERSION;
  authUserId: string;
  activeChildId: string;
  origin: "ai" | "deterministic";
  starterPrompt: string;
  recommendedGameName: string;
  plan: StarterPromptPlan;
  proposal?: StarterPlannerProposal;
  semanticIntent?: SupportedSemanticStarterIntent;
  expiresAt: number;
};

async function loadStarterChildProfile(
  admin: SupabaseClient,
  activeChildId: string,
): Promise<StarterChildProfile | null> {
  const { data, error } = await admin
    .from("child_profiles")
    .select("age_bracket, birth_year")
    .eq("id", activeChildId)
    .maybeSingle();
  if (error || !data) {
    return null;
  }

  return data;
}

function semanticStarterPreview({
  prompt,
  ageBand,
  intent,
}: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  intent: SupportedSemanticStarterIntent;
}): { plan: StarterPromptPlan; proposal: StarterPlannerProposal } {
  const templateId = semanticTemplateId(intent);
  const template = STARTER_TEMPLATE_CATALOG.find(
    (candidate) =>
      candidate.availability === "available" && candidate.id === templateId,
  );
  if (!template) {
    throw new Error("The semantic starter template is unavailable.");
  }
  const requestedAssets = semanticFamilyDescriptions(intent).map(
    ({ description }) => description.description,
  );
  const primaryCategory =
    intent.family === "customization_room"
      ? "customization-style"
      : intent.family === "maze_dot_collector" ||
          intent.family === "dodge_collect" ||
          intent.family === "catch_avoid" ||
          intent.family === "soft_shooter"
        ? "arcade-action"
        : "story-adventure-rpg";

  const plan: StarterPromptPlan = {
    promptId: `semantic-ai-${intent.family.replace("_", "-")}`,
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory,
      secondaryFacets:
        intent.family === "key_door_puzzle" ? ["puzzle-logic"] : [],
      theme: intent.theme.description,
      playerRole: intent.player.description,
      environment: intent.environment.description,
      mechanics: [...template.capabilityIds],
      objective: intent.childFacingSummary,
      requestedAssets,
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [...template.constraints],
      contradictions: [],
    },
    templateId: template.id,
    capabilityIds: [...template.capabilityIds],
    childFacingSummary: intent.childFacingSummary,
    deferredRequests: [],
    blockedReasons: [],
  };
  const validation = validateStarterPromptPlan(plan);
  if (!validation.ok) {
    throw new Error("Semantic starter preview produced an invalid plan.");
  }

  return {
    plan: validation.plan,
    proposal: {
      recommendedGameName: intent.suggestedGameName,
      customizations: {
        entityLabels: semanticEntityLabels(intent),
      },
    },
  };
}

function semanticTemplateId(intent: SupportedSemanticStarterIntent): string {
  switch (intent.family) {
    case "dodge_collect":
      return "pixi-dodge-collect-arcade";
    case "catch_avoid":
      return "pixi-catch-avoid-arcade";
    case "soft_shooter":
      return "pixi-soft-shooter-arcade";
    case "top_down_adventure":
      return "pixi-top-down-adventure";
    case "maze_dot_collector":
      return "pixi-maze-dot-collector";
    case "key_door_puzzle":
      return "pixi-key-door-story-puzzle";
    case "customization_room":
      return "pixi-customization-room";
  }
}

function semanticFamilyDescriptions(intent: SupportedSemanticStarterIntent) {
  const shared = [
    { slot: "environment", description: intent.environment },
    { slot: "player", description: intent.player },
  ];
  switch (intent.family) {
    case "dodge_collect":
      return [
        ...shared,
        { slot: "collectible", description: intent.collectible },
        ...intent.hazards.map((description, index) => ({
          slot: `hazards.${index}`,
          description,
        })),
      ];
    case "catch_avoid":
      return [
        ...shared,
        { slot: "catchObject", description: intent.catchObject },
        ...intent.hazards.map((description, index) => ({
          slot: `hazards.${index}`,
          description,
        })),
      ];
    case "soft_shooter":
      return [
        ...shared,
        { slot: "projectile", description: intent.projectile },
        { slot: "target", description: intent.target },
      ];
    case "top_down_adventure":
      return [
        ...shared,
        { slot: "guide", description: intent.guide },
        { slot: "questItem", description: intent.questItem },
        { slot: "goal", description: intent.goal },
      ];
    case "maze_dot_collector":
      return [
        ...shared,
        { slot: "pickup", description: intent.pickup },
        { slot: "patrol", description: intent.patrol },
      ];
    case "key_door_puzzle":
      return [
        ...shared,
        { slot: "key", description: intent.key },
        { slot: "gate", description: intent.gate },
      ];
    case "customization_room":
      return [
        ...shared,
        { slot: "decoration", description: intent.decoration },
      ];
  }
}

function semanticEntityLabels(
  intent: SupportedSemanticStarterIntent,
): NonNullable<StarterPlannerProposal["customizations"]["entityLabels"]> {
  const shared = {
    player: semanticEntityLabel(intent.player.description),
    scene: semanticEntityLabel(intent.environment.description),
  };
  switch (intent.family) {
    case "dodge_collect":
      return {
        ...shared,
        collectible: semanticEntityLabel(intent.collectible.description),
        ...(intent.hazards.length === 1
          ? { hazard: semanticEntityLabel(intent.hazards[0]!.description) }
          : {}),
      };
    case "catch_avoid":
      return {
        ...shared,
        catchObject: semanticEntityLabel(intent.catchObject.description),
        ...(intent.hazards.length === 1
          ? { hazard: semanticEntityLabel(intent.hazards[0]!.description) }
          : {}),
      };
    case "soft_shooter":
      return {
        ...shared,
        avoidObject: semanticEntityLabel(intent.target.description),
        projectile: semanticEntityLabel(intent.projectile.description),
      };
    case "top_down_adventure":
      return {
        ...shared,
        helper: semanticEntityLabel(intent.guide.description),
        questItem: semanticEntityLabel(intent.questItem.description),
        goal: semanticEntityLabel(intent.goal.description),
      };
    case "maze_dot_collector":
      return {
        ...shared,
        collectible: semanticEntityLabel(intent.pickup.description),
        hazard: semanticEntityLabel(intent.patrol.description),
      };
    case "key_door_puzzle":
      return {
        ...shared,
        questItem: semanticEntityLabel(intent.key.description),
        goal: semanticEntityLabel(intent.gate.description),
      };
    case "customization_room":
      return {
        ...shared,
        avatar: semanticEntityLabel(intent.player.description),
        decoration: semanticEntityLabel(intent.decoration.description),
      };
  }
}

function semanticEntityLabel(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

function semanticBlockedClassification(
  childFacingSummary: string,
): StarterPromptClassification {
  return {
    supportLevel: "blocked_for_safety",
    primaryCategory: "arcade-action",
    safetyDisposition: "blocked_for_safety",
    templateId: "no-template",
    capabilityIds: [],
    childFacingSummary,
    deferredRequests: [],
    blockedReasons: [childFacingSummary],
  };
}

function semanticDiagnosticForPlannerLog(
  diagnostic: SemanticStarterInterpreterDiagnostic,
): StarterPlannerInvalidOutputDiagnostic {
  return {
    stage: "interpretation_contract",
    codes: diagnostic.codes,
    paths: diagnostic.paths,
  };
}

function evaluateSemanticStarterIntentSafety(
  intent: SupportedSemanticStarterIntent,
):
  | { safe: true; diagnostic: null }
  | { safe: false; diagnostic: StarterPlannerSafetyDiagnostic } {
  const descriptions = [
    { slot: "theme", description: intent.theme },
    ...semanticFamilyDescriptions(intent),
  ];
  const fields = [
    {
      path: "semanticIntent.suggestedGameName",
      value: intent.suggestedGameName,
    },
    {
      path: "semanticIntent.childFacingSummary",
      value: intent.childFacingSummary,
    },
    ...descriptions.flatMap(({ slot, description }) => [
      {
        path: `semanticIntent.${slot}.description`,
        value: description.description,
      },
      ...description.synonyms.map((value, index) => ({
        path: `semanticIntent.${slot}.synonyms.${index}`,
        value,
      })),
      ...description.visualQualifiers.map((value, index) => ({
        path: `semanticIntent.${slot}.visualQualifiers.${index}`,
        value,
      })),
    ]),
  ];
  const codes = new Set<StarterPlannerSafetyDiagnosticCode>();
  const paths = new Set<string>();
  for (const field of fields) {
    if (!filterChattyPrompt(field.value).allowed) {
      codes.add("prompt_filter");
      paths.add(field.path);
    }
    if (
      !isStarterPlannerOutputPolicySafeText(field.value, {
        templateId: semanticTemplateId(intent),
      })
    ) {
      codes.add("output_policy");
      paths.add(field.path);
    }
  }

  const aggregateText = fields.map(({ value }) => value).join(" ");
  if (!filterChattyPrompt(aggregateText).allowed) {
    codes.add("aggregate_prompt_filter");
    paths.add("semanticIntent.$aggregate");
  }
  if (!isStarterPlannerOutputAggregatePolicySafeText(aggregateText)) {
    codes.add("aggregate_policy");
    paths.add("semanticIntent.$aggregate");
  }

  return paths.size === 0
    ? { safe: true, diagnostic: null }
    : {
        safe: false,
        diagnostic: { codes: [...codes], paths: [...paths] },
      };
}

function recommendedGameNameForStarterPlan(plan: StarterPromptPlan): string {
  const candidate =
    plan.intentFrame.theme || plan.intentFrame.objective || plan.templateId;
  return normalizeStarterGameName(
    toTitleLabel(candidate),
    V1_PROJECT_NAME_PREFIX,
  );
}

async function safeStarterCapabilityClassifierCall(
  input: {
    prompt: string;
    ageBand: StarterPromptAgeBand;
    availableTemplateIds: string[];
  },
  isRetryAuthorized: () => Promise<boolean>,
): Promise<StarterCapabilityClassifierAttemptResult> {
  let repairGuidance: StarterClassifierInvalidOutputDiagnostic | undefined;

  for (let attemptCount = 1; attemptCount <= 2; attemptCount += 1) {
    try {
      const result = await starterAnthropicCapabilityClassifierClient(
        repairGuidance ? { ...input, repairGuidance } : input,
      );
      if (result.kind === "classification") {
        const hasSupportedTemplate =
          result.classification.supportLevel === "supported_now" &&
          result.classification.recommendedTemplateId !== null;
        return {
          routingStatus: hasSupportedTemplate
            ? "attempted_plan_ready"
            : "attempted_declined",
          result,
          attemptCount,
        };
      }

      if (
        attemptCount === 1 &&
        result.reason === "invalid_classifier_output" &&
        result.diagnostic
      ) {
        if (!(await isRetryAuthorized())) {
          return {
            routingStatus: "attempted_invalid_output",
            result,
            attemptCount,
          };
        }
        repairGuidance = result.diagnostic;
        continue;
      }

      return {
        routingStatus:
          result.reason === "invalid_classifier_output"
            ? "attempted_invalid_output"
            : "attempted_declined",
        result,
        attemptCount,
      };
    } catch {
      return {
        routingStatus: "attempted_unavailable",
        result: null,
        attemptCount,
      };
    }
  }

  throw new Error("Starter classifier retry loop exhausted unexpectedly.");
}

async function safeStarterPlannerCall(
  input: StarterPlannerClientInput,
  isRetryAuthorized: () => Promise<boolean>,
): Promise<StarterPlannerAttemptResult> {
  let repairGuidance: StarterPlannerInvalidOutputDiagnostic | undefined;

  for (let attemptCount = 1; attemptCount <= 2; attemptCount += 1) {
    try {
      const result = await starterAnthropicPlannerClient(
        repairGuidance ? { ...input, repairGuidance } : input,
      );
      if (result.kind === "plan") {
        return { routingStatus: "attempted_plan_ready", result, attemptCount };
      }

      if (
        attemptCount === 1 &&
        result.diagnostic &&
        isRecoverableStarterPlannerResult(result)
      ) {
        if (!(await isRetryAuthorized())) {
          return {
            routingStatus: "attempted_invalid_output",
            result,
            attemptCount,
          };
        }
        repairGuidance = result.diagnostic;
        continue;
      }

      return {
        routingStatus:
          result.reason === "invalid_planner_output"
            ? "attempted_invalid_output"
            : "attempted_declined",
        result,
        attemptCount,
      };
    } catch {
      return {
        routingStatus: "attempted_unavailable",
        result: null,
        attemptCount,
      };
    }
  }

  throw new Error("Starter planner retry loop exhausted unexpectedly.");
}

function isRecoverableStarterPlannerResult(
  result: Extract<StarterPlannerResult, { kind: "decline" }>,
): boolean {
  return (
    result.reason === "invalid_planner_output" &&
    result.diagnostic !== undefined &&
    RECOVERABLE_STARTER_PLANNER_STAGES.has(result.diagnostic.stage)
  );
}

type StarterPlannerAttemptResult =
  | {
      routingStatus: "attempted_plan_ready";
      result: Extract<StarterPlannerResult, { kind: "plan" }>;
      attemptCount: number;
    }
  | {
      routingStatus: "attempted_declined" | "attempted_invalid_output";
      result: Extract<StarterPlannerResult, { kind: "decline" }>;
      attemptCount: number;
    }
  | {
      routingStatus: "attempted_unavailable";
      result: null;
      attemptCount: number;
    };

type StarterCapabilityClassifierAttemptResult =
  | {
      routingStatus: "attempted_plan_ready";
      result: Extract<
        StarterCapabilityClassifierResult,
        { kind: "classification" }
      >;
      attemptCount: number;
    }
  | {
      routingStatus: "attempted_declined";
      result: StarterCapabilityClassifierResult;
      attemptCount: number;
    }
  | {
      routingStatus: "attempted_invalid_output";
      result: Extract<StarterCapabilityClassifierResult, { kind: "decline" }>;
      attemptCount: number;
    }
  | {
      routingStatus: "attempted_unavailable";
      result: null;
      attemptCount: number;
    };

function starterClassificationFromPlan(
  plan: StarterPromptPlan,
): StarterPromptClassification {
  return {
    supportLevel: plan.supportLevel,
    primaryCategory: plan.intentFrame.primaryCategory,
    safetyDisposition: plan.safetyDisposition,
    templateId: plan.templateId,
    capabilityIds: [...plan.capabilityIds],
    childFacingSummary: plan.childFacingSummary,
    deferredRequests: [...plan.deferredRequests],
    blockedReasons: [...plan.blockedReasons],
  };
}

function starterClassificationFromCapabilityClassification(
  classification: Extract<
    StarterCapabilityClassifierResult,
    { kind: "classification" }
  >["classification"],
): StarterPromptClassification | null {
  if (
    classification.supportLevel !== "supported_now" ||
    classification.recommendedTemplateId === null
  ) {
    return null;
  }

  const template = STARTER_TEMPLATE_CATALOG.find(
    (candidate) =>
      candidate.availability === "available" &&
      candidate.id === classification.recommendedTemplateId,
  );
  if (!template) {
    return null;
  }

  const childFacingSummary = retrySummaryForTemplate(template.id);

  return {
    supportLevel: "supported_with_constraints",
    primaryCategory: starterPrimaryCategoryForCapabilityFamily(
      classification.starterFamily,
    ),
    safetyDisposition: "allowed",
    templateId: template.id,
    capabilityIds: [...template.capabilityIds],
    childFacingSummary,
    deferredRequests: [childFacingSummary],
    blockedReasons: [],
  };
}

function retrySummaryForTemplate(templateId: string): string {
  if (templateId === "pixi-catch-avoid-arcade") {
    return "I understood this as a small catch/avoid arcade game, but I could not prepare the starter plan. Please try again.";
  }

  return "I understood this as a supported starter, but I could not prepare the starter plan. Please try again.";
}

function availableStarterTemplateIds(): string[] {
  return STARTER_TEMPLATE_CATALOG.filter(
    (template) => template.availability === "available",
  ).map((template) => template.id);
}

function logStarterAiRoutingStatus(
  aiRoutingStatus: StarterAiRoutingStatus | undefined,
): void {
  if (!aiRoutingStatus) {
    return;
  }

  console.info("Starter AI routing status", { aiRoutingStatus });
}

type StarterRoutingIneligibilityReason =
  | "explicit_product_scope"
  | "protected_ip"
  | "safety_blocked"
  | "$unknown";

function starterRoutingIneligibilityReason(
  prompt: string,
  classification: StarterPromptClassification,
): StarterRoutingIneligibilityReason {
  if (classification.safetyDisposition === "blocked_for_safety") {
    return "safety_blocked";
  }

  const normalizedPrompt = prompt.trim().toLowerCase();
  if (STARTER_ROUTING_PROTECTED_IP_TERMS.test(normalizedPrompt)) {
    return "protected_ip";
  }
  if (STARTER_ROUTING_EXPLICIT_PRODUCT_SCOPE_TERMS.test(normalizedPrompt)) {
    return "explicit_product_scope";
  }
  return "$unknown";
}

async function logStarterRoutingDecision(
  admin: SupabaseClient,
  {
    activeChildId,
    reason,
  }: {
    activeChildId: string;
    reason: StarterRoutingIneligibilityReason;
  },
): Promise<void> {
  try {
    const activeScopes = await activeScopesForChild(admin, activeChildId);
    if (!activeScopes.has("ai_logging")) {
      return;
    }

    await logEvent(admin, {
      childProfileId: activeChildId,
      eventType: "starter_routing_decision",
      payload: {
        routing_status: "not_attempted_ineligible",
        reason,
      },
    });
  } catch {
    console.info("Starter routing decision logging unavailable", { reason });
  }
}

function plannerLogStatusFromRoutingStatus(
  routingStatus: StarterAiRoutingStatus,
): StarterPlannerInteractionStatus {
  if (routingStatus === "attempted_invalid_output") return "invalid_output";
  if (routingStatus === "attempted_unavailable") return "unavailable";
  return "declined";
}

type StarterPlannerInteractionStatus =
  | "plan_returned"
  | "declined"
  | "unavailable"
  | "invalid_output"
  | "unsafe_output";

type StarterPlannerSafetyDiagnosticCode =
  | "prompt_filter"
  | "output_policy"
  | "aggregate_prompt_filter"
  | "aggregate_policy";

type StarterPlannerSafetyDiagnostic = {
  codes: StarterPlannerSafetyDiagnosticCode[];
  paths: string[];
};

async function logStarterPlannerInteraction(
  admin: SupabaseClient,
  {
    activeChildId,
    prompt,
    status,
    routingStatus,
    reason,
    responseDisposition,
    responseText,
    recommendedGameName,
    plan,
    proposal,
    diagnostic,
    attemptCount,
    classifierAttemptCount,
    plannerAttemptCount,
    safetyDiagnostic,
  }: {
    activeChildId: string;
    prompt: string;
    status: StarterPlannerInteractionStatus;
    routingStatus: StarterAiRoutingStatus;
    reason?: string;
    responseDisposition: "accepted" | "unsupported";
    responseText?: string;
    recommendedGameName?: string;
    plan?: StarterPromptPlan;
    proposal?: StarterPlannerProposal;
    diagnostic?: StarterPlannerInvalidOutputDiagnostic;
    attemptCount?: number;
    classifierAttemptCount?: number;
    plannerAttemptCount?: number;
    safetyDiagnostic?: StarterPlannerSafetyDiagnostic;
  },
): Promise<void> {
  const activeScopes = await activeScopesForChild(admin, activeChildId);
  if (!activeScopes.has("ai_logging")) {
    return;
  }

  const starterPlannerPayload: Record<string, unknown> = {
    status,
    routing_status: routingStatus,
  };
  if (reason) {
    starterPlannerPayload.reason = reason;
  }
  if (plan) {
    starterPlannerPayload.template_id = plan.templateId;
  }
  if (recommendedGameName) {
    starterPlannerPayload.recommended_game_name_length =
      recommendedGameName.length;
  }
  if (proposal?.customizations.paletteThemeId) {
    starterPlannerPayload.has_palette_theme = true;
  }
  if (proposal?.customizations.entityLabels) {
    starterPlannerPayload.entity_label_slots = Object.keys(
      proposal.customizations.entityLabels,
    );
  }
  if (diagnostic) {
    starterPlannerPayload.validation_stage = diagnostic.stage;
    starterPlannerPayload.validation_codes = diagnostic.codes;
    starterPlannerPayload.validation_paths = diagnostic.paths;
  }
  if (attemptCount !== undefined) {
    starterPlannerPayload.attempt_count = attemptCount;
  }
  if (classifierAttemptCount !== undefined) {
    starterPlannerPayload.classifier_attempt_count = classifierAttemptCount;
  }
  if (plannerAttemptCount !== undefined) {
    starterPlannerPayload.planner_attempt_count = plannerAttemptCount;
  }
  if (safetyDiagnostic) {
    starterPlannerPayload.safety_validation_codes = safetyDiagnostic.codes;
    starterPlannerPayload.safety_validation_paths = safetyDiagnostic.paths;
  }

  const payload: Record<string, unknown> = {
    prompt_text: prompt,
    prompt_origin: "free_form",
    model: STARTER_PLANNER_MODEL,
    response_disposition: responseDisposition,
    starter_planner: starterPlannerPayload,
  };
  if (responseText) {
    payload.response_text = responseText;
  }
  if (plan && proposal) {
    payload.edit_delta = {
      starter_plan: {
        origin: "ai",
        template_id: plan.templateId,
        capability_ids: plan.capabilityIds,
        customization_summary: {
          has_palette_theme: Boolean(proposal.customizations.paletteThemeId),
          entity_label_slots: Object.keys(
            proposal.customizations.entityLabels ?? {},
          ),
        },
      },
    };
  }

  await logEvent(admin, {
    childProfileId: activeChildId,
    eventType: "ai_interaction",
    payload,
  });
}

function isSafeAiStarterPlannerOutput({
  childFacingSummary,
  plan,
  proposal,
  recommendedGameName,
  sourcePromptPolicy = "legacy",
}: {
  childFacingSummary: string;
  plan: StarterPromptPlan;
  proposal: StarterPlannerProposal;
  recommendedGameName: string;
  sourcePromptPolicy?: "legacy" | "semantic";
}): boolean {
  return evaluateAiStarterPlannerOutputSafety({
    childFacingSummary,
    plan,
    proposal,
    recommendedGameName,
    sourcePromptPolicy,
  }).safe;
}

function evaluateAiStarterPlannerOutputSafety({
  childFacingSummary,
  modelChildFacingSummary,
  modelInterpretation,
  plan,
  proposal,
  recommendedGameName,
  sourcePromptPolicy = "legacy",
}: {
  childFacingSummary: string;
  modelChildFacingSummary?: string;
  modelInterpretation?: {
    theme: string;
    playerRole: string;
    objective: string;
    requestedAssets: string[];
  };
  plan: StarterPromptPlan;
  proposal: StarterPlannerProposal;
  recommendedGameName: string;
  sourcePromptPolicy?: "legacy" | "semantic";
}):
  | { safe: true; diagnostic: null }
  | { safe: false; diagnostic: StarterPlannerSafetyDiagnostic } {
  const indexedFields = (path: string, values: string[]) =>
    values.map((value, index) => ({ path: `${path}.${index}`, value }));
  const labelFields = Object.entries(
    proposal.customizations.entityLabels ?? {},
  ).map(([slot, value]) => ({
    path: `proposal.customizations.entityLabels.${slot}`,
    value,
  }));
  const gameplayTextFields = [
    {
      path: "childFacingSummary",
      value: modelChildFacingSummary ?? childFacingSummary,
    },
    { path: "plan.childFacingSummary", value: plan.childFacingSummary },
    {
      path: "plan.intentFrame.theme",
      value: modelInterpretation?.theme ?? plan.intentFrame.theme,
    },
    {
      path: "plan.intentFrame.playerRole",
      value: modelInterpretation?.playerRole ?? plan.intentFrame.playerRole,
    },
    {
      path: "plan.intentFrame.environment",
      value: plan.intentFrame.environment,
    },
    {
      path: "plan.intentFrame.objective",
      value: modelInterpretation?.objective ?? plan.intentFrame.objective,
    },
    { path: "recommendedGameName", value: recommendedGameName },
    ...indexedFields("plan.intentFrame.mechanics", plan.intentFrame.mechanics),
    ...indexedFields(
      "plan.intentFrame.requestedAssets",
      modelInterpretation?.requestedAssets ?? plan.intentFrame.requestedAssets,
    ),
    ...indexedFields(
      "plan.intentFrame.socialOrPersistenceRequests",
      plan.intentFrame.socialOrPersistenceRequests,
    ),
    ...indexedFields(
      "plan.intentFrame.safetyNotes",
      plan.intentFrame.safetyNotes,
    ),
    ...indexedFields(
      "plan.intentFrame.contradictions",
      plan.intentFrame.contradictions,
    ),
    ...indexedFields("plan.deferredRequests", plan.deferredRequests),
    ...indexedFields("plan.blockedReasons", plan.blockedReasons),
    ...labelFields,
  ];
  const constraintTextFields = indexedFields(
    "plan.intentFrame.constraints",
    plan.intentFrame.constraints,
  );
  const constraintsAreServerOwnedSoftShooterPolicy =
    sourcePromptPolicy === "semantic" &&
    plan.templateId === "pixi-soft-shooter-arcade";
  const codes = new Set<StarterPlannerSafetyDiagnosticCode>();
  const paths = new Set<string>();
  const addIssue = (code: StarterPlannerSafetyDiagnosticCode, path: string) => {
    codes.add(code);
    paths.add(path);
  };

  if (!filterChattyPrompt(plan.sourcePrompt).allowed) {
    addIssue("prompt_filter", "plan.sourcePrompt");
  }
  if (
    !(sourcePromptPolicy === "semantic"
      ? isSemanticStarterInterpreterInputEligible(plan.sourcePrompt)
      : isStarterPlannerInputPolicySafeText(plan.sourcePrompt))
  ) {
    addIssue("output_policy", "plan.sourcePrompt");
  }

  for (const field of gameplayTextFields) {
    if (!filterChattyPrompt(field.value).allowed) {
      addIssue("prompt_filter", field.path);
    }
    if (
      !isStarterPlannerOutputPolicySafeText(field.value, {
        templateId: plan.templateId,
      })
    ) {
      addIssue("output_policy", field.path);
    }
  }

  for (const field of constraintTextFields) {
    if (
      !constraintsAreServerOwnedSoftShooterPolicy &&
      !filterChattyPrompt(field.value).allowed
    ) {
      addIssue("prompt_filter", field.path);
    }
    if (
      !isStarterPlannerOutputPolicySafeText(field.value, {
        templateId: plan.templateId,
        fieldIntent: "constraint",
      })
    ) {
      addIssue("output_policy", field.path);
    }
  }

  const aggregateText = [
    ...gameplayTextFields,
    ...(constraintsAreServerOwnedSoftShooterPolicy ? [] : constraintTextFields),
  ]
    .map((field) => field.value)
    .join(" ");
  if (!filterChattyPrompt(aggregateText).allowed) {
    addIssue("aggregate_prompt_filter", "$aggregate");
  }
  if (!isStarterPlannerOutputAggregatePolicySafeText(aggregateText)) {
    addIssue("aggregate_policy", "$aggregate");
  }

  if (paths.size === 0) {
    return { safe: true, diagnostic: null };
  }

  return {
    safe: false,
    diagnostic: { codes: [...codes], paths: [...paths] },
  };
}

function normalizeStarterGameName(value: string, fallback = ""): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  return (normalized || fallback).slice(0, 60);
}

function toTitleLabel(value: string): string {
  return value
    .trim()
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[.]+$/g, "")
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value: string): string {
  return Buffer.from(value, "base64url").toString("utf8");
}

// Why: domain-separate starter confirmation tokens from safety encryption and
// image-preview tokens while reusing the same local secret-management path.
function starterPlanTokenKey(): Buffer {
  const secret = process.env.FMS_SAFETY_ENCRYPTION_KEY;
  if (!secret) {
    throw new Error("FMS_SAFETY_ENCRYPTION_KEY is required.");
  }

  return Buffer.from(
    hkdfSync(
      "sha256",
      secret,
      Buffer.alloc(0),
      "fms-starter-plan-token-v1",
      32,
    ),
  );
}

function signStarterPlanToken(payload: StarterPlanTokenPayload): string {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = createHmac("sha256", starterPlanTokenKey())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

function verifyStarterPlanToken({
  activeChildId,
  authUserId,
  token,
}: {
  activeChildId: string;
  authUserId: string;
  token: string;
}): StarterPlanTokenPayload | null {
  try {
    const [encodedPayload, signature] = token.split(".");
    if (!encodedPayload || !signature) {
      return null;
    }

    const expectedSignature = createHmac("sha256", starterPlanTokenKey())
      .update(encodedPayload)
      .digest("base64url");
    const provided = Buffer.from(signature, "base64url");
    const expected = Buffer.from(expectedSignature, "base64url");
    if (
      provided.length !== expected.length ||
      !timingSafeEqual(provided, expected)
    ) {
      return null;
    }

    const payload = JSON.parse(
      base64UrlDecode(encodedPayload),
    ) as Partial<StarterPlanTokenPayload>;
    if (
      payload.version !== STARTER_PLAN_TOKEN_VERSION ||
      payload.authUserId !== authUserId ||
      payload.activeChildId !== activeChildId ||
      (payload.origin !== "deterministic" && payload.origin !== "ai") ||
      typeof payload.starterPrompt !== "string" ||
      typeof payload.recommendedGameName !== "string" ||
      typeof payload.expiresAt !== "number" ||
      payload.expiresAt <= Date.now()
    ) {
      return null;
    }

    const validation = validateStarterPromptPlan(
      payload.plan as StarterPromptPlan,
    );
    if (
      !validation.ok ||
      validation.plan.sourcePrompt !== payload.starterPrompt
    ) {
      return null;
    }
    const proposalValidation =
      payload.proposal === undefined
        ? null
        : validateStarterPlannerProposal(payload.proposal);
    const semanticValidation =
      payload.semanticIntent === undefined
        ? null
        : validateSemanticStarterIntent(payload.semanticIntent, {
            allowServerHazardKeys: true,
          });
    const validatedSemanticIntent =
      semanticValidation?.ok &&
      semanticValidation.intent.supportDisposition === "supported"
        ? semanticValidation.intent
        : null;
    if (
      (payload.origin === "ai" &&
        (proposalValidation === null || !proposalValidation.ok)) ||
      (payload.origin === "deterministic" &&
        (proposalValidation !== null || semanticValidation !== null)) ||
      (semanticValidation !== null && validatedSemanticIntent === null) ||
      (validatedSemanticIntent !== null &&
        !semanticIntentMatchesPlan(validatedSemanticIntent, validation.plan))
    ) {
      return null;
    }
    if (
      proposalValidation?.ok &&
      !isSafeAiStarterPlannerOutput({
        childFacingSummary: validation.plan.childFacingSummary,
        plan: validation.plan,
        proposal: proposalValidation.proposal,
        recommendedGameName: payload.recommendedGameName,
        sourcePromptPolicy:
          validatedSemanticIntent === null ? "legacy" : "semantic",
      })
    ) {
      return null;
    }
    if (
      validatedSemanticIntent !== null &&
      !evaluateSemanticStarterIntentSafety(validatedSemanticIntent).safe
    ) {
      return null;
    }

    return {
      version: STARTER_PLAN_TOKEN_VERSION,
      authUserId,
      activeChildId,
      origin: payload.origin,
      starterPrompt: payload.starterPrompt,
      recommendedGameName: payload.recommendedGameName,
      plan: validation.plan,
      ...(proposalValidation?.ok
        ? { proposal: proposalValidation.proposal }
        : {}),
      ...(validatedSemanticIntent !== null
        ? { semanticIntent: validatedSemanticIntent }
        : {}),
      expiresAt: payload.expiresAt,
    };
  } catch {
    return null;
  }
}

function semanticIntentMatchesPlan(
  intent: SupportedSemanticStarterIntent,
  plan: StarterPromptPlan,
): boolean {
  return (
    (intent.family === "dodge_collect" &&
      plan.templateId === "pixi-dodge-collect-arcade") ||
    (intent.family === "catch_avoid" &&
      plan.templateId === "pixi-catch-avoid-arcade") ||
    (intent.family === "soft_shooter" &&
      plan.templateId === "pixi-soft-shooter-arcade") ||
    (intent.family === "top_down_adventure" &&
      plan.templateId === "pixi-top-down-adventure") ||
    (intent.family === "maze_dot_collector" &&
      plan.templateId === "pixi-maze-dot-collector") ||
    (intent.family === "key_door_puzzle" &&
      plan.templateId === "pixi-key-door-story-puzzle") ||
    (intent.family === "customization_room" &&
      plan.templateId === "pixi-customization-room")
  );
}

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

async function logStarterPromptSafetyEvent(
  admin: SupabaseClient,
  {
    pseudonymId,
    ageBracket,
    activeChildId,
    prompt,
    classification,
  }: {
    pseudonymId: string;
    ageBracket: StarterChildProfile["age_bracket"];
    activeChildId: string;
    prompt: string;
    classification: StarterPromptClassification;
  },
): Promise<void> {
  const { data: consentRows, error: consentError } = await admin
    .from("consent_records")
    .select("scopes, revoked_at, created_at")
    .eq("child_profile_id", activeChildId)
    .order("created_at", { ascending: true });
  if (consentError) {
    throw new Error(`Failed to load consent scopes: ${consentError.message}`);
  }

  const latestGrantedByScope = new Map<string, boolean>();
  for (const row of consentRows ?? []) {
    for (const scope of row.scopes ?? []) {
      latestGrantedByScope.set(scope, row.revoked_at === null);
    }
  }
  const activeScopes = Array.from(latestGrantedByScope)
    .filter(([, granted]) => granted)
    .map(([scope]) => scope);
  const triggerContentHash = hashSafetyContent(prompt);
  const { error } = await admin.rpc("log_safety_event", {
    p_event_type: "safety_event",
    p_occurred_at: new Date().toISOString(),
    p_pseudonym_id: pseudonymId,
    p_user_age_bracket: ageBracket,
    p_session_id: null,
    p_consent_scope: activeScopes,
    p_payload: toJson({
      starter_prompt: {
        support_level: classification.supportLevel,
        safety_disposition: classification.safetyDisposition,
      },
    }),
    p_detail_id: randomUUID(),
    p_guardrail_type: "input_filter",
    p_layer: "starter_prompt",
    p_severity: "block",
    p_trigger_content_encrypted: encryptSafetyContent(prompt),
    p_trigger_content_hash: triggerContentHash,
    p_system_response: classification.childFacingSummary,
    p_child_next_action: "unknown",
    p_false_positive_flag: false,
  });

  if (error) {
    throw new Error(`Failed to save starter safety event: ${error.message}`);
  }
}
