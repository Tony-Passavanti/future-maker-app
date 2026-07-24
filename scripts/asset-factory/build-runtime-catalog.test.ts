import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

const temporaryRoots: string[] = [];
const scriptPath = join(
  process.cwd(),
  "scripts",
  "asset-factory",
  "build-runtime-catalog.mjs",
);

afterEach(() => {
  for (const root of temporaryRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("runtime factory catalog projection", () => {
  it("keeps the repository projection current", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--check"], {
      cwd: process.cwd(),
      encoding: "utf8",
    });

    expect(result.status, result.stderr).toBe(0);
  });

  it("keeps the batch-003 verifier on the canonical projection", () => {
    const verifierPath = join(
      process.cwd(),
      "docs",
      "Planning",
      "asset-factory",
      "batches",
      "batch-003",
      "verify-run.mjs",
    );
    const result = spawnSync(process.execPath, [verifierPath], {
      cwd: process.cwd(),
      encoding: "utf8",
    });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("37 runtime entries");
  });

  it.each([
    {
      label: "unknown role",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.role = "unknown-role";
      },
      expectedError: "Unsupported role",
    },
    {
      label: "escaped runtime path",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.src = "/../outside.png";
      },
      expectedError: "outside public",
    },
    {
      label: "invalid anchor",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.defaultAnchor.x = 2;
      },
      expectedError: "Invalid default anchor",
    },
    {
      label: "invalid animation duration",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.animations = [
          {
            name: "idle",
            frames: ["/game-engine-assets/test.png"],
            frameDurationMs: 0,
          },
        ];
      },
      expectedError: "Invalid animation duration",
    },
    {
      label: "blank generation prompt",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.generation.promptsUsed = [""];
      },
      expectedError: "generation.promptsUsed[0]",
    },
    {
      label: "missing finalization for an unavailable request id",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.generation.generationRequestIds = [];
        Object.assign(entry.generation, {
          provenanceUnavailableReason:
            "The generation surface exposed no stable request id.",
        });
      },
      expectedError: "generation.finalizedAt",
    },
    {
      label: "missing player-character animation contract",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.role = "player-character";
        entry.styleContract = "pixi-top-down-adventure-v1";
      },
      expectedError: "Missing animation contract",
    },
    {
      label: "incompatible player-character animation contract",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.role = "player-character";
        entry.styleContract = "pixi-top-down-adventure-v1";
        entry.animationContract = {
          kind: "arcade-profile",
          profile: "arcade-catcher",
          states: ["idle", "catch", "hit"],
          directions: ["none"],
          framesPerAnimation: { idle: 1, catch: 2, hit: 2 },
        };
      },
      expectedError: "Incompatible animation contract kind",
    },
    {
      label: "incompatible arcade player animation contract",
      mutate: (entry: FactoryFixtureEntry) => {
        entry.role = "arcade-player-object";
        entry.animationContract = {
          kind: "adventure-character",
          states: ["idle", "walk"],
          directions: ["down"],
          framesPerAnimation: { idle: 1, walk: 3 },
        };
      },
      expectedError: "Incompatible animation contract kind",
    },
  ])("rejects $label", ({ mutate, expectedError }) => {
    const { root, entry, manifestPath } = createFixtureRepository();
    mutate(entry);
    writeFileSync(
      manifestPath,
      `${JSON.stringify({ batchId: "batch-001", acceptedAssets: [entry] })}\n`,
    );

    const result = spawnSync(
      process.execPath,
      [scriptPath, "--repository-root", root],
      { encoding: "utf8" },
    );

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(expectedError);
  });

  it("rejects colliding projected set-member ids", () => {
    const { root, entry, manifestPath } = createFixtureRepository();
    const secondEntry = createAcceptedEntry();
    entry.assetId = "first-tileset";
    secondEntry.assetId = "second-tileset";
    entry.role = "tileset";
    secondEntry.role = "tileset";
    entry.setMembers = { center: "/game-engine-assets/shared.png" };
    secondEntry.setMembers = { center: "/game-engine-assets/shared.png" };
    writeFileSync(
      join(root, "public", "game-engine-assets", "shared.png"),
      "png",
    );
    writeFileSync(
      manifestPath,
      `${JSON.stringify({
        batchId: "batch-001",
        acceptedAssets: [entry, secondEntry],
      })}\n`,
    );

    const result = spawnSync(
      process.execPath,
      [scriptPath, "--repository-root", root],
      { encoding: "utf8" },
    );

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Duplicate projected runtime asset id");
  });

  it("normalizes an accepted legacy batch through its production and license metadata", () => {
    const { root, entry, manifestPath } = createFixtureRepository();
    const batchRoot = join(manifestPath, "..");
    const {
      animations: _animations,
      license: _license,
      source: _source,
      ...productionEntry
    } = entry;
    void _animations;
    void _license;
    void _source;
    productionEntry.generation.generatedAt = null as unknown as string;
    productionEntry.generation.generationRequestIds = [];
    Object.assign(productionEntry.generation, {
      finalizedAt: "2026-07-23T01:00:00.000Z",
      provenanceUnavailableReason:
        "The generation surface exposed no stable request id.",
    });
    Object.assign(productionEntry, {
      sourceNeedIds: ["need-legacy-001"],
      output: {
        directory: "public/game-engine-assets",
        files: ["test.png"],
      },
    });
    writeFileSync(
      manifestPath,
      `${JSON.stringify({
        batchId: "batch-001",
        acceptedAssets: [{ assetId: entry.assetId, status: "accepted" }],
      })}\n`,
    );
    writeFileSync(
      join(batchRoot, "production-manifest.json"),
      `${JSON.stringify({ assets: [productionEntry] })}\n`,
    );
    writeFileSync(
      join(batchRoot, "batch.json"),
      `${JSON.stringify({
        licensingBoundary: {
          type: "pending-codex-image-gen-internal-prototype",
        },
      })}\n`,
    );

    const result = spawnSync(
      process.execPath,
      [scriptPath, "--repository-root", root],
      { encoding: "utf8" },
    );

    expect(result.status, result.stderr).toBe(0);
    const projected = JSON.parse(
      readFileSync(
        join(root, "lib", "game-engine", "factoryAssetCatalog.json"),
        "utf8",
      ),
    );
    expect(projected).toEqual([
      expect.objectContaining({
        assetId: "test-asset-01",
        batchId: "batch-001",
        licenseType: "pending-codex-image-gen-internal-prototype",
        usageEligibility: "internal-prototype",
      }),
    ]);
  });

  it("rejects duplicate accepted ids in a legacy manifest", () => {
    const { root, entry, manifestPath } = createFixtureRepository();
    writeFileSync(
      manifestPath,
      `${JSON.stringify({
        batchId: "batch-001",
        acceptedAssets: [
          { assetId: entry.assetId, status: "accepted" },
          { assetId: entry.assetId, status: "accepted" },
        ],
      })}\n`,
    );
    writeFileSync(
      join(manifestPath, "..", "production-manifest.json"),
      `${JSON.stringify({ assets: [] })}\n`,
    );
    writeFileSync(
      join(manifestPath, "..", "batch.json"),
      `${JSON.stringify({ licensingBoundary: { type: entry.license.type } })}\n`,
    );

    const result = spawnSync(
      process.execPath,
      [scriptPath, "--repository-root", root],
      { encoding: "utf8" },
    );

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Duplicate accepted factory asset id");
  });
});

