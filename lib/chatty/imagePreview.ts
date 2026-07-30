import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { applyGeneratedArcadeAsset } from "@/lib/chatty/arcadeImageAssets";
import {
  isArcadeGeneratedAssetRole,
  isImagePreviewAssetKind,
  type ImagePreviewAssetKind,
} from "@/lib/chatty/imageAssetKinds";
import { activeScopesForChild } from "@/lib/consent/activeScopes";
import { normalizeGameDocument } from "@/lib/game-engine/document";
import {
  GAME_DOCUMENT_CHANGED_ERROR,
  loadGameDocumentForUser,
  saveGameDocumentForUser,
} from "@/lib/game-engine/saveDocument";
import type {
  GameAssetSource,
  GameDocument,
  GameScene,
  Vector2,
} from "@/lib/game-engine/types";
import {
  generateImagePreview,
  OpenAiImageGenerationError,
} from "@/lib/imageGeneration/generateImagePreview";
import {
  promoteGeneratedImagePreview,
  removeGeneratedGameAsset,
  removeGeneratedImagePreview,
  storeGeneratedImagePreview,
} from "@/lib/imageGeneration/storeGeneratedImage";
import { logEvent } from "@/lib/logEvent";
import { resolvePlatformerConfig } from "@/lib/platformer/config";
import { savePlatformerConfigForUser } from "@/lib/platformer/saveConfig";
import type { PlatformerConfig } from "@/lib/platformer/types";
import { resolveActivePseudonym } from "@/lib/projects/resolveActivePseudonym";
import { validateActiveSessionForPseudonym } from "@/lib/sessions/validateActiveSession";

import { filterChattyPrompt } from "./promptFilter";
import { writePromptSafetyEvent, writeSafetyEvent } from "./safetyEvent";

export type GenerateChattyImagePreviewResult =
  | {
      ok: true;
      imageUrl: string;
      previewToken: string;
      revisedPrompt?: string;
      reply: string;
    }
  | { ok: false; error: string; debugError?: string };

export type AcceptChattyImagePreviewResult =
  | { ok: true; config: PlatformerConfig; reply: string }
  | { ok: false; error: string };

export type AcceptPixiChattyImagePreviewResult =
  | {
      ok: true;
      document: GameDocument;
      reply: string;
      savedVersion: { versionId: string; version: number };
    }
  | { ok: false; error: string };

export type RejectChattyImagePreviewResult =
  | { ok: true }
  | { ok: false; error: string };

function devDebugError(error: unknown) {
  if (process.env.NODE_ENV === "production") {
    return undefined;
  }

  return error instanceof Error ? error.message : String(error);
}

function imageGenerationUserMessage(error: unknown) {
  if (error instanceof OpenAiImageGenerationError && error.userMessage) {
    return error.userMessage;
  }

  return "I couldn't draw that image right now. Try again in a minute.";
}

const PREVIEW_TOKEN_VERSION = 3;
const PREVIEW_TOKEN_TTL_MS = 10 * 60 * 1000;
const IMAGE_GENERATION_RATE_LIMIT = 5;
const IMAGE_GENERATION_RATE_LIMIT_WINDOW = "15 minutes";
const IMAGE_GENERATION_RATE_LIMIT_ERROR =
  "You've made a few images quickly. Try another image in a few minutes.";
const AI_LOGGING_CONSENT_ERROR =
  "Chatty is disabled until AI logging consent is granted.";
const GENERATED_PIXI_PROP_SIZE = 64;
const GENERATED_PIXI_PROP_FALLBACK_POSITION = { x: 352, y: 896 } as const;
const GENERATED_PIXI_PROP_SOURCE = {
  type: "project-generated",
  storageBucket: "game-assets",
  role: "prop",
  styleContract: "pixi-top-down-adventure-v1",
} as const satisfies GameAssetSource;

type PreviewTokenPayload = {
  version: typeof PREVIEW_TOKEN_VERSION;
  projectId: string;
  activeChildId: string;
  sessionId: string | null;
  storagePath: string;
  contentType: string;
  prompt: string;
  assetKind?: ImagePreviewAssetKind;
  expectedVersionId?: string | null;
  expiresAt: number;
};

