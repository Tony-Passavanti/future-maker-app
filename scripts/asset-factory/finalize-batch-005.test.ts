import { describe, expect, it } from "vitest";

import {
  perceptualDistance,
  perceptualHashFromRgba,
} from "./finalize-batch-005.mjs";

const createImage = (rightBrightness: number, leftBrightness = 30) => {
  const pixels = new Uint8Array(16 * 16 * 4);
  for (let index = 0; index < 16 * 16; index += 1) {
    const brightness = index % 16 < 8 ? leftBrightness : rightBrightness;
    pixels.set([brightness, brightness, brightness, 255], index * 4);
  }
  return pixels;
};

describe("batch-005 perceptual duplicate QA", () => {
  it("groups a small visual variation while separating a distinct image", () => {
    const baseline = perceptualHashFromRgba(createImage(220));
    const nearDuplicate = perceptualHashFromRgba(createImage(210));
    const distinct = perceptualHashFromRgba(createImage(30, 220));

    expect(perceptualDistance(baseline, nearDuplicate)).toBeLessThanOrEqual(2);
    expect(perceptualDistance(baseline, distinct)).toBeGreaterThan(2);
  });
});
