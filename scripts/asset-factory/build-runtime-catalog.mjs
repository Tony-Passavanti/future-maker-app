import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();

const runtimePath = (directory, file) =>
  `/${`${directory}/${file}`.replace(/^public[\\/]/, "").replaceAll("\\", "/")}`;

const animationFrames = (asset, state) =>
  asset.output.files
    .filter((file) => file === `${state}.png` || file.startsWith(`${state}/`))
    .map((file) => runtimePath(asset.output.directory, file));

export function buildRuntimeCatalog(assets) {
  return assets
    .filter((asset) => asset.status === "accepted")
    .map((asset) => {
      const arcadeProfile =
        asset.animationContract?.kind === "arcade-profile"
          ? asset.animationContract
          : undefined;
      const animations = arcadeProfile
        ? asset.animationContract.states.map((state) => ({
            name: state,
            frames: animationFrames(asset, state),
            frameDurationMs: state === "idle" ? 160 : 120,
          }))
        : asset.role === "effect" && asset.output.files.length > 1
          ? [{ name: "effect", frames: asset.output.files.map((file) => runtimePath(asset.output.directory, file)), frameDurationMs: 80 }]
          : [];
      return {
        assetId: asset.assetId,
        packId: asset.packId,
        role: asset.role,
        styleContract: asset.styleContract,
        src: asset.src,
        animations,
        defaultSize: asset.defaultSize,
        defaultAnchor: asset.defaultAnchor,
        tags: asset.tags,
        aliases: asset.aliases,
        ...(arcadeProfile ? { animationContract: arcadeProfile } : {}),
        status: "accepted",
      };
    });
}

async function main() {
  const manifestPath = resolve(root, "docs/Planning/asset-factory/batches/batch-004/production-manifest.json");
  const outputPath = resolve(root, "lib/game-engine/batch004ArcadeCatalog.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  await writeFile(outputPath, `${JSON.stringify(buildRuntimeCatalog(manifest.assets), null, 2)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  await main();
}