function base64UrlEncode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

async function rejectAcceptedPreviewWithoutAiLoggingConsent({
  admin,
  activeChildId,
  storagePath,
}: {
  admin: SupabaseClient;
  activeChildId: string;
  storagePath: string;
}): Promise<{ ok: false; error: string } | null> {
  const activeScopes = await activeScopesForChild(admin, activeChildId);
  if (activeScopes.has("ai_logging")) {
    return null;
  }

  const cleanup = await removeGeneratedImagePreview({ admin, storagePath });
  if (!cleanup.ok) {
    console.error(
      `Revoked-consent preview cleanup failed for ${storagePath}: ${cleanup.error}`,
    );
  }
  return { ok: false, error: AI_LOGGING_CONSENT_ERROR };
}

// Why: domain-separate the preview-token HMAC key from the safety_events AES key
// so a compromise or rotation of one purpose cannot collide with the other.
function previewTokenKey() {
  const secret = process.env.FMS_SAFETY_ENCRYPTION_KEY;
  if (!secret) {
    throw new Error("FMS_SAFETY_ENCRYPTION_KEY is required.");
  }
  return Buffer.from(
    hkdfSync("sha256", secret, Buffer.alloc(0), "fms-preview-token-v1", 32),
  );
}

function signPreviewToken(payload: PreviewTokenPayload) {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = createHmac("sha256", previewTokenKey())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

function verifyPreviewToken({
  token,
  projectId,
  activeChildId,
}: {
  token: string;
  projectId: string;
  activeChildId: string;
}): PreviewTokenPayload | null {
  try {
    const [encodedPayload, signature] = token.split(".");
    if (!encodedPayload || !signature) {
      return null;
    }

    const expectedSignature = createHmac("sha256", previewTokenKey())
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
    ) as Partial<PreviewTokenPayload>;
    const isValid =
      payload.version === PREVIEW_TOKEN_VERSION &&
      payload.projectId === projectId &&
      payload.activeChildId === activeChildId &&
      (payload.sessionId === null || typeof payload.sessionId === "string") &&
      typeof payload.storagePath === "string" &&
      typeof payload.contentType === "string" &&
      typeof payload.prompt === "string" &&
      (payload.assetKind === undefined ||
        isImagePreviewAssetKind(payload.assetKind)) &&
      (payload.expectedVersionId === undefined ||
        payload.expectedVersionId === null ||
        typeof payload.expectedVersionId === "string") &&
      typeof payload.expiresAt === "number" &&
      payload.expiresAt > Date.now();
    return isValid ? (payload as PreviewTokenPayload) : null;
  } catch {
    return null;
  }
}

type ImageGenerationReservationResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      debugError?: string;
      reason?: "rate_limited";
    };

async function reserveImageGenerationRequest(
  admin: SupabaseClient,
  {
    pseudonymId,
    projectId,
  }: {
    pseudonymId: string;
    projectId: string;
  },
): Promise<ImageGenerationReservationResult> {
  const { data, error } = await admin.rpc("reserve_image_generation_request", {
    p_pseudonym_id: pseudonymId,
    p_project_id: projectId,
    p_limit: IMAGE_GENERATION_RATE_LIMIT,
    p_window: IMAGE_GENERATION_RATE_LIMIT_WINDOW,
  });
  if (error) {
    return {
      ok: false,
      error: "I couldn't draw that image right now. Try again in a minute.",
      debugError:
        process.env.NODE_ENV === "production" ? undefined : error.message,
    };
  }
  if (data !== true) {
    return {
      ok: false,
      error: IMAGE_GENERATION_RATE_LIMIT_ERROR,
      reason: "rate_limited",
    };
  }

  return { ok: true };
}

