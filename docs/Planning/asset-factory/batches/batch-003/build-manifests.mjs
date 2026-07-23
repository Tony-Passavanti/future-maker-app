import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const batchDirectory = dirname(fileURLToPath(import.meta.url));
const batchId = "batch-003";
const styleContract = "pixi-overhead-arcade-v1";
const startedAt = "2026-07-13T11:47:56.000Z";
const centerAnchor = { x: 0.5, y: 0.5 };
const backgroundAnchor = { x: 0, y: 0 };
const license = {
  type: "internal-prototype-codex-image-gen-terms",
  notes:
    "Internal prototype/non-commercial use only. Rights/licensing review is required before public or commercial launch.",
};

const briefs = [
  {
    briefId: "brief-001",
    title: "Sun Sail Harvest",
    template: styleContract,
    ageBand: "8-10",
    summary:
      "Guide a bright sail catcher between sky lanes to collect gentle weather treasures while avoiding storm shapes.",
    gameplay: {
      playerGoal: "Catch sun drops and cloud pearls before the timer ends.",
      coreLoop: ["move between lanes", "catch collectibles", "avoid hazards", "build score"],
      winCondition: "Reach the target score before the timer expires.",
      failCondition: "Lose all lives by touching storm hazards.",
    },
    world: {
      setting: "sunlit sky lanes",
      tone: "bright, breezy, gentle",
      scenes: ["layered cloud course"],
    },
    assetHints: [
      "sun sail catcher",
      "sun drop",
      "cloud pearl",
      "storm puff",
      "lightning seed",
      "sunburst catch effect",
      "sky lanes background",
      "sun score icon",
      "hourglass timer icon",
      "storm warning marker",
    ],
  },
  {
    briefId: "brief-002",
    title: "Petal Cart Picnic",
    template: styleContract,
    ageBand: "5-7",
    summary:
      "Roll a flower cart across garden lanes to gather picnic treats and steer away from spiky or muddy obstacles.",
    gameplay: {
      playerGoal: "Catch berry blooms and golden acorns.",
      coreLoop: ["move horizontally", "catch garden treats", "avoid obstacles", "protect lives"],
      winCondition: "Fill the score meter before time runs out.",
      failCondition: "Lose all lives by catching hazards.",
    },
    world: {
      setting: "cheerful garden lanes",
      tone: "cozy, playful, safe",
      scenes: ["flower-bed catch field"],
    },
    assetHints: [
      "petal catcher cart",
      "berry bloom",
      "golden acorn",
      "thorn pod",
      "muddy splash",
      "leaf swirl catch effect",
      "garden lanes background",
      "leaf life icon",
      "thorn spawn marker",
    ],
  },
  {
    briefId: "brief-003",
    title: "Rooftop Sort Sprint",
    template: styleContract,
    ageBand: "8-10",
    summary:
      "Drive a compact sorting rover beneath falling reusable objects while avoiding messy rooftop debris.",
    gameplay: {
      playerGoal: "Catch clean cans and folded paper stars.",
      coreLoop: ["move in bounded space", "sort collectibles", "avoid debris", "build combo score"],
      winCondition: "Sort the target number of collectibles before the timer ends.",
      failCondition: "Lose all lives by colliding with debris.",
    },
    world: {
      setting: "colorful rooftop sorting course",
      tone: "upbeat, tidy, constructive",
      scenes: ["rooftop lane field"],
    },
    assetHints: [
      "recycler rover",
      "clean can",
      "paper star",
      "sticky goop",
      "broken crate",
      "recycle spark effect",
      "rooftop sort background",
      "recycle score icon",
      "shield badge icon",
      "drop zone warning marker",
    ],
  },
  {
    briefId: "brief-004",
    title: "Crystal Cup Glowfall",
    template: styleContract,
    ageBand: "11-13",
    summary:
      "Slide a crystal cup through a quiet cave arena to gather glow treasures and dodge angular falling stones.",
    gameplay: {
      playerGoal: "Catch glow gems and moon tokens.",
      coreLoop: ["move freely", "catch glowing objects", "avoid stone hazards", "maintain lives"],
      winCondition: "Reach the glow score before the timer expires.",
      failCondition: "Lose all lives by contacting hazards.",
    },
    world: {
      setting: "soft crystal cave arena",
      tone: "calm, luminous, adventurous",
      scenes: ["low-contrast crystal chamber"],
    },
    assetHints: [
      "crystal cup catcher",
      "glow gem",
      "moon token",
      "wobble boulder",
      "crystal shard hazard",
      "prism pop effect",
      "crystal cave background",
      "crystal timer icon",
    ],
  },
];