type FactoryFixtureEntry = ReturnType<typeof createAcceptedEntry>;

const createFixtureRepository = () => {
  const root = mkdtempSync(join(tmpdir(), "fms-runtime-catalog-"));
  temporaryRoots.push(root);
  const batchRoot = join(
    root,
    "docs",
    "Planning",
    "asset-factory",
    "batches",
    "batch-001",
  );
  const publicAssetRoot = join(root, "public", "game-engine-assets");
  mkdirSync(batchRoot, { recursive: true });
  mkdirSync(publicAssetRoot, { recursive: true });
  mkdirSync(join(root, "lib", "game-engine"), { recursive: true });
  writeFileSync(join(publicAssetRoot, "test.png"), "png");
  writeFileSync(join(root, "outside.png"), "png");

  return {
    root,
    entry: createAcceptedEntry(),
    manifestPath: join(batchRoot, "accepted-catalog-manifest.json"),
  };
};

const createAcceptedEntry = () => ({
  assetId: "test-asset-01",
  packId: "test-pack",
  role: "collectible",
  styleContract: "pixi-overhead-arcade-v1",
  src: "/game-engine-assets/test.png",
  animations: [] as Array<{
    name: string;
    frames: string[];
    frameDurationMs: number;
  }>,
  defaultSize: { width: 32, height: 32 },
  defaultAnchor: { x: 0.5, y: 0.5 },
  tags: ["test"],
  aliases: ["test asset"],
  animationContract: undefined as
    | {
        kind: "adventure-character";
        states: string[];
        directions: string[];
        framesPerAnimation: Record<string, number>;
      }
    | {
        kind: "arcade-profile";
        profile: "arcade-catcher";
        states: string[];
        directions: string[];
        framesPerAnimation: Record<string, number>;
      }
    | undefined,
  setMembers: undefined as Record<string, string | string[]> | undefined,
  source: {
    batchId: "batch-001",
    sourceNeedIds: ["need-001"],
  },
  generation: {
    tool: "codex-image-gen",
    model: "gpt-image-2",
    modelVersion: "fixture-version",
    credentialSource: "codex-managed",
    appRuntimeApiKeyUsed: false,
    manualImageConstructionAllowed: false,
    promptsUsed: ["fixture prompt"],
    generatedAt: "2026-07-23T00:00:00.000Z",
    generationRequestIds: ["fixture-request"],
    operatorAgent: "prop-production",
  },
  license: {
    type: "pending-codex-image-gen-internal-prototype",
  },
  status: "accepted",
});
