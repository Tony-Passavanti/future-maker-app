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
const createGameRedirectTimeoutMs = 15_000;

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

test("expands the Pixi play viewport in full-screen mode", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  const email = `pixi-full-screen-play-mode-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("a fairy adventure where i save a lost teddy bear");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Fullscreen Flight");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });
  await expect(page.getByTestId("editor-chatty-pane")).toBeVisible();

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /[0-9a-f-]+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("keep this draft");

  await page.getByRole("button", { name: "Play", exact: true }).click();

  await expect(page.getByTestId("pixi-full-screen-play-mode")).toBeVisible();
  await expect(page.getByTestId("editor-chatty-pane")).toBeHidden();
  await expect(page.getByText("Back to games")).toBeHidden();
  const playPreview = page
    .getByTestId("pixi-full-screen-play-mode")
    .getByLabel("Playable Pixi game preview");
  await expect(playPreview).toHaveAttribute("data-mode", "play");

  const canvasBox = await playPreview.boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(canvasBox!.y + canvasBox!.height).toBeLessThanOrEqual(
    page.viewportSize()!.height,
  );
  const hostBox = await page
    .getByTestId("pixi-full-screen-play-mode")
    .getByTestId("game-engine-canvas-host")
    .boundingBox();
  expect(hostBox).not.toBeNull();
  expect(hostBox!.y).toBeGreaterThanOrEqual(canvasBox!.y - 1);
  expect(hostBox!.y + hostBox!.height).toBeLessThanOrEqual(
    canvasBox!.y + canvasBox!.height + 1,
  );
  expect(hostBox!.height).toBeGreaterThanOrEqual(canvasBox!.height * 0.95);

  await expect
    .poll(() => v1PlayEventsForSession(sessionId))
    .toEqual([
      {
        event_type: "v1_play_started",
        session_id: sessionId,
        payload: expect.objectContaining({ engine: "new-engine-v1" }),
      },
    ]);

  await page.keyboard.press("Escape");

  await expect(page.getByTestId("pixi-full-screen-play-mode")).toBeHidden();
  await expect(page.getByTestId("editor-chatty-pane")).toBeVisible();
  await expect(chatty.getByLabel("Message Chatty")).toHaveValue(
    "keep this draft",
  );
  await expect(
    page
      .getByTestId("pixi-preview-pane")
      .getByLabel("Playable Pixi game preview"),
  ).toHaveAttribute("data-mode", "edit");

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
