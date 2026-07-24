import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const batchId = "batch-005";
const styleContract = "pixi-overhead-arcade-v1";
const assetRoot = "public/game-engine-assets/arcade";
const publicRoot = "/game-engine-assets/arcade";
const license = {
  type: "pending-codex-image-gen-internal-prototype",
  notes: "Internal prototype/non-commercial use only. Public or commercial launch remains blocked pending rights review in docs/Planning/asset-factory/imagine-gen-license.md.",
};

const specifications = [
  ["background", "aurora-puzzle-plaza", "low-contrast aurora puzzle plaza with soft lane shapes and blank prize kiosks", "aurora", "puzzle", "plaza"],
  ["background", "coral-circuit-carnival", "low-contrast coral circuit carnival playfield with bubbly arches and blank stalls", "coral", "circuit", "carnival"],
  ["background", "cloud-kite-arcade", "low-contrast sky arcade playfield with colorful cloud lanes and kite-shaped boundaries", "cloud", "kite", "sky"],
  ["background", "crystal-pinball-grotto", "low-contrast crystal pinball grotto with round bumpers and a clear playfield", "crystal", "grotto", "pinball"],
  ["background", "dino-dance-floor", "low-contrast friendly fossil dance floor with big color blocks and no characters", "dino", "dance", "fossil"],
  ["background", "garden-galaxy-boardwalk", "low-contrast garden galaxy boardwalk with softly glowing paths", "garden", "galaxy", "boardwalk"],
  ["background", "jungle-joystick-jamboree", "low-contrast jungle joystick jamboree field with leafy lane borders", "jungle", "joystick", "leaf"],
  ["background", "lantern-lagoon-lanes", "low-contrast lagoon lanes with floating lantern shapes and quiet water ripples", "lantern", "lagoon", "water"],
  ["background", "marshmallow-meteor-mixup", "low-contrast pastel space lane field with friendly marshmallow-shaped clouds", "marshmallow", "meteor", "space"],
  ["background", "rainbow-reactor-room", "low-contrast rainbow reactor room with safe rounded energy rails", "rainbow", "reactor", "energy"],
  ["background", "starlight-skate-safari", "low-contrast starlight skate arena with twinkling path marks", "starlight", "skate", "arena"],
  ["background", "treasure-tunnel-theater", "low-contrast treasure tunnel theater with blank curtains and glowing arches", "treasure", "tunnel", "theater"],
  ["prop", "prism-prize-claw-machine", "original purple prism prize claw machine with a clear empty window and no lettering", "arcade-machine", "prize", "prism"],
  ["prop", "cloud-capsule-dispenser", "original sky-blue cloud capsule dispenser with round empty capsules and no lettering", "arcade-machine", "capsule", "cloud"],
  ["prop", "comet-coin-slide", "original orange comet-shaped coin slide arcade machine with a blank scoreboard", "arcade-machine", "coin", "comet"],
  ["prop", "coral-rhythm-drum-machine", "original coral rhythm drum arcade machine with colorful round pads and no symbols", "arcade-machine", "rhythm", "coral"],
  ["prop", "crystal-color-match-cabinet", "original crystal color-match arcade cabinet with glowing gem buttons and no text", "arcade-machine", "crystal", "cabinet"],
  ["prop", "garden-glow-ring-toss", "original garden glow ring-toss arcade station with flowers and empty rings", "arcade-machine", "garden", "ring"],
  ["prop", "jungle-bubble-beat-cabinet", "original jungle bubble-beat arcade cabinet with leaf speakers and no symbols", "arcade-machine", "jungle", "bubble"],
  ["prop", "lantern-luck-spinner", "original lantern luck spinner arcade station with a blank circular wheel", "arcade-machine", "lantern", "spinner"],
  ["prop", "meteor-marble-maze", "original meteor marble maze tabletop arcade machine with rolling colored balls", "arcade-machine", "meteor", "maze"],
  ["prop", "rainbow-repair-console", "original rainbow repair arcade console with safe glowing knobs and no labels", "arcade-machine", "rainbow", "repair"],
  ["prop", "starlight-skeeball-ramp", "original starlight ball-roll ramp arcade machine with blank target circles", "arcade-machine", "starlight", "ramp"],
  ["prop", "treasure-ticket-tower", "original treasure ticket tower arcade machine with blank ticket slots", "arcade-machine", "treasure", "ticket"],
  ["prop", "aurora-arcade-stool", "cushy aurora arcade stool with a crescent-shaped seat", "furniture", "aurora", "stool"],
  ["prop", "coral-circuit-bench", "rounded coral circuit bench with safe glowing trim", "furniture", "coral", "bench"],
  ["prop", "garden-game-token-jar", "clear garden game token jar filled with colorful blank disks", "container", "garden", "token"],
  ["prop", "jungle-joystick-pedestal", "leafy jungle joystick pedestal with a large simple control knob", "furniture", "jungle", "joystick"],
  ["prop", "lantern-lagoon-prize-shelf", "friendly lagoon prize shelf holding abstract toy shapes", "furniture", "lantern", "prize"],
  ["prop", "meteor-mixup-cushion", "soft meteor mixup floor cushion shaped like a rounded star", "furniture", "meteor", "cushion"],
  ["npc", "aurora-otter-mascot", "smiling teal river-otter arcade mascot wearing a yellow crescent vest", "mascot", "aurora", "otter"],
  ["npc", "coral-crab-dj-mascot", "smiling coral crab arcade mascot with lavender headphones and friendly claws", "mascot", "coral", "crab"],
  ["npc", "cloud-penguin-pilot-mascot", "smiling cloud penguin arcade mascot with a tiny orange aviator cap", "mascot", "cloud", "penguin"],
  ["npc", "crystal-gecko-guide-mascot", "smiling crystal gecko arcade mascot with aqua gem spots", "mascot", "crystal", "gecko"],
  ["npc", "dino-drummer-mascot", "smiling small green dinosaur arcade mascot holding a harmless purple drum", "mascot", "dino", "drum"],
  ["npc", "garden-bee-helper-mascot", "smiling garden bee arcade mascot with mint wings and a flower badge", "mascot", "garden", "bee"],
  ["npc", "jungle-frog-host-mascot", "smiling jungle frog arcade mascot with a gold bow tie", "mascot", "jungle", "frog"],
  ["npc", "lantern-turtle-mascot", "smiling lantern turtle arcade mascot with a warm shell light", "mascot", "lantern", "turtle"],
  ["npc", "meteor-mole-mascot", "smiling meteor mole arcade mascot with a lavender safety helmet", "mascot", "meteor", "mole"],
  ["npc", "rainbow-raccoon-mascot", "smiling rainbow raccoon arcade mascot with a bright striped tail", "mascot", "rainbow", "raccoon"],
  ["npc", "starlight-fox-mascot", "smiling starlight fox arcade mascot with a blue star cape", "mascot", "starlight", "fox"],
  ["npc", "treasure-sloth-mascot", "smiling treasure sloth arcade mascot with a tiny turquoise pouch", "mascot", "treasure", "sloth"],
  ["ui-icon", "aurora-corner-spark", "small aurora corner spark UI decoration", "ui", "aurora", "corner"],
  ["ui-icon", "coral-bubble-border", "small coral bubble border UI decoration", "ui", "coral", "border"],
  ["ui-icon", "cloud-kite-corner", "small cloud kite corner UI decoration", "ui", "cloud", "corner"],
  ["ui-icon", "crystal-frame-gem", "small crystal frame gem UI decoration", "ui", "crystal", "frame"],
  ["ui-icon", "dino-dot-burst", "small dinosaur dot burst UI decoration", "ui", "dino", "burst"],
  ["ui-icon", "garden-vine-curl", "small garden vine curl UI decoration", "ui", "garden", "vine"],
  ["ui-icon", "jungle-leaf-badge", "small jungle leaf badge UI decoration", "ui", "jungle", "badge"],
  ["ui-icon", "lantern-light-corner", "small lantern light corner UI decoration", "ui", "lantern", "corner"],
  ["ui-icon", "meteor-trail-flourish", "small meteor trail flourish UI decoration", "ui", "meteor", "flourish"],
  ["ui-icon", "rainbow-arc-frame", "small rainbow arc frame UI decoration", "ui", "rainbow", "frame"],
  ["ui-icon", "starlight-twinkle-badge", "small starlight twinkle badge UI decoration", "ui", "starlight", "badge"],
  ["ui-icon", "treasure-ribbon-corner", "small treasure ribbon corner UI decoration", "ui", "treasure", "corner"],
  ["collectible", "aurora-ticket-reward", "bright aurora ticket reward with a crescent cutout and no words", "reward", "aurora", "ticket"],
  ["collectible", "coral-pearl-reward", "bright coral pearl reward with a tiny shell rim", "reward", "coral", "pearl"],
  ["collectible", "cloud-kite-reward", "bright cloud kite reward token with a small rainbow tail", "reward", "cloud", "kite"],
  ["collectible", "crystal-crown-reward", "bright crystal crown reward with rounded gem tips", "reward", "crystal", "crown"],
  ["collectible", "dino-drum-reward", "bright dinosaur drum reward token with a yellow star center", "reward", "dino", "drum"],
  ["collectible", "garden-bloom-reward", "bright garden bloom reward with layered petals", "reward", "garden", "bloom"],
  ["collectible", "jungle-fruit-reward", "bright jungle fruit reward with a leaf topper", "reward", "jungle", "fruit"],
  ["collectible", "lantern-lily-reward", "bright lantern lily reward with a warm center glow", "reward", "lantern", "lily"],
  ["collectible", "meteor-marble-reward", "bright meteor marble reward with a friendly star trail", "reward", "meteor", "marble"],
  ["collectible", "rainbow-ribbon-reward", "bright rainbow ribbon reward curled into a medal shape", "reward", "rainbow", "ribbon"],
  ["collectible", "starlight-skate-reward", "bright starlight skate reward with a small crescent wheel", "reward", "starlight", "skate"],
  ["collectible", "treasure-key-reward", "bright treasure key reward with a heart-shaped bow", "reward", "treasure", "key"],
  ["hazard", "aurora-ice-puff", "soft aurora ice puff gameplay obstacle", "hazard", "aurora", "avoid"],
  ["hazard", "coral-current-knot", "soft coral current knot gameplay obstacle", "hazard", "coral", "avoid"],
  ["hazard", "cloud-gust-swirl", "soft cloud gust swirl gameplay obstacle", "hazard", "cloud", "avoid"],
  ["hazard", "crystal-bumper-orb", "rounded crystal bumper orb gameplay obstacle", "hazard", "crystal", "avoid"],
  ["hazard", "dino-dust-tumble", "soft dinosaur dust tumble gameplay obstacle", "hazard", "dino", "avoid"],
  ["hazard", "garden-thorn-bubble", "rounded garden thorn bubble gameplay obstacle", "hazard", "garden", "avoid"],
  ["hazard", "jungle-vine-loop", "soft jungle vine loop gameplay obstacle", "hazard", "jungle", "avoid"],
  ["hazard", "lantern-mist-puff", "soft lantern mist puff gameplay obstacle", "hazard", "lantern", "avoid"],
  ["hazard", "meteor-mallow-bump", "soft marshmallow meteor bump gameplay obstacle", "hazard", "meteor", "avoid"],
  ["hazard", "rainbow-static-spark", "soft rainbow static spark gameplay obstacle", "hazard", "rainbow", "avoid"],
  ["hazard", "starlight-ribbon-tangle", "soft starlight ribbon tangle gameplay obstacle", "hazard", "starlight", "avoid"],
  ["hazard", "treasure-tumble-chest", "small rounded treasure tumble chest gameplay obstacle", "hazard", "treasure", "avoid"],
  ["projectile", "aurora-heart-pulse", "small aurora heart pulse gameplay object", "projectile", "aurora", "pulse"],
  ["projectile", "coral-bubble-pulse", "small coral bubble pulse gameplay object", "projectile", "coral", "pulse"],
  ["projectile", "garden-light-seed", "small garden light seed gameplay object", "projectile", "garden", "pulse"],
  ["effect", "jungle-joy-spark", "small jungle joy sparkle gameplay effect", "effect", "jungle", "spark"],
  ["effect", "rainbow-reward-pop", "small rainbow reward pop gameplay effect", "effect", "rainbow", "pop"],
  ["effect", "treasure-twinkle-pop", "small treasure twinkle pop gameplay effect", "effect", "treasure", "pop"],
  ["item", "aurora-dash-boot", "small aurora dash boot gameplay power-up", "gameplay-object", "aurora", "power-up"],
  ["item", "coral-current-compass", "small coral current compass gameplay tool", "gameplay-object", "coral", "tool"],
  ["item", "cloud-kite-shield", "small cloud kite shield gameplay power-up", "gameplay-object", "cloud", "shield"],
  ["item", "crystal-bounce-orb", "small crystal bounce orb gameplay power-up", "gameplay-object", "crystal", "power-up"],
  ["item", "dino-drum-booster", "small dinosaur drum booster gameplay power-up", "gameplay-object", "dino", "booster"],
  ["item", "garden-glow-wand", "small garden glow wand gameplay tool", "gameplay-object", "garden", "tool"],
  ["item", "jungle-leaf-glider", "small jungle leaf glider gameplay power-up", "gameplay-object", "jungle", "glider"],
  ["item", "lantern-lagoon-flipper", "small lantern lagoon flipper gameplay tool", "gameplay-object", "lantern", "tool"],
  ["item", "meteor-mallow-spring", "small marshmallow meteor spring gameplay power-up", "gameplay-object", "meteor", "spring"],
  ["item", "rainbow-repair-key", "small rainbow repair key gameplay tool", "gameplay-object", "rainbow", "tool"],
  ["item", "starlight-skate-boost", "small starlight skate boost gameplay power-up", "gameplay-object", "starlight", "booster"],
  ["item", "treasure-tunnel-map", "small treasure tunnel map gameplay tool with no writing", "gameplay-object", "treasure", "map"],
];

