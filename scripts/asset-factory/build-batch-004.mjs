import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const batchId = "batch-004";
const styleContract = "pixi-overhead-arcade-v1";
const assetRoot = "public/game-engine-assets/arcade";
const publicRoot = "/game-engine-assets/arcade";
const license = {
  type: "pending-codex-image-gen-internal-prototype",
  notes:
    "Internal prototype/non-commercial use only. Public or commercial launch remains blocked pending rights review in docs/Planning/asset-factory/imagine-gen-license.md.",
};

const packs = [
  {
    id: "bakery-parade-arcade-pack",
    key: "bakery-parade",
    title: "Bakery Parade",
    ageBand: "5-7",
    profile: "arcade-catcher",
    player: ["mixing-bowl-catcher", "friendly polished copper mixing bowl with two teal oven-mitt handles and a tiny cream star badge"],
    collectibles: [["berry-tart", "bright berry tart"], ["fruit-slice", "sunny fruit slice"]],
    hazards: [["flour-puff", "soft swirling flour puff"], ["burnt-toast", "wobbly dark toast shape"]],
    projectile: ["sprinkle-sparkle", "tiny rainbow sprinkle sparkle"],
    effects: [["frosting-swirl-effect", "gentle frosting swirl"], ["sprinkle-burst-effect", "cheerful sprinkle burst"]],
    background: ["warm-bakery-lane", "warm bakery lane with tidy counters and no readable labels"],
    icons: [["cupcake-score-icon", "small cupcake score icon"], ["oven-timer-icon", "small oven timer icon with no numerals"]],
    marker: ["oven-glow-warning-marker", "soft oven-glow spawn warning ring"],
    aliases: ["bakery", "pastry", "treat", "kitchen"],
    loop: "Move a mixing bowl across bakery lanes to catch treats while avoiding flour puffs and burnt-toast shapes.",
  },
  {
    id: "snowy-summit-courier-arcade-pack",
    key: "snowy-summit-courier",
    title: "Snowy Summit Courier",
    ageBand: "8-10",
    profile: "arcade-thrust",
    player: ["sled-courier", "small rounded blue snow sled with a golden lantern nose, white runners, and a coral scarf flag"],
    collectibles: [["lantern-token", "warm glowing lantern token"], ["trail-star", "icy blue trail star"]],
    hazards: [["snow-clump", "rounded tumbling snow clump"], ["icy-gust", "curling pale-blue icy gust"]],
    projectile: ["warm-light-pulse", "small warm light pulse"],
    effects: [["snow-spark-effect", "soft snow sparkle"], ["warmth-ring-effect", "golden warmth ring"]],
    background: ["summit-trail", "gentle snowy mountain courier trail with low-contrast pine silhouettes"],
    icons: [["warmth-life-icon", "small warm lantern life icon"], ["trail-timer-icon", "small trail timer icon with no numerals"]],
    marker: ["snowflake-warning-marker", "soft snowflake spawn warning marker"],
    aliases: ["snow", "sled", "mountain", "courier"],
    loop: "Guide a tiny courier sled through a bounded snowy trail, collecting warm tokens and avoiding gentle snow obstacles.",
  },
  {
    id: "robot-workshop-cleanup-arcade-pack",
    key: "robot-workshop-cleanup",
    title: "Robot Workshop Cleanup",
    ageBand: "8-10",
    profile: "arcade-shooter",
    player: ["cleanup-pod", "round mint-green maintenance robot pod with a purple viewing window, two side brush arms, and a yellow repair dot"],
    collectibles: [["recycle-gear", "shiny friendly recycle gear"], ["energy-cell", "small glowing energy cell"]],
    hazards: [["goop-blob", "harmless purple goop blob"], ["static-cloud", "fuzzy blue static cloud"]],
    projectile: ["magnetic-pulse", "small cyan magnetic pulse"],
    effects: [["repair-spark-effect", "bright repair spark"], ["bubble-cleanup-effect", "gentle cleanup bubble burst"]],
    background: ["friendly-workshop", "friendly robot workshop floor with low-contrast work benches and no text"],
    icons: [["charge-score-icon", "small energy charge score icon"], ["shield-life-icon", "small repair shield life icon"]],
    marker: ["repair-ring-warning-marker", "glowing repair ring spawn warning marker"],
    aliases: ["robot", "workshop", "cleanup", "repair"],
    loop: "Pilot a cleanup pod in a fixed workshop field, gather useful parts, and send harmless magnetic pulses toward loose messes.",
  },
  {
    id: "moonlight-music-festival-arcade-pack",
    key: "moonlight-music-festival",
    title: "Moonlight Music Festival",
    ageBand: "8-10",
    profile: "arcade-catcher",
    player: ["star-drum-catcher", "round lavender star-drum catcher with crescent side grips, a teal rim, and a single gold star detail"],
    collectibles: [["light-orb", "soft glowing music light orb"], ["rhythm-star", "gentle rhythm star"]],
    hazards: [["sleepy-cloud", "soft sleepy cloud puff"], ["ribbon-tangle", "wobbly ribbon tangle"]],
    projectile: ["sound-wave", "small curved musical light wave"],
    effects: [["moon-spark-effect", "moonlit sparkle burst"], ["note-ripple-effect", "soft note ripple with no notation text"]],
    background: ["moonlit-festival", "moonlit festival playfield with quiet lanterns and no readable signs"],
    icons: [["note-score-icon", "small music note score icon"], ["moon-timer-icon", "small moon timer icon with no numerals"]],
    marker: ["stage-glow-warning-marker", "soft stage-light spawn warning marker"],
    aliases: ["moon", "music", "festival", "rhythm"],
    loop: "Catch floating lights in a moonlit fixed playfield while gently avoiding sleepy clouds and ribbon tangles.",
  },
  {
    id: "desert-oasis-delivery-arcade-pack",
    key: "desert-oasis-delivery",
    title: "Desert Oasis Delivery",
    ageBand: "8-10",
    profile: "arcade-thrust",
    player: ["sand-skimmer", "small turquoise sand skimmer with a rounded shell, gold wind fins, and a coral water-drop badge"],
    collectibles: [["water-drop", "bright blue water drop token"], ["date-fruit", "golden date fruit"]],
    hazards: [["tumble-shape", "soft rolling tumble shape"], ["dust-puff", "gentle orange dust puff"]],
    projectile: ["breeze-ring", "small pale breeze ring"],
    effects: [["oasis-spark-effect", "fresh oasis sparkle"], ["sand-swirl-effect", "gentle sand swirl"]],
    background: ["oasis-lane", "soft desert oasis lane with palms and low-contrast dunes"],
    icons: [["water-score-icon", "small water drop score icon"], ["map-timer-icon", "small map timer icon with no numerals"]],
    marker: ["palm-glow-warning-marker", "small palm glow spawn warning marker"],
    aliases: ["desert", "oasis", "delivery", "sand"],
    loop: "Steer a sand skimmer through desert lanes, deliver water tokens, and drift around dust puffs and tumble shapes.",
  },
  {
    id: "friendly-fossil-museum-arcade-pack",
    key: "friendly-fossil-museum",
    title: "Friendly Fossil Museum",
    ageBand: "8-10",
    profile: "arcade-shooter",
    player: ["fossil-cleaning-bot", "round ivory museum cleaning bot with a teal brush arm, amber eye window, and a small coral care heart badge"],
    collectibles: [["fossil-fragment", "original spiral fossil fragment"], ["gem-sample", "small glowing gem sample"]],
    hazards: [["dust-cloud", "soft tan dust cloud"], ["wobble-block", "wobbling display block"]],
    projectile: ["cleanup-puff", "small blue cleanup puff"],
    effects: [["brush-spark-effect", "gentle brush sparkle"], ["gallery-glow-effect", "warm gallery glow"]],
    background: ["museum-gallery", "friendly original museum gallery with blank display plinths and no labels"],
    icons: [["fossil-score-icon", "small fossil score icon"], ["care-life-icon", "small care heart life icon"]],
    marker: ["display-glow-warning-marker", "soft display glow spawn warning marker"],
    aliases: ["fossil", "museum", "cleaning", "gem"],
    loop: "Guide a museum helper bot across a fixed gallery, collect samples, and use harmless cleanup puffs to tidy gentle clutter.",
  },
  {
    id: "enchanted-library-light-chase-arcade-pack",
    key: "enchanted-library-light-chase",
    title: "Enchanted Library Light-Chase",
    ageBand: "5-7",
    profile: "arcade-catcher",
    player: ["reading-lamp-glider", "small polished brass reading lamp glider with a mint shade, purple book-shelf wings, and a gold star pull-chain"],
    collectibles: [["moon-bookmark", "glowing moon bookmark"], ["star-page", "floating star page with no writing"]],
    hazards: [["sleepy-dust-puff", "soft sleepy dust puff"], ["ink-blob", "wobbly cobalt ink blob"]],
    projectile: ["guiding-light", "small warm guiding light pulse"],
    effects: [["page-spark-effect", "page-turn sparkle"], ["lamp-glow-effect", "warm lamp glow"]],
    background: ["magical-library", "quiet magical library playfield with blank book spines and no readable text"],
    icons: [["light-score-icon", "small lamp score icon"], ["bookmark-life-icon", "small bookmark life icon"]],
    marker: ["page-glow-warning-marker", "soft page-glow spawn warning marker"],
    aliases: ["library", "lamp", "bookmark", "light"],
    loop: "Glide a friendly reading lamp through a fixed library field to gather light pages while avoiding sleepy dust and ink blobs.",
  },
  {
    id: "toybox-city-helper-arcade-pack",
    key: "toybox-city-helper",
    title: "Toybox City Helper",
    ageBand: "5-7",
    profile: "arcade-thrust",
    player: ["toy-delivery-rover", "small sky-blue toy delivery rover with four rounded orange wheels, a yellow roof light, and a purple star parcel decal"],
    collectibles: [["building-block", "bright stackable building block"], ["repair-part", "small friendly repair part"]],
    hazards: [["soft-cube", "bouncy soft cube"], ["paint-blob", "harmless colorful paint blob"]],
    projectile: ["bubble-signal", "small transparent-looking bubble signal"],
    effects: [["repair-ring-effect", "happy repair ring"], ["block-spark-effect", "colorful block sparkle"]],
    background: ["toy-city-lane", "colorful toy city lane with original block buildings and no logos or text"],
    icons: [["repair-score-icon", "small wrench-free repair score icon"], ["star-shield-icon", "small star shield life icon"]],
    marker: ["block-glow-warning-marker", "soft block glow spawn warning marker"],
    aliases: ["toy", "city", "rover", "helper"],
    loop: "Drive a toy delivery rover through bounded city lanes, pick up repair parts, and use bubble signals to guide friendly obstacles aside.",
  },
];

