import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "correct-horse-battery-staple";

async function signUpAndOnboard(
  page: import("@playwright/test").Page,
  email: string,
  waitForRedirect = true,
) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption("2014");
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(
    page.getByRole("heading", { name: "My Account" }),
  ).toBeVisible({ timeout: 15_000 });
  if (waitForRedirect) {
    await expect(page).toHaveURL(/\/my-account$/);
  }
}

test("renders the starter forest with bundled visual assets", async ({
  page,
}) => {
  const assetWarnings: string[] = [];
  page.on("console", (message) => {
    if (
      message.type() === "warning" &&
      message.text().includes("Failed to load Pixi asset texture")
    ) {
      assetWarnings.push(message.text());
    }
  });
  const email = `pixi-starter-assets-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const previewHost = page.getByTestId("game-engine-canvas-host");
  const canvas = previewHost.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(previewHost).toHaveAttribute(
    "data-scene-id",
    "forest-crossing",
    { timeout: 15000 },
  );
  await expect
    .poll(async () =>
      canvas.evaluate((element: HTMLCanvasElement) => ({
        height: element.height,
        width: element.width,
      })),
    )
    .toEqual({
      height: 640,
      width: 960,
    });
  await expect(previewHost).toHaveAttribute("data-viewport-width", "960");
  await expect(previewHost).toHaveAttribute("data-viewport-height", "640");
  await expect(previewHost).toHaveAttribute("data-camera-x", "0");

  await page.getByLabel("Playable Pixi game preview").click();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(2300);
  await page.keyboard.up("ArrowRight");

  await expect
    .poll(async () => Number(await previewHost.getAttribute("data-camera-x")))
    .toBeGreaterThan(0);

  await page.waitForTimeout(500);
  expect(assetWarnings).toEqual([]);
});

test("renders compatible shared art for an adventure starter", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const assetWarnings: string[] = [];
  const loadedAdventureAssets = new Set<string>();
  page.on("console", (message) => {
    if (
      message.type() === "warning" &&
      message.text().includes("Failed to load Pixi asset texture")
    ) {
      assetWarnings.push(message.text());
    }
  });
  page.on("response", (response) => {
    for (const assetId of [
      "moon-garden-helper-01",
      "star-seed-01",
      "moon-gate-01",
    ]) {
      if (response.ok() && response.url().includes(assetId)) {
        loadedAdventureAssets.add(assetId);
      }
    }
  });

  const email = `pixi-adventure-assets-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email, false);
  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "make a fairy quest where I find a silver key and open the garden gate",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Garden Key");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 45_000 });

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost.locator("canvas")).toBeVisible();
  await expect(previewHost).toHaveAttribute(
    "data-scene-id",
    "key-door-starter",
  );
  await expect
    .poll(() => [...loadedAdventureAssets].sort())
    .toEqual([
      "moon-garden-helper-01",
      "moon-gate-01",
      "star-seed-01",
    ]);
  expect(assetWarnings).toEqual([]);
});

test("renders presentation icons while keeping arcade HUD text usable", async ({
  page,
}) => {
  test.setTimeout(90_000);
  let failScoreIcon = false;
  await page.route("**/recycle-score-icon-01.png", async (route) => {
    if (failScoreIcon) {
      await route.abort();
      return;
    }
    await route.continue();
  });

  const email = `pixi-presentation-assets-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email, false);
  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Sky Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 15_000 });

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-arcade-score", "0");
  await expect(previewHost).toHaveAttribute("data-arcade-lives", "3");
  await expect(page.getByText("Score 0", { exact: true })).toBeVisible();
  await expect(page.getByText("Lives 3", { exact: true })).toBeVisible();
  await expect(page.getByTestId("arcade-lives-icon")).toBeVisible();

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Make it a rooftop recycling game");
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText("I gave your game a rooftop look.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("arcade-score-icon")).toBeVisible();
  await expect(page.getByTestId("arcade-lives-icon")).toBeVisible();

  await chatty.getByLabel("Message Chatty").fill("Set the timer to 45 seconds");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(page.getByText(/^Time [1-4][0-9]s$/)).toBeVisible();
  await expect(page.getByTestId("arcade-score-icon")).toHaveJSProperty(
    "complete",
    true,
  );
  await expect(page.getByTestId("arcade-lives-icon")).toHaveJSProperty(
    "complete",
    true,
  );

  failScoreIcon = true;
  await page.reload();
  await expect(previewHost).toHaveAttribute("data-arcade-score", "0");
  await expect(page.getByTestId("arcade-score-icon")).toHaveCount(0);
  await expect(page.getByTestId("arcade-lives-icon")).toBeVisible();
  await expect(page.getByText("Score 0", { exact: true })).toBeVisible();
  await expect(page.getByText("Lives 3", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Time [1-4][0-9]s$/)).toBeVisible();
});
