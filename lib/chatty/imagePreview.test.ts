import { createHmac, randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  generateImagePreview,
  OpenAiImageGenerationError,
} from "@/lib/imageGeneration/generateImagePreview";
import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { decryptSafetyContent } from "../encryption";
import {
  acceptPixiChattyImagePreviewForUser,
  acceptChattyImagePreviewForUser,
  generateChattyImagePreviewForUser,
  rejectChattyImagePreviewForUser,
} from "./imagePreview";
import { createDefaultGameDocument } from "../game-engine/defaultDocument";
import {
  createTrustedYoungArcadeInitialBaseline,
  GAME_DOCUMENT_CHANGED_ERROR,
  loadGameDocumentForUser,
  saveGameDocumentForUser,
} from "../game-engine/saveDocument";
import { buildStarterPromptCreationOutcome } from "../starter-prompts/starterGeneration";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";
const imagePreviewDataUrl = "data:image/svg+xml;base64,PHN2Zy8+";

const supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin;

const imageStoreMocks = vi.hoisted(() => ({
  storeGeneratedImagePreview: vi.fn(async () => ({
    ok: true,
    previewUrl: `${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin}/storage/v1/object/sign/image-previews/previews/project-1/sprite.svg?token=preview`,
    storagePath: "previews/project-1/sprite.svg",
    contentType: "image/svg+xml",
  })),
  promoteGeneratedImagePreview: vi.fn(async () => ({
    ok: true,
    publicUrl: `${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin}/storage/v1/object/public/game-assets/projects/project-1/sprite.svg`,
    storagePath: "projects/project-1/sprite.svg",
  })),
  removeGeneratedGameAsset: vi.fn(async () => ({ ok: true })),
  removeGeneratedImagePreview: vi.fn(async () => ({ ok: true })),
}));

const logEventMocks = vi.hoisted(() => ({
  logEvent: vi.fn(),
}));

vi.mock(
  "@/lib/imageGeneration/generateImagePreview",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/lib/imageGeneration/generateImagePreview")
      >();
    return {
      ...actual,
      generateImagePreview: vi.fn(async () => ({
        imageDataUrl: imagePreviewDataUrl,
      })),
    };
  },
);

vi.mock("@/lib/imageGeneration/storeGeneratedImage", () => ({
  storeGeneratedImagePreview: imageStoreMocks.storeGeneratedImagePreview,
  promoteGeneratedImagePreview: imageStoreMocks.promoteGeneratedImagePreview,
  removeGeneratedGameAsset: imageStoreMocks.removeGeneratedGameAsset,
  removeGeneratedImagePreview: imageStoreMocks.removeGeneratedImagePreview,
}));

vi.mock("@/lib/logEvent", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/logEvent")>();
  logEventMocks.logEvent.mockImplementation(actual.logEvent);
  return {
    ...actual,
    logEvent: logEventMocks.logEvent,
  };
});

type Parent = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  projectId: string;
  email: string;
};

async function createParentWithProject(label: string): Promise<Parent> {
  const email = `chatty-image-${label}-${randomUUID()}@fms.local`;
  const { data: userData, error: userError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
  if (userError || !userData.user) {
    throw new Error(`createUser failed: ${userError?.message}`);
  }

  const { data: account, error: accountError } = await admin
    .from("accounts")
    .insert({ auth_user_id: userData.user.id, email })
    .select("id")
    .single();
  if (accountError || !account) {
    throw new Error(`insert account failed: ${accountError?.message}`);
  }

  const { data: child, error: childError } = await admin
    .from("child_profiles")
    .insert({
      account_id: account.id,
      display_name: "Ada",
      age_bracket: "10-12",
      birth_year: 2014,
    })
    .select("id")
    .single();
  if (childError || !child) {
    throw new Error(`insert child failed: ${childError?.message}`);
  }

  const { data: pseudo, error: pseudoError } = await admin
    .from("user_pseudonyms")
    .insert({ child_profile_id: child.id })
    .select("pseudonym_id")
    .single();
  if (pseudoError || !pseudo) {
    throw new Error(`insert pseudonym failed: ${pseudoError?.message}`);
  }

  await admin.auth.admin.updateUserById(userData.user.id, {
    app_metadata: { active_child_profile_id: child.id },
  });

  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudo.pseudonym_id,
      name: `${label} project`,
      genre: "platformer",
      template_id: "platformer-v1",
      game_state: DEFAULT_PLATFORMER_CONFIG,
    })
    .select("id")
    .single();
  if (projectError || !project) {
    throw new Error(`insert project failed: ${projectError?.message}`);
  }

  return {
    authUserId: userData.user.id,
    accountId: account.id,
    childProfileId: child.id,
    pseudonymId: pseudo.pseudonym_id,
    projectId: project.id,
    email,
  };
}

