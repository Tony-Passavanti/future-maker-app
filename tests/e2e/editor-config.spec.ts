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
test.skip(
  true,
  "Platformer config editor E2E is retired on the new-engine route branch.",
);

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

test("editor saves platformer config changes and reloads them", async ({
  page,
}) => {
  const email = `day6-config-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const preview = page.getByTestId("editor-preview-pane");
  const levelName = page.getByLabel("Level 1 name");

  await expect(
    preview.getByText("Level 1 - Press Space to start"),
  ).toBeVisible();

  await levelName.fill("Crystal Cove");

  await expect(
    preview.getByText("Crystal Cove - Press Space to start"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByTestId("editor-chatty-pane").getByText("Saved", {
      exact: true,
    }),
  ).toBeVisible();

  const { data: saveEvent } = await adminClient()
    .from("events")
    .select("session_id")
    .eq("event_type", "project_saved")
    .eq("session_id", sessionId)
    .order("ingested_at", { ascending: false })
    .limit(1)
    .single();
  expect(saveEvent?.session_id).toBe(sessionId);

  await page.reload();

  await expect(levelName).toHaveValue("Crystal Cove");
  await expect(
    preview.getByText("Crystal Cove - Press Space to start"),
  ).toBeVisible();
});