const sourceOutputIds = [
  "exec-cde52bfc-52cc-46a3-b96b-47e72f11ab8a", "exec-a30ee28f-5233-4678-b091-eab1a6c735d9", "exec-956a8f29-c69b-46d2-aad5-8cdc92fd974f", "exec-9e5b15fc-8874-406c-ba66-38a0c61e5ec3", "exec-92c93865-31c1-4ea9-8cf9-f4adb9610c15", "exec-3c65fe51-5ce5-45d8-b013-8f0be85ccb12", "exec-4b10af41-af32-44f3-a8e3-87fe1194cdaa", "exec-069e7f38-587a-4587-acba-a926bf4ac0e1", "exec-4097a890-20a9-4e22-b30c-616fe7d6b336", "exec-5024012b-4e4c-4925-bb8a-f0e94c3da3ec", "exec-b3855220-a799-404f-9ce8-7c1b4ba2222b", "exec-1088751d-b75e-4e39-833f-46203dfc41c3",
  ...Array(6).fill("exec-ba41c1d3-e147-445d-991c-438f063aeda6"), ...Array(6).fill("exec-fcc343f3-b9e0-48a6-83dc-31c9e3e7fbe1"), ...Array(6).fill("exec-ec9a3797-02e9-479f-b55d-410bab6e0138"), ...Array(6).fill("exec-49f66bf3-2916-4608-8b8b-f67d8cf5c93b"), ...Array(6).fill("exec-85d68830-e71d-4c65-8ef2-d633b7fcea59"), ...Array(6).fill("exec-e4ce2b43-b25e-4edf-9ecc-c5412d9e617e"), ...Array(6).fill("exec-643b624c-2280-4733-899b-7cb898d4c099"), ...Array(6).fill("exec-6a00661b-0bb0-4297-ad6a-1c1f7fb715e2"), ...Array(6).fill("exec-566e660f-92ee-4ba9-a769-756b065d5b74"), ...Array(6).fill("exec-713262fc-0658-4f2d-ad96-b26bafddbf71"), ...Array(6).fill("exec-271edfe2-2bb2-444f-995e-fce5bb441fc7"), ...Array(6).fill("exec-9f4bab3e-afbc-4355-95a5-33bcb7f545c4"), ...Array(6).fill("exec-256fa267-aa65-41d5-acdb-28c8f9d6371d"), ...Array(6).fill("exec-83d38a78-0109-4e3e-81a2-e3ea538c72cf"),
];