async function authedClient(email: string) {
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(error.message);
  }
  return client;
}

async function grantConsent(parent: Parent, scopes: string[]) {
  const { error } = await admin.from("consent_records").insert({
    account_id: parent.accountId,
    child_profile_id: parent.childProfileId,
    scopes,
    policy_version: "test",
    mechanism: "email_verify",
  });
  if (error) {
    throw new Error(`insert consent failed: ${error.message}`);
  }
}

async function revokeConsent(parent: Parent, scopes: string[]) {
  const { error } = await admin.from("consent_records").insert({
    account_id: parent.accountId,
    child_profile_id: parent.childProfileId,
    scopes,
    policy_version: "test",
    mechanism: "email_verify",
    revoked_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`insert consent revocation failed: ${error.message}`);
  }
}

describe("generateChattyImagePreviewForUser", () => {
  let parent: Parent;

  beforeEach(async () => {
    parent = await createParentWithProject("alice");
  });

  afterEach(async () => {
    await admin
      .from("image_generation_requests")
      .delete()
      .eq("pseudonym_id", parent.pseudonymId);
    await admin
      .from("safety_events")
      .delete()
      .eq("pseudonym_id", parent.pseudonymId);
    await admin.from("events").delete().eq("pseudonym_id", parent.pseudonymId);
    await admin.from("projects").delete().eq("id", parent.projectId);
    await admin
      .from("user_pseudonyms")
      .delete()
      .eq("child_profile_id", parent.childProfileId);
    await admin.from("child_profiles").delete().eq("id", parent.childProfileId);
    await admin.from("accounts").delete().eq("id", parent.accountId);
    await admin.auth.admin.deleteUser(parent.authUserId);
    vi.clearAllMocks();
  });

  test("refuses a disallowed image prompt and writes a decryptable safety event", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const result = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "make a cartoon image of a naked witch",
    });

    const { data: safetyEvent } = await admin
      .from("safety_events")
      .select(
        "guardrail_type, layer, severity, system_response, trigger_content_encrypted",
      )
      .eq("pseudonym_id", parent.pseudonymId)
      .single();
    const { data: events } = await admin
      .from("events")
      .select("event_type, ref_table")
      .eq("pseudonym_id", parent.pseudonymId);

    expect(result).toEqual({
      ok: false,
      error:
        "I can't help add unsafe content, but I can help with colors, names, speed, jumps, level names, coins, platforms, doors, and levels.",
    });
    expect(events).toEqual([
      { event_type: "safety_event", ref_table: "safety_events" },
    ]);
    expect(safetyEvent).toMatchObject({
      guardrail_type: "input_filter",
      layer: "chatty_prompt",
      severity: "block",
    });
    expect(
      decryptSafetyContent(safetyEvent?.trigger_content_encrypted ?? ""),
    ).toBe("make a cartoon image of a naked witch");
    expect(vi.mocked(generateImagePreview)).not.toHaveBeenCalled();
  });

  test("rejects accepted image previews with a tampered preview token", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a dragon sprite",
    });
    expect(preview.ok).toBe(true);
    if (!preview.ok) {
      throw new Error(preview.error);
    }
    imageStoreMocks.storeGeneratedImagePreview.mockClear();
    imageStoreMocks.promoteGeneratedImagePreview.mockClear();

    const result = await acceptChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: `${preview.previewToken}tampered`,
    });

    expect(result).toEqual({
      ok: false,
      error: "Generated image preview could not be verified.",
    });
    expect(imageStoreMocks.promoteGeneratedImagePreview).not.toHaveBeenCalled();
  });

  test("rejects a preview token signed with the raw safety encryption key", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const payload = {
      version: 2,
      projectId: parent.projectId,
      activeChildId: parent.childProfileId,
      storagePath: "previews/project-1/sprite.svg",
      contentType: "image/svg+xml",
      prompt: "draw a dragon sprite",
      expiresAt: Date.now() + 60_000,
    };
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
      "base64url",
    );
    const rawSignature = createHmac(
      "sha256",
      process.env.FMS_SAFETY_ENCRYPTION_KEY!,
    )
      .update(encoded)
      .digest("base64url");
    const forgedToken = `${encoded}.${rawSignature}`;
    imageStoreMocks.promoteGeneratedImagePreview.mockClear();

    const result = await acceptChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: forgedToken,
    });

    expect(result).toEqual({
      ok: false,
      error: "Generated image preview could not be verified.",
    });
    expect(imageStoreMocks.promoteGeneratedImagePreview).not.toHaveBeenCalled();
  });

  test("logs an accepted ai_interaction when the preview is accepted", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a friendly dragon sprite",
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }

    const result = await acceptChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
    });
    if (!result.ok) {
      throw new Error(`accept failed: ${result.error}`);
    }

    const { data: events } = await admin
      .from("events")
      .select("event_id, event_type, ref_table, ref_id")
      .eq("pseudonym_id", parent.pseudonymId)
      .eq("event_type", "ai_interaction");
    expect(events).toHaveLength(1);
    expect(events![0]).toMatchObject({
      event_type: "ai_interaction",
      ref_table: "ai_interactions",
    });

    const { data: detail } = await admin
      .from("ai_interactions")
      .select("project_id, prompt_text, response_disposition, model")
      .eq("id", events![0].ref_id!)
      .single();
    expect(detail).toMatchObject({
      project_id: parent.projectId,
      prompt_text: "draw a friendly dragon sprite",
      response_disposition: "accepted",
      model: "gpt-image-1",
    });
  });

  test("rejects a stale Pixi preview request before reservation or generation", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const firstSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!firstSave.ok) {
      throw new Error(`first save failed: ${firstSave.error}`);
    }
    const secondSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: { ...firstSave.document, title: "Saved in another tab" },
      expectedVersionId: firstSave.versionId,
    });
    if (!secondSave.ok) {
      throw new Error(`second save failed: ${secondSave.error}`);
    }
    vi.mocked(generateImagePreview).mockClear();
    imageStoreMocks.storeGeneratedImagePreview.mockClear();

    const result = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      assetKind: "pixi-prop",
      expectedVersionId: firstSave.versionId,
    });
    const { count: reservationCount } = await admin
      .from("image_generation_requests")
      .select("id", { count: "exact", head: true })
      .eq("pseudonym_id", parent.pseudonymId)
      .eq("project_id", parent.projectId);

    expect(result).toEqual({ ok: false, error: GAME_DOCUMENT_CHANGED_ERROR });
    expect(reservationCount).toBe(0);
    expect(generateImagePreview).not.toHaveBeenCalled();
    expect(
      imageStoreMocks.storeGeneratedImagePreview,
    ).not.toHaveBeenCalled();
  });

  test("accepts a generated image as a Pixi document asset reference", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const saved = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!saved.ok) {
      throw new Error(`save document failed: ${saved.error}`);
    }

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      expectedVersionId: saved.versionId,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }

    const currentDocument = {
      ...saved.document,
      title: "Unsaved Mushroom Forest",
    };

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: currentDocument,
    });
    if (!result.ok) {
      throw new Error(`accept failed: ${result.error}`);
    }

    const generatedAsset = result.document.assets.find((asset) =>
      asset.id.startsWith("generated-prop-"),
    );
    const startScene = result.document.scenes.find(
      (scene) => scene.id === result.document.startSceneId,
    );

    expect(result.reply).toBe("I added the image to your Pixi game.");
    expect(result.savedVersion.version).toBe(saved.version + 1);
    expect(result.savedVersion.versionId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(result.document.title).toBe("Unsaved Mushroom Forest");
    expect(generatedAsset).toMatchObject({
      id: "generated-prop-01",
      kind: "image",
      src: `${supabaseOrigin}/storage/v1/object/public/game-assets/projects/project-1/sprite.svg`,
      animations: [],
    });
    expect(generatedAsset?.src).not.toContain("/image-previews/");
    expect(
      startScene?.entities.some(
        (entity) =>
          entity.kind === "decoration" &&
          entity.components.visual?.mode === "asset" &&
          entity.components.visual.assetId === generatedAsset?.id,
      ),
    ).toBe(true);
    expect(imageStoreMocks.promoteGeneratedImagePreview).toHaveBeenCalledWith({
      admin,
      projectId: parent.projectId,
      storagePath: "previews/project-1/sprite.svg",
      contentType: "image/svg+xml",
    });
  });

  test("accepts a Pixi image without allowing a young arcade profile bypass", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    await admin
      .from("child_profiles")
      .update({ birth_year: new Date().getUTCFullYear() - 6 })
      .eq("id", parent.childProfileId);
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Young Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "5-7",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected a young arcade fixture.");
    }
    const saved = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: outcome.document,
      expectedVersionId: null,
      trustedYoungArcadeInitialBaseline:
        createTrustedYoungArcadeInitialBaseline(outcome.document),
    });
    if (!saved.ok) {
      throw new Error(saved.error);
    }
    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      expectedVersionId: saved.versionId,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }
    const candidate = structuredClone(saved.document);
    const arcade = candidate.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (!arcade?.hazards) {
      throw new Error("Expected young arcade hazards.");
    }
    arcade.difficulty = {
      preset: "very-hard",
      speedMultiplier: 2,
      spawnRateMultiplier: 2,
    };
    arcade.hazards.tuning = {
      maxConcurrent: 5,
      frequencyMultiplier: 2,
      globalSpeedMultiplier: 2,
      movementVariety: "straight-only",
    };
    arcade.hazards.types[0].baseSpeed = 500;
    arcade.hazards.types[0].speedVariation = 0.25;
    const candidateHazard = candidate.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.components.arcadeObject?.role === "avoid");
    if (
      !candidateHazard?.components.spawner ||
      !candidateHazard.components.arcadeObject
    ) {
      throw new Error("Expected a young arcade hazard fixture.");
    }
    candidateHazard.components.spawner.intervalMs = 300;
    candidateHazard.components.arcadeObject.lifeDelta = -5;

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: candidate,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.error);
    }
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    if (!loaded.ok || !loaded.document) {
      throw new Error(loaded.ok ? "Missing saved document." : loaded.error);
    }
    expect(
      loaded.document.systems.find((system) => system.id === "arcade-loop"),
    ).toMatchObject({
      difficulty: {
        preset: "easy",
        speedMultiplier: 0.75,
        spawnRateMultiplier: 0.8,
      },
      hazards: {
        tuning: { maxConcurrent: 1, movementVariety: "straight-only" },
      },
    });
    const savedArcade = saved.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const loadedArcade = loaded.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    const savedHazard = saved.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === candidateHazard.id);
    const loadedHazard = loaded.document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === candidateHazard.id);
    expect(loadedArcade?.hazards?.types).toEqual(savedArcade?.hazards?.types);
    expect(loadedHazard?.components.spawner).toEqual(
      savedHazard?.components.spawner,
    );
    expect(loadedHazard?.components.arcadeObject).toEqual(
      savedHazard?.components.arcadeObject,
    );
    expect(JSON.stringify(loaded.document)).not.toContain(
      "frequencyMultiplier",
    );
    expect(JSON.stringify(loaded.document)).not.toContain(
      "globalSpeedMultiplier",
    );
    const protectedBefore = saved.document.scenes
      .flatMap((scene) => scene.entities)
      .filter(
        (entity) =>
          entity.kind === "player" || Boolean(entity.components.arcadeObject),
      );
    for (const before of protectedBefore) {
      const after = loaded.document.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.id === before.id);
      expect(after?.components.transform?.size).toEqual(
        before.components.transform?.size,
      );
      expect(after?.components.collider).toEqual(before.components.collider);
    }
    expect(
      loaded.document.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.kind === "player")?.components.playerControl
        ?.speed,
    ).toBe(220);
    expect(
      loaded.document.assets.some((asset) =>
        asset.id.startsWith("generated-prop-"),
      ),
    ).toBe(true);
  });

  test("accepts a generated Pixi image for a project without a document root", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      expectedVersionId: null,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: createDefaultGameDocument(),
    });

    expect(result).toMatchObject({
      ok: true,
      savedVersion: { version: 1 },
    });
  });

  test("rejects a Pixi preview after another save advances its signed version", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const saved = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!saved.ok) {
      throw new Error(saved.error);
    }
    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      expectedVersionId: saved.versionId,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }
    const newerSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: { ...saved.document, title: "Newer Forest" },
      expectedVersionId: saved.versionId,
    });
    if (!newerSave.ok) {
      throw new Error(newerSave.error);
    }

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: saved.document,
    });
    const { data: versions } = await admin
      .from("game_document_versions")
      .select("id")
      .eq("game_document_id", saved.gameDocumentId)
      .order("version");

    expect(result).toEqual({
      ok: false,
      error:
        "This game changed while you were editing. Reload it and try again.",
    });
    expect(versions).toEqual([
      { id: saved.versionId },
      { id: newerSave.versionId },
    ]);
    expect(imageStoreMocks.removeGeneratedGameAsset).toHaveBeenCalled();
  });

  test("stores accepted Pixi previews with safe project-local asset metadata", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const saved = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!saved.ok) {
      throw new Error(`save document failed: ${saved.error}`);
    }

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      assetKind: "pixi-prop",
      expectedVersionId: saved.versionId,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: saved.document,
    });
    if (!result.ok) {
      throw new Error(`accept failed: ${result.error}`);
    }

    const generatedAsset = result.document.assets.find((asset) =>
      asset.id.startsWith("generated-prop-"),
    );
    expect(generatedAsset).toMatchObject({
      id: "generated-prop-01",
      source: {
        type: "project-generated",
        storageBucket: "game-assets",
        role: "prop",
        styleContract: "pixi-top-down-adventure-v1",
      },
    });
  });

  test("places accepted Pixi image props inside prompt-built starter worlds", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const starter = buildStarterPromptCreationOutcome({
      gameName: "Dragon Fire",
      prompt: "make a story game about a dragon who lost its fire",
      ageBand: "8-10",
    });
    if (starter.kind !== "create") {
      throw new Error("Expected prompt-built starter document.");
    }

    const saved = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: starter.document,
      expectedVersionId: null,
    });
    if (!saved.ok) {
      throw new Error(`save document failed: ${saved.error}`);
    }

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      expectedVersionId: saved.versionId,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: saved.document,
    });
    if (!result.ok) {
      throw new Error(`accept failed: ${result.error}`);
    }

    const startScene = result.document.scenes.find(
      (scene) => scene.id === result.document.startSceneId,
    );
    const generatedEntity = startScene?.entities.find((entity) =>
      entity.id.startsWith("generated-prop-"),
    );
    const transform = generatedEntity?.components.transform;

    expect(transform).toBeDefined();
    expect(transform!.position.x).toBeGreaterThanOrEqual(0);
    expect(transform!.position.y).toBeGreaterThanOrEqual(0);
    expect(transform!.position.x + transform!.size.width).toBeLessThanOrEqual(
      startScene!.world.size.width,
    );
    expect(transform!.position.y + transform!.size.height).toBeLessThanOrEqual(
      startScene!.world.size.height,
    );
  });

  test("does not promote a Pixi image when the current document is invalid", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const saved = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!saved.ok) {
      throw new Error(`save document failed: ${saved.error}`);
    }

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      expectedVersionId: saved.versionId,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }
    imageStoreMocks.promoteGeneratedImagePreview.mockClear();

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: { ...saved.document, startSceneId: "missing-scene" },
    });

    expect(result).toEqual({ ok: false, error: "Invalid game document." });
    expect(imageStoreMocks.promoteGeneratedImagePreview).not.toHaveBeenCalled();
    expect(imageStoreMocks.removeGeneratedGameAsset).not.toHaveBeenCalled();
  });

  test("does not accept a Pixi image after AI logging consent is revoked", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const saved = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!saved.ok) {
      throw new Error(`save document failed: ${saved.error}`);
    }

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      expectedVersionId: saved.versionId,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }

    await revokeConsent(parent, ["ai_logging"]);
    imageStoreMocks.promoteGeneratedImagePreview.mockClear();
    imageStoreMocks.removeGeneratedImagePreview.mockClear();
    logEventMocks.logEvent.mockClear();

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: saved.document,
    });

    expect(result).toEqual({
      ok: false,
      error: "Chatty is disabled until AI logging consent is granted.",
    });
    expect(imageStoreMocks.removeGeneratedImagePreview).toHaveBeenCalledWith({
      admin,
      storagePath: "previews/project-1/sprite.svg",
    });
    expect(imageStoreMocks.promoteGeneratedImagePreview).not.toHaveBeenCalled();
    expect(logEventMocks.logEvent).not.toHaveBeenCalled();
  });

  test("logs accepted Pixi image assets with V1 engine context", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const saved = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!saved.ok) {
      throw new Error(`save document failed: ${saved.error}`);
    }
    const { data: session, error: sessionError } = await admin
      .from("sessions")
      .insert({
        pseudonym_id: parent.pseudonymId,
        project_id: parent.projectId,
      })
      .select("id")
      .single();
    if (sessionError || !session) {
      throw new Error(`insert session failed: ${sessionError?.message}`);
    }

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a glowing mushroom prop",
      assetKind: "pixi-prop",
      expectedVersionId: saved.versionId,
      sessionId: session.id,
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }

    const result = await acceptPixiChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
      document: saved.document,
      sessionId: session.id,
    });
    if (!result.ok) {
      throw new Error(`accept failed: ${result.error}`);
    }

    const { data: interaction, error } = await admin
      .from("ai_interactions")
      .select("session_id, response_disposition, edit_delta, game_context")
      .eq("project_id", parent.projectId)
      .single();

    expect(error).toBeNull();
    expect(interaction).toMatchObject({
      session_id: session.id,
      response_disposition: "accepted",
      edit_delta: {
        engine: "new-engine-v1",
        pixi_asset: {
          asset_id: "generated-prop-01",
          src: `${supabaseOrigin}/storage/v1/object/public/game-assets/projects/project-1/sprite.svg`,
        },
      },
      game_context: {
        engine: "new-engine-v1",
      },
    });
  });

  test("accepts a promoted image when logging the accepted event fails", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      const preview = await generateChattyImagePreviewForUser(client, admin, {
        projectId: parent.projectId,
        prompt: "draw a helpful robot sprite",
      });
      if (!preview.ok) {
        throw new Error(preview.error);
      }
      logEventMocks.logEvent.mockRejectedValueOnce(new Error("RPC offline"));

      const result = await acceptChattyImagePreviewForUser(client, admin, {
        projectId: parent.projectId,
        previewToken: preview.previewToken,
      });

      expect(result).toMatchObject({
        ok: true,
        reply: "I added the image to your character.",
        config: {
          character: {
            spriteUrl: `${supabaseOrigin}/storage/v1/object/public/game-assets/projects/project-1/sprite.svg`,
          },
        },
      });
      expect(consoleError).toHaveBeenCalledWith(
        "Preview accept logging failed",
        expect.any(Error),
      );
    } finally {
      consoleError.mockRestore();
    }
  });

  test("logs a rejected ai_interaction and removes the staged preview when rejected", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const preview = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a unicorn sprite",
    });
    if (!preview.ok) {
      throw new Error(preview.error);
    }
    imageStoreMocks.removeGeneratedImagePreview.mockClear();

    const result = await rejectChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      previewToken: preview.previewToken,
    });
    expect(result).toEqual({ ok: true });

    expect(imageStoreMocks.removeGeneratedImagePreview).toHaveBeenCalledWith({
      admin,
      storagePath: "previews/project-1/sprite.svg",
    });

    const { data: events } = await admin
      .from("events")
      .select("event_id, ref_id")
      .eq("pseudonym_id", parent.pseudonymId)
      .eq("event_type", "ai_interaction");
    expect(events).toHaveLength(1);

    const { data: detail } = await admin
      .from("ai_interactions")
      .select("project_id, prompt_text, response_disposition")
      .eq("id", events![0].ref_id!)
      .single();
    expect(detail).toMatchObject({
      project_id: parent.projectId,
      prompt_text: "draw a unicorn sprite",
      response_disposition: "rejected",
    });
  });

  test("rejects an invalid preview token idempotently without touching storage or events", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    imageStoreMocks.removeGeneratedImagePreview.mockClear();
    const consoleWarn = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    try {
      const result = await rejectChattyImagePreviewForUser(client, admin, {
        projectId: parent.projectId,
        previewToken: "not-a-real-token",
      });

      expect(result).toEqual({ ok: true });
      expect(consoleWarn).toHaveBeenCalledWith(
        "Generated image preview reject received an invalid token.",
      );
      expect(
        imageStoreMocks.removeGeneratedImagePreview,
      ).not.toHaveBeenCalled();

      const { data: events } = await admin
        .from("events")
        .select("event_id")
        .eq("pseudonym_id", parent.pseudonymId);
      expect(events).toEqual([]);
    } finally {
      consoleWarn.mockRestore();
    }
  });

  test("does not generate or store previews without a valid active session", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const result = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a dragon sprite",
      sessionId: null,
    });

    expect(result).toEqual({ ok: false, error: "Active session not found." });
    expect(vi.mocked(generateImagePreview)).not.toHaveBeenCalled();
    expect(imageStoreMocks.storeGeneratedImagePreview).not.toHaveBeenCalled();
  });

  test("rate limits image preview generation before calling OpenAI", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const recentRequests = Array.from({ length: 5 }, (_, index) => ({
      pseudonym_id: parent.pseudonymId,
      project_id: parent.projectId,
      requested_at: new Date(Date.now() - index * 60_000).toISOString(),
    }));
    const { error } = await admin
      .from("image_generation_requests")
      .insert(recentRequests);
    if (error) {
      throw new Error(`insert rate limit rows failed: ${error.message}`);
    }

    const result = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a dragon sprite",
    });

    expect(result).toEqual({
      ok: false,
      error:
        "You've made a few images quickly. Try another image in a few minutes.",
    });
    expect(vi.mocked(generateImagePreview)).not.toHaveBeenCalled();
    expect(imageStoreMocks.storeGeneratedImagePreview).not.toHaveBeenCalled();
  });

  test("logs a rate-limited ai_interaction when image generation is capped", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const recentRequests = Array.from({ length: 5 }, (_, index) => ({
      pseudonym_id: parent.pseudonymId,
      project_id: parent.projectId,
      requested_at: new Date(Date.now() - index * 60_000).toISOString(),
    }));
    const { error } = await admin
      .from("image_generation_requests")
      .insert(recentRequests);
    if (error) {
      throw new Error(`insert rate limit rows failed: ${error.message}`);
    }

    const result = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw another dragon sprite",
    });

    const { data: interaction } = await admin
      .from("ai_interactions")
      .select("project_id, prompt_text, response_text, response_disposition")
      .eq("pseudonym_id", parent.pseudonymId)
      .single();

    expect(result).toEqual({
      ok: false,
      error:
        "You've made a few images quickly. Try another image in a few minutes.",
    });
    expect(interaction).toEqual({
      project_id: parent.projectId,
      prompt_text: "draw another dragon sprite",
      response_text:
        "You've made a few images quickly. Try another image in a few minutes.",
      response_disposition: "rate_limited",
    });
    expect(vi.mocked(generateImagePreview)).not.toHaveBeenCalled();
  });

  test("returns the rate-limit message when rate-limit logging fails", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      const recentRequests = Array.from({ length: 5 }, (_, index) => ({
        pseudonym_id: parent.pseudonymId,
        project_id: parent.projectId,
        requested_at: new Date(Date.now() - index * 60_000).toISOString(),
      }));
      const { error } = await admin
        .from("image_generation_requests")
        .insert(recentRequests);
      if (error) {
        throw new Error(`insert rate limit rows failed: ${error.message}`);
      }
      logEventMocks.logEvent.mockRejectedValueOnce(new Error("RPC offline"));

      const result = await generateChattyImagePreviewForUser(client, admin, {
        projectId: parent.projectId,
        prompt: "draw another dragon sprite",
      });

      expect(result).toEqual({
        ok: false,
        error:
          "You've made a few images quickly. Try another image in a few minutes.",
      });
      expect(consoleError).toHaveBeenCalledWith(
        "Image rate-limit logging failed",
        expect.any(Error),
      );
      expect(vi.mocked(generateImagePreview)).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  test("logs a safety event when OpenAI blocks the image prompt", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    vi.mocked(generateImagePreview).mockRejectedValueOnce(
      new OpenAiImageGenerationError(
        "OpenAI image request failed: 400",
        "That image idea was blocked by the image safety system. Try a friendly character with no weapons or scary details.",
        true,
      ),
    );

    const result = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a mysterious moon sprite",
    });

    const { data: safetyEvent } = await admin
      .from("safety_events")
      .select(
        "guardrail_type, layer, severity, system_response, trigger_content_encrypted",
      )
      .eq("pseudonym_id", parent.pseudonymId)
      .single();
    const { data: events } = await admin
      .from("events")
      .select("event_type, ref_table")
      .eq("pseudonym_id", parent.pseudonymId);

    expect(result).toEqual({
      ok: false,
      error:
        "That image idea was blocked by the image safety system. Try a friendly character with no weapons or scary details.",
      debugError: "OpenAI image request failed: 400",
    });
    expect(events).toEqual([
      { event_type: "safety_event", ref_table: "safety_events" },
    ]);
    expect(safetyEvent).toMatchObject({
      guardrail_type: "output_validation",
      layer: "openai_image_generation",
      severity: "block",
      system_response:
        "That image idea was blocked by the image safety system. Try a friendly character with no weapons or scary details.",
    });
    expect(
      decryptSafetyContent(safetyEvent?.trigger_content_encrypted ?? ""),
    ).toBe("draw a mysterious moon sprite");
    expect(imageStoreMocks.storeGeneratedImagePreview).not.toHaveBeenCalled();
  });

  test("does not expose reservation RPC debug errors in production", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);
    vi.stubEnv("NODE_ENV", "production");
    const adminWithFailingRpc = new Proxy(admin, {
      get(target, prop, receiver) {
        if (prop === "rpc") {
          return vi.fn(async () => ({
            data: null,
            error: { message: "relation leaked_private_table does not exist" },
          }));
        }
        return Reflect.get(target, prop, receiver);
      },
    });

    try {
      const result = await generateChattyImagePreviewForUser(
        client,
        adminWithFailingRpc,
        {
          projectId: parent.projectId,
          prompt: "draw a dragon sprite",
        },
      );

      expect(result).toEqual({
        ok: false,
        error: "I couldn't draw that image right now. Try again in a minute.",
        debugError: undefined,
      });
      expect(vi.mocked(generateImagePreview)).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  test("stores generated preview bytes server-side before returning the preview", async () => {
    const client = await authedClient(parent.email);
    await grantConsent(parent, ["ai_logging"]);

    const result = await generateChattyImagePreviewForUser(client, admin, {
      projectId: parent.projectId,
      prompt: "draw a dragon sprite",
    });

    expect(result).toMatchObject({
      ok: true,
      imageUrl: `${supabaseOrigin}/storage/v1/object/sign/image-previews/previews/project-1/sprite.svg?token=preview`,
    });
    expect(imageStoreMocks.storeGeneratedImagePreview).toHaveBeenCalledWith({
      admin,
      projectId: parent.projectId,
      imageDataUrl: imagePreviewDataUrl,
    });
    expect(result).not.toHaveProperty("imageDataUrl");
  });
});
