import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import {
  basename,
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
} from "node:path";
import { fileURLToPath } from "node:url";

const readOption = (name) => {
  const optionIndex = process.argv.indexOf(name);
  return optionIndex === -1 ? undefined : process.argv[optionIndex + 1];
};
const repositoryRoot = resolve(
  readOption("--repository-root") ??
    join(dirname(fileURLToPath(import.meta.url)), "..", ".."),
);
const batchesRoot = join(
  repositoryRoot,
  "docs",
  "Planning",
  "asset-factory",
  "batches",
);
const outputPath = join(
  repositoryRoot,
  "lib",
  "game-engine",
  "factoryAssetCatalog.json",
);
const checkOnly = process.argv.includes("--check");
const publicRoot = resolve(repositoryRoot, "public");
const supportedRoles = new Set([
  "player-character",
  "arcade-player-object",
  "npc",
  "prop",
  "container",
  "item",
  "collectible",
  "hazard",
  "terrain-tile",
  "tileset",
  "background",
  "projectile",
  "effect",
  "ui-icon",
  "ui-panel",
]);
const supportedStyleContracts = new Set([
  "pixi-top-down-adventure-v1",
  "pixi-overhead-arcade-v1",
]);
const supportedArcadeProfiles = new Set([
  "arcade-static",
  "arcade-thrust",
  "arcade-shooter",
  "arcade-catcher",
]);
const knownLicenseTypes = new Set([
  "internal-prototype-codex-image-gen-terms",
  "pending-codex-image-gen-internal-prototype",
]);
const supplementalPackThemeTerms = {
  "coral-cove-adventure-pack": ["reef"],
};

const fail = (message) => {
  throw new Error(message);
};

const requireNonEmptyString = (value, path) => {
  if (typeof value !== "string" || value.trim() === "") {
    fail(`Missing required metadata: ${path}`);
  }
};

const requireNonEmptyArray = (value, path) => {
  if (!Array.isArray(value) || value.length === 0) {
    fail(`Missing required metadata: ${path}`);
  }
};

const requireNonEmptyStringArray = (value, path) => {
  requireNonEmptyArray(value, path);
  value.forEach((entry, index) =>
    requireNonEmptyString(entry, `${path}[${index}]`),
  );
};

const runtimePathToFile = (runtimePath) => {
  requireNonEmptyString(runtimePath, "runtime path");
  if (!runtimePath.startsWith("/")) {
    fail(`Expected an absolute runtime path: ${runtimePath}`);
  }
  if (extname(runtimePath).toLowerCase() !== ".png") {
    fail(`Expected a PNG runtime path: ${runtimePath}`);
  }

  const filePath = resolve(publicRoot, runtimePath.slice(1));
  const relativePath = relative(publicRoot, filePath);
  if (relativePath.startsWith("..") || isAbsolute(relativePath)) {
    fail(`Runtime path resolves outside public: ${runtimePath}`);
  }

  return filePath;
};

const validateRuntimeFile = (runtimePath, assetId) => {
  const filePath = runtimePathToFile(runtimePath);
  if (!existsSync(filePath)) {
    fail(`Missing runtime file for ${assetId}: ${runtimePath}`);
  }
  if (statSync(filePath).size === 0) {
    fail(`Zero-byte runtime file for ${assetId}: ${runtimePath}`);
  }
};

const assetIdFromRuntimePath = (runtimePath) =>
  basename(runtimePath).replace(/\.[^.]+$/, "");

const normalizeTerms = (terms) => [
  ...new Set(terms.map((term) => term.trim().toLowerCase()).filter(Boolean)),
];

const packThemeTerms = (packId) => [
  ...packId
    .split("-")
    .filter((term) => !["pack", "adventure", "arcade"].includes(term)),
  ...(supplementalPackThemeTerms[packId] ?? []),
];

const normalizeSetMembers = (setMembers, assetId, assetSources) => {
  if (!setMembers) {
    return undefined;
  }

  return Object.fromEntries(
    Object.entries(setMembers).map(([key, value]) => {
      const runtimePaths = Array.isArray(value) ? value : [value];
      const memberIds = runtimePaths.map((runtimePath) => {
        validateRuntimeFile(runtimePath, assetId);
        const memberId = assetIdFromRuntimePath(runtimePath);
        const existingSource = assetSources[memberId];
        if (existingSource && existingSource !== runtimePath) {
          fail(`Duplicate projected member id ${memberId} for ${assetId}`);
        }
        assetSources[memberId] = runtimePath;
        return memberId;
      });

      return [key, Array.isArray(value) ? memberIds : memberIds[0]];
    }),
  );
};

