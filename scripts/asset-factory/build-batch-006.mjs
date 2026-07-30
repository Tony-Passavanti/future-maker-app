import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const batchId = "batch-006";
const styleContract = "pixi-overhead-arcade-v1";
const packId = "wonder-workshop-arcade-pack";
const assetRoot = "public/game-engine-assets/arcade";
const publicRoot = "/game-engine-assets/arcade";
const license = { type: "pending-codex-image-gen-internal-prototype", notes: "Internal prototype/non-commercial use only. Public or commercial launch remains blocked pending rights review in docs/Planning/asset-factory/imagine-gen-license.md." };

const rows = {
  background: [
    ["book-nook-bonus-bay", "a low-contrast overhead book-nook bonus bay with blank reading islands and rounded score lanes"],
    ["button-bot-boardwalk", "a low-contrast overhead button-bot boardwalk with colorful stitch paths and blank kiosks"],
    ["candle-castle-circuit", "a low-contrast overhead candle castle circuit with soft wax towers and open play lanes"],
    ["cupcake-canyon-course", "a low-contrast overhead cupcake canyon course with frosting curves and clear racing space"],
    ["driftwood-dice-docks", "a low-contrast overhead driftwood dice docks arena with safe piers and rounded pip markers"],
    ["felt-fort-festival", "a low-contrast overhead felt fort festival with stitched pennants and spacious game paths"],
    ["gingerbread-gear-garden", "a low-contrast overhead gingerbread gear garden with cookie paths and harmless turning wheels"],
    ["inkwell-island-arcade", "a low-contrast overhead inkwell island arcade with paper bridges and quiet ink-blue lanes"],
    ["jigsaw-junction", "a low-contrast overhead jigsaw junction with interlocking puzzle paths and empty prize platforms"],
    ["kaleidoscope-kiosk-kingdom", "a low-contrast overhead kaleidoscope kiosk kingdom with gentle mirrored tiles and clear routes"],
    ["music-box-metro", "a low-contrast overhead music box metro with curved melody tracks and blank station platforms"],
    ["paper-plane-promenade", "a low-contrast overhead paper plane promenade with folded-paper ramps and generous play lanes"],
  ],
  prop: [
    ["bookworm-beat-booth", "a friendly bookworm beat booth arcade machine with blank round pads and no lettering"],
    ["button-bounce-cabinet", "a bright button bounce arcade cabinet with oversized colorful buttons and no symbols"],
    ["cupcake-code-crane", "a cupcake code prize crane machine with an empty window and no text"],
    ["dice-drift-derby", "a rounded dice drift derby racing arcade machine with a blank display"],
    ["felt-flip-fortune", "a felt flip fortune tabletop arcade station with blank soft cards and no words"],
    ["gear-gobble-game", "a gingerbread gear gobble arcade machine with harmless turning cookie gears and no labels"],
    ["ink-splash-spinner", "an inkwell ink splash spinner arcade station with a blank circular wheel"],
    ["jigsaw-jam-jukebox", "a jigsaw jam jukebox arcade cabinet with puzzle-piece speakers and no text"],
    ["kaleido-keyboard-kiosk", "a kaleidoscope keyboard kiosk arcade machine with abstract colorful keys and no labels"],
    ["music-box-marble-run", "a music box marble run arcade machine with rolling pastel marbles and no numbers"],
    ["paper-plane-pitcher", "a paper plane pitcher arcade machine with folded-paper targets and blank score dots"],
    ["teacup-tune-toss", "a teacup tune toss arcade station with harmless cups and blank targets"],
    ["book-nook-score-shelf", "a cozy book nook score shelf holding blank colorful trophies"],
    ["button-banner-arch", "a rounded button banner entrance arch with stitched fabric trim and no lettering"],
    ["cupcake-cushion-stack", "a stack of soft cupcake-shaped floor cushions"],
    ["dice-pip-podium", "a rounded dice pip pedestal with colorful inset dots"],
    ["felt-pennant-post", "a soft felt pennant post with tiny blank flags"],
    ["gear-garden-bench", "a gingerbread gear garden bench with rounded cookie-wheel arms"],
  ],
  npc: [
    ["book-badger-mascot", "a smiling book badger arcade mascot wearing a teal cardigan and round reading glasses"],
    ["button-capybara-mascot", "a smiling button capybara arcade mascot wearing a yellow stitched vest"],
    ["candle-chameleon-mascot", "a smiling candle chameleon arcade mascot wearing a tiny orange lantern hat"],
    ["cupcake-duck-mascot", "a smiling cupcake duck arcade mascot wearing a lavender baker scarf"],
    ["dice-elephant-mascot", "a smiling dice elephant arcade mascot with a mint polka-dot bow tie"],
    ["felt-hedgehog-mascot", "a smiling felt hedgehog arcade mascot wearing a blue pennant cape"],
    ["gingerbread-llama-mascot", "a smiling gingerbread llama arcade mascot wearing a red cookie-heart badge"],
    ["inkwell-narwhal-mascot", "a smiling inkwell narwhal arcade mascot with a small aqua ink-splash fin ribbon"],
    ["jigsaw-pangolin-mascot", "a smiling jigsaw pangolin arcade mascot wearing a purple puzzle-piece satchel"],
    ["kaleido-quokka-mascot", "a smiling kaleidoscope quokka arcade mascot with a bright prism pin"],
    ["music-box-seal-mascot", "a smiling music box seal arcade mascot wearing a coral melody collar"],
    ["paper-plane-yak-mascot", "a smiling paper plane yak arcade mascot wearing a sky-blue folded-paper visor"],
  ],
  "ui-icon": [
    ["bookmark-corner-tab", "a small bookmark corner tab UI decoration"], ["button-stitch-border", "a small button stitch border UI decoration"], ["candle-wax-curl", "a small candle wax curl UI decoration"], ["cupcake-sprinkle-burst", "a small cupcake sprinkle burst UI decoration"], ["dice-pip-frame", "a small dice pip frame UI decoration"], ["felt-pennant-corner", "a small felt pennant corner UI decoration"], ["gear-cookie-badge", "a small gingerbread gear badge UI decoration"], ["ink-splash-flourish", "a small inkwell ink splash flourish UI decoration"], ["jigsaw-edge-trim", "a small jigsaw edge trim UI decoration"], ["kaleido-prism-corner", "a small kaleidoscope prism corner UI decoration"], ["music-note-ribbon", "a small music note ribbon UI decoration with no readable notation"], ["paper-fold-frame", "a small paper fold frame UI decoration"],
  ],
  collectible: [
    ["book-bell-reward", "a bright book bell reward token with no words"], ["button-bouquet-reward", "a bright button bouquet reward token"], ["candle-star-reward", "a bright candle star reward token with a soft safe glow"], ["cupcake-cherry-reward", "a bright cupcake cherry reward token"], ["dice-rainbow-reward", "a bright dice rainbow reward token"], ["felt-kite-reward", "a bright felt kite reward token"], ["gear-cookie-reward", "a bright gingerbread gear cookie reward token"], ["inkwell-feather-reward", "a bright inkwell feather reward token"], ["jigsaw-medallion-reward", "a bright jigsaw medallion reward token"], ["kaleido-lens-reward", "a bright kaleidoscope lens reward token"], ["music-box-bow-reward", "a bright music box bow reward token"], ["paper-plane-rosette-reward", "a bright paper plane rosette reward token"],
  ],
  hazard: [
    ["book-stack-tumble", "a soft rounded book stack tumble gameplay obstacle"], ["button-roll-bump", "a soft button roll bump gameplay obstacle"], ["candle-wax-puddle", "a soft safe candle wax puddle gameplay obstacle"], ["cupcake-crumb-swirl", "a soft cupcake crumb swirl gameplay obstacle"], ["dice-drift-bump", "a rounded dice drift bump gameplay obstacle"], ["felt-flag-flutter", "a soft felt flag flutter gameplay obstacle"], ["gear-cookie-turn", "a harmless gingerbread gear turn gameplay obstacle"], ["ink-blot-bubble", "a soft inkwell ink blot bubble gameplay obstacle"], ["jigsaw-jumble", "a rounded jigsaw jumble gameplay obstacle"], ["kaleido-glint-loop", "a soft kaleidoscope glint loop gameplay obstacle"], ["music-box-whirl", "a soft music box whirl gameplay obstacle"], ["paper-plane-gust", "a gentle paper plane gust gameplay obstacle"],
  ],
  projectile: [["bookmark-beam", "a small bookmark beam gameplay object"], ["button-bubble-shot", "a small button bubble shot gameplay object"], ["paper-plane-pulse", "a small paper plane pulse gameplay object"]],
  effect: [["cupcake-confetti-pop", "a small cupcake confetti pop gameplay effect"], ["jigsaw-snap-spark", "a small jigsaw snap spark gameplay effect"], ["music-box-chime-pop", "a small music box chime pop gameplay effect"]],
  item: [["book-nook-lantern", "a small book nook lantern gameplay tool"], ["button-bounce-boot", "a small button bounce boot gameplay power-up"], ["candle-castle-key", "a small candle castle key gameplay tool"], ["cupcake-cushion-shield", "a small cupcake cushion shield gameplay power-up"], ["dice-dash-token", "a small dice dash token gameplay power-up"], ["felt-fort-glider", "a small felt fort glider gameplay power-up"], ["gear-garden-winder", "a small gingerbread gear garden winder gameplay tool"], ["inkwell-splash-umbrella", "a small inkwell splash umbrella gameplay tool"], ["jigsaw-jump-spring", "a small jigsaw jump spring gameplay power-up"], ["kaleido-color-compass", "a small kaleidoscope color compass gameplay tool"], ["music-box-boost-bell", "a small music box boost bell gameplay power-up"], ["paper-plane-tailwind-fan", "a small paper plane tailwind fan gameplay tool"]],
};
const specifications = Object.entries(rows).flatMap(([role, entries]) => entries.map(([assetId, description]) => [role, assetId, description]));
const sourceOutputIds = [
  "exec-6d06a728-5758-4a6b-8aed-e151b5fac6d9", "exec-b029220c-8f37-4287-abe8-377f0290791b", "exec-31bf99bb-de6c-4288-a7a7-5422f3229c86", "exec-1f14ce88-9deb-4ef9-8f58-e49b6278606a",
  "exec-e41d2b6f-b243-47ef-82ff-f9a32f3e687b", "exec-e8eddadb-b41c-4bc8-9d92-b6488751d821", "exec-cbdb7b97-ac48-40e1-be56-3e63c1493d9f", "exec-8f88e23c-59b8-46d7-b26c-407d21bceef7",
  "exec-4b23954c-3f09-466d-8065-d875590c094e", "exec-120c3603-c784-4da3-81cd-d99809e1ff58", "exec-f690321c-aa59-4797-b246-9a6aa5c4cd1d", "exec-c0f7e235-879c-4068-93c3-2606c926af4b",
  ...Array(6).fill("exec-ac7712db-dbc5-476c-a4b2-beb92814963c"), ...Array(6).fill("exec-9e8538c6-08da-4faa-a8a1-3ebefa9a0048"), ...Array(6).fill("exec-c5d9b49c-702b-40a0-a218-ff1388f111af"), ...Array(6).fill("exec-4e5e3c9f-18a5-4a22-be33-3f198cf40c6a"),
  ...Array(6).fill("exec-a2ab3f5b-d6c4-429e-b1c7-f7c719bc0eb9"), ...Array(6).fill("exec-d0b07710-e36a-489c-94e8-772f7c0196e6"), ...Array(6).fill("exec-8544cd28-021d-4d71-9cb9-df23a2df2da4"), ...Array(6).fill("exec-444268d9-1263-403e-96b0-4ff49201e260"),
  ...Array(6).fill("exec-728620dd-62e1-4474-ba3b-5def3bacc04c"), ...Array(6).fill("exec-1bcede4d-a4d2-4a29-8584-747d6821f493"), ...Array(6).fill("exec-219741b8-dcd0-428c-8b29-eb55eefd2d19"), ...Array(6).fill("exec-3cb39f9a-3069-4d1a-90a8-73c999568ac1"),
  ...Array(6).fill("exec-485380ea-f4d5-4aa2-8373-deb63dbbec2f"), ...Array(6).fill("exec-65dbd8ae-b808-414b-8fbc-2ed2fea7d95e"),
];
const categoryFor = (role) => ({ background: "backgrounds", prop: "props", npc: "mascots", "ui-icon": "ui", collectible: "collectibles", hazard: "hazards", projectile: "projectiles", effect: "effects", item: "items" })[role];
const sizeFor = (role) => role === "background" ? { width: 640, height: 480 } : role === "prop" ? { width: 96, height: 96 } : role === "npc" ? { width: 72, height: 72 } : role === "ui-icon" ? { width: 32, height: 32 } : role === "collectible" ? { width: 40, height: 40 } : role === "hazard" ? { width: 48, height: 48 } : role === "projectile" ? { width: 28, height: 28 } : { width: 56, height: 56 };
const promptFor = (role, description) => role === "background" ? `Use case: stylized-concept. Asset type: 640 by 480 Pixi overhead arcade background. Primary request: original ${description}. Style: child-safe polished 2D arcade illustration, intentionally low contrast behind foreground sprites, clear playfield boundaries. Constraints: no text, numbers, logos, signatures, brands, characters, weapons, injury, gore, watermark, or recognizable franchise elements.` : `Use case: stylized-concept. Asset type: Pixi overhead arcade sprite. Primary request: original ${description}. Style: crisp child-safe polished 2D arcade illustration, bold readable silhouette, no realism. Scene/backdrop: perfectly flat solid #ff00ff chroma-key background for deterministic alpha extraction; no shadows, gradients, floor, reflection, or texture. Constraints: centered subject with generous padding, no text, numbers, logos, signatures, brands, weapons, injury, gore, watermark, or recognizable franchise elements; do not use #ff00ff in the subject.`;
const identityLock = (description) => ({ subjectKind: "mascot", canonicalReferenceImagePath: null, bodyPlan: description, skinFurOrSurfaceTone: "as specified by the stable generated palette", hairHornsEarsOrHeadFeatures: "named subject features remain present", clothingOrCovering: "named garment remains present", accessories: "named accessory remains present", palette: ["stable generated palette"], silhouette: "same named mascot form", nonHumanFeatures: "friendly animal mascot", allowedVariations: ["none for a static asset"], forbiddenVariations: ["species changes", "missing garment", "missing named accessory", "different proportions"], tolerances: { maxSilhouetteWidthChangePercent: 0, maxSilhouetteHeightChangePercent: 0, maxAnchorOffsetPixels: 0 } });

