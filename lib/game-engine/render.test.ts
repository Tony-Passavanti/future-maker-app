import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync, inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { createRenderFrame } from "./render";
import { createRuntimeState } from "./runtime";

describe("V1 game render frame", () => {
  it("sorts primitives by layer and scene order", () => {
    const document = createDefaultGameDocument();
    const runtime = createRuntimeState(document);

    const frame = createRenderFrame(document, runtime);

    expect(frame.backgroundColor).toBe("#2b7158");
    expect(frame.items[0]).toEqual(
      expect.objectContaining({
        id: "grove-backdrop",
        type: "asset",
        layer: -20,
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
          src: "/game-engine-samples/nova-hero.png",
          animation: "idle",
          opacity: 1,
        }),
        expect.objectContaining({
          id: "grove-backdrop",
          type: "asset",
          assetId: "grove-background",
          src: "/game-engine-samples/crystal-grove-background.png",
        }),
      ]),
    );
    expect(
      readPngStats(
        join(process.cwd(), "public/game-engine-samples/nova-hero.png"),
      ),
    ).toEqual({
      width: 64,
      height: 64,
      hasNonTransparentPixel: true,
    });
    expect(
      readPngStats(
        join(
          process.cwd(),
          "public/game-engine-samples/crystal-grove-background.png",
        ),
      ),
    ).toEqual({
      width: 960,
      height: 640,
      hasNonTransparentPixel: true,
    });
  });

  it("reads visible pixels from filtered RGBA PNG scanlines", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "fms-png-"));
    const filePath = join(tempDir, "filtered.png");

    try {
      writeFileSync(filePath, createFilteredRgbaPng());

      expect(readPngStats(filePath)).toEqual({
        width: 2,
        height: 1,
        hasNonTransparentPixel: true,
      });
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

const createFilteredRgbaPng = (): Buffer => {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const scanline = Buffer.from([1, 255, 0, 0, 255, 1, 0, 0, 0]);

  return Buffer.concat([
    signature,
    createPngChunk("IHDR", ihdr),
    createPngChunk("IDAT", deflateSync(scanline)),
    createPngChunk("IEND", Buffer.alloc(0)),
  ]);
};

const createPngChunk = (type: string, data: Buffer): Buffer => {
  const chunk = Buffer.alloc(12 + data.length);
  const typeBuffer = Buffer.from(type, "ascii");
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(
    crc32(Buffer.concat([typeBuffer, data])),
    8 + data.length,
  );
  return chunk;
};

const crc32 = (buffer: Buffer): number => {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
};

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
  const bytesPerPixel = 4;
  let previousRow: Buffer<ArrayBufferLike> = Buffer.alloc(
    width * bytesPerPixel,
  );
  let hasNonTransparentPixel = false;

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowLength;
    const filterType = rgba[rowStart];
    const row = decodePngScanline(
      filterType,
      rgba.subarray(rowStart + 1, rowStart + rowLength),
      previousRow,
      bytesPerPixel,
    );

    for (let x = 0; x < width; x++) {
      const alpha = row[x * 4 + 3];
      if (alpha > 0) {
        hasNonTransparentPixel = true;
      }
    }
    previousRow = row;
  }

  return { width, height, hasNonTransparentPixel };
};

const decodePngScanline = (
  filterType: number,
  filtered: Buffer<ArrayBufferLike>,
  previousRow: Buffer<ArrayBufferLike>,
  bytesPerPixel: number,
): Buffer<ArrayBufferLike> => {
  const row = Buffer.alloc(filtered.length);

  for (let i = 0; i < filtered.length; i++) {
    const left = i >= bytesPerPixel ? row[i - bytesPerPixel] : 0;
    const up = previousRow[i] ?? 0;
    const upLeft =
      i >= bytesPerPixel ? (previousRow[i - bytesPerPixel] ?? 0) : 0;
    const value = filtered[i];

    if (filterType === 0) {
      row[i] = value;
      continue;
    }
    if (filterType === 1) {
      row[i] = (value + left) & 0xff;
      continue;
    }
    if (filterType === 2) {
      row[i] = (value + up) & 0xff;
      continue;
    }
    if (filterType === 3) {
      row[i] = (value + Math.floor((left + up) / 2)) & 0xff;
      continue;
    }
    if (filterType === 4) {
      row[i] = (value + paethPredictor(left, up, upLeft)) & 0xff;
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