const validateGeneration = (entry, manifestPath) => {
  const generation = entry.generation;
  if (!generation || typeof generation !== "object") {
    fail(`Missing generation metadata for ${entry.assetId} in ${manifestPath}`);
  }
  requireNonEmptyString(generation.tool, `${entry.assetId}.generation.tool`);
  requireNonEmptyString(generation.model, `${entry.assetId}.generation.model`);
  requireNonEmptyString(
    generation.modelVersion,
    `${entry.assetId}.generation.modelVersion`,
  );
  requireNonEmptyString(
    generation.credentialSource,
    `${entry.assetId}.generation.credentialSource`,
  );
  requireNonEmptyStringArray(
    generation.promptsUsed,
    `${entry.assetId}.generation.promptsUsed`,
  );
  const hasGenerationTimestamp = [
    generation.generatedAt,
    generation.finalizedAt,
  ].some((value) => typeof value === "string" && value.trim() !== "");
  if (!hasGenerationTimestamp) {
    fail(`Missing required metadata: ${entry.assetId}.generation.generatedAt`);
  }
  if (!Array.isArray(generation.generationRequestIds)) {
    fail(
      `Missing required metadata: ${entry.assetId}.generation.generationRequestIds`,
    );
  }
  if (generation.generationRequestIds.length === 0) {
    requireNonEmptyString(
      generation.finalizedAt,
      `${entry.assetId}.generation.finalizedAt`,
    );
    requireNonEmptyString(
      generation.provenanceUnavailableReason,
      `${entry.assetId}.generation.provenanceUnavailableReason`,
    );
  } else {
    generation.generationRequestIds.forEach((requestId, index) =>
      requireNonEmptyString(
        requestId,
        `${entry.assetId}.generation.generationRequestIds[${index}]`,
      ),
    );
  }
  requireNonEmptyString(
    generation.operatorAgent,
    `${entry.assetId}.generation.operatorAgent`,
  );
  if (generation.tool !== "codex-image-gen") {
    fail(
      `Unsupported generation tool for ${entry.assetId}: ${generation.tool}`,
    );
  }
  if (generation.credentialSource !== "codex-managed") {
    fail(`Unsupported credential source for ${entry.assetId}`);
  }
  if (generation.appRuntimeApiKeyUsed !== false) {
    fail(`App runtime API key usage is forbidden for ${entry.assetId}`);
  }
  if (generation.manualImageConstructionAllowed !== false) {
    fail(`Manual image construction is forbidden for ${entry.assetId}`);
  }
};

const runtimePathForOutputFile = (directory, file) =>
  `/${join(directory, file)
    .replace(/^public[\\/]/, "")
    .replaceAll("\\", "/")}`;

const legacyAnimations = (entry) => {
  const contract = entry.animationContract;
  if (contract?.kind === "arcade-profile") {
    return contract.states.map((state) => ({
      name: state,
      frames: entry.output.files
        .filter(
          (file) => file === `${state}.png` || file.startsWith(`${state}/`),
        )
        .map((file) => runtimePathForOutputFile(entry.output.directory, file)),
      frameDurationMs: state === "idle" ? 160 : 120,
    }));
  }
  if (entry.role === "effect" && entry.output.files.length > 1) {
    return [
      {
        name: "effect",
        frames: entry.output.files.map((file) =>
          runtimePathForOutputFile(entry.output.directory, file),
        ),
        frameDurationMs: 80,
      },
    ];
  }
  return [];
};