export async function generateChattyImagePreviewForUser(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  input: {
    projectId: string;
    prompt: string;
    assetKind?: ImagePreviewAssetKind;
    expectedVersionId?: string | null;
    sessionId?: string | null;
  },
): Promise<GenerateChattyImagePreviewResult> {
  const trimmedPrompt = input.prompt.trim();
  if (!trimmedPrompt) {
    return { ok: false, error: "Ask Chatty for an image first." };
  }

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

  const activeScopes = await activeScopesForChild(admin, activeChildId);
  if (!activeScopes.has("ai_logging")) {
    return {
      ok: false,
      error: AI_LOGGING_CONSENT_ERROR,
    };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("id", input.projectId)
    .maybeSingle();
  if (projectError) {
    return { ok: false, error: "Could not load this game." };
  }
  if (!project) {
    return { ok: false, error: "Game not found." };
  }

  const shouldRequireSession = Object.hasOwn(input, "sessionId");
  const promptSafety = filterChattyPrompt(trimmedPrompt);
  if (!promptSafety.allowed) {
    const safetyEvent = await writePromptSafetyEvent({
      admin,
      authUserId: userData.user.id,
      activeChildId,
      projectId: project.id,
      prompt: trimmedPrompt,
      sessionId: input.sessionId ?? null,
      requireSession: shouldRequireSession,
      activeScopes,
      promptSafety,
    });
    if (!safetyEvent.ok) {
      return safetyEvent;
    }

    return { ok: false, error: promptSafety.systemResponse };
  }

  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId: input.sessionId ?? null,
    pseudonymId,
    projectId: project.id,
    requireSession: shouldRequireSession,
  });
  if (!activeSession.ok) {
    return activeSession;
  }
  if (input.expectedVersionId !== undefined) {
    const loadedDocument = await loadGameDocumentForUser(admin, {
      authUserId: userData.user.id,
      activeChildId,
      projectId: project.id,
    });
    if (!loadedDocument.ok) {
      return loadedDocument;
    }
    if (loadedDocument.versionId !== input.expectedVersionId) {
      return { ok: false, error: GAME_DOCUMENT_CHANGED_ERROR };
    }
  }
  const rateLimit = await reserveImageGenerationRequest(admin, {
    pseudonymId,
    projectId: project.id,
  });
  if (!rateLimit.ok) {
    if (rateLimit.reason === "rate_limited") {
      try {
        await logEvent(admin, {
          childProfileId: activeChildId,
          eventType: "ai_interaction",
          sessionId: activeSession.sessionId,
          payload: {
            project_id: project.id,
            prompt_text: trimmedPrompt,
            response_text: rateLimit.error,
            prompt_origin: "free_form",
            model: "gpt-image-1",
            response_disposition: "rate_limited",
            edit_delta: null,
          },
        });
      } catch (error) {
        console.error("Image rate-limit logging failed", error);
      }
    }
    const { error, debugError } = rateLimit;
    return debugError === undefined
      ? { ok: false, error }
      : { ok: false, error, debugError };
  }

  try {
    const assetKind = input.assetKind ?? "character";
    const preview = await generateImagePreview(trimmedPrompt, { assetKind });
    const storedPreview = await storeGeneratedImagePreview({
      admin,
      projectId: project.id,
      imageDataUrl: preview.imageDataUrl,
    });
    if (!storedPreview.ok) {
      return storedPreview;
    }

    return {
      ok: true,
      imageUrl: storedPreview.previewUrl,
      previewToken: signPreviewToken({
        version: PREVIEW_TOKEN_VERSION,
        projectId: project.id,
        activeChildId,
        sessionId: activeSession.sessionId,
        storagePath: storedPreview.storagePath,
        contentType: storedPreview.contentType,
        prompt: trimmedPrompt,
        ...(input.assetKind === undefined ? {} : { assetKind }),
        ...(input.expectedVersionId === undefined
          ? {}
          : { expectedVersionId: input.expectedVersionId }),
        expiresAt: Date.now() + PREVIEW_TOKEN_TTL_MS,
      }),
      revisedPrompt: preview.revisedPrompt,
      reply: "I drew a preview. Choose it when you're ready to add it.",
    };
  } catch (error) {
    if (error instanceof OpenAiImageGenerationError && error.safetyBlocked) {
      const systemResponse = imageGenerationUserMessage(error);
      const safetyEvent = await writeSafetyEvent({
        admin,
        authUserId: userData.user.id,
        activeChildId,
        projectId: project.id,
        triggerContent: trimmedPrompt,
        sessionId: activeSession.sessionId,
        activeScopes,
        guardrailType: "output_validation",
        layer: "openai_image_generation",
        severity: "block",
        systemResponse,
      });
      if (!safetyEvent.ok) {
        return safetyEvent;
      }
    }

    return {
      ok: false,
      error: imageGenerationUserMessage(error),
      debugError: devDebugError(error),
    };
  }
}

