import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

const password = "correct-horse-battery-staple";

async function signUpAndOnboard(page: Page, email: string) {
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

async function holdGameKeyFor(page: Page, code: string, durationMs: number) {
  await dispatchGameKey(page, "keydown", code);
  await page.waitForTimeout(durationMs);
  await dispatchGameKey(page, "keyup", code);
}

async function dispatchGameKey(
  page: Page,
  type: "keydown" | "keyup",
  code: string,
) {
  await page.evaluate(
    ({ eventType, eventCode, eventKey }) => {
      window.dispatchEvent(
        new KeyboardEvent(eventType, {
          bubbles: true,
          cancelable: true,
          code: eventCode,
          key: eventKey,
        }),
      );
    },
    { eventType: type, eventCode: code, eventKey: keyForCode(code) },
  );
}

function keyForCode(code: string) {
  if (code.startsWith("Arrow")) {
    return code;
  }

  if (code.startsWith("Key")) {
    return code.slice(3).toLowerCase();
  }

  return code;
}

test("adds and opens a Chatty-created treasure chest", async ({ page }) => {
  const email = `pixi-chatty-chest-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const starterDialog = page.getByRole("dialog", { name: /start a new game/i });
  await starterDialog
    .getByLabel(/starter idea/i)
    .fill("make a story game about a dragon who lost its fire");
  await starterDialog.getByRole("button", { name: /see plan/i }).click();
  await starterDialog.getByLabel(/game name/i).fill("Dragon Fire");
  await starterDialog.getByRole("button", { name: /make it/i }).click();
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
  await expect(page.getByText("2 interactions")).toBeVisible();
  await expect(previewHost).toHaveAttribute(
    "data-container-states",
    /treasure-chest-\d+:closed/,
  );
  await expect(previewHost).toHaveAttribute("data-active-prompt", "");

  await page.getByRole("button", { name: /play/i }).click();
  await expect(page.getByTestId("pixi-full-screen-play-mode")).toBeVisible();
  await page.getByLabel("Playable Pixi game preview").click();
  await holdGameKeyFor(page, "KeyS", 450);
  await holdGameKeyFor(page, "KeyD", 1500);

  await expect(previewHost).toHaveAttribute(
    "data-active-prompt",
    "Press Enter to Open",
    { timeout: 6000 },
  );
  await expect(page.getByTestId("game-engine-active-prompt")).toHaveText(
    "Press Enter to Open",
  );

  await holdGameKeyFor(page, "Enter", 120);
  await expect(previewHost).toHaveAttribute(
    "data-container-states",
    /treasure-chest-\d+:open/,
  );
  await expect(previewHost).toHaveAttribute("data-collected-items", "gem-01");
  await expect(previewHost).toHaveAttribute("data-collected-item-count", "1");

  await holdGameKeyFor(page, "Enter", 120);
  await expect(previewHost).toHaveAttribute("data-collected-items", "gem-01");
  await expect(previewHost).toHaveAttribute("data-collected-item-count", "1");
});