const acceptedEntriesForManifest = (manifestPath, manifest) => {
  const acceptedEntries = manifest.acceptedAssets.filter(
    (entry) => entry.status === "accepted",
  );
  if (acceptedEntries.every((entry) => entry.source && entry.license)) {
    return acceptedEntries;
  }

  const batchDirectory = dirname(manifestPath);
  const productionPath = join(batchDirectory, "production-manifest.json");
  const batchPath = join(batchDirectory, "batch.json");
  if (!existsSync(productionPath) || !existsSync(batchPath)) {
    fail(
      `Legacy accepted manifest lacks its production metadata: ${manifestPath}`,
    );
  }
  const production = JSON.parse(readFileSync(productionPath, "utf8"));
  const batch = JSON.parse(readFileSync(batchPath, "utf8"));
  const acceptedIds = new Set(acceptedEntries.map((entry) => entry.assetId));
  if (acceptedIds.size !== acceptedEntries.length) {
    fail(`Duplicate accepted factory asset id in ${manifestPath}`);
  }
  const productionById = new Map(
    production.assets.map((entry) => [entry.assetId, entry]),
  );

  return [...acceptedIds].map((assetId) => {
    const entry = productionById.get(assetId);
    if (!entry || entry.status !== "accepted") {
      fail(
        `Accepted asset is missing accepted production metadata: ${assetId}`,
      );
    }
    const animationContract =
      entry.animationContract?.kind === "arcade-profile" ||
      entry.animationContract?.kind === "adventure-character"
        ? entry.animationContract
        : undefined;

    return {
      ...entry,
      animations: legacyAnimations(entry),
      animationContract,
      source: {
        batchId: manifest.batchId,
        sourceNeedIds: entry.sourceNeedIds,
      },
      license: {
        type: batch.licensingBoundary?.type,
      },
    };
  });
};

const validateSizeAndAnchor = (entry) => {
  const { defaultSize, defaultAnchor } = entry;
  if (
    !defaultSize ||
    !Number.isFinite(defaultSize.width) ||
    defaultSize.width <= 0 ||
    !Number.isFinite(defaultSize.height) ||
    defaultSize.height <= 0
  ) {
    fail(`Invalid default size for ${entry.assetId}`);
  }
  if (
    !defaultAnchor ||
    !Number.isFinite(defaultAnchor.x) ||
    defaultAnchor.x < 0 ||
    defaultAnchor.x > 1 ||
    !Number.isFinite(defaultAnchor.y) ||
    defaultAnchor.y < 0 ||
    defaultAnchor.y > 1
  ) {
    fail(`Invalid default anchor for ${entry.assetId}`);
  }
};

const validateAnimationContract = (entry) => {
  const contract = entry.animationContract;
  if (!contract) {
    if (entry.role === "player-character") {
      fail(`Missing animation contract for ${entry.assetId}`);
    }
    return;
  }
  const expectedKind =
    entry.role === "player-character"
      ? "adventure-character"
      : entry.role === "arcade-player-object"
        ? "arcade-profile"
        : null;
  if (expectedKind && contract.kind !== expectedKind) {
    fail(`Incompatible animation contract kind for ${entry.assetId}`);
  }
  if (
    contract.kind !== "adventure-character" &&
    contract.kind !== "arcade-profile"
  ) {
    fail(`Invalid animation contract kind for ${entry.assetId}`);
  }
  requireNonEmptyArray(
    contract.states,
    `${entry.assetId}.animationContract.states`,
  );
  requireNonEmptyArray(
    contract.directions,
    `${entry.assetId}.animationContract.directions`,
  );
  if (
    contract.kind === "arcade-profile" &&
    !supportedArcadeProfiles.has(contract.profile)
  ) {
    fail(`Invalid arcade animation profile for ${entry.assetId}`);
  }
  if (
    !contract.framesPerAnimation ||
    typeof contract.framesPerAnimation !== "object"
  ) {
    fail(`Missing animation frame counts for ${entry.assetId}`);
  }
  for (const state of contract.states) {
    const frameCount = contract.framesPerAnimation[state];
    if (!Number.isInteger(frameCount) || frameCount <= 0) {
      fail(`Invalid animation frame count for ${entry.assetId}.${state}`);
    }
  }
};

