import { randomUUID } from "node:crypto";
import { inflateSync } from "node:zlib";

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

test("renders the Pixi starter preview", async ({ page }) => {
  const email = `pixi-preview-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

  const preview = page.getByLabel("Playable Pixi game preview");
  const canvas = page.getByTestId("game-engine-canvas-host").locator("canvas");

  await expect(preview).toBeVisible();
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(() =>
      canvas.evaluate((node: HTMLCanvasElement) => ({
        height: node.height,
        width: node.width,
      })),
    )
    .toEqual({ height: 1280, width: 1920 });

  const screenshot = await canvas.screenshot();

  expect(
    hasOpaqueColorNear(screenshot, { red: 185, green: 133, blue: 79 }),
  ).toBe(true);
});

const hasOpaqueColorNear = (
  png: Buffer,
  expected: { red: number; green: number; blue: number },
): boolean => {
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = -1;
  const idatChunks: Buffer[] = [];

  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString("ascii");
    const data = png.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    }
    if (type === "IDAT") {
      idatChunks.push(data);
    }
    if (type === "IEND") {
      break;
    }
  }

  const bytesPerPixel = colorType === 6 ? 4 : 3;
  expect([2, 6]).toContain(colorType);

  const rgba = inflateSync(Buffer.concat(idatChunks));
  const rowLength = 1 + width * bytesPerPixel;
  let previousRow: Buffer<ArrayBufferLike> = Buffer.alloc(width * bytesPerPixel);

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowLength;
    const row = decodePngScanline(
      rgba[rowStart],
      rgba.subarray(rowStart + 1, rowStart + rowLength),
      previousRow,
      bytesPerPixel,
    );

    for (let x = 0; x < width; x++) {
      const pixelStart = x * bytesPerPixel;
      const alpha = colorType === 6 ? row[pixelStart + 3] : 255;
      if (
        alpha > 0 &&
        Math.abs(row[pixelStart] - expected.red) <= 4 &&
        Math.abs(row[pixelStart + 1] - expected.green) <= 4 &&
        Math.abs(row[pixelStart + 2] - expected.blue) <= 4
      ) {
        return true;
      }
    }

    previousRow = row;
  }

  return false;
};

const decodePngScanline = (
  filterType: number,
  filtered: Buffer<ArrayBufferLike>,
  previousRow: Buffer<ArrayBufferLike>,
  bytesPerPixel: number,
): Buffer<ArrayBufferLike> => {
  const row = Buffer.alloc(filtered.length);

  for (let index = 0; index < filtered.length; index++) {
    const left = index >= bytesPerPixel ? row[index - bytesPerPixel] : 0;
    const up = previousRow[index] ?? 0;
    const upLeft =
      index >= bytesPerPixel ? (previousRow[index - bytesPerPixel] ?? 0) : 0;
    const value = filtered[index];

    if (filterType === 0) {
      row[index] = value;
      continue;
    }
    if (filterType === 1) {
      row[index] = (value + left) & 0xff;
      continue;
    }
    if (filterType === 2) {
      row[index] = (value + up) & 0xff;
      continue;
    }
    if (filterType === 3) {
      row[index] = (value + Math.floor((left + up) / 2)) & 0xff;
      continue;
    }
    if (filterType === 4) {
      row[index] = (value + paethPredictor(left, up, upLeft)) & 0xff;
      continue;
    }

    throw new Error(`Unsupported PNG filter type: ${filterType}`);
  }

  return row;
};

const paethPredictor = (left: number, up: number, upLeft: number): number => {
  const estimate = left + up - upLeft;
  const leftDistance = Math.abs(estimate - left);
  const upDistance = Math.abs(estimate - up);
  const upLeftDistance = Math.abs(estimate - upLeft);

  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) {
    return left;
  }
  if (upDistance <= upLeftDistance) {
    return up;
  }
  return upLeft;
};
