import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { createRenderFrame } from "./render";
import { createRuntimeState } from "./runtime";

describe("V1 game render frame", () => {
  it("sorts primitives by layer and scene order", () => {
    const document = createDefaultGameDocument();
    const runtime = createRuntimeState(document);

    const frame = createRenderFrame(document, runtime);

    expect(frame.backgroundColor).toBe("#dff7ff");
    expect(frame.items[0]).toEqual(
      expect.objectContaining({
        id: "garden-bed",
        type: "primitive",
        layer: 0,
      }),
    );
    expect(frame.items.at(-1)).toEqual(
      expect.objectContaining({
        id: "guide-npc",
        layer: 10,
      }),
    );
  });

  it("preserves valid asset render items", () => {
    const document = createDefaultGameDocument();

    const frame = createRenderFrame(document, createRuntimeState(document));

    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player",
          type: "asset",
          assetId: "hero-sprite",
          src: "/game-engine-samples/hero.png",
          animation: "idle",
          opacity: 1,
        }),
      ]),
    );
    expect(
      readPngStats(join(process.cwd(), "public/game-engine-samples/hero.png")),
    ).toEqual({
      width: 16,
      height: 16,
      hasNonTransparentPixel: true,
    });
  });
});

const readPngStats = (
  filePath: string,
): { width: number; height: number; hasNonTransparentPixel: boolean } => {
  const buffer = readFileSync(filePath);
  const signature = buffer.subarray(0, 8);
  expect([...signature]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = -1;
  const idatChunks: Buffer[] = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    const data = buffer.subarray(offset + 8, offset + 8 + length);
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

  expect(colorType).toBe(6);
  const rgba = inflateSync(Buffer.concat(idatChunks));
  const rowLength = 1 + width * 4;
  let hasNonTransparentPixel = false;

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowLength;
    expect(rgba[rowStart]).toBe(0);
    for (let x = 0; x < width; x++) {
      const alpha = rgba[rowStart + 1 + x * 4 + 3];
      if (alpha > 0) {
        hasNonTransparentPixel = true;
      }
    }
  }

  return { width, height, hasNonTransparentPixel };
};