const assetDefinitions = [
  ["sun-sail-catcher-01", "brief-001", "sky-harvest-arcade-pack", "arcade-player-object", "sun sail catcher", "Small crescent-shaped sky catcher with a golden sail, turquoise hull, white cloud trim, and round amber center badge.", [72, 48], ["sky", "sail", "catcher", "player", "lane"]],
  ["sun-drop-01", "brief-001", "sky-harvest-arcade-pack", "collectible", "sun drop", "Round golden sun drop with eight soft rays and a white center sparkle.", [34, 34], ["sun", "collectible", "score", "sky", "round"]],
  ["cloud-pearl-01", "brief-001", "sky-harvest-arcade-pack", "collectible", "cloud pearl", "Pearly white orb wrapped by two pale-blue cloud curls.", [34, 34], ["cloud", "pearl", "collectible", "score", "sky"]],
  ["storm-puff-01", "brief-001", "sky-harvest-arcade-pack", "hazard", "storm puff", "Dark violet rounded storm cloud with a bold zigzag underside and thick pale outline.", [42, 42], ["storm", "cloud", "hazard", "avoid", "sky"]],
  ["lightning-seed-01", "brief-001", "sky-harvest-arcade-pack", "hazard", "lightning seed", "Angular navy seed pod with a bright yellow lightning-shaped crack and spiked outline.", [40, 44], ["lightning", "seed", "hazard", "avoid", "angular"]],
  ["sunburst-catch-effect-01", "brief-001", "sky-harvest-arcade-pack", "effect", "sunburst catch effect", "Four-frame expanding golden sunburst and white sparkle reward effect.", [48, 48], ["sunburst", "effect", "catch", "reward", "sky"]],
  ["sky-lanes-bg-01", "brief-001", "sky-harvest-arcade-pack", "background", "sky lanes background", "Low-contrast blue sky course with broad cloud lanes and generous clear play space.", [640, 480], ["sky", "cloud", "background", "lanes", "arcade"]],
  ["score-sun-icon-01", "brief-001", "sky-harvest-arcade-pack", "ui-icon", "sun score icon", "Simple golden sun HUD icon with a white sparkle center.", [24, 24], ["sun", "score", "hud", "icon", "sky"]],
  ["timer-hourglass-icon-01", "brief-001", "sky-harvest-arcade-pack", "ui-icon", "hourglass timer icon", "Rounded teal-and-gold hourglass HUD icon without numbers.", [24, 24], ["timer", "hourglass", "hud", "icon", "arcade"]],
  ["storm-warning-marker-01", "brief-001", "sky-harvest-arcade-pack", "effect", "storm warning marker", "Dashed violet warning ring with a bold lightning silhouette in the center.", [48, 48], ["warning-marker", "spawn", "storm", "telegraph", "effect"]],
  ["petal-catcher-cart-01", "brief-002", "garden-picnic-arcade-pack", "arcade-player-object", "petal catcher cart", "Wide pink flower-petal cart with mint wheels, yellow rim, and a leaf-shaped handle.", [72, 48], ["garden", "cart", "catcher", "player", "lane"]],
  ["berry-bloom-01", "brief-002", "garden-picnic-arcade-pack", "collectible", "berry bloom", "Round purple berry cluster surrounded by five pale-pink petals.", [34, 34], ["berry", "flower", "collectible", "score", "garden"]],
  ["golden-acorn-01", "brief-002", "garden-picnic-arcade-pack", "collectible", "golden acorn", "Plump gold acorn with a warm-brown cap and one small leaf.", [32, 36], ["acorn", "gold", "collectible", "score", "garden"]],
  ["thorn-pod-01", "brief-002", "garden-picnic-arcade-pack", "hazard", "thorn pod", "Purple oval seed pod with large blunt orange thorns and a heavy outline.", [42, 42], ["thorn", "pod", "hazard", "avoid", "garden"]],
  ["muddy-splash-01", "brief-002", "garden-picnic-arcade-pack", "hazard", "muddy splash", "Irregular brown mud splash with three rounded droplets and a pale warning rim.", [44, 36], ["mud", "splash", "hazard", "avoid", "garden"]],
  ["leaf-swirl-catch-effect-01", "brief-002", "garden-picnic-arcade-pack", "effect", "leaf swirl catch effect", "Four-frame expanding swirl of mint leaves and golden specks.", [48, 48], ["leaf", "swirl", "effect", "catch", "garden"]],
  ["garden-lanes-bg-01", "brief-002", "garden-picnic-arcade-pack", "background", "garden lanes background", "Low-contrast garden field with broad soft lanes, flower borders, and clear center space.", [640, 480], ["garden", "flowers", "background", "lanes", "arcade"]],
  ["life-leaf-icon-01", "brief-002", "garden-picnic-arcade-pack", "ui-icon", "leaf life icon", "Simple mint leaf inside a soft pink life badge.", [24, 24], ["life", "leaf", "hud", "icon", "garden"]],
  ["thorn-spawn-marker-01", "brief-002", "garden-picnic-arcade-pack", "effect", "thorn spawn marker", "Dashed orange warning ring around a bold purple thorn silhouette.", [48, 48], ["warning-marker", "spawn", "thorn", "telegraph", "effect"]],
  ["recycler-rover-01", "brief-003", "rooftop-sort-arcade-pack", "arcade-player-object", "recycler rover", "Compact rounded teal sorting rover with four navy wheels, yellow intake rim, and three white side chevrons.", [72, 48], ["rover", "sorting", "catcher", "player", "rooftop"]],
  ["clean-can-01", "brief-003", "rooftop-sort-arcade-pack", "collectible", "clean can", "Original unbranded silver can with a teal band and bright sparkle, no label.", [30, 38], ["can", "clean", "collectible", "sorting", "score"]],
  ["paper-star-01", "brief-003", "rooftop-sort-arcade-pack", "collectible", "paper star", "Folded pale-blue paper star with a yellow center dot and thick outline.", [36, 36], ["paper", "star", "collectible", "sorting", "score"]],
  ["sticky-goop-01", "brief-003", "rooftop-sort-arcade-pack", "hazard", "sticky goop", "Irregular magenta sticky blob with three square bubbles and dark outline.", [42, 36], ["goop", "sticky", "hazard", "avoid", "rooftop"]],
  ["broken-crate-01", "brief-003", "rooftop-sort-arcade-pack", "hazard", "broken crate", "Small orange wooden crate with a broken diagonal slat and blunt splinter shapes.", [44, 42], ["crate", "broken", "hazard", "avoid", "rooftop"]],
  ["recycle-spark-effect-01", "brief-003", "rooftop-sort-arcade-pack", "effect", "recycle spark effect", "Four-frame teal circular-arrow sparkle made only of abstract curved shapes, no symbol text.", [48, 48], ["sorting", "spark", "effect", "catch", "rooftop"]],
  ["rooftop-sort-bg-01", "brief-003", "rooftop-sort-arcade-pack", "background", "rooftop sort background", "Low-contrast colorful rooftop with broad sorting lanes and distant soft city blocks without signs.", [640, 480], ["rooftop", "city", "background", "lanes", "sorting"]],
  ["recycle-score-icon-01", "brief-003", "rooftop-sort-arcade-pack", "ui-icon", "recycle score icon", "Three abstract teal curved arrows forming a simple loop HUD icon, no text.", [24, 24], ["sorting", "score", "hud", "icon", "rooftop"]],
  ["shield-badge-icon-01", "brief-003", "rooftop-sort-arcade-pack", "ui-icon", "shield badge icon", "Rounded navy shield with a yellow center sparkle, no letters.", [24, 24], ["shield", "life", "hud", "icon", "arcade"]],
  ["drop-zone-warning-marker-01", "brief-003", "rooftop-sort-arcade-pack", "effect", "drop zone warning marker", "Dashed yellow target ring with three inward navy chevrons, no letters.", [48, 48], ["warning-marker", "spawn", "drop-zone", "telegraph", "effect"]],
  ["crystal-cup-catcher-01", "brief-004", "crystal-glowfall-arcade-pack", "arcade-player-object", "crystal cup catcher", "Wide translucent-looking lavender crystal cup with opaque facets, cyan rim, golden base, and central moon-shaped inlay.", [68, 52], ["crystal", "cup", "catcher", "player", "cave"]],
  ["glow-gem-01", "brief-004", "crystal-glowfall-arcade-pack", "collectible", "glow gem", "Rounded cyan gem with six broad facets and a white star highlight.", [34, 34], ["gem", "glow", "collectible", "score", "crystal"]],
  ["moon-token-01", "brief-004", "crystal-glowfall-arcade-pack", "collectible", "moon token", "Round lavender token with an embossed golden crescent shape and thick rim, no text.", [34, 34], ["moon", "token", "collectible", "score", "crystal"]],
  ["wobble-boulder-01", "brief-004", "crystal-glowfall-arcade-pack", "hazard", "wobble boulder", "Lumpy dark-blue boulder with orange vibration marks and a pale outline.", [44, 42], ["boulder", "stone", "hazard", "avoid", "cave"]],
  ["crystal-shard-hazard-01", "brief-004", "crystal-glowfall-arcade-pack", "hazard", "crystal shard hazard", "Angular magenta crystal cluster with three sharp upward facets and black-violet outline.", [40, 46], ["crystal", "shard", "hazard", "avoid", "angular"]],
  ["prism-pop-effect-01", "brief-004", "crystal-glowfall-arcade-pack", "effect", "prism pop effect", "Four-frame expanding cyan-and-lavender prism sparkle with golden dots.", [48, 48], ["prism", "sparkle", "effect", "catch", "crystal"]],
  ["crystal-cave-bg-01", "brief-004", "crystal-glowfall-arcade-pack", "background", "crystal cave background", "Low-contrast blue-violet crystal chamber with broad empty play space and soft edge formations.", [640, 480], ["crystal", "cave", "background", "arena", "arcade"]],
  ["timer-crystal-icon-01", "brief-004", "crystal-glowfall-arcade-pack", "ui-icon", "crystal timer icon", "Small cyan crystal clock silhouette with two simple gold hands and no numbers.", [24, 24], ["timer", "crystal", "hud", "icon", "cave"]],
].map(([assetId, sourceBriefId, packId, role, label, description, [width, height], tags], index) => ({
  assetId,
  sourceBriefId,
  packId,
  role,
  label,
  description,
  defaultSize: { width, height },
  tags: [...tags, "arcade", role],
  aliases: [label, ...label.split(" ").slice(-2)],
  needId: `need-${String(index + 1).padStart(3, "0")}`,
}));