const outputFor = (category, assetId, frames = 1) => {
  const base = `${assetRoot}/${category}/${assetId}`;
  const publicBase = `${publicRoot}/${category}/${assetId}`;
  if (frames === 1) {
    return { directory: dirname(base), files: [`${assetId}.png`], src: `${publicBase}.png` };
  }
  return {
    directory: base,
    files: Array.from({ length: frames }, (_, index) => `${index + 1}.png`),
    src: `${publicBase}/1.png`,
  };
};

const playerOutputFor = (assetId, profile) => {
  const states = profile === "arcade-catcher" ? ["idle", "catch", "hit"] : profile === "arcade-thrust" ? ["idle", "thrust", "hit"] : ["idle", "action", "hit"];
  const root = `${assetRoot}/players/${assetId}`;
  const files = ["idle.png", `${states[1]}/1.png`, `${states[1]}/2.png`, "hit/1.png", "hit/2.png"];
  return { directory: root, files, src: `${publicRoot}/players/${assetId}/idle.png`, states };
};

const sharedGeneration = (prompt, owningAgent) => ({
  tool: "codex-image-gen",
  model: "gpt-image-2",
  modelVersion: "gpt-image-2-2026-04-21",
  credentialSource: "codex-managed",
  appRuntimeApiKeyUsed: false,
  manualImageConstructionAllowed: false,
  promptsUsed: [prompt],
  generatedAt: null,
  generationRequestIds: [],
  operatorAgent: owningAgent,
});

