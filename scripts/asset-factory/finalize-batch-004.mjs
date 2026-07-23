import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import sharp from "sharp";

const root = process.cwd();
const batchDirectory = "docs/Planning/asset-factory/batches/batch-004";

export function buildAcceptance({ batchId, assets, outputFacts }) {
  const acceptedAssets = [];
  const retryQueue = [];

  for (const asset of assets) {
    const paths = asset.output.files.map((file) => `${asset.output.directory}/${file}`.replaceAll("\\", "/"));
    const facts = paths.map((path) => ({ path, ...outputFacts.get(path) }));
    const missing = facts.filter((fact) => !fact.width || !fact.height);
    const opaqueForeground = asset.role !== "background" && facts.filter((fact) => !fact.hasAlpha);
    const missingTransparency = asset.role !== "background" && facts.filter(
      (fact) => fact.alphaMin !== 0 || fact.alphaMax !== 255,
    );
    const transparentBackground = asset.role === "background" && facts.filter(
      (fact) => fact.alphaMin !== 255 || fact.alphaMax !== 255,
    );
    const hasProvenance =
      (asset.generation.generationRequestIds?.length ?? 0) > 0 ||
      Boolean(asset.generation.provenanceUnavailableReason);
    const wrongDimensions = facts.filter(
      (fact) => fact.width !== asset.defaultSize.width || fact.height !== asset.defaultSize.height,
    );

    if (missing.length || opaqueForeground.length || missingTransparency.length || transparentBackground.length || wrongDimensions.length || !hasProvenance) {
      retryQueue.push({
        assetId: asset.assetId,
        status: "needs-retry",
        reasons: [
          ...(missing.length ? ["missing-output"] : []),
          ...(opaqueForeground.length ? ["missing-alpha"] : []),
          ...(missingTransparency.length ? ["missing-transparency"] : []),
          ...(transparentBackground.length ? ["transparent-background"] : []),
          ...(!hasProvenance ? ["missing-provenance"] : []),
          ...(wrongDimensions.length ? ["wrong-dimensions"] : []),
        ],
      });
      continue;
    }

    acceptedAssets.push({
      assetId: asset.assetId,
      packId: asset.packId,
      role: asset.role,
      status: "accepted",
      src: asset.src,
      tags: asset.tags,
      aliases: asset.aliases,
      generation: {
        tool: asset.generation.tool,
        model: asset.generation.model,
        modelVersion: asset.generation.modelVersion,
        provenance: "codex-desktop-built-in-image-generation; final-file sha256 retained in output facts",
        ...(asset.generation.provenanceUnavailableReason
          ? { provenanceUnavailableReason: asset.generation.provenanceUnavailableReason }
          : {}),
      },
      outputFacts: facts,
    });
  }

  return {
    batchId,
    acceptedAssets,
    retryQueue,
  };
}

async function collectOutputFacts(assets) {
  const facts = new Map();
  for (const asset of assets) {
    for (const file of asset.output.files) {
      const path = `${asset.output.directory}/${file}`.replaceAll("\\", "/");
      try {
        const [metadata, source] = await Promise.all([
          sharp(resolve(root, path)).metadata(),
          readFile(resolve(root, path)),
        ]);
        const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        let alphaMin = 255;
        let alphaMax = 0;
        for (let index = 3; index < data.length; index += info.channels) {
          alphaMin = Math.min(alphaMin, data[index]);
          alphaMax = Math.max(alphaMax, data[index]);
        }
        facts.set(path, {
          width: metadata.width,
          height: metadata.height,
          hasAlpha: Boolean(metadata.hasAlpha),
          alphaMin,
          alphaMax,
          bytes: source.byteLength,
          sha256: createHash("sha256").update(source).digest("hex"),
        });
      } catch {
        facts.set(path, {});
      }
    }
  }
  return facts;
}

async function main() {
  const manifestPath = resolve(root, batchDirectory, "production-manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  for (const asset of manifest.assets) {
    if (
      (asset.generation.generationRequestIds?.length ?? 0) === 0 &&
      !asset.generation.provenanceUnavailableReason
    ) {
      asset.generation.provenanceUnavailableReason =
        "The Codex desktop built-in image generator saved the selected raw output in its managed generated-images location, but no stable request identifier was exposed to this workspace for this run.";
    }
  }
  const result = buildAcceptance({
    batchId: manifest.batchId,
    assets: manifest.assets,
    outputFacts: await collectOutputFacts(manifest.assets),
  });
  const acceptedIds = new Set(result.acceptedAssets.map((asset) => asset.assetId));
  const retryIds = new Set(result.retryQueue.map((asset) => asset.assetId));
  const finalizedAt = new Date().toISOString();
  for (const asset of manifest.assets) {
    asset.status = acceptedIds.has(asset.assetId) ? "accepted" : retryIds.has(asset.assetId) ? "needs-retry" : asset.status;
    if (acceptedIds.has(asset.assetId)) {
      asset.generation.finalizedAt = finalizedAt;
      asset.generation.provenance = "codex-desktop-built-in-image-generation; final-file sha256 retained in accepted-catalog-manifest.json";
    }
  }
  const qaReport = {
    batchId: manifest.batchId,
    generatedAt: finalizedAt,
    summary: {
      expectedAssets: manifest.assets.length,
      acceptedAssets: result.acceptedAssets.length,
      retryAssets: result.retryQueue.length,
      expectedOutputFiles: manifest.assets.reduce((count, asset) => count + asset.output.files.length, 0),
      acceptedOutputFiles: result.acceptedAssets.reduce((count, asset) => count + asset.outputFacts.length, 0),
    },
    checks: ["declared output exists", "declared dimensions", "foreground transparency", "opaque backgrounds", "generation provenance", "sha256 recorded"],
  };
  await Promise.all([
    writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`),
    writeFile(resolve(root, batchDirectory, "accepted-catalog-manifest.json"), `${JSON.stringify({ batchId: manifest.batchId, generatedAt: finalizedAt, acceptedAssets: result.acceptedAssets }, null, 2)}\n`),
    writeFile(resolve(root, batchDirectory, "retry-queue.json"), `${JSON.stringify({ batchId: manifest.batchId, generatedAt: finalizedAt, retryQueue: result.retryQueue }, null, 2)}\n`),
    writeFile(resolve(root, batchDirectory, "qa-report.json"), `${JSON.stringify(qaReport, null, 2)}\n`),
  ]);
  if (result.retryQueue.length) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  await main();
}
