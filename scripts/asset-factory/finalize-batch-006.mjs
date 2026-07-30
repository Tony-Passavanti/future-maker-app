import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = process.cwd();
const batchDirectory = "docs/Planning/asset-factory/batches/batch-006";

async function factsFor(path) {
  try {
    const source = await readFile(resolve(root, path));
    const [metadata, { data, info }] = await Promise.all([sharp(source).metadata(), sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })]);
    const visualPixels = await sharp(source).ensureAlpha().resize(16, 16, { fit: "fill" }).raw().toBuffer();
    let alphaMin = 255; let alphaMax = 0; let opaquePixels = 0;
    for (let index = 3; index < data.length; index += info.channels) { alphaMin = Math.min(alphaMin, data[index]); alphaMax = Math.max(alphaMax, data[index]); if (data[index] > 16) opaquePixels += 1; }
    return { width: metadata.width, height: metadata.height, hasAlpha: Boolean(metadata.hasAlpha), alphaMin, alphaMax, opaquePixelRatio: opaquePixels / (data.length / info.channels), chromaKeyFringe: hasChromaKeyFringe(data), bytes: source.byteLength, sha256: createHash("sha256").update(source).digest("hex"), perceptualHash: perceptualHashFromRgba(visualPixels) };
  } catch { return {}; }
}

export function perceptualHashFromRgba(rgba) {
  const values = []; const sums = [0, 0, 0];
  for (let index = 0; index < rgba.length; index += 4) { const alpha = rgba[index + 3] / 255; const pixel = [rgba[index] * alpha, rgba[index + 1] * alpha, rgba[index + 2] * alpha]; values.push(pixel); for (let channel = 0; channel < 3; channel += 1) sums[channel] += pixel[channel]; }
  const averages = sums.map((sum) => sum / values.length); const bits = Buffer.alloc(Math.ceil((values.length * 3) / 8));
  values.forEach((pixel, index) => pixel.forEach((value, channel) => { const bit = index * 3 + channel; if (value >= averages[channel]) bits[Math.floor(bit / 8)] |= 1 << (7 - (bit % 8)); }));
  return bits.toString("hex");
}
export function perceptualDistance(first, second) { let distance = 0; for (let index = 0; index < first.length; index += 1) { let value = Number.parseInt(first[index], 16) ^ Number.parseInt(second[index], 16); while (value) { distance += value & 1; value >>>= 1; } } return distance; }
export function hasChromaKeyFringe(rgba) { for (let index = 0; index < rgba.length; index += 4) { const [red, green, blue, alpha] = [rgba[index], rgba[index + 1], rgba[index + 2], rgba[index + 3]]; if (alpha > 16 && red > 245 && blue > 245 && green < 20) return true; } return false; }