const foregroundPrompt = (subject, pack) =>
  `Use case: stylized-concept. Asset type: Pixi overhead arcade game sprite. Primary request: original ${subject} for the ${pack} pack. Style: crisp child-safe 2D overhead arcade illustration, bold readable silhouette, no realism. Scene/backdrop: perfectly flat solid #ff00ff chroma-key background for deterministic alpha extraction; no shadows, gradients, floor, reflection, or texture. Constraints: centered subject with generous padding, no text, numbers, logos, signatures, brands, weapons, injury, gore, or recognizable franchise elements; do not use #ff00ff in the subject.`;

const backgroundPrompt = (subject, pack) =>
  `Use case: stylized-concept. Asset type: 640 by 480 Pixi overhead arcade background. Primary request: original ${subject} for the ${pack} pack. Style: child-safe 2D overhead arcade scene, low contrast behind foreground sprites, readable lanes or playfield boundaries. Constraints: no text, numbers, logos, signatures, brands, characters, weapons, injury, gore, or recognizable franchise elements.`;

function makeIdentityLock(subject) {
  return {
    subjectKind: "object-character",
    canonicalReferenceImagePath: null,
    bodyPlan: subject,
    skinFurOrSurfaceTone: "as specified by the stable material and palette",
    hairHornsEarsOrHeadFeatures: "not applicable unless expressly part of the object silhouette",
    clothingOrCovering: "not applicable",
    accessories: "the named badge, flag, light, handles, or armature remains present in every frame",
    palette: ["stable pack palette", "high-contrast accent", "neutral outline"],
    silhouette: "same named object form and proportion in every state",
    nonHumanFeatures: "object-character construction only",
    allowedVariations: ["small pose or tilt change required by the declared arcade state"],
    forbiddenVariations: ["material changes", "palette changes", "missing named accessory", "new limbs", "different body plan", "different proportions"],
    tolerances: { maxSilhouetteWidthChangePercent: 10, maxSilhouetteHeightChangePercent: 10, maxAnchorOffsetPixels: 2 },
  };
}

