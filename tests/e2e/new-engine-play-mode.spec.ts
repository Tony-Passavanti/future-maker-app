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

async function v1PlayEventsForSession(sessionId: string) {
  const { data, error } = await adminClient()
    .from("events")
    .select("event_type, session_id, payload")
    .eq("session_id", sessionId)
    .in("event_type", ["v1_play_started", "v1_play_ended"])
    .order("occurred_at", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data;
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

test("enters and exits V1 play mode", async ({ page }) => {
  const email = `new-engine-play-mode-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /[0-9a-f-]+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  await expect(
    page.getByRole("complementary", { name: "Game properties" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Play", exact: true }).click();

  await expect(
    page.getByRole("complementary", { name: "Game properties" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("complementary", { name: "Play mode" }),
  ).toBeVisible();
  await expect(page.getByLabel("Playable V1 game preview")).toHaveAttribute(
    "data-mode",
    "play",
  );
  await expect(page.getByText("Light Shards", { exact: true })).toBeVisible();
  await expect(page.getByText("0 / 3")).toBeVisible();

  await page.getByRole("button", { name: "Edit", exact: true }).click();

  await expect(
    page.getByRole("complementary", { name: "Game properties" }),
  ).toBeVisible();
  await expect(page.getByLabel("Playable V1 game preview")).toHaveAttribute(
    "data-mode",
    "edit",
  );
  await expect
    .poll(() => v1PlayEventsForSession(sessionId))
    .toEqual([
      {
        event_type: "v1_play_started",
        session_id: sessionId,
        payload: expect.objectContaining({ engine: "new-engine-v1" }),
      },
      {
        event_type: "v1_play_ended",
        session_id: sessionId,
        payload: expect.objectContaining({ engine: "new-engine-v1" }),
      },
    ]);
});