const playerIdentityLocks = {
  "sun-sail-catcher-01": {
    subjectKind: "vehicle",
    bodyPlan: "wide crescent-shaped sky catcher with stable horizontal proportions",
    skinFurOrSurfaceTone: "turquoise painted hull with a golden fabric sail",
    hairHornsEarsOrHeadFeatures: "not applicable",
    clothingOrCovering: "white cloud trim around the hull rim",
    accessories: "golden sail, round amber center badge, and two small white tail streamers always present",
    palette: ["turquoise", "gold", "amber", "white"],
    silhouette: "low crescent hull beneath one centered triangular sail",
    nonHumanFeatures: "vehicle hull, sail, badge, and paired streamers",
  },
  "petal-catcher-cart-01": {
    subjectKind: "vehicle",
    bodyPlan: "wide shallow flower-petal cart with stable low proportions",
    skinFurOrSurfaceTone: "pink painted petal body with mint wheels",
    hairHornsEarsOrHeadFeatures: "not applicable",
    clothingOrCovering: "yellow catch rim around the open cart",
    accessories: "four mint wheels and one leaf-shaped rear handle always present",
    palette: ["pink", "mint", "yellow", "dark plum"],
    silhouette: "five-petal shallow cart on four round wheels",
    nonHumanFeatures: "vehicle cart body, wheels, rim, and leaf handle",
  },
  "recycler-rover-01": {
    subjectKind: "vehicle",
    bodyPlan: "compact rounded sorting rover with stable horizontal proportions",
    skinFurOrSurfaceTone: "teal painted chassis with navy wheels",
    hairHornsEarsOrHeadFeatures: "not applicable",
    clothingOrCovering: "yellow intake rim at the top front",
    accessories: "four navy wheels and three white side chevrons always present",
    palette: ["teal", "navy", "yellow", "white"],
    silhouette: "rounded low rover with four wheels and wide top intake",
    nonHumanFeatures: "vehicle chassis, four wheels, intake, and side chevrons",
  },
  "crystal-cup-catcher-01": {
    subjectKind: "object-character",
    bodyPlan: "wide shallow faceted crystal cup with stable symmetrical proportions",
    skinFurOrSurfaceTone: "opaque lavender crystal facets with cyan rim",
    hairHornsEarsOrHeadFeatures: "not applicable",
    clothingOrCovering: "not applicable",
    accessories: "golden base and central moon-shaped inlay always present",
    palette: ["lavender", "cyan", "gold", "deep violet"],
    silhouette: "symmetrical wide cup with six broad facets and a short base",
    nonHumanFeatures: "faceted cup body, cyan rim, golden base, and moon inlay",
  },
};

