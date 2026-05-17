import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";
test.skip(
  true,
  "Platformer editor Chatty E2E is retired on the new-engine route branch.",
);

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

test("blocks manual editor changes while Chatty is applying an edit", async ({
  page,
}) => {
  const email = `chatty-pending-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const chatty = page.getByTestId("editor-chatty-pane");
  const levelNameInput = page.getByLabel("Level 1 name");
  const colorInput = page.getByLabel("Character color");
  const saveButton = page.getByRole("button", { name: "Save" });

  await chatty
    .getByLabel("Message Chatty")
    .fill("slow make the character blue");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(levelNameInput).toBeDisabled();
  await expect(colorInput).toBeDisabled();
  await expect(saveButton).toBeDisabled();

  await expect(colorInput).toHaveValue("#2563eb");
  await expect(levelNameInput).toBeEnabled();
  await expect(colorInput).toBeEnabled();
  await expect(saveButton).toBeEnabled();
});