function createAsset({ pack, role, suffix, description, owningAgent, assetClass = role, frames = 1, tags = [] }) {
  const assetId = `${pack.key}-${suffix}-01`;
  const output = outputFor(
    role === "collectible" ? "collectibles" : role === "hazard" ? "hazards" : role === "projectile" ? "projectiles" : role === "ui-icon" ? "ui" : "effects",
    assetId,
    frames,
  );
  const prompt = foregroundPrompt(description, pack.title);
  return {
    assetId, packId: pack.id, role, assetClass, styleContract, sourceNeedIds: [`need-${pack.key}-${assetClass}-${suffix}`], generation: sharedGeneration(prompt, owningAgent), description,
    defaultSize: role === "projectile" ? { width: 24, height: 24 } : role === "ui-icon" ? { width: 28, height: 28 } : role === "effect" ? { width: assetClass === "warning-marker" ? 52 : 56, height: assetClass === "warning-marker" ? 52 : 56 } : role === "hazard" ? { width: 44, height: 44 } : { width: 34, height: 34 },
    defaultAnchor: { x: 0.5, y: 0.5 }, animationContract: frames > 1 ? { kind: assetClass, states: [assetClass], directions: ["none"], framesPerAnimation: { [assetClass]: frames } } : null,
    tags: [...new Set([role, assetClass, ...pack.aliases, ...tags, suffix.replaceAll("-", " "), "arcade", "overhead", "child-safe"])], aliases: [...new Set([suffix.replaceAll("-", " "), ...pack.aliases, role, assetClass])], safePrompt: prompt,
    output: { directory: output.directory, files: output.files }, src: output.src,
    acceptanceCriteria: ["PNG output exists and is nonzero", "transparent background after approved normalization", "matches pixi-overhead-arcade-v1", "no text, logos, signatures, watermark, IP reference, unsafe content, or app runtime credentials", "complete Codex-managed generation provenance"], status: "planned",
  };
}

function createPlayer(pack) {
  const [suffix, description] = pack.player;
  const assetId = `${pack.key}-${suffix}-01`;
  const output = playerOutputFor(assetId, pack.profile);
  const prompt = foregroundPrompt(description, pack.title);
  return {
    assetId, packId: pack.id, role: "arcade-player-object", assetClass: "player", styleContract, sourceNeedIds: [`need-${pack.key}-player`], generation: sharedGeneration(prompt, "character-production"), characterIdentityLock: makeIdentityLock(description), description,
    defaultSize: { width: 72, height: 52 }, defaultAnchor: { x: 0.5, y: 0.5 },
    animationContract: { kind: "arcade-profile", profile: pack.profile, states: output.states, directions: ["none"], framesPerAnimation: { idle: 1, [output.states[1]]: 2, hit: 2 } },
    tags: ["player", "arcade", "overhead", "child-safe", ...pack.aliases, suffix.replaceAll("-", " ")], aliases: [suffix.replaceAll("-", " "), "player", "main object", ...pack.aliases], safePrompt: prompt,
    output: { directory: output.directory, files: output.files }, src: output.src,
    acceptanceCriteria: ["all five player frames exist", "same identity lock holds across idle, action, and hit states", "transparent background after approved normalization", "center anchor and 72 by 52 runtime size are plausible", "no text, logos, signatures, watermark, IP reference, unsafe content, or app runtime credentials", "complete Codex-managed generation provenance"], status: "planned",
  };
}