export const assertAssetIdsAreNew = (assetIds, existingAcceptedAssetIds) => { const exclusions = new Set(existingAcceptedAssetIds); for (const assetId of assetIds) if (exclusions.has(assetId)) throw new Error(`Asset ID collision: ${assetId}`); };
/** @param {{ generatedAt?: string; existingAcceptedAssetIds?: string[] }} options */
export function buildBatch006({ generatedAt = new Date().toISOString(), existingAcceptedAssetIds = [] } = {}) {
  assertAssetIdsAreNew(specifications.map(([, assetId]) => assetId), existingAcceptedAssetIds);
  const assets = specifications.map(([role, assetId, description], index) => {
    const prompt = promptFor(role, description); const category = categoryFor(role); const sourceOutputId = sourceOutputIds[index];
    return { assetId, packId, role, assetClass: role, styleContract, sourceNeedIds: [`need-${assetId}`], description, defaultSize: sizeFor(role), defaultAnchor: role === "background" ? { x: 0, y: 0 } : { x: 0.5, y: 0.5 }, license, source: { batchId, sourceNeedIds: [`need-${assetId}`], generationTool: "codex-image-gen", generationModel: "gpt-image-2", sourceOutputId }, ...(role === "npc" ? { characterIdentityLock: identityLock(description) } : {}), generation: { tool: "codex-image-gen", model: "gpt-image-2", modelVersion: "gpt-image-2-2026-04-21", credentialSource: "codex-managed", appRuntimeApiKeyUsed: false, manualImageConstructionAllowed: false, promptsUsed: [prompt], generatedAt: null, generationRequestIds: [sourceOutputId], operatorAgent: role === "background" ? "terrain-scenery-production" : role === "npc" ? "character-production" : role === "ui-icon" ? "ui-hud-production" : "prop-production" }, tags: [role, "arcade", "overhead", "child-safe", "wonder-workshop"], aliases: [assetId.replaceAll("-", " ")], safePrompt: prompt, output: { directory: `${assetRoot}/${category}`, files: [`${assetId}.png`] }, src: `${publicRoot}/${category}/${assetId}.png`, acceptanceCriteria: ["PNG exists and is nonzero", role === "background" ? "opaque 640 by 480 background" : "transparent background after approved normalization", "no text, logos, signatures, watermark, unsafe content, or IP reference", "complete Codex-managed generation provenance"], status: "planned" };
  });
  if (assets.length !== 96 || sourceOutputIds.length !== 96 || new Set(assets.map((asset) => asset.assetId)).size !== 96) throw new Error("batch-006 must contain exactly 96 distinct assets with source-output provenance");
  return { assets, manifest: { batchId, generatedAt, styleContract, assets }, batch: { batchId, owner: "codex-asset-factory", parentBatchId: "batch-005", startedAt: generatedAt, completedAt: null, status: "planned", styleContract, targetCounts: { background: 12, prop: 18, npc: 12, "ui-icon": 12, collectible: 12, hazard: 12, projectile: 3, effect: 3, item: 12 }, expectedPackCount: 1, expectedCatalogAssetCount: 96, expectedPngCount: 96, explicitExclusions: ["existing catalog IDs", "readable text", "logos", "franchise references", "unsafe content", "photorealism"], licensingBoundary: license } };
}
export async function listPriorAcceptedAssetIds() { const root = process.cwd(); const batchIds = ["batch-001", "batch-002", "batch-003", "batch-004", "batch-005"]; const manifests = await Promise.all(batchIds.map(async (priorBatchId) => JSON.parse(await readFile(resolve(root, `docs/Planning/asset-factory/batches/${priorBatchId}/accepted-catalog-manifest.json`), "utf8")))); const runtime = JSON.parse(await readFile(resolve(root, "lib/game-engine/factoryAssetCatalog.json"), "utf8")); return [...new Set([...manifests.flatMap((manifest) => manifest.acceptedAssets.map((asset) => asset.assetId)), ...runtime.map((asset) => asset.assetId)])]; }
async function main() { const root = process.cwd(); const priorIds = await listPriorAcceptedAssetIds(); const { assets, manifest, batch } = buildBatch006({ existingAcceptedAssetIds: priorIds }); const directory = resolve(root, `docs/Planning/asset-factory/batches/${batchId}`); await mkdir(directory, { recursive: true }); const briefs = { batchId, briefs: [{ briefId: "brief-wonder-workshop-arcade", title: "Wonder Workshop Arcade", template: styleContract, ageBand: "8-10", summary: "A child-safe arcade art warehouse themed around books, buttons, felt, music, paper, and playful workshop games.", gameplay: { coreLoop: ["move", "collect", "avoid", "celebrate"] } }] }; const needs = { batchId, needs: assets.map((asset) => ({ needId: asset.sourceNeedIds[0], sourceBriefId: "brief-wonder-workshop-arcade", role: asset.role, description: asset.description, tags: asset.tags })) }; const plan = { batchId, existingAcceptedAssetIds: priorIds, packs: [{ packId, styleContract, themeTags: ["arcade", "wonder-workshop", "child-safe"], plannedAssetIds: assets.map((asset) => asset.assetId) }] }; await Promise.all([writeFile(resolve(directory, "batch.json"), `${JSON.stringify(batch, null, 2)}\n`), writeFile(resolve(directory, "game-briefs.json"), `${JSON.stringify(briefs, null, 2)}\n`), writeFile(resolve(directory, "raw-asset-needs.json"), `${JSON.stringify(needs, null, 2)}\n`), writeFile(resolve(directory, "catalog-plan.json"), `${JSON.stringify(plan, null, 2)}\n`), writeFile(resolve(directory, "production-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`) ]); }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
