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

function withPlayerSpeed(document: GameDocument, speed: number): GameDocument {
  const next = structuredClone(document);
  const player = next.scenes
    .flatMap((scene) => scene.entities)
    .find((entity) => entity.kind === "player");
  if (!player?.components.playerControl) {
    throw new Error("Saved document is missing player control.");
  }

  player.components.playerControl.speed = speed;
  return next;
}

async function saveDocumentVersion(
  admin: SupabaseClient,
  projectId: string,
  pseudonymId: string,
  document: GameDocument,
  expectedVersionId: string | null,
) {
  const { data, error } = await admin
    .rpc("save_game_document_version", {
      p_project_id: projectId,
      p_pseudonym_id: pseudonymId,
      p_schema_version: document.schemaVersion,
      p_document: JSON.parse(JSON.stringify(document)),
      p_expected_version_id: expectedVersionId,
    })
    .single();
  expect(error).toBeNull();
  expect(data).not.toBeNull();
  return (data as { version_id: string }).version_id;
}

async function createProjectWithHistory(
  admin: SupabaseClient,
  pseudonymId: string,
) {
  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name: "History Garden",
      genre: "top_down",
      template_id: "new-engine-v1",
    })
    .select("id")
    .single();
  expect(projectError).toBeNull();
  expect(project).not.toBeNull();

  const firstDocument = createDefaultGameDocument();
  const firstVersionId = await saveDocumentVersion(
    admin,
    project!.id,
    pseudonymId,
    firstDocument,
    null,
  );
  await saveDocumentVersion(
    admin,
    project!.id,
    pseudonymId,
    withPlayerSpeed(firstDocument, 275),
    firstVersionId,
  );

  return project!.id as string;
}

test("shows Pixi version history and restores an older version", async ({
  page,
}) => {
  const email = `pixi-version-history-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(admin, email);
  const projectId = await createProjectWithHistory(admin, pseudonymId);

  await page.goto(`/games/${projectId}`);
  await expect(page.getByTestId("editor-session-id")).toHaveAttribute(
    "data-session-id",
    /[0-9a-f-]+/,
  );

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-player-speed", "275");

  const history = page.getByRole("region", { name: "Version history" });
  await expect(history).toBeVisible();
  await expect(history.getByText("Version 2")).toBeVisible();
  await expect(history.getByText("Changed player speed")).toBeVisible();
  await expect(history.getByText("Current")).toBeVisible();
  await expect(history.getByText("Version 1", { exact: true })).toBeVisible();

  await history.getByRole("button", { name: "Restore version 1" }).click();
  const dialog = page.getByRole("dialog", { name: "Restore version 1" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Restore" }).click();

  await expect(previewHost).toHaveAttribute("data-player-speed", "220");
  await expect(history.getByText("Version 3")).toBeVisible();

  await page.reload();
  await expect(previewHost).toHaveAttribute("data-player-speed", "220");
  await expect(
    page.getByRole("region", { name: "Version history" }).getByText(
      "Version 3",
    ),
  ).toBeVisible();
});
