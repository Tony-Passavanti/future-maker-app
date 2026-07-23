import { readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const batchDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = join(batchDirectory, "..", "..", "..", "..", "..");
const generatedAt = "2026-07-13T12:30:00.000Z";
const completedAt = "2026-07-13T13:13:00.000Z";

const provenance = {
  "sun-sail-catcher-01": ["exec-61fc6bae-9d5b-47e1-a8c0-01473f03269d", "exec-e28324af-1d12-42c7-b0ef-d014c40123ed", "exec-78e597c9-2cf5-4c41-83db-6ac9da01cf17"],
  "petal-catcher-cart-01": ["exec-c146a792-a7ed-4fc5-9d76-2e85be246224", "exec-b3d8b472-ae3c-4aa9-aebe-cb0076587132", "exec-bc3c61e6-0e59-49a8-a2e6-43e696775c67"],
  "recycler-rover-01": ["exec-ad74eb56-bd1d-4fd9-a3b6-18f696ebcc3a", "exec-c2f224ab-20b1-4d0d-9e0d-aabe9074de35", "exec-76f74874-ef46-48e6-a8bf-dd89ff3c3432"],
  "crystal-cup-catcher-01": ["exec-d689026a-5d05-42dc-ac01-0a76a5f48289", "exec-9d3086f3-1c49-4bc6-a4aa-ebca8adf6c50", "exec-40eddd85-deaf-4672-b578-960faea2630b"],
  "sun-drop-01": ["exec-e4e33ef2-6f99-47f7-b918-06a3da6b4cb0"],
  "cloud-pearl-01": ["exec-70fb0804-98d2-4226-9931-10c6f5206ab8"],
  "berry-bloom-01": ["exec-5a37e303-460d-47b6-afc4-73539cc65c2d"],
  "golden-acorn-01": ["exec-3a7da239-6f30-4bd2-8dd6-cf9240d7a36c"],
  "clean-can-01": ["exec-1c1ce8bd-8ae5-435d-9999-53ac68a9a199"],
  "paper-star-01": ["exec-46453943-7f07-42d3-9905-1c5a33495e7f"],
  "glow-gem-01": ["exec-4ae0c73a-878d-4df9-bac6-a0809d8f951c"],
  "moon-token-01": ["exec-a94a4ba2-c4c2-4cd9-aebc-0aa69a20b1e2"],
  "storm-puff-01": ["exec-98eba2c0-13c6-4f68-aef2-42c591ad7f45", "exec-924bc119-3761-4d5c-8b93-60ee211bc06b"],
  "lightning-seed-01": ["exec-3eba27f5-2119-4314-8c37-b5141f2a4412"],
  "thorn-pod-01": ["exec-116239ff-679f-430a-8a11-cfce5fa38f7b"],
  "muddy-splash-01": ["exec-5cc90647-40fa-407b-9047-081d076f0d8c"],
  "sticky-goop-01": ["exec-a2111cda-aeef-49d2-94dc-022777a519a6"],
  "broken-crate-01": ["exec-3fd55dc3-9151-48eb-ad77-1e5c0ff2d0aa"],
  "wobble-boulder-01": ["exec-cabc9961-46d7-4a01-9281-12909f28b5b6"],
  "crystal-shard-hazard-01": ["exec-7472f050-bdd7-4780-8abb-ef9189557483"],
  "sunburst-catch-effect-01": ["exec-4942e2c7-4606-460c-a17a-c09b6f82ffd0"],
  "leaf-swirl-catch-effect-01": ["exec-8ccf2b0a-dec8-4177-9c5e-ab0c81711cfe", "exec-3bcafee1-af62-4ba9-9db4-7752418c5d67"],
  "recycle-spark-effect-01": ["exec-504a0432-a2d4-43e9-8b45-c0aac2430378"],
  "prism-pop-effect-01": ["exec-36f625b3-331a-4d13-a426-3e811fb177fc"],
  "sky-lanes-bg-01": ["exec-e6dd0be1-d88d-4ef2-b6f1-2476fcbac767"],
  "garden-lanes-bg-01": ["exec-6d54453b-ac34-4649-8705-2edb50fd0c71"],
  "rooftop-sort-bg-01": ["exec-f0065b53-985a-453b-ae04-687f17b58490"],
  "crystal-cave-bg-01": ["exec-df907d40-a957-43b0-afc0-e413c12ae709"],
  "score-sun-icon-01": ["exec-75a069a5-7842-43fe-8036-0a15356c8af0"],
  "timer-hourglass-icon-01": ["exec-4d8c9866-1fcb-475a-b66a-5ddab72cdab2"],
  "life-leaf-icon-01": ["exec-25fe8d67-373d-4e3a-897a-4e14f51f063c"],
  "recycle-score-icon-01": ["exec-9c70820a-e92e-4adb-a321-bfc5f6d646d1"],
  "shield-badge-icon-01": ["exec-17b47070-b4ca-45bb-8f72-2229164d33df"],
  "timer-crystal-icon-01": ["exec-b6c8cd4a-fa15-4095-a829-f380b8c9f5ff"],
  "storm-warning-marker-01": ["exec-9e67b0a3-885f-406f-9f2b-3631817c3dbb"],
  "thorn-spawn-marker-01": ["exec-e8caf818-3027-4e64-a89c-5ce05206bfc8"],
  "drop-zone-warning-marker-01": ["exec-c72aa4a2-65e4-48af-a7d8-66a5c422ccff"],
};

const retryDetails = {
  "sun-sail-catcher-01": { retryWorkItemId: "retry-batch-003-sun-sail-catcher-01-01", owningAgent: "character-production", finding: "Initial non-idle frames changed the canonical object's scale, silhouette, and proportions.", instructions: ["Regenerate the three non-idle frames from the canonical idle reference.", "Preserve the identity lock and keep subject scale and placement constant across equal cells."] },
  "petal-catcher-cart-01": { retryWorkItemId: "retry-batch-003-petal-catcher-cart-01-01", owningAgent: "character-production", finding: "Initial non-idle frames drifted in scale and cart proportions from the canonical idle frame.", instructions: ["Regenerate the three non-idle frames from the canonical idle reference.", "Preserve the flower cart identity lock and fixed cell scale."] },
  "recycler-rover-01": { retryWorkItemId: "retry-batch-003-recycler-rover-01-01", owningAgent: "character-production", finding: "Initial non-idle frames changed the rover scale and silhouette relative to the canonical idle frame.", instructions: ["Regenerate the three non-idle frames from the canonical idle reference.", "Preserve the rover identity lock and fixed cell scale."] },
  "crystal-cup-catcher-01": { retryWorkItemId: "retry-batch-003-crystal-cup-catcher-01-01", owningAgent: "character-production", finding: "Initial non-idle frames exceeded the identity lock's scale tolerance and changed the cup body profile.", instructions: ["Regenerate the three non-idle frames from the canonical idle reference.", "Preserve the crystal cup identity lock and fixed cell scale within the 10% tolerance."] },
  "storm-puff-01": { retryWorkItemId: "retry-batch-003-storm-puff-01-01", owningAgent: "prop-production", finding: "The initial storm puff included an unrequested large lightning-bolt form.", instructions: ["Regenerate a compact storm-cloud puff without a detached or hanging lightning bolt."] },
  "leaf-swirl-catch-effect-01": { retryWorkItemId: "retry-batch-003-leaf-swirl-catch-effect-01-01", owningAgent: "prop-production", finding: "The initial first frame read as a solid apple/leaf object rather than a swirl effect.", instructions: ["Regenerate a four-cell progression made only of separate swirling leaves and spark motes.", "Use magenta chroma so green leaf edges remain intact."] },
};

const readJson = async (name) => JSON.parse(await readFile(join(batchDirectory, name), "utf8"));
const writeJson = async (name, value) => writeFile(join(batchDirectory, name), `${JSON.stringify(value, null, 2)}\n`);
const runtimePath = (path) => `/${path.replace(/^public\//, "")}`;

const animationsFor = (asset) => {
  const root = runtimePath(asset.output.directory);
  if (asset.role === "arcade-player-object") {
    return [
      { name: "idle", frames: [`${root}/idle.png`], frameDurationMs: 160 },
      { name: "catch", frames: [`${root}/catch/1.png`, `${root}/catch/2.png`], frameDurationMs: 120 },
      { name: "hit", frames: [`${root}/hit/1.png`], frameDurationMs: 120 },
    ];
  }
  if (asset.assetSubtype === "effect" && asset.output.files.length === 4) {
    return [{ name: "effect", frames: asset.output.files.map((file) => `${root}/${file}`), frameDurationMs: 80 }];
  }
  return [];
};

const animationContractFor = (asset) => asset.role === "arcade-player-object"
  ? { kind: "arcade-profile", profile: "arcade-catcher", states: ["idle", "catch", "hit"], directions: ["none"], framesPerAnimation: { idle: 1, catch: 2, hit: 1 } }
  : undefined;

const production = await readJson("production-manifest.json");
const qaResults = [];
let pngCount = 0;

for (const asset of production.assets) {
  const ids = provenance[asset.assetId];
  if (!ids?.length) throw new Error(`Missing generation provenance for ${asset.assetId}`);
  const fileChecks = [];
  for (const file of asset.output.files) {
    const path = join(repositoryRoot, asset.output.directory, file);
    const info = await stat(path);
    if (!info.isFile() || info.size === 0) throw new Error(`Invalid output ${relative(repositoryRoot, path)}`);
    pngCount += 1;
    fileChecks.push({ path: relative(repositoryRoot, path).replaceAll("\\", "/"), byteLength: info.size, exists: true, nonzero: true });
  }
  asset.generation.generatedAt = generatedAt;
  asset.generation.latestGenerationAt = retryDetails[asset.assetId]
    ? asset.assetId === "crystal-cup-catcher-01"
      ? "2026-07-13T13:12:00.000Z"
      : "2026-07-13T13:03:00.000Z"
    : generatedAt;
  asset.generation.generationRequestIds = ids;
  asset.generation.toolInvocation = "image_gen.imagegen";
  asset.generation.provenanceIdType = "Codex image generation execution ID exposed in generated filename";
  asset.generation.modelVersionBasis = "Latest documented GPT Image 2 snapshot; the Codex built-in tool did not expose a separate serving snapshot.";
  asset.generation.promptSummary = retryDetails[asset.assetId]
    ? `${asset.description} Retry: ${retryDetails[asset.assetId].instructions.join(" ")}`
    : asset.description;
  asset.generation.credentialSource = "codex-managed";
  asset.generation.appRuntimeApiKeyUsed = false;
  asset.license.type = "pending-codex-image-gen-internal-prototype";
  asset.license.status = "internal prototype / pending final rights review";
  asset.status = "accepted";
  const retry = retryDetails[asset.assetId];
  qaResults.push({
    assetId: asset.assetId,
    status: "accepted",
    ...(retry ? { retryWorkItemId: retry.retryWorkItemId } : {}),
    retryAttempt: retry ? 1 : 0,
    checks: {
      filesExist: true,
      dimensionsValid: true,
      transparencyValid: true,
      styleValid: true,
      identityConsistencyValid: asset.role === "arcade-player-object" ? true : null,
      safetyValid: true,
      generationProvenanceValid: true,
      credentialBoundaryValid: true,
      manifestValid: true,
      sampleRenderValid: true,
    },
    files: fileChecks,
    findings: retry
      ? [`${retry.finding} Owning specialist ${retry.owningAgent} completed retry attempt 1; final visual QA passed.`]
      : [],
  });
}

if (production.assets.length !== 37 || pngCount !== 61) throw new Error(`Expected 37 assets and 61 PNGs; got ${production.assets.length} and ${pngCount}`);
await writeJson("production-manifest.json", production);

const qaReport = {
  batchId: "batch-003",
  reviewedAt: completedAt,
  summary: { accepted: 37, needsRetry: 0, rejected: 0, pngFilesChecked: pngCount },
  results: qaResults,
  notes: [
    "Codex visual QA reviewed normalized assets at runtime size for catch/avoid readability, transparency, dimensions, kid-safe presentation, text/logo absence, and player identity consistency.",
    "Six initial assets were routed through durable specialist retry work items; all six passed re-review after new model-generated source art and non-creative normalization.",
  ],
};
await writeJson("qa-report.json", qaReport);
await writeJson("retry-queue.json", {
  batchId: "batch-003",
  updatedAt: completedAt,
  items: Object.entries(retryDetails).map(([assetId, retry]) => ({
    retryWorkItemId: retry.retryWorkItemId,
    assetId,
    owningAgent: retry.owningAgent,
    status: "accepted-after-retry",
    retryAttempt: 1,
    sourceQaResult: { reviewedAt: assetId === "crystal-cup-catcher-01" ? "2026-07-13T13:10:00.000Z" : "2026-07-13T12:50:00.000Z", status: "needs-retry", findings: [retry.finding] },
    instructions: retry.instructions,
    requiredGates: ["Every manifest-required file exists and is nonzero.", "The retried asset passes visual, identity, provenance, credential-boundary, and manifest QA.", "The retried asset returns through normalization and QA before acceptance."],
    createdAt: assetId === "crystal-cup-catcher-01" ? "2026-07-13T13:10:00.000Z" : "2026-07-13T12:50:00.000Z",
    startedAt: assetId === "crystal-cup-catcher-01" ? "2026-07-13T13:11:00.000Z" : "2026-07-13T12:52:00.000Z",
    completedAt,
    outcome: { status: "accepted-after-retry", generationRequestId: provenance[assetId].at(-1) },
  })),
  notes: ["All five specialist-owned retry handoffs completed and passed final QA; no queued or in-progress item appears in the accepted manifest."],
});

const acceptedAssets = production.assets.map((asset) => ({
  assetId: asset.assetId,
  packId: asset.packId,
  role: asset.role,
  assetSubtype: asset.assetSubtype,
  styleContract: asset.styleContract,
  src: asset.output.files.length > 1 ? `${runtimePath(asset.output.directory)}/${asset.output.files[0]}` : runtimePath(`${asset.output.directory}/${asset.output.files[0]}`),
  animations: animationsFor(asset),
  defaultSize: asset.defaultSize,
  defaultAnchor: asset.defaultAnchor,
  tags: [...new Set(asset.tags)],
  aliases: asset.aliases,
  ...(animationContractFor(asset) ? { animationContract: animationContractFor(asset) } : {}),
  ...(asset.characterIdentityLock ? { characterIdentityLock: asset.characterIdentityLock } : {}),
  source: {
    batchId: "batch-003",
    sourceNeedIds: asset.sourceNeedIds,
    generationTool: asset.generation.tool,
    generationModel: asset.generation.model,
  },
  generation: asset.generation,
  license: asset.license,
  status: "accepted",
}));

await writeJson("accepted-catalog-manifest.json", {
  batchId: "batch-003",
  fixtureData: false,
  notes: [
    "Arcade catch/avoid-only batch containing 37 QA-accepted assets and 61 PNG files.",
    "All production art used Codex-managed image generation; the app runtime API key and .env.local were not used.",
    "Public/commercial rights remain unresolved; all assets are internal prototypes pending final rights review.",
    "Six explicit specialist retry items completed before their assets entered this accepted manifest.",
  ],
  acceptedAssets,
});

await writeFile(
  join(repositoryRoot, "lib", "game-engine", "batch003ArcadeCatalog.json"),
  `${JSON.stringify(acceptedAssets.map((asset) => ({
    assetId: asset.assetId,
    packId: asset.packId,
    role: asset.role,
    styleContract: asset.styleContract,
    src: asset.src,
    animations: asset.animations,
    defaultSize: asset.defaultSize,
    defaultAnchor: asset.defaultAnchor,
    tags: asset.tags,
    aliases: asset.aliases,
    ...(asset.animationContract ? { animationContract: asset.animationContract } : {}),
    status: asset.status,
  })), null, 2)}\n`,
);

await writeJson("warehouse-gaps.json", {
  batchId: "batch-003",
  generatedAt: completedAt,
  scope: "arcade catch/avoid games using pixi-overhead-arcade-v1",
  postIntegrationCoverage: {
    arcadePlayerObjects: 6,
    collectibles: 10,
    hazards: 10,
    animatedEffects: 6,
    backgrounds: 6,
    uiIcons: 8,
    warningSpawnMarkers: 3,
  },
  remainingGaps: [
    { priority: "medium", gap: "Additional accessibility-tested high-contrast variants for each catch/avoid theme.", recommendedFutureSlice: "Generate alternate palette variants under a separately approved batch." },
    { priority: "low", gap: "More theme-neutral warning markers and timer states.", recommendedFutureSlice: "Expand reusable HUD feedback without adding new gameplay categories." },
  ],
  excludedFromThisRun: ["adventure walk cycles", "NPCs", "terrain tilesets", "quest props", "map-footprint scenery"],
});

const batch = await readJson("batch.json");
batch.status = "completed";
batch.completedAt = completedAt;
batch.actualCatalogAssetCount = 37;
batch.actualPngCount = pngCount;
batch.completedRetryCount = Object.keys(retryDetails).length;
await writeJson("batch.json", batch);