function createBackground(pack) {
  const [suffix, description] = pack.background;
  const assetId = `${pack.key}-${suffix}-01`;
  const prompt = backgroundPrompt(description, pack.title);
  return { assetId, packId: pack.id, role: "background", assetClass: "background", styleContract, sourceNeedIds: [`need-${pack.key}-background-${suffix}`], generation: sharedGeneration(prompt, "background-scenery-production"), description, defaultSize: { width: 640, height: 480 }, defaultAnchor: { x: 0, y: 0 }, animationContract: null, tags: ["background", "arcade", "overhead", ...pack.aliases], aliases: [description, "arcade background", ...pack.aliases], safePrompt: prompt, output: { directory: `${assetRoot}/backgrounds`, files: [`${assetId}.png`] }, src: `${publicRoot}/backgrounds/${assetId}.png`, acceptanceCriteria: ["640 by 480 opaque PNG exists and is nonzero", "low contrast preserves foreground readability", "no text, logos, signatures, watermark, IP reference, or unsafe content", "complete Codex-managed generation provenance"], status: "planned" };
}

function needsForAsset(asset) {
  return asset.sourceNeedIds.map((needId) => ({ needId, sourceBriefId: `brief-${asset.packId.replace("-arcade-pack", "")}`, label: asset.description, role: asset.role, assetClass: asset.assetClass, styleContract, description: asset.description, gameplayPurpose: asset.assetClass === "player" ? "player-controlled arcade object" : asset.assetClass === "warning-marker" ? "spawn telegraph" : asset.role, requiredForGameplay: !["effect", "ui-icon", "background"].includes(asset.role) || asset.assetClass === "warning-marker", quantity: 1, tags: asset.tags }));
}

