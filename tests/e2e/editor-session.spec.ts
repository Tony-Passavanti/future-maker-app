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

test("opens a session row when the editor mounts and closes it on leave", async ({
  page,
}) => {
  const email = `g3-session-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/([0-9a-f-]+)$/);
  const url = page.url();
  const projectId = url.split("/").pop()!;

  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(admin, email);

  // Read the resolved session id from the DOM marker that
  // EditorSessionProvider renders so the DB assertion uses the same row
  // descendant event loggers receive through context.
  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const openRowId = (await sessionMarker.getAttribute("data-session-id"))!;

  // Sanity-check the row exists and is open.
  const { data: row } = await admin
    .from("sessions")
    .select("project_id, pseudonym_id, started_at, ended_at")
    .eq("id", openRowId)
    .single();
  expect(row).toMatchObject({
    project_id: projectId,
    pseudonym_id: pseudonymId,
    ended_at: null,
  });
  expect(row?.started_at).toBeTruthy();

  const { data: sessionRows } = await admin
    .from("sessions")
    .select("id, ended_at")
    .eq("project_id", projectId)
    .eq("pseudonym_id", pseudonymId);
  expect(sessionRows).toHaveLength(1);
  expect(sessionRows?.[0]?.id).toBe(openRowId);

  // Leave the editor by clicking Back to games. The unmount fires the
  // closeEditorSession server action.
  await page.getByRole("link", { name: /back to games/i }).click();
  await expect(page).toHaveURL(/\/my-games$/);

  for (let i = 0; i < 30; i += 1) {
    const { data: row } = await admin
      .from("sessions")
      .select("ended_at")
      .eq("id", openRowId)
      .single();
    if (row?.ended_at) {
      expect(row.ended_at).toBeTruthy();
      return;
    }
    await page.waitForTimeout(100);
  }
  throw new Error("session row was not closed after leaving the editor");
});