const promptFor = (asset) => {
  const common =
    "Original kid-safe 2D game art for pixi-overhead-arcade-v1, crisp readable silhouette, bright polished illustration, no text, no logo, no signature, no watermark, no franchise reference.";
  if (asset.role === "background") {
    return `${asset.description} ${common} Fixed overhead arcade playfield, 4:3 composition, lower contrast than gameplay objects, no embedded foreground objects.`;
  }
  if (asset.role === "arcade-player-object") {
    return `${asset.description} ${common} Canonical centered idle frame, directly overhead arcade object, perfectly flat solid #00ff00 chroma-key background, no shadow, generous padding, do not use #00ff00 in the subject.`;
  }
  if (asset.role === "effect" && asset.assetId.endsWith("effect-01")) {
    return `${asset.description} ${common} Four sequential animation frames in a precise 2 by 2 grid with equal cells, centered consistently, perfectly flat solid #00ff00 in every cell, no dividers, no labels, no shadows, do not use #00ff00 in the effect.`;
  }
  return `${asset.description} ${common} Single centered isolated subject, perfectly flat solid #00ff00 chroma-key background, no shadow, generous padding, do not use #00ff00 in the subject.`;
};

const ownerFor = (role) => {
  if (role === "arcade-player-object") return "character-production";
  if (role === "background") return "terrain-scenery-production";
  if (role === "ui-icon") return "ui-hud-production";
  return "prop-production";
};

