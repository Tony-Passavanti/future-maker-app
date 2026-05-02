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

async function openSessionForEmail(email: string, projectId: string) {
  const admin = adminClient();
  const { data: account, error: accountError } = await admin
    .from("accounts")
    .select("id")
    .eq("email", email)
    .single();
  if (accountError) {
    throw new Error(accountError.message);
  }

  const { data: child, error: childError } = await admin
    .from("child_profiles")
    .select("id")
    .eq("account_id", account.id)
    .single();
  if (childError) {
    throw new Error(childError.message);
  }

  const { data: pseudo, error: pseudoError } = await admin
    .from("user_pseudonyms")
    .select("pseudonym_id")
    .eq("child_profile_id", child.id)
    .single();
  if (pseudoError) {
    throw new Error(pseudoError.message);
  }

  const { data: session, error: sessionError } = await admin
    .from("sessions")
    .insert({ pseudonym_id: pseudo.pseudonym_id })
    .select("id")
    .single();
  if (
    sessionError?.message.includes('column "project_id"') ||
    sessionError?.message.includes('column "project_id" of relation "sessions"')
  ) {
    const { data: projectSession, error: projectSessionError } = await admin
      .from("sessions")
      .insert({
        pseudonym_id: pseudo.pseudonym_id,
        project_id: projectId,
      } as never)
      .select("id")
      .single();
    if (projectSessionError) {
      throw new Error(projectSessionError.message);
    }
    return projectSession.id;
  }
  if (sessionError) {
    throw new Error(sessionError.message);
  }

  return session.id;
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
  const projectId = page.url().split("/").at(-1)!;
  const staleSessionId = await openSessionForEmail(email, projectId);
  await page.waitForTimeout(10);
  const sessionId = await openSessionForEmail(email, projectId);
  await page.reload();

  await page.getByRole("button", { name: "Play" }).click();

  await expect(page.getByTestId("platformer-play-mode")).toBeVisible();
  await expect(page.getByTestId("editor-chatty-pane")).toBeHidden();
  await expect(page.getByText("Back to games")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Exit Play Mode" }),
  ).toBeHidden();
  const canvasBox = await page.getByTestId("platformer-canvas").boundingBox();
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

  await expect
    .poll(async () => playEventsForSession(sessionId))
    .toEqual([
      { event_type: "play_started", session_id: sessionId },
      { event_type: "play_ended", session_id: sessionId },
    ]);
  expect(await playEventsForSession(staleSessionId)).toEqual([]);
});
