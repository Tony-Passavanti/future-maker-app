import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";

import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { createDefaultGameDocument } from "../../lib/game-engine/defaultDocument";
import type { GameDocument } from "../../lib/game-engine/types";

try {
  loadEnvFile(".env.local");
} catch {
  // optional in CI
}

const password = "correct-horse-battery-staple";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function signUpAndOnboard(
  page: import("@playwright/test").Page,
  email: string,
) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption("2014");
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/my-account$/);
}

async function versionCountForProject(projectId: string) {
  const { data: documentRoot, error: documentError } = await adminClient()
    .from("game_documents")
    .select("id")
    .eq("project_id", projectId)
    .single();
  if (documentError) {
    throw new Error(documentError.message);
  }

  const { data, error } = await adminClient()
    .from("game_document_versions")
    .select("id")
    .eq("game_document_id", documentRoot!.id);
  if (error) {
    throw new Error(error.message);
  }
  return data?.length ?? 0;
}

async function currentDocumentForProject(projectId: string) {
  const { data: documentRoot, error: documentError } = await adminClient()
    .from("game_documents")
    .select("current_version_id")
    .eq("project_id", projectId)
    .single();
  if (documentError) {
    throw new Error(documentError.message);
  }

  const { data: version, error: versionError } = await adminClient()
    .from("game_document_versions")
    .select("document")
    .eq("id", documentRoot!.current_version_id)
    .single();
  if (versionError) {
    throw new Error(versionError.message);
  }

  return JSON.parse(JSON.stringify(version!.document)) as GameDocument;
}

async function pseudonymForEmail(
  admin: ReturnType<typeof adminClient>,
  email: string,
) {
  const { data: account } = await admin
    .from("accounts")
    .select("id")
    .eq("email", email)
    .single();
  const { data: child } = await admin
    .from("child_profiles")
    .select("id")
    .eq("account_id", account!.id)
    .single();
  const { data: pseudo } = await admin
    .from("user_pseudonyms")
    .select("pseudonym_id")
    .eq("child_profile_id", child!.id)
    .single();
  return pseudo!.pseudonym_id as string;
}

async function saveDocumentVersion(
  admin: SupabaseClient,
  projectId: string,
  pseudonymId: string,
  document: GameDocument,
) {
  const { error } = await admin.rpc("save_game_document_version", {
    p_project_id: projectId,
    p_pseudonym_id: pseudonymId,
    p_schema_version: document.schemaVersion,
    p_document: JSON.parse(JSON.stringify(document)),
    p_expected_version_id: null,
  });
  expect(error).toBeNull();
}

async function createProject(
  admin: SupabaseClient,
  pseudonymId: string,
  document: GameDocument = createDefaultGameDocument(),
) {
  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name: "Validation Garden",
      genre: "top_down",
      template_id: "new-engine-v1",
    })
    .select("id")
    .single();
  expect(projectError).toBeNull();
  expect(project).not.toBeNull();

  await saveDocumentVersion(
    admin,
    project!.id,
    pseudonymId,
    document,
  );

  return project!.id as string;
}

test("shows safe validation feedback when Chatty cannot apply a Pixi edit", async ({
  page,
}) => {
  const email = `pixi-validation-feedback-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(admin, email);
  const projectId = await createProject(admin, pseudonymId);

  await page.goto(`/games/${projectId}`);
  await expect(page.getByTestId("editor-session-id")).toHaveAttribute(
    "data-session-id",
    /[0-9a-f-]+/,
  );

  const chatty = page.getByTestId("editor-chatty-pane");
  const history = page.getByRole("region", { name: "Version history" });
  const prompt = "Add a new level that looks like a night time forest";

  await chatty.getByLabel("Message Chatty").fill(prompt);
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText("I added a night forest level.", { exact: true }),
  ).toBeVisible();
  await expect(history.getByText("Version 2")).toBeVisible();
  await expect.poll(() => versionCountForProject(projectId)).toBe(2);

  await chatty.getByLabel("Message Chatty").fill(prompt);
  await chatty.getByRole("button", { name: "Send" }).click();

  const feedback = chatty.getByRole("alert");
  await expect(
    feedback.getByText("That change did not fit this game."),
  ).toBeVisible();
  await expect(
    feedback.getByText(
      "Try a smaller change like changing the player, adding a treasure, or adding a forest path.",
    ),
  ).toBeVisible();
  await expect(
    feedback.getByText("Add a treasure chest with a gem."),
  ).toBeVisible();
  await expect(feedback.getByText("operations[0]")).toBeHidden();
  await expect(history.getByText("Version 3")).toBeHidden();
  await expect.poll(() => versionCountForProject(projectId)).toBe(2);
});

test("repairs an unavailable key-door edit after an explicit click", async ({
  page,
}) => {
  const email = `pixi-key-door-repair-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(admin, email);
  const document = createDefaultGameDocument();
  document.inventory.items.push({
    id: "moon-key",
    name: "Moon Key",
    assetId: "gem-01",
  });
  const projectId = await createProject(admin, pseudonymId, document);

  await page.goto(`/games/${projectId}`);
  await expect(page.getByTestId("editor-session-id")).toHaveAttribute(
    "data-session-id",
    /[0-9a-f-]+/,
  );

  const chatty = page.getByTestId("editor-chatty-pane");
  const history = page.getByRole("region", { name: "Version history" });

  await chatty
    .getByLabel("Message Chatty")
    .fill("Make the locked gate need the missing key");
  await chatty.getByRole("button", { name: "Send" }).click();

  const feedback = chatty.getByRole("alert");
  await expect(
    feedback.getByText("The locked gate needs a reachable key."),
  ).toBeVisible();
  await expect(history.getByText("Version 2")).toBeHidden();
  await expect.poll(() => versionCountForProject(projectId)).toBe(1);

  const repairButton = feedback.getByRole("button", { name: "Add visible key" });
  await expect(repairButton).toBeEnabled();
  await repairButton.click();

  await expect(
    chatty.getByText("I added a visible key for the locked gate."),
  ).toBeVisible();
  await expect(history.getByText("Version 2")).toBeVisible();
  await expect.poll(() => versionCountForProject(projectId)).toBe(2);

  const repaired = await currentDocumentForProject(projectId);
  const repairedGoal = repaired.scenes[0].entities.find(
    (entity) => entity.id === "northeast-exit",
  );
  expect(repairedGoal?.components.goal?.requiredItemId).toBe("moon-key");
  expect(
    repaired.scenes[0].entities.some(
      (entity) => entity.components.inventoryPickup?.itemId === "moon-key",
    ),
  ).toBe(true);
});