const categoryFor = (role) => ({ background: "backgrounds", prop: "props", npc: "mascots", "ui-icon": "ui", collectible: "collectibles", hazard: "hazards", projectile: "projectiles", effect: "effects", item: "items" })[role];
const sizeFor = (role) => role === "background" ? { width: 640, height: 480 } : role === "prop" ? { width: 96, height: 96 } : role === "npc" ? { width: 72, height: 72 } : role === "ui-icon" ? { width: 32, height: 32 } : role === "collectible" ? { width: 40, height: 40 } : role === "hazard" ? { width: 48, height: 48 } : role === "projectile" ? { width: 28, height: 28 } : { width: 56, height: 56 };
const promptFor = (role, description) => role === "background"
  ? `Use case: stylized-concept. Asset type: 640 by 480 Pixi overhead arcade background. Primary request: original ${description}. Style: child-safe polished 2D arcade illustration, intentionally low contrast behind foreground sprites, clear playfield boundaries. Constraints: no text, numbers, logos, signatures, brands, characters, weapons, injury, gore, watermark, or recognizable franchise elements.`
  : `Use case: stylized-concept. Asset type: Pixi overhead arcade sprite. Primary request: original ${description}. Style: crisp child-safe polished 2D arcade illustration, bold readable silhouette, no realism. Scene/backdrop: perfectly flat solid #ff00ff chroma-key background for deterministic alpha extraction; no shadows, gradients, floor, reflection, or texture. Constraints: centered subject with generous padding, no text, numbers, logos, signatures, brands, weapons, injury, gore, watermark, or recognizable franchise elements; do not use #ff00ff in the subject.`;

