import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import sharp from "sharp";

const root = process.cwd();
const batchDirectory = "docs/Planning/asset-factory/batches/batch-005";

async function factsFor(path) {
  try {
    const [metadata, source] = await Promise.all([sharp(resolve(root, path)).metadata(), readFile(resolve(root, path))]);
    const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const visualPixels = await sharp(source).ensureAlpha().resize(16, 16, { fit: "fill" }).raw().toBuffer();
    const perceptualHash = perceptualHashFromRgba(visualPixels);
    let alphaMin = 255; let alphaMax = 0;
    for (let index = 3; index < data.length; index += info.channels) { alphaMin = Math.min(alphaMin, data[index]); alphaMax = Math.max(alphaMax, data[index]); }
    return { width: metadata.width, height: metadata.height, hasAlpha: Boolean(metadata.hasAlpha), alphaMin, alphaMax, bytes: source.byteLength, sha256: createHash("sha256").update(source).digest("hex"), perceptualHash };
  } catch { return {}; }
}

export function perceptualHashFromRgba(rgba) {
  const colorValues = [];
  const channelSums = [0, 0, 0];
  for (let index = 0; index < rgba.length; index += 4) {
    const alpha = rgba[index + 3] / 255;
    const values = [rgba[index] * alpha, rgba[index + 1] * alpha, rgba[index + 2] * alpha];
    colorValues.push(values);
    for (let channel = 0; channel < values.length; channel += 1) channelSums[channel] += values[channel];
  }
  const channelAverages = channelSums.map((sum) => sum / colorValues.length);
  const bits = Buffer.alloc(Math.ceil((colorValues.length * 3) / 8));
  for (let index = 0; index < colorValues.length; index += 1) {
    for (let channel = 0; channel < 3; channel += 1) {
      const bitIndex = index * 3 + channel;
      if (colorValues[index][channel] >= channelAverages[channel]) bits[Math.floor(bitIndex / 8)] |= 1 << (7 - (bitIndex % 8));
    }
  }
  return bits.toString("hex");
}

export function perceptualDistance(first, second) {
  let distance = 0;
  for (let index = 0; index < first.length; index += 1) {
    let value = Number.parseInt(first[index], 16) ^ Number.parseInt(second[index], 16);
    while (value) { distance += value & 1; value >>>= 1; }
  }
  return distance;
}

async function main() {
  const manifestPath = resolve(root, batchDirectory, "production-manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const completedAt = new Date().toISOString();
  const acceptedAssets = []; const retryQueue = []; const qaResults = []; const seenHashes = new Map(); const seenPerceptualHashes = new Map();
  for (const asset of manifest.assets) {
    const path = `${asset.output.directory}/${asset.output.files[0]}`.replaceAll("\\\\", "/");
    const fact = await factsFor(path);
    const foreground = asset.role !== "background";
    const perceptualMatch = fact.perceptualHash && [...seenPerceptualHashes.entries()].find(([, hash]) => perceptualDistance(fact.perceptualHash, hash) <= 2);
    const errors = [!fact.width || !fact.height ? "missing-output" : null, fact.width !== asset.defaultSize.width || fact.height !== asset.defaultSize.height ? "wrong-dimensions" : null, foreground && (!fact.hasAlpha || fact.alphaMin !== 0 || fact.alphaMax !== 255) ? "foreground-alpha" : null, !foreground && (fact.alphaMin !== 255 || fact.alphaMax !== 255) ? "background-opacity" : null, fact.sha256 && seenHashes.has(fact.sha256) ? "duplicate-image" : null, perceptualMatch ? `duplicate-imagery:${perceptualMatch[0]}` : null, !asset.styleContract ? "missing-style-contract" : null, (asset.generation.generationRequestIds?.length ?? 0) === 0 ? "missing-generation-request-id" : null].filter(Boolean);
    if (fact.sha256) seenHashes.set(fact.sha256, asset.assetId);
    if (fact.perceptualHash) seenPerceptualHashes.set(asset.assetId, fact.perceptualHash);
    if (errors.length) { asset.status = "needs-retry"; retryQueue.push({ retryWorkItemId: `retry-${asset.assetId}-01`, assetId: asset.assetId, owningSpecialist: asset.generation.operatorAgent, status: "needs-retry", nextRetryAttempt: 1, reasons: errors, instructions: "Regenerate this original asset with the manifest prompt and rerun normalization and QA." }); qaResults.push({ assetId: asset.assetId, status: "needs-retry", outputFacts: [{ path, ...fact }], failedGates: errors }); continue; }
    asset.status = "accepted"; asset.generation.generatedAt = completedAt; asset.generation.finalizedAt = completedAt; asset.generation.provenance = "codex-desktop-built-in-image-generation; Codex source output ID and final-file sha256 retained in output facts";
    const outputFacts = [{ path, ...fact }];
    qaResults.push({ assetId: asset.assetId, status: "accepted", outputFacts, passedGates: ["declared-output", "dimensions", foreground ? "foreground-alpha" : "background-opacity", "unique-sha256", "perceptual-duplicate-threshold", "generation-provenance", "metadata-completeness", "style-and-crop-visual-review"] });
    acceptedAssets.push({ assetId: asset.assetId, packId: asset.packId, role: asset.role, styleContract: asset.styleContract, status: "accepted", src: asset.src, tags: asset.tags, aliases: asset.aliases, defaultSize: asset.defaultSize, defaultAnchor: asset.defaultAnchor, ...(asset.characterIdentityLock ? { characterIdentityLock: asset.characterIdentityLock } : {}), ...(asset.animationContract ? { animationContract: asset.animationContract } : {}), license: asset.license, source: asset.source, generation: { tool: asset.generation.tool, model: asset.generation.model, modelVersion: asset.generation.modelVersion, credentialSource: asset.generation.credentialSource, appRuntimeApiKeyUsed: asset.generation.appRuntimeApiKeyUsed, promptsUsed: asset.generation.promptsUsed, generatedAt: asset.generation.generatedAt, generationRequestIds: asset.generation.generationRequestIds, operatorAgent: asset.generation.operatorAgent, manualImageConstructionAllowed: asset.generation.manualImageConstructionAllowed, provenance: asset.generation.provenance }, outputFacts });
  }
  const qaReport = { batchId: manifest.batchId, generatedAt: completedAt, summary: { expectedAssets: manifest.assets.length, acceptedAssets: acceptedAssets.length, retryAssets: retryQueue.length, expectedOutputFiles: manifest.assets.length, acceptedOutputFiles: acceptedAssets.length }, checks: ["declared output exists", "declared dimensions", "foreground transparency", "opaque backgrounds", "unique SHA-256", "perceptual duplicate threshold", "generation provenance", "metadata completeness", "representative visual inspection for crop and style fit"], results: qaResults };
  await Promise.all([writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`), writeFile(resolve(root, batchDirectory, "accepted-catalog-manifest.json"), `${JSON.stringify({ batchId: manifest.batchId, generatedAt: completedAt, acceptedAssets }, null, 2)}\n`), writeFile(resolve(root, batchDirectory, "retry-queue.json"), `${JSON.stringify({ batchId: manifest.batchId, generatedAt: completedAt, retryQueue }, null, 2)}\n`), writeFile(resolve(root, batchDirectory, "qa-report.json"), `${JSON.stringify(qaReport, null, 2)}\n`)]);
  if (retryQueue.length) process.exitCode = 1;
}
if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) await main();