const outputFor = (asset) => {
  if (asset.role === "arcade-player-object") {
    return {
      directory: `public/game-engine-assets/arcade/players/${asset.assetId}`,
      files: ["idle.png", "catch/1.png", "catch/2.png", "hit/1.png"],
    };
  }
  if (asset.role === "effect" && asset.assetId.endsWith("effect-01")) {
    return {
      directory: `public/game-engine-assets/arcade/effects/${asset.assetId}`,
      files: ["1.png", "2.png", "3.png", "4.png"],
    };
  }
  const category =
    asset.role === "background"
      ? "backgrounds"
      : asset.role === "collectible"
        ? "collectibles"
        : asset.role === "hazard"
          ? "hazards"
          : asset.role === "ui-icon"
            ? "ui"
            : "markers";
  return {
    directory: `public/game-engine-assets/arcade/${category}`,
    files: [`${asset.assetId}.png`],
  };
};

const productionAssets = assetDefinitions.map((asset) => {
  const output = outputFor(asset);
  const promptsUsed = [promptFor(asset)];
  if (asset.role === "arcade-player-object") {
    promptsUsed.push(
      `${asset.description} Preserve the canonical identity exactly. Create three centered arcade animation frames in one horizontal strip: catch anticipation, catch success, and gentle hit wobble. Equal cells, flat solid #00ff00 background, no dividers, no labels, no shadows, no text or logos.`,
    );
  }
  const record = {
    assetId: asset.assetId,
    packId: asset.packId,
    role: asset.role,
    assetSubtype:
      asset.tags.includes("warning-marker") ? "warning-spawn-marker" : asset.role,
    styleContract,
    sourceNeedIds: [asset.needId],
    generation: {
      tool: "codex-image-gen",
      model: "gpt-image-2",
      modelVersion: "gpt-image-2-2026-04-21",
      credentialSource: "codex-managed",
      appRuntimeApiKeyUsed: false,
      manualImageConstructionAllowed: false,
      fallbackModelIfPrimaryUnavailable: "image-gen-1.5",
      promptsUsed,
      generatedAt: null,
      generationRequestIds: [],
      operatorAgent: ownerFor(asset.role),
    },
    description: asset.description,
    defaultSize: asset.defaultSize,
    defaultAnchor: asset.role === "background" ? backgroundAnchor : centerAnchor,
    tags: asset.tags,
    aliases: [...new Set(asset.aliases)],
    safePrompt: promptsUsed[0],
    output,
    acceptanceCriteria: [
      "Matches pixi-overhead-arcade-v1 style contract",
      "Every manifest-required PNG exists and is nonblank",
      asset.role === "background"
        ? "Low-contrast 640 by 480 background with top-left anchor"
        : "Transparent background after non-creative normalization with center anchor",
      "No text, logos, signatures, watermarks, or franchise references",
      "Generation provenance confirms Codex-managed access and no app runtime API key usage",
    ],
    license,
    status: "planned",
  };
  if (asset.role === "arcade-player-object") {
    const identity = playerIdentityLocks[asset.assetId];
    record.characterIdentityLock = {
      ...identity,
      canonicalReferenceImagePath: join(output.directory, "idle.png").replaceAll("\\", "/"),
      allowedVariations: ["idle pose", "catch anticipation", "catch success", "gentle hit wobble"],
      forbiddenVariations: [
        "body plan changes",
        "material or palette changes",
        "missing markings or accessories",
        "silhouette changes that alter the hitbox",
        "proportion drift",
      ],
      tolerances: {
        maxSilhouetteWidthChangePercent: 10,
        maxSilhouetteHeightChangePercent: 10,
        maxAnchorOffsetPixels: 2,
      },
    };
    record.animationContract = {
      kind: "arcade-profile",
      profile: "arcade-catcher",
      states: ["idle", "catch", "hit"],
      directions: ["none"],
      framesPerAnimation: { idle: 1, catch: 2, hit: 1 },
    };
  }
  return record;
});

