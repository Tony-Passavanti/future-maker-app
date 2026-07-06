import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Playwright doesn't auto-load .env.local the way vitest's setup file does.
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

async function pseudonymIdFor(email: string): Promise<string> {
  const admin = adminClient();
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
  return pseudo!.pseudonym_id;
}

test("My Games shows the active child's projects as cards, newest-edited first", async ({
  page,
}) => {
  const email = `e3b-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymIdFor(email);
  const olderName = `Older-${randomUUID().slice(0, 6)}`;
  const newerName = `Newer-${randomUUID().slice(0, 6)}`;

  // Seed older first, then explicitly back-date its last_edited_at so the
  // ordering doesn't depend on insert order or millisecond ties.
  await admin.from("projects").insert([
    { pseudonym_id: pseudonymId, name: olderName },
    { pseudonym_id: pseudonymId, name: newerName },
  ]);
  await admin
    .from("projects")
    .update({ last_edited_at: "2020-01-01T00:00:00Z" })
    .eq("name", olderName);

  await page.goto("/my-games");

  const titles = await page
    .locator("[data-slot='card-title']")
    .allTextContents();
  expect(titles).toEqual([newerName, olderName]);

  const newerCard = page.getByRole("listitem").filter({ hasText: newerName });
  await expect(newerCard.getByText(/last edited/i)).toBeVisible();
  await newerCard.hover();
  await expect(
    newerCard.getByRole("link", { name: `Open ${newerName}` }),
  ).toBeVisible();
});

test("My Games reveals card actions only on hover without resizing the card", async ({
  page,
}) => {
  const email = `my-games-hover-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymIdFor(email);
  const firstName = `Hover-A-${randomUUID().slice(0, 6)}`;
  const secondName = `Hover-B-${randomUUID().slice(0, 6)}`;
  await admin.from("projects").insert([
    { pseudonym_id: pseudonymId, name: firstName },
    { pseudonym_id: pseudonymId, name: secondName },
  ]);

  await page.goto("/my-games");
  await page.mouse.move(0, 0);
  const firstCard = page.getByRole("listitem").filter({ hasText: firstName });
  const secondCard = page.getByRole("listitem").filter({ hasText: secondName });
  const firstOpen = firstCard.getByRole("link", {
    name: `Open ${firstName}`,
    includeHidden: true,
  });
  const firstDelete = firstCard.getByRole("button", {
    name: `Delete ${firstName}`,
    includeHidden: true,
  });
  const secondOpen = secondCard.getByRole("link", {
    name: `Open ${secondName}`,
    includeHidden: true,
  });
  const firstActions = firstOpen.locator("xpath=..");
  const secondActions = secondOpen.locator("xpath=..");

  await expect(firstActions).toHaveCSS("opacity", "0");
  await expect(secondActions).toHaveCSS("opacity", "0");
  const beforeHoverBox = await firstCard.boundingBox();
  expect(beforeHoverBox).not.toBeNull();

  await firstCard.hover();

  await expect(firstOpen).toBeVisible();
  await expect(firstDelete).toBeVisible();
  await expect(firstActions).toHaveCSS("opacity", "1");
  await expect(secondActions).toHaveCSS("opacity", "0");
  const afterHoverBox = await firstCard.boundingBox();
  const openBox = await firstOpen.boundingBox();
  const deleteBox = await firstDelete.boundingBox();
  expect(afterHoverBox).not.toBeNull();
  expect(openBox).not.toBeNull();
  expect(deleteBox).not.toBeNull();
  expect(Math.abs(afterHoverBox!.height - beforeHoverBox!.height)).toBeLessThanOrEqual(
    1,
  );
  expect(openBox!.x).toBeLessThan(deleteBox!.x);
  expect(Math.abs(openBox!.y - deleteBox!.y)).toBeLessThanOrEqual(2);

  await secondCard.hover();
  await expect(secondOpen).toBeVisible();
  await expect(firstActions).toHaveCSS("opacity", "0");
  await expect(secondActions).toHaveCSS("opacity", "1");
});

test.describe("touch My Games cards", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("My Games keeps card actions visible on touch screens", async ({ page }) => {
    const email = `my-games-touch-${randomUUID()}@fms.local`;
    await signUpAndOnboard(page, email);

    const admin = adminClient();
    const pseudonymId = await pseudonymIdFor(email);
    const projectName = `Touch-${randomUUID().slice(0, 6)}`;
    await admin.from("projects").insert({
      pseudonym_id: pseudonymId,
      name: projectName,
    });

    await page.goto("/my-games");
    const card = page.getByRole("listitem").filter({ hasText: projectName });
    const open = card.getByRole("link", {
      name: `Open ${projectName}`,
      includeHidden: true,
    });
    const actions = open.locator("xpath=..");

    await expect(actions).toHaveCSS("opacity", "1");
    await expect(open).toBeVisible();
    await card.getByRole("button", { name: `Delete ${projectName}` }).click();
    await expect(
      page.getByRole("dialog", { name: `Delete ${projectName}` }),
    ).toBeVisible();
  });
});

test("My Games shows an empty state when the active child has no projects", async ({
  page,
}) => {
  const email = `e3b-empty-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await expect(page.getByText("Ready to make your first game?")).toBeVisible();
  await expect(
    page.getByText(
      "Start with a top-down adventure and shape it in the editor.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /new game/i })).toBeVisible();
});

test("My Games deletes a project after confirmation", async ({ page }) => {
  const email = `my-games-delete-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymIdFor(email);
  const keepName = `Keep-${randomUUID().slice(0, 6)}`;
  const deleteName = `Delete-${randomUUID().slice(0, 6)}`;
  await admin.from("projects").insert([
    { pseudonym_id: pseudonymId, name: keepName },
    { pseudonym_id: pseudonymId, name: deleteName },
  ]);

  await page.goto("/my-games");
  const deleteCard = page.getByRole("listitem").filter({ hasText: deleteName });
  await deleteCard.hover();
  await deleteCard.getByRole("button", { name: `Delete ${deleteName}` }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${deleteName}` });
  await expect(
    dialog.getByText("This permanently deletes the game."),
  ).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    dialog.getByRole("button", { name: "Close delete confirmation" }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: "Delete game" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("button", { name: "Close delete confirmation" }),
  ).toBeFocused();
  await dialog.getByRole("button", { name: "Delete game" }).click();

  await expect(page.getByText(deleteName)).toHaveCount(0);
  await expect(page.getByText(keepName)).toBeVisible();

  const { count } = await admin
    .from("projects")
    .select("*", { count: "exact", head: true })
    .eq("pseudonym_id", pseudonymId);
  expect(count).toBe(1);
});
