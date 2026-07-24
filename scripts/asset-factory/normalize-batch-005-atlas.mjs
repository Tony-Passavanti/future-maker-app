import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

import sharp from "sharp";

const [input, ...assetIds] = process.argv.slice(2);
if (!input || assetIds.length !== 6) {
  throw new Error("Usage: node normalize-batch-005-atlas.mjs <atlas.png> <six asset IDs>");
}

const root = process.cwd();
const manifest = JSON.parse(await readFile(resolve(root, "docs/Planning/asset-factory/batches/batch-005/production-manifest.json"), "utf8"));
const assets = new Map(manifest.assets.map((asset) => [asset.assetId, asset]));
const metadata = await sharp(input).metadata();
const cellWidth = Math.floor((metadata.width ?? 0) / 3);
const cellHeight = Math.floor((metadata.height ?? 0) / 2);

for (let index = 0; index < assetIds.length; index += 1) {
  const asset = assets.get(assetIds[index]);
  if (!asset) throw new Error(`Unknown batch-005 asset: ${assetIds[index]}`);
  const { data, info } = await sharp(input)
    .extract({ left: (index % 3) * cellWidth, top: Math.floor(index / 3) * cellHeight, width: cellWidth, height: cellHeight })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let pixel = 0; pixel < data.length; pixel += info.channels) {
    if (data[pixel] >= 220 && data[pixel + 1] <= 40 && data[pixel + 2] >= 220) data[pixel + 3] = 0;
  }
  const output = `${asset.output.directory}/${asset.output.files[0]}`;
  await mkdir(asset.output.directory, { recursive: true });
  await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .resize(asset.defaultSize.width, asset.defaultSize.height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(output);
}
