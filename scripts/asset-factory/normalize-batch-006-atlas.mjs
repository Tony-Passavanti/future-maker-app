import { execFile as execFileCallback } from "node:child_process";
import { access, copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

import sharp from "sharp";

const execFile = promisify(execFileCallback);
const root = process.cwd();
const batchDirectory = "docs/Planning/asset-factory/batches/batch-006";
const generatedSourceRoot = process.env.BATCH_006_GENERATED_SOURCE_ROOT;
const codexHome = process.env.CODEX_HOME ?? join(homedir(), ".codex");
const chromaKeyHelper = join(codexHome, "skills", ".system", "imagegen", "scripts", "remove_chroma_key.py");
const backgroundIds = ["book-nook-bonus-bay", "button-bot-boardwalk", "candle-castle-circuit", "cupcake-canyon-course", "driftwood-dice-docks", "felt-fort-festival", "gingerbread-gear-garden", "inkwell-island-arcade", "jigsaw-junction", "kaleidoscope-kiosk-kingdom", "music-box-metro", "paper-plane-promenade"];
const sourceIds = [
  "exec-6d06a728-5758-4a6b-8aed-e151b5fac6d9", "exec-b029220c-8f37-4287-abe8-377f0290791b", "exec-31bf99bb-de6c-4288-a7a7-5422f3229c86", "exec-1f14ce88-9deb-4ef9-8f58-e49b6278606a", "exec-e41d2b6f-b243-47ef-82ff-f9a32f3e687b", "exec-e8eddadb-b41c-4bc8-9d92-b6488751d821", "exec-cbdb7b97-ac48-40e1-be56-3e63c1493d9f", "exec-8f88e23c-59b8-46d7-b26c-407d21bceef7", "exec-4b23954c-3f09-466d-8065-d875590c094e", "exec-120c3603-c784-4da3-81cd-d99809e1ff58", "exec-f690321c-aa59-4797-b246-9a6aa5c4cd1d", "exec-c0f7e235-879c-4068-93c3-2606c926af4b",
  "exec-ac7712db-dbc5-476c-a4b2-beb92814963c", "exec-9e8538c6-08da-4faa-a8a1-3ebefa9a0048", "exec-c5d9b49c-702b-40a0-a218-ff1388f111af", "exec-4e5e3c9f-18a5-4a22-be33-3f198cf40c6a", "exec-a2ab3f5b-d6c4-429e-b1c7-f7c719bc0eb9", "exec-d0b07710-e36a-489c-94e8-772f7c0196e6", "exec-8544cd28-021d-4d71-9cb9-df23a2df2da4", "exec-444268d9-1263-403e-96b0-4ff49201e260", "exec-728620dd-62e1-4474-ba3b-5def3bacc04c", "exec-1bcede4d-a4d2-4a29-8584-747d6821f493", "exec-219741b8-dcd0-428c-8b29-eb55eefd2d19", "exec-3cb39f9a-3069-4d1a-90a8-73c999568ac1", "exec-485380ea-f4d5-4aa2-8373-deb63dbbec2f", "exec-65dbd8ae-b808-414b-8fbc-2ed2fea7d95e",
];

const normalizeForeground = async (input, output, width, height) => {
  const matte = `${input}.alpha.png`;
  try {
    await access(chromaKeyHelper).catch(() => { throw new Error(`Missing Codex imagegen chroma-key helper at ${chromaKeyHelper}. Set CODEX_HOME to restore batch-006 assets.`); });
    await execFile("python", [
      chromaKeyHelper,
      "--input", input, "--out", matte, "--key-color", "#ff00ff", "--soft-matte",
      "--transparent-threshold", "18", "--opaque-threshold", "170", "--edge-contract", "1", "--despill", "--force",
    ]);
    await sharp(matte).resize(width, height, { fit: "contain", withoutEnlargement: false }).png().toFile(output);
  } finally { await rm(matte, { force: true }); }
};

const manifest = JSON.parse(await readFile(resolve(root, batchDirectory, "production-manifest.json"), "utf8"));
const rawDirectory = resolve(root, batchDirectory, "raw-sources");
await mkdir(rawDirectory, { recursive: true });
const staleIntermediates = (await readdir(rawDirectory)).filter((name) => /-cell-[0-5]\.png(?:\.alpha\.png)?$/.test(name));
await Promise.all(staleIntermediates.map((name) => rm(resolve(rawDirectory, name), { force: true })));
await Promise.all(sourceIds.map(async (sourceId) => {
  const rawSource = resolve(rawDirectory, `${sourceId}.png`);
  try { await access(rawSource); } catch {
    if (!generatedSourceRoot) throw new Error(`Missing retained raw source ${rawSource}. Set BATCH_006_GENERATED_SOURCE_ROOT only to bootstrap it from the original Codex output directory.`);
    await copyFile(resolve(generatedSourceRoot, `${sourceId}.png`), rawSource);
  }
}));
for (let index = 0; index < backgroundIds.length; index += 1) {
  const asset = manifest.assets[index];
  const output = resolve(root, asset.output.directory, asset.output.files[0]);
  await mkdir(resolve(root, asset.output.directory), { recursive: true });
  await sharp(resolve(rawDirectory, `${sourceIds[index]}.png`)).removeAlpha().resize(640, 480, { fit: "fill" }).png().toFile(output);
}
for (let group = 0; group < 14; group += 1) {
  const sourceId = sourceIds[12 + group];
  const input = resolve(rawDirectory, `${sourceId}.png`);
  const metadata = await sharp(input).metadata();
  const cellWidth = Math.floor(metadata.width / 3); const cellHeight = Math.floor(metadata.height / 2);
  for (let cell = 0; cell < 6; cell += 1) {
    const asset = manifest.assets[12 + group * 6 + cell];
    const output = resolve(root, asset.output.directory, asset.output.files[0]);
    const cropped = resolve(rawDirectory, `${sourceId}-cell-${cell}.png`);
    await mkdir(resolve(root, asset.output.directory), { recursive: true });
    try {
      await sharp(input).extract({ left: (cell % 3) * cellWidth, top: Math.floor(cell / 3) * cellHeight, width: cellWidth, height: cellHeight }).png().toFile(cropped);
      await normalizeForeground(cropped, output, asset.defaultSize.width, asset.defaultSize.height);
    } finally { await rm(cropped, { force: true }); }
  }
}
await writeFile(resolve(root, batchDirectory, "normalization-report.json"), `${JSON.stringify({ batchId: manifest.batchId, rawSourceCount: sourceIds.length, normalizedOutputCount: manifest.assets.length, backgroundNormalization: "resize to opaque 640x480", foregroundNormalization: "3x2 deterministic crop, chroma-key alpha extraction, contain resize" }, null, 2)}\n`);