export async function acceptChattyImagePreviewForUser(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  input: { projectId: string; previewToken: string; sessionId?: string | null },
): Promise<AcceptChattyImagePreviewResult> {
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

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, game_state")
    .eq("id", input.projectId)
    .maybeSingle();
  if (projectError) {
    return { ok: false, error: "Could not load this game." };
  }
  if (!project) {
    return { ok: false, error: "Game not found." };
  }

  const verifiedPreview = verifyPreviewToken({
    token: input.previewToken,
    projectId: project.id,
    activeChildId,
  });
  if (!verifiedPreview) {
    return {
      ok: false,
      error: "Generated image preview could not be verified.",
    };
  }
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId: input.sessionId ?? verifiedPreview.sessionId,
    pseudonymId,
    projectId: project.id,
    requireSession: Object.hasOwn(input, "sessionId"),
  });
  if (!activeSession.ok) {
    return activeSession;
  }

  const revokedConsent = await rejectAcceptedPreviewWithoutAiLoggingConsent({
    admin,
    activeChildId,
    storagePath: verifiedPreview.storagePath,
  });
  if (revokedConsent) {
    return revokedConsent;
  }

  const storedImage = await promoteGeneratedImagePreview({
    admin,
    projectId: project.id,
    storagePath: verifiedPreview.storagePath,
    contentType: verifiedPreview.contentType,
  });
  if (!storedImage.ok) {
    return storedImage;
  }

  const config = resolvePlatformerConfig(project.game_state);
  const nextConfig: PlatformerConfig = {
    ...config,
    character: {
      ...config.character,
      spriteUrl: storedImage.publicUrl,
    },
  };

  const saveResult = await savePlatformerConfigForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId: project.id,
    config: nextConfig,
  });
  if (!saveResult.ok) {
    return saveResult;
  }

  try {
    await logEvent(admin, {
      childProfileId: activeChildId,
      eventType: "ai_interaction",
      sessionId: activeSession.sessionId,
      payload: {
        project_id: project.id,
        prompt_text: verifiedPreview.prompt,
        prompt_origin: "free_form",
        model: "gpt-image-1",
        response_disposition: "accepted",
        edit_delta: { character: { spriteUrl: storedImage.publicUrl } },
      },
    });
  } catch (error) {
    console.error("Preview accept logging failed", error);
  }

  return {
    ok: true,
    config: nextConfig,
    reply: "I added the image to your character.",
  };
}

