import { describe, expect, it } from "vitest";

import {
  hasChromaKeyFringe,
  perceptualDistance,
  perceptualHashFromRgba,
} from "./finalize-batch-006.mjs";

const image = (right: number, left = 25) => {
  const pixels = new Uint8Array(16 * 16 * 4);
  for (let index = 0; index < 256; index += 1) {
    const value = index % 16 < 8 ? left : right;
    pixels.set([value, value, value, 255], index * 4);
  }
  return pixels;
};

describe("batch-006 perceptual duplicate QA", () => {
  it("flags close render variations but separates a different sprite composition", () => {
    expect(perceptualDistance(perceptualHashFromRgba(image(230)), perceptualHashFromRgba(image(218)))).toBeLessThanOrEqual(2);
    expect(perceptualDistance(perceptualHashFromRgba(image(230)), perceptualHashFromRgba(image(25, 230)))).toBeGreaterThan(2);
  });

  it("rejects opaque pixels that retain the magenta chroma key", () => {
    const pixels = new Uint8Array([255, 0, 255, 255, 20, 80, 200, 255]);

    expect(hasChromaKeyFringe(pixels)).toBe(true);
    expect(hasChromaKeyFringe(new Uint8Array([20, 80, 200, 255]))).toBe(false);
  });
});