const rawNeeds = assetDefinitions.map((asset) => ({
  needId: asset.needId,
  sourceBriefId: asset.sourceBriefId,
  label: asset.label,
  role: asset.role,
  assetSubtype:
    asset.tags.includes("warning-marker") ? "warning-spawn-marker" : asset.role,
  styleContract,
  description: asset.description,
  requiredForGameplay: true,
  quantity: 1,
  tags: asset.tags,
}));

const packs = [...new Set(assetDefinitions.map((asset) => asset.packId))].map(
  (packId) => ({
    packId,
    styleContract,
    themeTags:
      packId === "sky-harvest-arcade-pack"
        ? ["sky", "weather", "lanes", "catch"]
        : packId === "garden-picnic-arcade-pack"
          ? ["garden", "picnic", "lanes", "catch"]
          : packId === "rooftop-sort-arcade-pack"
            ? ["rooftop", "sorting", "city", "catch"]
            : ["crystal", "cave", "glow", "catch"],
    plannedAssetIds: assetDefinitions
      .filter((asset) => asset.packId === packId)
      .map((asset) => asset.assetId),
  }),
);

const files = {
  "batch.json": {
    batchId,
    status: "planned",
    owner: "codex-asset-factory-arcade-run",
    parentBatchId: "batch-002",
    startedAt,
    completedAt: null,
    targetCounts: [
      ["arcade-player-object", 4],
      ["collectible", 8],
      ["hazard", 8],
      ["effect", 7],
      ["background", 4],
      ["ui-icon", 6],
    ].map(([role, targetCount]) => ({ styleContract, role, targetCount })),
    targetCategories: [
      { category: "arcade-player-object", targetCount: 4 },
      { category: "collectible", targetCount: 8 },
      { category: "hazard", targetCount: 8 },
      { category: "animated-effect", targetCount: 4 },
      { category: "background", targetCount: 4 },
      { category: "ui-icon", targetCount: 6 },
      { category: "warning-spawn-marker", targetCount: 3 },
    ],
    expectedPngCount: 61,
    notes: [
      "Arcade catch/avoid only; adventure characters, NPCs, terrain tilesets, quest props, and map-footprint scenery are excluded.",
      "Warning and spawn markers use the schema effect role with assetSubtype warning-spawn-marker.",
      "Public/commercial rights remain pending; assets are internal prototype/non-commercial only.",
    ],
  },
  "game-briefs.json": { batchId, briefs },
  "raw-asset-needs.json": { batchId, needs: rawNeeds },
  "catalog-plan.json": {
    batchId,
    packs,
    dedupeDecisions: assetDefinitions.map((asset, index) => ({
      decisionId: `dedupe-${String(index + 1).padStart(3, "0")}`,
      sourceNeedIds: [asset.needId],
      plannedAssetIds: [asset.assetId],
      reason:
        "Kept as a distinct reusable catch/avoid asset because its silhouette, gameplay readability, or theme coverage differs from the current warehouse.",
    })),
    reuseCandidates: [],
    existingArcadeCatalogAssetIds: [
      "star-catcher-basket-01",
      "falling-star-01",
      "falling-rock-01",
      "soft-starfield-bg-01",
      "life-heart-icon-01",
      "sparkle-catch-effect-01",
      "bubble-submarine-01",
      "air-bubble-01",
      "jellyfish-hazard-01",
      "reef-depth-bg-01",
      "oxygen-tank-icon-01",
      "bubble-pop-effect-01",
    ],
    notes: [
      "Existing runtime catalog entries were enumerated from lib/game-engine/assets.ts before planning.",
      "No existing asset was reused because this batch targets 37 new catalog assets and each planned silhouette adds missing thematic catch/avoid coverage.",
    ],
  },
  "production-manifest.json": { batchId, assets: productionAssets },
  "retry-queue.json": { batchId, updatedAt: startedAt, items: [] },
};

await mkdir(batchDirectory, { recursive: true });
for (const [name, contents] of Object.entries(files)) {
  await writeFile(join(batchDirectory, name), `${JSON.stringify(contents, null, 2)}\n`);
}