export async function acceptPixiChattyImagePreviewForUser(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  input: {
    projectId: string;
    previewToken: string;
    document: GameDocument;
    sessionId?: string | null;
  },
): Promise<AcceptPixiChattyImagePreviewResult> {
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

  const verifiedPreview = verifyPreviewToken({
    token: input.previewToken,
    projectId: input.projectId,
    activeChildId,
  });
  if (!verifiedPreview) {
    return {
      ok: false,
      error: "Generated image preview could not be verified.",
    };
  }
  if (verifiedPreview.expectedVersionId === undefined) {
    return {
      ok: false,
      error: "This image preview is out of date. Try again.",
    };
  }

  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId: input.sessionId ?? verifiedPreview.sessionId,
    pseudonymId,
    projectId: input.projectId,
    requireSession: Object.hasOwn(input, "sessionId"),
  });
  if (!activeSession.ok) {
    return activeSession;
  }

  const revokedConsent = await rejectAcceptedPreviewWithoutAiLoggingConsent({
    admin,
    activeChildId,
    storagePath: verifiedPreview.storagePath,
  });
  if (revokedConsent) {
    return revokedConsent;
  }

  const appliedAsset = applyGeneratedPixiAsset({
    document: input.document,
    publicUrl: "pending-generated-asset",
    assetKind: verifiedPreview.assetKind,
  });
  if (!appliedAsset.ok) {
    return appliedAsset;
  }
  const normalized = normalizeGameDocument(appliedAsset.document);
  if (!normalized.ok) {
    return { ok: false, error: "Invalid game document." };
  }

  const storedImage = await promoteGeneratedImagePreview({
    admin,
    projectId: input.projectId,
    storagePath: verifiedPreview.storagePath,
    contentType: verifiedPreview.contentType,
  });
  if (!storedImage.ok) {
    return storedImage;
  }

  const savedAsset = applyGeneratedPixiAsset({
    document: input.document,
    publicUrl: storedImage.publicUrl,
    assetKind: verifiedPreview.assetKind,
  });
  if (!savedAsset.ok) {
    return savedAsset;
  }
  const saveResult = await saveGameDocumentForUser(admin, {
    authUserId: userData.user.id,
    activeChildId,
    projectId: input.projectId,
    document: savedAsset.document,
    expectedVersionId: verifiedPreview.expectedVersionId,
  });
  if (!saveResult.ok) {
    const cleanup = await removeGeneratedGameAsset({
      admin,
      storagePath: storedImage.storagePath,
    });
    if (!cleanup.ok) {
      console.error(
        `Promoted Pixi image cleanup failed for ${storedImage.storagePath}: ${cleanup.error}`,
      );
    }
    return saveResult;
  }

  try {
    await logEvent(admin, {
      childProfileId: activeChildId,
      eventType: "ai_interaction",
      sessionId: activeSession.sessionId,
      payload: {
        project_id: input.projectId,
        prompt_text: verifiedPreview.prompt,
        prompt_origin: "free_form",
        model: "gpt-image-1",
        response_disposition: "accepted",
        edit_delta: {
          engine: "new-engine-v1",
          pixi_asset: {
            asset_id: savedAsset.assetId,
            src: storedImage.publicUrl,
            role: savedAsset.role,
          },
        },
        game_context: {
          engine: "new-engine-v1",
        },
      },
    });
  } catch (error) {
    console.error("Pixi preview accept logging failed", error);
  }

  return {
    ok: true,
    document: saveResult.document,
    reply: pixiGeneratedAssetReply(savedAsset.role),
    savedVersion: {
      versionId: saveResult.versionId,
      version: saveResult.version,
    },
  };
}

const pixiGeneratedAssetSource = (
  assetKind: ImagePreviewAssetKind | undefined,
): { ok: true; source: GameAssetSource } | { ok: false; error: string } => {
  if (assetKind === undefined || assetKind === "pixi-prop") {
    return { ok: true, source: GENERATED_PIXI_PROP_SOURCE };
  }

  return {
    ok: false,
    error: "Generated image preview is not a Pixi prop.",
  };
};

const applyGeneratedPixiAsset = ({
  document,
  publicUrl,
  assetKind,
}: {
  document: GameDocument;
  publicUrl: string;
  assetKind: ImagePreviewAssetKind | undefined;
}):
  | { ok: true; document: GameDocument; assetId: string; role: string }
  | { ok: false; error: string } => {
  if (assetKind !== undefined && isArcadeGeneratedAssetRole(assetKind)) {
    const arcadeAsset = applyGeneratedArcadeAsset({
      document,
      publicUrl,
      role: assetKind,
    });
    if (!arcadeAsset.ok) {
      return arcadeAsset;
    }

    return {
      ok: true,
      role: assetKind,
      document: arcadeAsset.document,
      assetId: arcadeAsset.assetId,
    };
  }

  const pixiAssetSource = pixiGeneratedAssetSource(assetKind);
  if (!pixiAssetSource.ok) {
    return pixiAssetSource;
  }

  return {
    ok: true,
    role: pixiAssetSource.source.role ?? "prop",
    ...addGeneratedPixiPropAsset(document, publicUrl, pixiAssetSource.source),
  };
};

