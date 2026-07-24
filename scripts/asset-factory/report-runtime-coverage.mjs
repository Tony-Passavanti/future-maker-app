import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const nativeRequire = createRequire(import.meta.url);
const ts = nativeRequire("typescript");
const repositoryRoot = resolve(
  join(dirname(fileURLToPath(import.meta.url)), "..", ".."),
);
const reportPath = join(
  repositoryRoot,
  "docs",
  "Planning",
  "asset-factory",
  "runtime-coverage-gaps.json",
);
const checkOnly = process.argv.includes("--check");
const moduleCache = new Map();

const resolveLocalModule = (specifier, parentPath) => {
  const unresolved = specifier.startsWith("@/")
    ? join(repositoryRoot, specifier.slice(2))
    : resolve(dirname(parentPath), specifier);
  const candidates = extname(unresolved)
    ? [unresolved]
    : [
        `${unresolved}.ts`,
        `${unresolved}.tsx`,
        `${unresolved}.json`,
        `${unresolved}.js`,
        join(unresolved, "index.ts"),
      ];
  const resolvedPath = candidates.find(existsSync);
  if (!resolvedPath) {
    throw new Error(`Cannot resolve ${specifier} from ${parentPath}`);
  }
  return resolvedPath;
};

const loadRepositoryModule = (modulePath) => {
  const resolvedPath = resolve(modulePath);
  if (moduleCache.has(resolvedPath)) {
    return moduleCache.get(resolvedPath).exports;
  }
  if (extname(resolvedPath) === ".json") {
    const jsonModule = {
      exports: JSON.parse(readFileSync(resolvedPath, "utf8")),
    };
    moduleCache.set(resolvedPath, jsonModule);
    return jsonModule.exports;
  }

  const loadedModule = { exports: {} };
  moduleCache.set(resolvedPath, loadedModule);
  const compiled = ts.transpileModule(readFileSync(resolvedPath, "utf8"), {
    compilerOptions: {
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      resolveJsonModule: true,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: resolvedPath,
  }).outputText;
  const localRequire = (specifier) =>
    specifier.startsWith(".") || specifier.startsWith("@/")
      ? loadRepositoryModule(resolveLocalModule(specifier, resolvedPath))
      : nativeRequire(specifier);
  const evaluate = new Function(
    "require",
    "module",
    "exports",
    "__filename",
    "__dirname",
    compiled,
  );
  evaluate(
    localRequire,
    loadedModule,
    loadedModule.exports,
    resolvedPath,
    dirname(resolvedPath),
  );
  return loadedModule.exports;
};

const { STARTER_PROMPT_FIXTURES } = loadRepositoryModule(
  join(repositoryRoot, "lib", "starter-prompts", "fixtures.ts"),
);
const { buildStarterPromptCreationOutcome } = loadRepositoryModule(
  join(repositoryRoot, "lib", "starter-prompts", "starterGeneration.ts"),
);

const templateCoverage = {
  "pixi-catch-avoid-arcade": {
    styleContract: "pixi-overhead-arcade-v1",
    evaluatedRoles: [
      "arcade-player-object",
      "collectible",
      "hazard",
      "background",
      "effect",
      "ui-icon",
    ],
  },
  "pixi-dodge-collect-arcade": {
    styleContract: "pixi-overhead-arcade-v1",
    evaluatedRoles: [
      "arcade-player-object",
      "collectible",
      "hazard",
      "background",
      "effect",
      "ui-icon",
    ],
  },
  "pixi-soft-shooter-arcade": {
    styleContract: "pixi-overhead-arcade-v1",
    evaluatedRoles: [
      "arcade-player-object",
      "collectible",
      "hazard",
      "projectile",
      "background",
      "effect",
      "ui-icon",
    ],
  },
  "pixi-maze-dot-collector": {
    styleContract: "pixi-overhead-arcade-v1",
    evaluatedRoles: [
      "arcade-player-object",
      "collectible",
      "hazard",
      "background",
      "ui-icon",
    ],
  },
  "pixi-top-down-adventure": {
    styleContract: "pixi-top-down-adventure-v1",
    evaluatedRoles: ["player-character", "npc", "collectible", "prop"],
  },
  "pixi-key-door-story-puzzle": {
    styleContract: "pixi-top-down-adventure-v1",
    evaluatedRoles: ["player-character", "npc", "collectible", "prop"],
  },
  "pixi-customization-room": {
    styleContract: "pixi-top-down-adventure-v1",
    evaluatedRoles: ["player-character", "prop"],
  },
};

if (process.argv.includes("--print-template-coverage")) {
  console.log(JSON.stringify(templateCoverage));
  process.exit(0);
}

const referencedAssetIds = (document) => {
  const ids = new Set();
  for (const scene of document.scenes) {
    for (const entity of scene.entities) {
      if (entity.components.visual?.mode === "asset") {
        ids.add(entity.components.visual.assetId);
      }
    }
    for (const paletteEntry of Object.values(scene.terrain?.palette ?? {})) {
      for (const assetId of [
        ...(paletteEntry.baseAssetIds ?? []),
        ...(paletteEntry.overlayAssetIds ?? []),
      ]) {
        ids.add(assetId);
      }
    }
  }
  for (const system of document.systems) {
    if (system.id === "arcade-loop") {
      for (const assetId of Object.values(system.presentation ?? {})) {
        ids.add(assetId);
      }
    }
  }
  for (const item of document.inventory.items) {
    if (item.assetId) {
      ids.add(item.assetId);
    }
  }
  return ids;
};

const sanitizePackTags = (packIds) =>
  [
    ...new Set(
      packIds.flatMap((packId) =>
        packId
          .split("-")
          .filter((tag) => !["pack", "arcade", "adventure"].includes(tag)),
      ),
    ),
  ].sort();

const fixtures = STARTER_PROMPT_FIXTURES.filter(
  (fixture) =>
    fixture.expectedSupportLevel === "supported_now" &&
    templateCoverage[fixture.expectedTemplateId],
).map((fixture) => {
  const coverage = templateCoverage[fixture.expectedTemplateId];
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Coverage Fixture",
    prompt: fixture.prompt,
    ageBand: fixture.ageBand,
  });
  if (outcome.kind !== "create") {
    throw new Error(`Supported fixture did not create: ${fixture.promptId}`);
  }
  const activeAssetIds = referencedAssetIds(outcome.document);
  const activeSharedSources = outcome.document.assets
    .filter(
      (asset) =>
        activeAssetIds.has(asset.id) &&
        asset.source?.type === "shared-warehouse",
    )
    .map((asset) => asset.source);
  const coveredRoles = [
    ...new Set(
      activeSharedSources.map((source) => source.role).filter(Boolean),
    ),
  ].sort();
  const selectedPackIds = [
    ...new Set(
      activeSharedSources.map((source) => source.packId).filter(Boolean),
    ),
  ].sort();
  const fallbackRoles = coverage.evaluatedRoles.filter(
    (role) => !coveredRoles.includes(role),
  );

  return {
    fixtureId: fixture.promptId,
    ageBand: fixture.ageBand,
    templateId: fixture.expectedTemplateId,
    styleContract: coverage.styleContract,
    evaluatedRoles: coverage.evaluatedRoles,
    coveredRoles,
    sanitizedThemeTags: sanitizePackTags(selectedPackIds),
    selectedPackIds,
    fallbackUsed: fallbackRoles.length > 0,
    fallbackRoles,
    recommendedFuturePackTarget:
      fallbackRoles.length === 0
        ? null
        : `${coverage.styleContract}:${fallbackRoles.join("+")}`,
  };
});

const report = {
  schemaVersion: 1,
  sourceFixtureSet: "curated-supported-starter-fixtures",
  sourceCatalog: "factory-runtime-catalog",
  fixtures,
  summary: {
    evaluatedFixtureCount: fixtures.length,
    fullCoverageCount: fixtures.filter((fixture) => !fixture.fallbackUsed)
      .length,
    fallbackFixtureCount: fixtures.filter((fixture) => fixture.fallbackUsed)
      .length,
  },
};
const serialized = `${JSON.stringify(report, null, 2)}\n`;

if (checkOnly) {
  if (
    !existsSync(reportPath) ||
    readFileSync(reportPath, "utf8") !== serialized
  ) {
    throw new Error(
      "Runtime coverage report is stale. Run node scripts/asset-factory/report-runtime-coverage.mjs.",
    );
  }
  console.log(`Runtime coverage report: current (${fixtures.length} fixtures)`);
} else {
  writeFileSync(reportPath, serialized);
  console.log(`Runtime coverage report: wrote ${fixtures.length} fixtures`);
}
