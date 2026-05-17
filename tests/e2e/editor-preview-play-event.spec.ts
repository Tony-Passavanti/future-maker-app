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
  "Platformer preview play-event E2E is retired on the new-engine route branch.",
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

async function playStartedEventsForSession(sessionId: string) {
  const { data, error } = await adminClient()
    .from("events")
    .select("event_type, session_id")
    .eq("session_id", sessionId)
    .eq("event_type", "play_started")
    .order("occurred_at", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

test("embedded editor preview logs play_started when the game starts", async ({
  page,
}) => {
  const email = `editor-preview-play-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  await page.getByTestId("editor-preview-pane").click();
  await page.keyboard.press("Space");

  await expect
    .poll(async () => playStartedEventsForSession(sessionId))
    .toEqual([{ event_type: "play_started", session_id: sessionId }]);
});
