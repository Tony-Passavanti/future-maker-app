import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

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

async function currentPixiDocument(projectId: string) {
  const admin = adminClient();
  const { data: root, error: rootError } = await admin
    .from("game_documents")
    .select("current_version_id")
    .eq("project_id", projectId)
    .single();
  if (rootError || !root?.current_version_id) {
    throw new Error(rootError?.message ?? "Missing game document.");
  }

  const { data: version, error: versionError } = await admin
    .from("game_document_versions")
    .select("document")
    .eq("id", root.current_version_id)
    .single();
  if (versionError || !version) {
    throw new Error(versionError?.message ?? "Missing document version.");
  }

  return version.document as {
    assets: Array<{
      id: string;
      src: string;
      source?: {
        type?: string;
        storageBucket?: string;
        role?: string;
        styleContract?: string;
      };
    }>;
    scenes: Array<{
      entities: Array<{
        id: string;
        kind: string;
        components?: {
          playerControl?: { speed?: number };
          visual?: { assetId?: string };
        };
      }>;
    }>;
  };
}

test("accepts a generated Pixi prop asset and applies it to the document", async ({
  page,
}) => {
  const email = `pixi-chatty-image-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const starterDialog = page.getByRole("dialog", { name: /start a new game/i });
  await starterDialog
    .getByLabel(/starter idea/i)
    .fill("a fairy adventure where i save a lost teddy bear");
  await starterDialog.getByRole("button", { name: /see plan/i }).click();
  await starterDialog.getByLabel(/game name/i).fill("Mushroom Garden");
  await starterDialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  await expect(page.getByTestId("editor-session-id")).toHaveAttribute(
    "data-session-id",
    /\S+/,
  );
  const projectId = page.url().split("/").at(-1)!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("draw a glowing mushroom prop");
  await chatty.getByRole("button", { name: "Send" }).click();

  const dialog = page.getByRole("dialog", { name: "Generated image preview" });
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await dialog.getByRole("button", { name: "Try again" }).click();
  await expect(dialog.getByRole("button", { name: "Drawing" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible({
    timeout: 15_000,
  });
  await dialog.getByRole("button", { name: "Use this" }).click();

  await expect(dialog).toBeHidden();
  await expect(
    chatty.getByText("I added the image to your Pixi game."),
  ).toBeVisible();

  const document = await currentPixiDocument(projectId);
  const generatedAsset = document.assets.find((asset) =>
    asset.id.startsWith("generated-prop-"),
  );
  const player = document.scenes[0].entities.find(
    (entity) => entity.kind === "player",
  );
  expect(generatedAsset?.src).toMatch(
    /\/storage\/v1\/object\/public\/game-assets\//,
  );
  expect(generatedAsset?.source).toMatchObject({
    type: "project-generated",
    storageBucket: "game-assets",
    role: "prop",
    styleContract: "pixi-top-down-adventure-v1",
  });
  expect(player?.components?.playerControl?.speed).toBe(220);
  expect(generatedAsset?.src).not.toContain("/image-previews/");
  expect(
    document.scenes[0].entities.some(
      (entity) =>
        entity.kind === "decoration" &&
        entity.components?.visual?.assetId === generatedAsset?.id,
    ),
  ).toBe(true);
});
