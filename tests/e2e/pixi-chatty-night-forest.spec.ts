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

async function moveUntil(
  page: import("@playwright/test").Page,
  previewHost: import("@playwright/test").Locator,
  key: "ArrowRight" | "ArrowUp",
  predicate: (state: { x: number; y: number; sceneId: string }) => boolean,
  holdMs = 50,
) {
  for (let step = 0; step < 80; step += 1) {
    const state = await readPreviewState(previewHost);
    if (predicate(state)) {
      return;
    }

    await page.keyboard.down(key);
    await page.waitForTimeout(holdMs);
    await page.keyboard.up(key);
    await page.waitForTimeout(25);
  }

  const state = await readPreviewState(previewHost);
  throw new Error(`Timed out moving ${key}: ${JSON.stringify(state)}.`);
}

async function readPreviewState(
  previewHost: import("@playwright/test").Locator,
) {
  return {
    x: Number(await previewHost.getAttribute("data-player-x")),
    y: Number(await previewHost.getAttribute("data-player-y")),
    sceneId: (await previewHost.getAttribute("data-scene-id")) ?? "",
  };
}

test("adds a night forest scene and transitions into it", async ({ page }) => {
  test.setTimeout(120_000);

  const email = `pixi-chatty-night-forest-${randomUUID()}@fms.local`;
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
  await chatty.getByLabel("Message Chatty").fill("Add a night forest");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I added a night forest level.", { exact: true }),
  ).toBeVisible();
  await expect(previewHost).toHaveAttribute("data-scene-id", "story-starter");
  await expect(previewHost).toHaveAttribute("data-scene-background", "#8fcf7a");

  await page.getByRole("button", { name: "Play", exact: true }).click();
  const playMode = page.getByTestId("pixi-full-screen-play-mode");
  await expect(playMode).toBeVisible();
  const playPreviewHost = playMode.getByTestId("game-engine-canvas-host");
  await expect(playPreviewHost).toHaveAttribute(
    "data-scene-id",
    "story-starter",
  );

  await playMode.getByLabel("Playable Pixi game preview").click();
  await moveUntil(page, playPreviewHost, "ArrowUp", ({ y }) => y <= 112, 15);
  await moveUntil(
    page,
    playPreviewHost,
    "ArrowRight",
    ({ sceneId }) => sceneId === "night-forest-01",
    15,
  );

  await expect(playPreviewHost).toHaveAttribute(
    "data-scene-id",
    "night-forest-01",
  );
  await expect(playPreviewHost).toHaveAttribute(
    "data-scene-background",
    "#26335f",
  );
});
