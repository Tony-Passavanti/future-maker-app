import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";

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

test("adds and opens a Chatty-created treasure chest", async ({ page }) => {
  const email = `pixi-chatty-chest-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);
  await expect(page.getByTestId("editor-session-id")).toHaveAttribute(
    "data-session-id",
    /\S+/,
  );

  const chatty = page.getByTestId("editor-chatty-pane");
  const previewHost = page.getByTestId("game-engine-canvas-host");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Add a treasure chest with a gem");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I added a treasure chest with a gem inside.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText("4 interactions")).toBeVisible();
  await expect(previewHost).toHaveAttribute(
    "data-container-states",
    /treasure-chest-\d+:closed/,
  );
  await expect(previewHost).toHaveAttribute("data-active-prompt", "");

  await page.getByLabel("Playable Pixi game preview").click();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(1900);
  await page.keyboard.up("ArrowRight");

  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(150);
  await page.keyboard.up("ArrowUp");

  await expect(previewHost).toHaveAttribute(
    "data-active-prompt",
    "Press Enter to Open",
    { timeout: 6000 },
  );
  await expect(page.getByTestId("game-engine-active-prompt")).toHaveText(
    "Press Enter to Open",
  );

  await page.keyboard.press("Enter");
  await expect(previewHost).toHaveAttribute(
    "data-container-states",
    /treasure-chest-\d+:open/,
  );
  await expect(previewHost).toHaveAttribute("data-collected-items", "gem-01");
  await expect(previewHost).toHaveAttribute("data-collected-item-count", "1");

  await page.keyboard.press("Enter");
  await expect(previewHost).toHaveAttribute("data-collected-items", "gem-01");
  await expect(previewHost).toHaveAttribute("data-collected-item-count", "1");
});