function identityLock(description) {
  return { subjectKind: "mascot", canonicalReferenceImagePath: null, bodyPlan: description, skinFurOrSurfaceTone: "as specified by the stable generated palette", hairHornsEarsOrHeadFeatures: "named subject features remain present", clothingOrCovering: "named garment remains present", accessories: "named accessory remains present", palette: ["stable generated palette"], silhouette: "same named mascot form", nonHumanFeatures: "friendly animal mascot", allowedVariations: ["none for a static asset"], forbiddenVariations: ["species changes", "missing garment", "missing named accessory", "different proportions"], tolerances: { maxSilhouetteWidthChangePercent: 0, maxSilhouetteHeightChangePercent: 0, maxAnchorOffsetPixels: 0 } };
}

/**
 * @param {{ generatedAt?: string; existingAcceptedAssetIds?: string[] }} options
 */
export function buildBatch005({ generatedAt = new Date().toISOString(), existingAcceptedAssetIds = [] } = {}) {
  const exclusions = new Set(existingAcceptedAssetIds);
  assertAssetIdsAreNew(specifications.map(([, assetId]) => assetId), exclusions);
  const assets = specifications.map(([role, assetId, description, ...themeTags], index) => {
    const category = categoryFor(role);
    const prompt = promptFor(role, description);
    const defaultSize = sizeFor(role);
    return {
      assetId, packId: "neon-nature-arcade-pack", role, assetClass: role, styleContract,
      sourceNeedIds: [`need-${assetId}`], description, defaultSize,
      defaultAnchor: role === "background" ? { x: 0, y: 0 } : { x: 0.5, y: 0.5 },
      license,
      source: { batchId, sourceNeedIds: [`need-${assetId}`], generationTool: "codex-image-gen", generationModel: "gpt-image-2", sourceOutputId: sourceOutputIds[index] },
      ...(role === "npc" ? { characterIdentityLock: identityLock(description) } : {}),
      generation: { tool: "codex-image-gen", model: "gpt-image-2", modelVersion: "gpt-image-2-2026-04-21", credentialSource: "codex-managed", appRuntimeApiKeyUsed: false, manualImageConstructionAllowed: false, promptsUsed: [prompt], generatedAt: null, generationRequestIds: [sourceOutputIds[index]], operatorAgent: role === "background" ? "terrain-scenery-production" : role === "npc" ? "character-production" : role === "ui-icon" ? "ui-hud-production" : "prop-production" },
      tags: [...new Set([role, "arcade", "overhead", "child-safe", "neon-nature", ...themeTags])], aliases: [assetId.replaceAll("-", " "), ...themeTags], safePrompt: prompt,
      output: { directory: `${assetRoot}/${category}`, files: [`${assetId}.png`] }, src: `${publicRoot}/${category}/${assetId}.png`,
      acceptanceCriteria: ["PNG exists and is nonzero", role === "background" ? "opaque 640 by 480 background" : "transparent background after approved normalization", "no text, logos, signatures, watermark, unsafe content, or IP reference", "complete Codex-managed generation provenance"], status: "planned",
    };
  });
  if (assets.length !== 96 || sourceOutputIds.length !== 96 || new Set(assets.map((asset) => asset.assetId)).size !== 96) throw new Error("batch-005 must contain exactly 96 distinct assets with source-output provenance");
  return { assets, manifest: { batchId, generatedAt, assets }, batch: { batchId, owner: "codex-asset-factory", parentBatchId: "batch-004", startedAt: generatedAt, completedAt: null, status: "planned", styleContract, targetCounts: { background: 12, prop: 18, npc: 12, "ui-icon": 12, collectible: 12, hazard: 12, projectile: 3, effect: 3, item: 12 }, expectedPackCount: 1, expectedCatalogAssetCount: 96, expectedPngCount: 96, explicitExclusions: ["existing catalog IDs", "readable text", "logos", "franchise references", "unsafe content", "photorealism"], licensingBoundary: license } };
}