const projectEntry = (entry, manifestBatchId, manifestPath) => {
  requireNonEmptyString(entry.assetId, "assetId");
  requireNonEmptyString(entry.packId, `${entry.assetId}.packId`);
  requireNonEmptyString(entry.role, `${entry.assetId}.role`);
  requireNonEmptyString(entry.styleContract, `${entry.assetId}.styleContract`);
  requireNonEmptyString(entry.src, `${entry.assetId}.src`);
  if (!supportedRoles.has(entry.role)) {
    fail(`Unsupported role for ${entry.assetId}: ${entry.role}`);
  }
  if (!supportedStyleContracts.has(entry.styleContract)) {
    fail(
      `Unsupported style contract for ${entry.assetId}: ${entry.styleContract}`,
    );
  }
  requireNonEmptyArray(entry.tags, `${entry.assetId}.tags`);
  requireNonEmptyArray(entry.aliases, `${entry.assetId}.aliases`);
  if (!entry.source || entry.source.batchId !== manifestBatchId) {
    fail(`Invalid source batch for ${entry.assetId} in ${manifestPath}`);
  }
  requireNonEmptyStringArray(
    entry.source.sourceNeedIds,
    `${entry.assetId}.source.sourceNeedIds`,
  );
  validateGeneration(entry, manifestPath);
  validateSizeAndAnchor(entry);
  validateAnimationContract(entry);
  if (!entry.license || !knownLicenseTypes.has(entry.license.type)) {
    fail(`Unknown licensing state for ${entry.assetId}`);
  }

  const assetSources = entry.setMembers ? {} : { [entry.assetId]: entry.src };
  validateRuntimeFile(entry.src, entry.assetId);
  for (const animation of entry.animations ?? []) {
    requireNonEmptyString(animation.name, `${entry.assetId}.animations.name`);
    requireNonEmptyArray(
      animation.frames,
      `${entry.assetId}.${animation.name}.frames`,
    );
    if (
      !Number.isFinite(animation.frameDurationMs) ||
      animation.frameDurationMs <= 0
    ) {
      fail(`Invalid animation duration for ${entry.assetId}.${animation.name}`);
    }
    for (const frame of animation.frames) {
      validateRuntimeFile(frame, entry.assetId);
    }
  }
  const setMembers = normalizeSetMembers(
    entry.setMembers,
    entry.assetId,
    assetSources,
  );

  return {
    assetId: entry.assetId,
    assetIds: Object.keys(assetSources),
    assetSources,
    packId: entry.packId,
    role: entry.role,
    styleContract: entry.styleContract,
    src: entry.src,
    animations: entry.animations ?? [],
    defaultSize: entry.defaultSize,
    defaultAnchor: entry.defaultAnchor,
    tags: normalizeTerms([
      ...entry.tags,
      ...packThemeTerms(entry.packId),
      ...(entry.role === "npc" ? ["friendly"] : []),
    ]),
    aliases: normalizeTerms(entry.aliases),
    ...(entry.animationContract
      ? { animationContract: entry.animationContract }
      : {}),
    ...(setMembers ? { setMembers } : {}),
    status: "accepted",
    batchId: manifestBatchId,
    licenseType: entry.license.type,
    usageEligibility: "internal-prototype",
  };
};

const manifestPaths = readdirSync(batchesRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && /^batch-/.test(entry.name))
  .map((entry) =>
    join(batchesRoot, entry.name, "accepted-catalog-manifest.json"),
  )
  .filter(existsSync)
  .sort();

const projectedEntries = manifestPaths
  .flatMap((manifestPath) => {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    requireNonEmptyString(manifest.batchId, `${manifestPath}.batchId`);
    if (!Array.isArray(manifest.acceptedAssets)) {
      fail(`Missing acceptedAssets array in ${manifestPath}`);
    }

    return acceptedEntriesForManifest(manifestPath, manifest).map((entry) =>
      projectEntry(entry, manifest.batchId, manifestPath),
    );
  })
  .sort((left, right) => left.assetId.localeCompare(right.assetId));

const seenIds = new Set();
const projectedRuntimeIdOwners = new Map();
for (const entry of projectedEntries) {
  if (seenIds.has(entry.assetId)) {
    fail(`Duplicate accepted factory asset id: ${entry.assetId}`);
  }
  seenIds.add(entry.assetId);
  for (const runtimeAssetId of Object.keys(entry.assetSources)) {
    const existingOwner = projectedRuntimeIdOwners.get(runtimeAssetId);
    if (existingOwner) {
      fail(
        `Duplicate projected runtime asset id ${runtimeAssetId}: ${existingOwner} and ${entry.assetId}`,
      );
    }
    projectedRuntimeIdOwners.set(runtimeAssetId, entry.assetId);
  }
}

const serialized = `${JSON.stringify(projectedEntries, null, 2)}\n`;
const current = existsSync(outputPath)
  ? readFileSync(outputPath, "utf8")
  : null;
if (checkOnly && current !== serialized) {
  fail("Runtime projection is stale. Run build-runtime-catalog.mjs.");
}
if (!checkOnly && current !== serialized) {
  writeFileSync(outputPath, serialized);
}

console.log(`Accepted factory assets: ${projectedEntries.length}`);
console.log("Duplicate asset ids: 0");
console.log("Missing runtime files: 0");
console.log("Ineligible metadata: 0");
console.log(`Runtime projection: ${checkOnly ? "current" : "generated"}`);
