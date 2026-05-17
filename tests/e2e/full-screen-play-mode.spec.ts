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
  "Platformer full-screen play-mode E2E is retired on the new-engine route branch.",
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

async function playEventsForSession(sessionId: string) {
  const { data, error } = await adminClient()
    .from("events")
    .select("event_type, session_id")
    .eq("session_id", sessionId)
    .in("event_type", ["play_started", "play_ended"])
    .order("occurred_at", { ascending: true });
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

test("Play Mode hides editor chrome, exits with Esc, and logs play events", async ({
  page,
}) => {
  const email = `play-mode-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  // EditorSessionProvider opens the active session client-side; read
  // the resolved id from the DOM marker once the open server action
  // has resolved so the play_started event lands with the expected
  // session_id without racing React 18 Strict Mode's dev double-invoke.
  await expect(page.getByTestId("editor-chatty-pane")).toBeVisible();
  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;
  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("keep this draft");

  await page.getByRole("button", { name: "Play" }).click();

  await expect(page.getByTestId("platformer-play-mode")).toBeVisible();
  await expect(page.getByTestId("editor-chatty-pane")).toBeHidden();
  await expect(page.getByText("Back to games")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Exit Play Mode" }),
  ).toBeHidden();
  const canvasBox = await page
    .getByTestId("platformer-play-mode")
    .getByTestId("platformer-canvas")
    .boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(canvasBox!.y + canvasBox!.height).toBeLessThanOrEqual(
    page.viewportSize()!.height,
  );

  await expect
    .poll(async () => playEventsForSession(sessionId))
    .toEqual([{ event_type: "play_started", session_id: sessionId }]);

  await page.keyboard.press("Escape");

  await expect(page.getByTestId("platformer-play-mode")).toBeHidden();
  await expect(page.getByTestId("editor-chatty-pane")).toBeVisible();
  await expect(chatty.getByLabel("Message Chatty")).toHaveValue(
    "keep this draft",
  );

  await expect
    .poll(async () => playEventsForSession(sessionId))
    .toEqual([
      { event_type: "play_started", session_id: sessionId },
      { event_type: "play_ended", session_id: sessionId },
    ]);
});