export function assertAssetIdsAreNew(assetIds, existingAcceptedAssetIds) {
  const exclusions = new Set(existingAcceptedAssetIds);
  for (const assetId of assetIds) {
    if (exclusions.has(assetId)) throw new Error(`Asset ID collision: ${assetId}`);
  }
}

export async function listPriorAcceptedAssetIds() {
  const root = process.cwd();
  const batchIds = ["batch-001", "batch-002", "batch-003", "batch-004"];
  const manifests = await Promise.all(batchIds.map(async (priorBatchId) => JSON.parse(await readFile(resolve(root, `docs/Planning/asset-factory/batches/${priorBatchId}/accepted-catalog-manifest.json`), "utf8"))));
  return [...new Set(manifests.flatMap((manifest) => manifest.acceptedAssets.map((asset) => asset.assetId)))];
}

async function main() {
  const root = process.cwd();
  const catalogText = await readFile(resolve(root, "lib/game-engine/assets.ts"), "utf8");
  const priorIds = [...new Set([...catalogText.matchAll(/id:\s*"([^"]+)"/g)].map((match) => match[1]).concat(await listPriorAcceptedAssetIds()))];
  const { assets, manifest, batch } = buildBatch005({ existingAcceptedAssetIds: priorIds });
  const directory = resolve(root, "docs/Planning/asset-factory/batches/batch-005");
  await mkdir(directory, { recursive: true });
  const briefs = { batchId, briefs: [{ briefId: "brief-neon-nature-arcade", title: "Neon Nature Arcade", template: styleContract, ageBand: "8-10", summary: "A flexible child-safe arcade art warehouse themed around playful nature, sky, light, and prize games.", gameplay: { coreLoop: ["move", "collect", "avoid", "celebrate"] } }] };
  const needs = { batchId, needs: assets.flatMap((asset) => asset.sourceNeedIds.map((needId) => ({ needId, sourceBriefId: "brief-neon-nature-arcade", role: asset.role, description: asset.description, tags: asset.tags }))) };
  const plan = { batchId, existingAcceptedAssetIds: priorIds, packs: [{ packId: "neon-nature-arcade-pack", styleContract, themeTags: ["arcade", "neon-nature", "child-safe"], plannedAssetIds: assets.map((asset) => asset.assetId) }] };
  const gaps = { batchId, generatedAfterBatchId: batchId, coverageTargets: Object.entries(batch.targetCounts).map(([role, targetCount]) => ({ styleContract, role, themeTags: ["arcade", "neon-nature"], targetCount, currentCount: targetCount, gapCount: 0 })), recommendedNextBriefs: [{ styleContract, reason: "Use coverage gaps after batch-005 acceptance rather than duplicating its themes." }] };
  await Promise.all([writeFile(resolve(directory, "batch.json"), `${JSON.stringify(batch, null, 2)}\n`), writeFile(resolve(directory, "game-briefs.json"), `${JSON.stringify(briefs, null, 2)}\n`), writeFile(resolve(directory, "raw-asset-needs.json"), `${JSON.stringify(needs, null, 2)}\n`), writeFile(resolve(directory, "catalog-plan.json"), `${JSON.stringify(plan, null, 2)}\n`), writeFile(resolve(directory, "production-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`), writeFile(resolve(directory, "warehouse-gaps.json"), `${JSON.stringify(gaps, null, 2)}\n`)]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
