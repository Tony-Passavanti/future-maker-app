import { readFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const batchDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = join(batchDirectory, "..", "..", "..", "..", "..");
const readJson = async (name) => JSON.parse(await readFile(join(batchDirectory, name), "utf8"));

const [production, qa, retryQueue, accepted, canonicalRuntimeCatalog] = await Promise.all([
  readJson("production-manifest.json"),
  readJson("qa-report.json"),
  readJson("retry-queue.json"),
  readJson("accepted-catalog-manifest.json"),
  JSON.parse(await readFile(join(repositoryRoot, "lib", "game-engine", "factoryAssetCatalog.json"), "utf8")),
]);
const runtimeCatalog = canonicalRuntimeCatalog.filter(
  (asset) => asset.batchId === "batch-003",
);

const issues = [];
let pngCount = 0;
const qaById = new Map(qa.results.map((asset) => [asset.assetId, asset]));
const productionById = new Map(production.assets.map((asset) => [asset.assetId, asset]));

for (const asset of production.assets) {
  for (const file of asset.output.files) {
    const path = join(repositoryRoot, asset.output.directory, file);
    try {
      const info = await stat(path);
      pngCount += 1;
      if (!info.isFile() || info.size === 0) issues.push(`${asset.assetId}: zero-byte or non-file output ${file}`);
      const metadata = await sharp(path).metadata();
      if (metadata.format !== "png" || metadata.width !== asset.defaultSize.width || metadata.height !== asset.defaultSize.height) issues.push(`${asset.assetId}: invalid PNG dimensions for ${file}`);
      if (asset.role !== "background" && !metadata.hasAlpha) issues.push(`${asset.assetId}: foreground output lacks transparency for ${file}`);
    } catch {
      issues.push(`${asset.assetId}: missing output ${file}`);
    }
  }
  const generation = asset.generation;
  if (generation.tool !== "codex-image-gen" || generation.model !== "gpt-image-2") issues.push(`${asset.assetId}: unexpected image-generation tool/model`);
  if (generation.credentialSource !== "codex-managed" || generation.appRuntimeApiKeyUsed !== false) issues.push(`${asset.assetId}: forbidden credential provenance`);
  if (!generation.modelVersion || !generation.generatedAt || !generation.promptSummary || !generation.generationRequestIds?.length) issues.push(`${asset.assetId}: incomplete generation metadata`);
  if (asset.license.type !== "pending-codex-image-gen-internal-prototype" || !asset.license.status?.includes("pending final rights review")) issues.push(`${asset.assetId}: incorrect license status`);
}

for (const asset of accepted.acceptedAssets) {
  const qaAsset = qaById.get(asset.assetId);
  const productionAsset = productionById.get(asset.assetId);
  if (!qaAsset || qaAsset.status !== "accepted") issues.push(`${asset.assetId}: accepted without QA acceptance`);
  if (!productionAsset || productionAsset.status !== "accepted") issues.push(`${asset.assetId}: accepted without production acceptance`);
  if (asset.source?.batchId !== "batch-003" || !asset.source.sourceNeedIds?.length || !asset.source.generationTool || !asset.source.generationModel) issues.push(`${asset.assetId}: missing accepted-catalog source provenance`);
  if (asset.defaultAnchor.x !== (asset.role === "background" ? 0 : 0.5) || asset.defaultAnchor.y !== (asset.role === "background" ? 0 : 0.5)) issues.push(`${asset.assetId}: incorrect anchor`);
}

const retryStatusById = new Map(retryQueue.items.map((item) => [item.assetId, item.status]));
for (const asset of accepted.acceptedAssets) {
  const retryStatus = retryStatusById.get(asset.assetId);
  if (retryStatus && retryStatus !== "accepted-after-retry") issues.push(`${asset.assetId}: accepted with nonterminal retry status ${retryStatus}`);
}

if (production.assets.length !== 37) issues.push(`expected 37 production assets, found ${production.assets.length}`);
if (accepted.acceptedAssets.length !== 37) issues.push(`expected 37 accepted assets, found ${accepted.acceptedAssets.length}`);
if (runtimeCatalog.length !== 37) issues.push(`expected 37 runtime catalog assets, found ${runtimeCatalog.length}`);
if (pngCount !== 61) issues.push(`expected 61 PNG files, found ${pngCount}`);
if (issues.length) {
  console.error(issues.join("\n"));
  process.exitCode = 1;
} else {
  console.log("batch-003 consistency: 37 production assets, 37 QA-accepted catalog assets, 37 runtime entries, 61 nonzero PNGs");
  console.log("generation metadata: complete; credentials: Codex-managed; app runtime API key usage: false");
  console.log("retry exclusion: passed; anchors: passed; license status: internal prototype / pending final rights review");
}
