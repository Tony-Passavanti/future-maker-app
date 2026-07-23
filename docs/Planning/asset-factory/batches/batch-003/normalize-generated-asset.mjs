/**
 * Non-creative normalization for model-generated batch-003 PNGs.
 *
 * This helper only removes a generated flat chroma background, slices an
 * explicitly requested equal-cell sheet, resizes generated pixels, pads them
 * on transparency, or center-crops a generated background. It never draws,
 * repaints, or invents production art. Sharp is already installed with the
 * repository's pinned Next.js runtime.
 */

import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";

import sharp from "sharp";

const [command, ...tokens] = process.argv.slice(2);

if (!command || command === "--help" || command === "-h") {
  console.log(`Usage:
  node normalize-generated-asset.mjs single --input FILE --output FILE --size WIDTHxHEIGHT
  node normalize-generated-asset.mjs background --input FILE --output FILE --size WIDTHxHEIGHT
  node normalize-generated-asset.mjs sheet --input FILE --outputs FILE... --size WIDTHxHEIGHT --columns N --rows N [--fixed-cell-crop RATIO]`);
  process.exit(0);
}

const options = parseOptions(tokens);
const input = requiredOption(options, "input");
const size = parseSize(requiredOption(options, "size"));

if (command === "single") {
  await saveForeground(await readRgba(input), size, requiredOption(options, "output"));
} else if (command === "background") {
  const output = requiredOption(options, "output");
  await mkdir(dirname(output), { recursive: true });
  await sharp(input)
    .resize({ width: size.width, height: size.height, fit: "cover", position: "centre" })
    .png()
    .toFile(output);
} else if (command === "sheet") {
  await normalizeSheet(input, size, options);
} else {
  throw new Error(`Unknown command: ${command}`);
}

async function normalizeSheet(inputPath, targetSize, parsedOptions) {
  const columns = parsePositiveInteger(requiredOption(parsedOptions, "columns"), "columns");
  const rows = parsePositiveInteger(requiredOption(parsedOptions, "rows"), "rows");
  const outputs = parsedOptions.outputs ?? [];
  if (outputs.length !== columns * rows) {
    throw new Error("Output count must equal columns multiplied by rows");
  }

  const metadata = await sharp(inputPath).metadata();
  if (!metadata.width || !metadata.height) throw new Error("Input dimensions are unavailable");
  const cellWidth = Math.floor(metadata.width / columns);
  const cellHeight = Math.floor(metadata.height / rows);
  const fixedCellCrop = parsedOptions["fixed-cell-crop"]?.[0];
  const cropRatio = fixedCellCrop === undefined ? undefined : Number(fixedCellCrop);

  for (let index = 0; index < outputs.length; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    let cell = await readRgba(inputPath, {
      left: column * cellWidth,
      top: row * cellHeight,
      width: cellWidth,
      height: cellHeight,
    });
    if (cropRatio !== undefined) cell = centeredCrop(cell, cropRatio);
    if (cropRatio === undefined) {
      await saveForeground(cell, targetSize, outputs[index]);
    } else {
      await saveFixedCell(cell, targetSize, outputs[index]);
    }
  }
}

async function readRgba(path, extract) {
  let pipeline = sharp(path);
  if (extract) pipeline = pipeline.extract(extract);
  const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function centeredCrop(image, ratio) {
  if (!(ratio > 0 && ratio <= 1)) throw new Error("Fixed cell crop ratio must be greater than zero and at most one");
  const width = Math.round(image.width * ratio);
  const height = Math.round(image.height * ratio);
  const left = Math.floor((image.width - width) / 2);
  const top = Math.floor((image.height - height) / 2);
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const sourceStart = ((top + y) * image.width + left) * 4;
    image.data.copy(data, y * width * 4, sourceStart, sourceStart + width * 4);
  }
  return { data, width, height };
}

function removeFlatChroma(image) {
  const data = Buffer.from(image.data);
  const border = [];
  for (let x = 0; x < image.width; x += 1) {
    border.push(pixelAt(data, image.width, x, 0), pixelAt(data, image.width, x, image.height - 1));
  }
  for (let y = 0; y < image.height; y += 1) {
    border.push(pixelAt(data, image.width, 0, y), pixelAt(data, image.width, image.width - 1, y));
  }
  const key = [0, 1, 2].map((channel) => Math.floor(border.reduce((sum, pixel) => sum + pixel[channel], 0) / border.length));

  for (let offset = 0; offset < data.length; offset += 4) {
    const red = data[offset];
    let green = data[offset + 1];
    const blue = data[offset + 2];
    const distance = Math.hypot(red - key[0], green - key[1], blue - key[2]);
    const alpha = distance <= 18 ? 0 : distance >= 150 ? 255 : Math.round((255 * (distance - 18)) / 132);
    if (alpha < 255 && green > red && green > blue) green = Math.round(green * (alpha / 255));
    data[offset + 1] = green;
    data[offset + 3] = alpha;
  }
  return { data, width: image.width, height: image.height };
}

async function saveForeground(image, target, output) {
  const keyed = removeFlatChroma(image);
  const { data, info } = await sharp(keyed.data, { raw: rgbaInfo(keyed) })
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const width = Math.max(1, Math.round(target.width * 0.86));
  const height = Math.max(1, Math.round(target.height * 0.86));
  await writeContained({ data, width: info.width, height: info.height }, { width, height }, target, output);
}

async function saveFixedCell(image, target, output) {
  const keyed = removeFlatChroma(image);
  await writeContained(keyed, target, target, output);
}

async function writeContained(image, resizeBounds, canvas, output) {
  await mkdir(dirname(output), { recursive: true });
  const { data, info } = await sharp(image.data, { raw: rgbaInfo(image) })
    .resize({ width: resizeBounds.width, height: resizeBounds.height, fit: "inside" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const remainingWidth = canvas.width - info.width;
  const remainingHeight = canvas.height - info.height;
  if (remainingWidth < 0 || remainingHeight < 0) throw new Error("Resized image exceeds target canvas");
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extend({
      top: Math.floor(remainingHeight / 2),
      bottom: Math.ceil(remainingHeight / 2),
      left: Math.floor(remainingWidth / 2),
      right: Math.ceil(remainingWidth / 2),
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(output);
}

function rgbaInfo(image) {
  return { width: image.width, height: image.height, channels: 4 };
}

function pixelAt(data, width, x, y) {
  const offset = (y * width + x) * 4;
  return [data[offset], data[offset + 1], data[offset + 2]];
}

function parseOptions(values) {
  const parsed = {};
  let key;
  for (const value of values) {
    if (value.startsWith("--")) {
      key = value.slice(2);
      parsed[key] = [];
    } else if (key) {
      parsed[key].push(value);
    } else {
      throw new Error(`Unexpected argument: ${value}`);
    }
  }
  return parsed;
}

function requiredOption(parsed, name) {
  const values = parsed[name];
  if (!values || values.length !== 1) throw new Error(`--${name} requires one value`);
  return values[0];
}

function parseSize(value) {
  const match = /^(\d+)x(\d+)$/i.exec(value);
  if (!match) throw new Error(`Invalid size: ${value}`);
  return { width: parsePositiveInteger(match[1], "width"), height: parsePositiveInteger(match[2], "height") };
}

function parsePositiveInteger(value, name) {
  const result = Number(value);
  if (!Number.isInteger(result) || result <= 0) throw new Error(`${name} must be a positive integer`);
  return result;
}