const pixiGeneratedAssetReply = (role: string) => {
  if (role === "arcade-player-object") {
    return "I added the image to your arcade player.";
  }
  if (role === "collectible") {
    return "I added the image to your arcade collectible.";
  }
  if (role === "hazard") {
    return "I added the image to your arcade hazard.";
  }
  if (role === "background") {
    return "I added the image to your arcade background.";
  }
  return "I added the image to your Pixi game.";
};

export async function rejectChattyImagePreviewForUser(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  input: { projectId: string; previewToken: string; sessionId?: string | null },
): Promise<RejectChattyImagePreviewResult> {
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

  const verifiedPreview = verifyPreviewToken({
    token: input.previewToken,
    projectId: input.projectId,
    activeChildId,
  });
  // Why: reject is idempotent; a stale or already-cleaned token from double-cancel
  // should not surface an error to the kid.
  if (!verifiedPreview) {
    console.warn("Generated image preview reject received an invalid token.");
    return { ok: true };
  }
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId: userData.user.id,
    activeChildId,
  });
  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId: input.sessionId ?? verifiedPreview.sessionId,
    pseudonymId,
    projectId: input.projectId,
    requireSession: Object.hasOwn(input, "sessionId"),
  });
  if (!activeSession.ok) {
    return activeSession;
  }

  const removed = await removeGeneratedImagePreview({
    admin,
    storagePath: verifiedPreview.storagePath,
  });
  if (!removed.ok) {
    console.error(
      `Preview reject cleanup failed for ${verifiedPreview.storagePath}: ${removed.error}`,
    );
  }

  await logEvent(admin, {
    childProfileId: activeChildId,
    eventType: "ai_interaction",
    sessionId: activeSession.sessionId,
    payload: {
      project_id: input.projectId,
      prompt_text: verifiedPreview.prompt,
      prompt_origin: "free_form",
      model: "gpt-image-1",
      response_disposition: "rejected",
    },
  });

  return { ok: true };
}

const addGeneratedPixiPropAsset = (
  document: GameDocument,
  publicUrl: string,
  source: GameAssetSource,
): { document: GameDocument; assetId: string } => {
  const assetId = nextGeneratedPixiAssetId(document);
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  );

  return {
    assetId,
    document: {
      ...document,
      assets: [
        ...document.assets,
        {
          id: assetId,
          kind: "image",
          src: publicUrl,
          animations: [],
          source,
        },
      ],
      scenes: document.scenes.map((candidate) =>
        candidate.id === scene?.id
          ? {
              ...candidate,
              entities: [
                ...candidate.entities,
                {
                  id: `${assetId}-entity`,
                  name: "Generated Prop",
                  kind: "decoration",
                  components: {
                    transform: {
                      position: generatedPixiPropPosition(candidate),
                      size: {
                        width: GENERATED_PIXI_PROP_SIZE,
                        height: GENERATED_PIXI_PROP_SIZE,
                      },
                      layer: 8,
                    },
                    visual: {
                      mode: "asset",
                      assetId,
                      opacity: 1,
                    },
                  },
                },
              ],
            }
          : candidate,
      ),
    },
  };
};

const generatedPixiPropPosition = (scene: GameScene): Vector2 => ({
  x: clamp(
    GENERATED_PIXI_PROP_FALLBACK_POSITION.x,
    0,
    scene.world.size.width - GENERATED_PIXI_PROP_SIZE,
  ),
  y: clamp(
    GENERATED_PIXI_PROP_FALLBACK_POSITION.y,
    0,
    scene.world.size.height - GENERATED_PIXI_PROP_SIZE,
  ),
});

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

const nextGeneratedPixiAssetId = (document: GameDocument) => {
  const assetIds = new Set(document.assets.map((asset) => asset.id));
  for (let index = 1; index <= 999; index += 1) {
    const candidate = `generated-prop-${String(index).padStart(2, "0")}`;
    if (!assetIds.has(candidate)) {
      return candidate;
    }
  }

  return "generated-prop-overflow";
};