export function buildBatch004({ generatedAt = new Date().toISOString(), existingAcceptedAssetIds = [] } = {}) {
  const assets = packs.flatMap((pack) => {
    const created = [createPlayer(pack)];
    for (const [suffix, description] of pack.collectibles) created.push(createAsset({ pack, role: "collectible", suffix, description, owningAgent: "prop-production", tags: ["positive-target", "collect"] }));
    for (const [suffix, description] of pack.hazards) created.push(createAsset({ pack, role: "hazard", suffix, description, owningAgent: "prop-production", tags: ["avoid", "obstacle"] }));
    created.push(createAsset({ pack, role: "projectile", suffix: pack.projectile[0], description: pack.projectile[1], owningAgent: "prop-production", tags: ["harmless", "soft-shooter"] }));
    for (const [suffix, description] of pack.effects) created.push(createAsset({ pack, role: "effect", suffix, description, owningAgent: "ui-hud-production", assetClass: "effect", frames: 4, tags: ["presentation"] }));
    created.push(createBackground(pack));
    for (const [suffix, description] of pack.icons) created.push(createAsset({ pack, role: "ui-icon", suffix, description, owningAgent: "ui-hud-production", assetClass: "hud-icon", tags: ["hud", "presentation"] }));
    created.push(createAsset({ pack, role: "effect", suffix: pack.marker[0], description: pack.marker[1], owningAgent: "ui-hud-production", assetClass: "warning-marker", frames: 2, tags: ["warning", "spawn", "telegraph"] }));
    return created;
  });
  const needs = assets.flatMap(needsForAsset);
  const briefs = packs.map((pack) => ({ briefId: `brief-${pack.key}`, title: pack.title, template: styleContract, ageBand: pack.ageBand, summary: pack.loop, gameplay: { playerGoal: "Earn a friendly score by collecting positive targets safely.", coreLoop: ["bounded movement", "collect", "avoid", "score", "lives", "timer", "retry", "warning", "effects"], winCondition: "Reach the score goal before the timer ends.", failCondition: "Lose all lives after touching avoid objects." }, world: { setting: pack.aliases[0], tone: "original, gentle, colorful, child-safe", scenes: ["one bounded arcade playfield"] }, assetHints: assets.filter((asset) => asset.packId === pack.id).map((asset) => asset.assetId) }));
  const roleCounts = { "arcade-player-object": 8, collectible: 16, hazard: 16, projectile: 8, effect: 16, background: 8, "ui-icon": 16, "warning-marker": 8 };
  const batch = { batchId, owner: "codex-asset-factory", parentBatchId: "batch-003", startedAt: generatedAt, completedAt: null, status: "planned", styleContract, targetCounts: roleCounts, expectedPackCount: 8, expectedCatalogAssetCount: 96, expectedPngCount: 184, explicitExclusions: ["adventure walk cycles", "terrain tilesets", "dialogue", "map scenery", "photorealism", "3D", "realistic combat", "public sharing", "purchases", "logos", "readable text"], licensingBoundary: license, coverageInputs: { existingAcceptedAssetIds, priorBatchIds: ["batch-001", "batch-002", "batch-003"] }, notes: ["Packs are cohesion metadata, not search silos.", "Foreground outputs require simple-background alpha extraction; backgrounds remain opaque."] };
  return { batch, gameBriefs: { batchId, briefs }, rawAssetNeeds: { batchId, needs }, catalogPlan: { batchId, existingAcceptedAssetIds, packs: packs.map((pack) => ({ packId: pack.id, styleContract, themeTags: pack.aliases, plannedAssetIds: assets.filter((asset) => asset.packId === pack.id).map((asset) => asset.assetId) })), dedupeDecisions: [{ decisionId: "dedupe-batch-004-roles", sourceNeedIds: needs.map((need) => need.needId), plannedAssetIds: assets.map((asset) => asset.assetId), reason: "Each pack keeps distinct gameplay-role silhouettes and themes; only like-for-like role needs within a pack are consolidated into one stable catalog asset." }], reuseCandidates: [{ sourceNeedIds: [], existingAssetIds: existingAcceptedAssetIds, decision: "reuse-not-selected", reason: "Existing accepted assets cover star, bubble reef, sky harvest, garden picnic, rooftop recycling, and crystal cave concepts but do not satisfy these eight new theme/role combinations without semantic duplication." }], newAssetRationale: assets.map((asset) => ({ assetId: asset.assetId, reason: `Adds a distinct ${asset.assetClass} for the ${asset.packId} theme that is absent from the accepted inventory.` })) }, productionManifest: { batchId, generatedAt, assets }, qaReport: { batchId, reviewedAt: null, notes: ["Production and QA have not run."], results: [] }, retryQueue: { batchId, updatedAt: generatedAt, items: [] }, acceptedCatalogManifest: { batchId, acceptedAssets: [] }, warehouseGaps: { batchId, generatedAt, targetCounts: roleCounts, acceptedCounts: {}, currentGaps: Object.fromEntries(Object.entries(roleCounts).map(([role, target]) => [role, target])), recommendedNextBatch: "Complete runtime integration and then audit real selection coverage before choosing another theme." } };
}

export async function writeBatch004({ rootDir = process.cwd(), generatedAt, existingAcceptedAssetIds } = {}) {
  const outputDir = join(rootDir, "docs", "Planning", "asset-factory", "batches", batchId);
  const batch = buildBatch004({ generatedAt, existingAcceptedAssetIds });
  const files = { "batch.json": batch.batch, "game-briefs.json": batch.gameBriefs, "raw-asset-needs.json": batch.rawAssetNeeds, "catalog-plan.json": batch.catalogPlan, "production-manifest.json": batch.productionManifest, "qa-report.json": batch.qaReport, "retry-queue.json": batch.retryQueue, "accepted-catalog-manifest.json": batch.acceptedCatalogManifest, "warehouse-gaps.json": batch.warehouseGaps };
  await mkdir(outputDir, { recursive: true });
  await Promise.all(Object.entries(files).map(([name, contents]) => writeFile(join(outputDir, name), `${JSON.stringify(contents, null, 2)}\n`)));
  return batch;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const manifestPaths = ["batch-001", "batch-002", "batch-003"].map((id) => join(rootDir, "docs", "Planning", "asset-factory", "batches", id, "accepted-catalog-manifest.json"));
  const existingAcceptedAssetIds = (await Promise.all(manifestPaths.map(async (path) => JSON.parse(await readFile(path, "utf8"))))).flatMap((manifest) => manifest.acceptedAssets.map((asset) => asset.assetId));
  await writeBatch004({ rootDir, existingAcceptedAssetIds });
}
