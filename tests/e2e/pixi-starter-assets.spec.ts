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
