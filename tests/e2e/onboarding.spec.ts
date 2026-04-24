import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

test("new parent completes onboarding and lands on /my-account", async ({
  page,
}) => {
  const email = `e2e-${randomUUID()}@fms.local`;
  const password = "correct-horse-battery-staple";

  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();

  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption("2014");

  // Defaults: basic_analytics + ai_logging pre-checked; research opt-ins off.
  // Submit with defaults.
  await page.getByRole("button", { name: /continue/i }).click();

  await expect(page).toHaveURL(/\/my-account$/);
  await expect(page.getByRole("heading", { name: /my account/i })).toBeVisible();

  // The access-token cookie issued post-onboarding must carry the custom
  // claims injected by public.custom_access_token_hook. If pseudonym_id is
  // missing, the parent's session predates setActiveChild and the action
  // forgot to refresh it.
  const cookies = await page.context().cookies();
  const chunks = cookies
    .filter((c) => c.name.startsWith("sb-") && c.name.includes("auth-token") && !c.name.endsWith("code-verifier"))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => c.value);
  expect(chunks.length).toBeGreaterThan(0);

  const raw = chunks.map((v) => decodeURIComponent(v)).join("").replace(/^base64-/, "");
  const session = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
  const [, payloadSeg] = (session.access_token as string).split(".");
  const claims = JSON.parse(
    Buffer.from(payloadSeg.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"),
  );
  expect(claims.pseudonym_id, "JWT should carry pseudonym_id after onboarding").toMatch(
    /^[0-9a-f-]{36}$/i,
  );
  expect(claims.active_child_profile_id).toMatch(/^[0-9a-f-]{36}$/i);
});
