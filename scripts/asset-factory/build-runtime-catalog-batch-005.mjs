import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { buildRuntimeCatalog } from "./build-runtime-catalog.mjs";

const root = process.cwd();
const manifest = JSON.parse(await readFile(resolve(root, "docs/Planning/asset-factory/batches/batch-005/production-manifest.json"), "utf8"));
await writeFile(resolve(root, "lib/game-engine/batch005ArcadeCatalog.json"), `${JSON.stringify(buildRuntimeCatalog(manifest.assets), null, 2)}\n`);
