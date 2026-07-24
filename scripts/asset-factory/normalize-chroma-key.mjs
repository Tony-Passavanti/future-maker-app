import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";

import sharp from "sharp";

export async function normalizeChromaKey({ input, output, width, height }) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let index = 0; index < data.length; index += info.channels) {
    const [red, green, blue] = data.subarray(index, index + 3);
    if (red >= 220 && green <= 40 && blue >= 220) {
      data[index + 3] = 0;
    }
  }
  await mkdir(dirname(output), { recursive: true });
  await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .resize(width, height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(output);
}
