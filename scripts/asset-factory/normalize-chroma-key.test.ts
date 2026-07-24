import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { normalizeChromaKey } from "./normalize-chroma-key.mjs";

describe("normalizeChromaKey", () => {
  it("makes a magenta background transparent without changing the subject", async () => {
    const directory = await mkdtemp(join(tmpdir(), "batch-004-normalize-"));
    const input = join(directory, "source.png");
    const output = join(directory, "normalized.png");

    await sharp({
      create: { width: 3, height: 1, channels: 4, background: "#ff00ff" },
    })
      .composite([
        { input: Buffer.from([230, 25, 230, 255]), raw: { width: 1, height: 1, channels: 4 }, left: 1, top: 0 },
        { input: Buffer.from([255, 190, 30, 255]), raw: { width: 1, height: 1, channels: 4 }, left: 2, top: 0 },
      ])
      .png()
      .toFile(input);

    await normalizeChromaKey({ input, output, width: 3, height: 1 });
    const pixels = await sharp(await readFile(output)).raw().toBuffer();

    expect([...pixels]).toEqual([255, 0, 255, 0, 230, 25, 230, 0, 255, 190, 30, 255]);
    await rm(directory, { recursive: true, force: true });
  });
});