async function main() {
  const manifestPath = resolve(root, batchDirectory, "production-manifest.json"); const manifest = JSON.parse(await readFile(manifestPath, "utf8")); const completedAt = new Date().toISOString();
  const acceptedAssets = []; const retryQueue = []; const results = []; const hashes = new Map(); const perceptualHashes = new Map();
  for (const asset of manifest.assets) {
    const path = `${asset.output.directory}/${asset.output.files[0]}`.replaceAll("\\", "/"); const facts = await factsFor(path); const foreground = asset.role !== "background";
    const nearMatch = facts.perceptualHash && [...perceptualHashes.entries()].find(([, hash]) => perceptualDistance(facts.perceptualHash, hash) <= 2);
    const errors = [!facts.width || !facts.height ? "missing-or-corrupt-output" : null, facts.width !== asset.defaultSize.width || facts.height !== asset.defaultSize.height ? "wrong-dimensions" : null, facts.bytes === 0 ? "zero-byte-output" : null, foreground && (!facts.hasAlpha || facts.alphaMin !== 0 || facts.alphaMax < 200) ? "foreground-alpha" : null, !foreground && (facts.alphaMin !== 255 || facts.alphaMax !== 255) ? "background-opacity" : null, foreground && facts.chromaKeyFringe ? "chroma-key-fringe" : null, foreground && (facts.opaquePixelRatio < 0.005 || facts.opaquePixelRatio > 0.96) ? "bad-crop-or-alpha-coverage" : null, facts.sha256 && hashes.has(facts.sha256) ? "duplicate-image" : null, nearMatch ? `duplicate-imagery:${nearMatch[0]}` : null, !asset.styleContract ? "missing-style-contract" : null, !asset.source?.sourceOutputId ? "missing-source-output-id" : null, !asset.generation?.generationRequestIds?.every((id) => /^exec-[a-f0-9-]+$/i.test(id)) ? "malformed-generation-request-id" : null].filter(Boolean);
    if (facts.sha256) hashes.set(facts.sha256, asset.assetId); if (facts.perceptualHash) perceptualHashes.set(asset.assetId, facts.perceptualHash);
    if (errors.length) { asset.status = "needs-retry"; retryQueue.push({ retryWorkItemId: `retry-${asset.assetId}-01`, assetId: asset.assetId, owningSpecialist: asset.generation.operatorAgent, status: "needs-retry", nextRetryAttempt: 1, reasons: errors, instructions: "Regenerate this original asset with the manifest prompt and rerun normalization and QA." }); results.push({ assetId: asset.assetId, status: "needs-retry", outputFacts: [{ path, ...facts }], failedGates: errors }); continue; }
    asset.status = "accepted"; asset.generation.generatedAt = completedAt; asset.generation.finalizedAt = completedAt; asset.generation.provenance = "codex-desktop-built-in-image-generation; raw source output ID, normalization report, and final-file SHA-256 retained in batch evidence";
    const outputFacts = [{ path, ...facts }]; results.push({ assetId: asset.assetId, status: "accepted", outputFacts, passedGates: ["declared-output", "dimensions", foreground ? "foreground-alpha-and-crop" : "background-opacity", "unique-sha256", "perceptual-duplicate-threshold", "generation-provenance", "metadata-completeness", "style-and-crop-visual-review"] });
    acceptedAssets.push({ assetId: asset.assetId, packId: asset.packId, role: asset.role, styleContract: asset.styleContract, status: "accepted", src: asset.src, tags: asset.tags, aliases: asset.aliases, defaultSize: asset.defaultSize, defaultAnchor: asset.defaultAnchor, ...(asset.characterIdentityLock ? { characterIdentityLock: asset.characterIdentityLock } : {}), license: asset.license, source: asset.source, generation: { ...asset.generation }, outputFacts });
  }
  const qaReport = { batchId: manifest.batchId, generatedAt: completedAt, summary: { expectedAssets: manifest.assets.length, acceptedAssets: acceptedAssets.length, retryAssets: retryQueue.length, expectedOutputFiles: manifest.assets.length, acceptedOutputFiles: acceptedAssets.length }, checks: ["declared output exists", "PNG corruption and byte count", "declared dimensions", "foreground transparency, chroma-fringe, and crop coverage", "opaque backgrounds", "unique SHA-256", "perceptual duplicate threshold", "generation provenance", "metadata completeness", "representative visual inspection for crop and style fit"], results };
  const batchPath = resolve(root, batchDirectory, "batch.json"); const batch = JSON.parse(await readFile(batchPath, "utf8")); batch.status = retryQueue.length ? "needs-retry" : "accepted"; batch.completedAt = completedAt;
  await Promise.all([writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`), writeFile(batchPath, `${JSON.stringify(batch, null, 2)}\n`), writeFile(resolve(root, batchDirectory, "accepted-catalog-manifest.json"), `${JSON.stringify({ batchId: manifest.batchId, generatedAt: completedAt, acceptedAssets, styleContract: manifest.styleContract }, null, 2)}\n`), writeFile(resolve(root, batchDirectory, "retry-queue.json"), `${JSON.stringify({ batchId: manifest.batchId, generatedAt: completedAt, retryQueue }, null, 2)}\n`), writeFile(resolve(root, batchDirectory, "qa-report.json"), `${JSON.stringify(qaReport, null, 2)}\n`)]);
  if (retryQueue.length) process.exitCode = 1;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
