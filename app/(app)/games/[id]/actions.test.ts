import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import {
  createTrustedYoungArcadeInitialBaseline,
  loadGameDocumentForUser,
  saveGameDocumentForUser,
} from "@/lib/game-engine/saveDocument";
import { openSessionForUser } from "@/lib/sessions/openSession";
import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

const mocks = vi.hoisted(() => ({
  modelClient: vi.fn(),
  serverClient: null as SupabaseClient | null,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => mocks.serverClient,
}));
vi.mock("@/lib/chatty/pixiAnthropic", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/chatty/pixiAnthropic")>();
  return {
    ...actual,
    pixiAnthropicChattyModelClient: mocks.modelClient,
  };
});

import { sendPixiChattyMessage } from "./actions";

const admin = createAdminClient();
const password = "correct-horse-battery-staple";

type Parent = {
  authUserId: string;
  accountId: string;
  childProfileId: string;
  pseudonymId: string;
  projectId: string;
  email: string;
};

describe("authenticated Pixi Chatty age policy", () => {
  let parent: Parent | null;
  let sessionId: string;

  beforeEach(async () => {
    parent = await createYoungParentWithProject();
    mocks.serverClient = await authedClient(parent.email);
    await grantAiLoggingConsent(parent);

    const opened = await openSessionForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    if (!opened.ok) {
      throw new Error(opened.error);
    }
    sessionId = opened.sessionId;
    vi.clearAllMocks();
  });

  afterEach(async () => {
    mocks.serverClient = null;
    if (!parent) {
      return;
    }
    await admin.from("sessions").delete().eq("project_id", parent.projectId);
    await admin.from("events").delete().eq("pseudonym_id", parent.pseudonymId);
    await admin.from("projects").delete().eq("id", parent.projectId);
    await admin
      .from("user_pseudonyms")
      .delete()
      .eq("child_profile_id", parent.childProfileId);
    await admin.from("child_profiles").delete().eq("id", parent.childProfileId);
    await admin.from("accounts").delete().eq("id", parent.accountId);
    await admin.auth.admin.deleteUser(parent.authUserId);
  });

  test("rejects a tampered Pixi document and preserves the server-owned young arcade profile", async () => {
    if (!parent) {
      throw new Error("Expected test parent.");
    }
    const initialDocument = youngArcadeDocument();
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: initialDocument,
      expectedVersionId: null,
      trustedYoungArcadeInitialBaseline:
        createTrustedYoungArcadeInitialBaseline(initialDocument),
    });
    if (!initialSave.ok) {
      throw new Error(initialSave.error);
    }

    const tamperedDocument = structuredClone(initialSave.document);
    const arcadeSystem = tamperedDocument.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
      throw new Error("Expected young arcade hazards.");
    }
    arcadeSystem.hazards.tuning = {
      maxConcurrent: 5,
      frequencyMultiplier: 2,
      globalSpeedMultiplier: 2,
      movementVariety: "varied",
    };

    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I changed the avoid objects to Snowballs.",
      envelope: {
        schemaVersion: 1,
        operations: [
          {
            type: "set-arcade-object-label",
            role: "avoid",
            label: "Snowballs",
          },
        ],
      },
    });

    const result = await sendPixiChattyMessage(
      parent.projectId,
      tamperedDocument,
      "Make the avoid objects snowballs",
      sessionId,
      initialSave.versionId,
    );

    expect(mocks.modelClient).toHaveBeenCalledWith({
      prompt: "Make the avoid objects snowballs",
      document: initialSave.document,
    });
    expect(result).toMatchObject({ ok: true, responseDisposition: "accepted" });

    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    if (!loaded.ok || !loaded.document) {
      throw new Error(loaded.ok ? "Missing saved document." : loaded.error);
    }
    const savedArcade = loaded.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    expect(savedArcade).toMatchObject({
      difficulty: {
        preset: "easy",
        speedMultiplier: 0.75,
        spawnRateMultiplier: 0.8,
      },
      hazards: {
        tuning: {
          maxConcurrent: 1,
          movementVariety: "straight-only",
        },
      },
    });
    expect(JSON.stringify(savedArcade)).not.toContain("frequencyMultiplier");
    expect(JSON.stringify(savedArcade)).not.toContain("globalSpeedMultiplier");
    expect(
      loaded.document.scenes
        .flatMap((scene) => scene.entities)
        .filter((entity) => entity.components.arcadeObject?.role === "avoid")
        .every((entity) => entity.name === "Snowballs"),
    ).toBe(true);
    const { data: events, error: eventsError } = await admin
      .from("events")
      .select("pseudonym_id, event_type, payload")
      .eq("pseudonym_id", parent.pseudonymId)
      .eq("event_type", "ai_interaction");
    expect(eventsError).toBeNull();
    expect(events).toHaveLength(1);
    expect(events?.[0]?.pseudonym_id).toBe(parent.pseudonymId);
    expect(JSON.stringify(events?.[0]?.payload)).not.toMatch(
      /birth|age[_-]?bracket|child[_-]?profile/i,
    );
  });

  test("allows a young non-arcade Chatty movement edit", async () => {
    if (!parent) {
      throw new Error("Expected test parent.");
    }
    const initialSave = await saveGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
      document: createDefaultGameDocument(),
      expectedVersionId: null,
    });
    if (!initialSave.ok) {
      throw new Error(initialSave.error);
    }
    mocks.modelClient.mockResolvedValue({
      kind: "operations",
      reply: "I made the character move faster.",
      envelope: {
        schemaVersion: 1,
        operations: [{ type: "make-player-move-faster" }],
      },
    });

    const result = await sendPixiChattyMessage(
      parent.projectId,
      initialSave.document,
      "Make the character move faster",
      sessionId,
      initialSave.versionId,
    );

    expect(result).toMatchObject({
      ok: true,
      responseDisposition: "accepted",
    });
    const loaded = await loadGameDocumentForUser(admin, {
      authUserId: parent.authUserId,
      activeChildId: parent.childProfileId,
      projectId: parent.projectId,
    });
    if (!loaded.ok || !loaded.document) {
      throw new Error(loaded.ok ? "Missing saved document." : loaded.error);
    }
    expect(
      loaded.document.scenes[0].entities.find(
        (entity) => entity.kind === "player",
      )?.components.playerControl?.speed,
    ).toBe(275);
  });
});

async function createYoungParentWithProject(): Promise<Parent> {
  const email = `young-document-guard-${randomUUID()}@fms.local`;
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
      age_bracket: "7-9",
      birth_year: new Date().getFullYear() - 6,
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
      name: "Young arcade",
      genre: "top_down",
      template_id: "pixi-catch-avoid-arcade",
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

async function authedClient(email: string): Promise<SupabaseClient> {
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

async function grantAiLoggingConsent(parent: Parent): Promise<void> {
  const { error } = await admin.from("consent_records").insert({
    account_id: parent.accountId,
    child_profile_id: parent.childProfileId,
    scopes: ["ai_logging"],
    policy_version: "test",
    mechanism: "email_verify",
  });
  if (error) {
    throw new Error(`insert consent failed: ${error.message}`);
  }
}

function youngArcadeDocument() {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Star Catcher",
    prompt: "catch falling stars and avoid rocks",
    ageBand: "5-7",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected young arcade starter creation.");
  }
  return outcome.document;
}
