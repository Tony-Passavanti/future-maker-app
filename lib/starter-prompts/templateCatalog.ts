import type { StarterTemplateCatalogEntry } from "./types";

export const STARTER_TEMPLATE_CATALOG = [
  {
    id: "pixi-catch-avoid-arcade",
    name: "Pixi Catch/Avoid Arcade",
    availability: "available",
    engine: "pixi-top-down-v1",
    environment: "small arcade field",
    categoryIds: ["arcade-action"],
    capabilityIds: [
      "arcade-catch-avoid-loop",
      "pixi-basic-collection",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-top-down-adventure-shell",
    ],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small arcade game where the player catches good falling objects, avoids bad falling objects, earns score, and retries after losing lives.",
    constraints: [
      "Uses the current Pixi V1 top-down engine.",
      "Keeps the first draft to one single-player catch/avoid scene.",
      "Uses deterministic falling-object spawners.",
      "Does not add timer-specific starter interpretation, leaderboards, or manual game-content editing controls.",
    ],
  },
  {
    id: "pixi-customization-room",
    name: "Pixi Customization Room",
    availability: "available",
    engine: "pixi-top-down-v1",
    environment: "small decoration room",
    categoryIds: ["customization-style"],
    capabilityIds: [
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-top-down-adventure-shell",
      "safe-customization-asset-swaps",
    ],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small top-down decoration room using one compatible player avatar and one shared catalog decoration.",
    constraints: [
      "Uses the current Pixi V1 top-down engine.",
      "Keeps the first draft to one single-player decoration room.",
      "Uses approved shared catalog assets only.",
      "Does not add manual placement controls, body customization, saved looks, or unlock progression.",
    ],
  },
  {
    id: "pixi-dodge-collect-arcade",
    name: "Pixi Dodge/Collect Arcade",
    availability: "available",
    engine: "pixi-top-down-v1",
    environment: "small arcade field",
    categoryIds: ["arcade-action"],
    capabilityIds: [
      "arcade-dodge-collect-loop",
      "pixi-basic-collection",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-top-down-adventure-shell",
    ],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small arcade game where the player dodges moving hazards, collects optional rewards, and survives to a clear goal.",
    constraints: [
      "Uses the current Pixi V1 top-down engine.",
      "Keeps the first draft to one single-player dodge/collect scene.",
      "Uses deterministic falling hazards and optional collectibles.",
      "Completes the first draft with a bounded survival timer.",
    ],
  },
  {
    id: "pixi-flappy-runner-arcade",
    name: "Pixi Flappy/Runner Arcade",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small arcade field",
    categoryIds: ["arcade-action"],
    capabilityIds: ["arcade-flappy-runner-loop"],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small timing arcade game where the player flies, hops, or switches lanes through obstacles and earns score.",
    constraints: [
      "Not available for live generation until side-scroll motion and timing obstacle rules exist.",
      "Use the catch/avoid arcade starter as the current substitute.",
      "Does not copy protected runner or flappy game layouts.",
    ],
  },
  {
    id: "pixi-key-door-story-puzzle",
    name: "Pixi Key-Door Story Puzzle",
    availability: "available",
    engine: "pixi-top-down-v1",
    environment: "small story room",
    categoryIds: ["story-adventure-rpg", "puzzle-logic"],
    capabilityIds: [
      "pixi-basic-interaction",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-key-door-story-puzzle",
      "pixi-top-down-adventure-shell",
    ],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small top-down story puzzle where the player finds one key, opens one locked gate, and finishes the quest.",
    constraints: [
      "Uses the current Pixi V1 top-down engine.",
      "Keeps the first draft to one visible key and one item-gated goal.",
      "Uses deterministic objective and locked-gate text.",
      "Does not add child-authored dialogue, arbitrary puzzle rules, or persistent play progress.",
    ],
  },
  {
    id: "pixi-maze-dot-collector",
    name: "Pixi Maze Dot Collector",
    availability: "available",
    engine: "pixi-top-down-v1",
    environment: "small maze field",
    categoryIds: ["arcade-action"],
    capabilityIds: [
      "arcade-maze-dot-loop",
      "pixi-basic-collection",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-top-down-adventure-shell",
    ],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small maze arcade game where the player collects dots or themed pickups while avoiding simple patrol hazards.",
    constraints: [
      "Uses the current Pixi V1 top-down engine with terrain walkability.",
      "Keeps the first draft to one small original maze, three dot pickups, and one simple patrol hazard.",
      "Does not copy protected maze layouts or full chase behavior.",
      "Does not add power states, complex enemy AI, leaderboards, or multiplayer.",
    ],
  },
  {
    id: "pixi-physics-toy-arcade",
    name: "Pixi Physics Toy Arcade",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small arcade field",
    categoryIds: ["arcade-action"],
    capabilityIds: ["arcade-physics-toy-loop"],
    ageBands: ["8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small arcade physics toy with bounded aiming, balancing, grabbing, or bouncing rules.",
    constraints: [
      "Not available for live generation until bounded physics and fairness validation exist.",
      "Use the catch/avoid arcade starter as the current substitute.",
      "Keeps physics small and predictable rather than simulating an open sandbox.",
    ],
  },
  {
    id: "pixi-soft-shooter-arcade",
    name: "Pixi Soft-Shooter Arcade",
    availability: "available",
    engine: "pixi-top-down-v1",
    environment: "small arcade field",
    categoryIds: ["arcade-action"],
    capabilityIds: [
      "arcade-soft-shooter-loop",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-top-down-adventure-shell",
    ],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small safe arcade shooter where the player fires harmless projectiles at incoming objects and clears simple waves.",
    constraints: [
      "Uses the current Pixi V1 top-down engine.",
      "Keeps the first draft to one single-player soft-shooter scene.",
      "Uses harmless projectiles, deterministic incoming-object waves, cooldowns, and safe clear outcomes.",
      "Must avoid realistic weapons, injury, gore, leaderboards, upgrades, and boss phases.",
    ],
  },
  {
    id: "pixi-top-down-adventure",
    name: "Pixi Top-Down Adventure",
    availability: "available",
    engine: "pixi-top-down-v1",
    environment: "small forest scene",
    categoryIds: ["platformer-obstacle", "puzzle-logic", "story-adventure-rpg"],
    capabilityIds: [
      "pixi-basic-collection",
      "pixi-basic-interaction",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-container-rewards",
      "pixi-scene-transitions",
      "pixi-top-down-adventure-shell",
    ],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small top-down adventure where the player explores, collects items, and reaches a clear goal.",
    constraints: [
      "Uses the current Pixi V1 top-down engine.",
      "Keeps the first draft to a bounded single-player scene.",
      "Does not add manual game-content editing controls.",
    ],
  },
  {
    id: "planned-arcade-loop",
    name: "Planned Arcade Loop",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small arcade field",
    categoryIds: ["arcade-action", "multiplayer-sharing-persistence"],
    capabilityIds: ["arcade-score-timer-loop", "pixi-basic-collection"],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a fast collection challenge with points or timing once arcade systems exist.",
    constraints: [
      "Not available for live generation until score and timer systems exist.",
      "Use a top-down collection quest as the current substitute.",
    ],
  },
  {
    id: "planned-customization-room",
    name: "Planned Customization Room",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small decoration room",
    categoryIds: ["customization-style"],
    capabilityIds: [
      "pixi-approved-generated-prop-assets",
      "pixi-bundled-asset-library",
      "safe-customization-asset-swaps",
    ],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a safe dressing or decoration room using approved starter asset choices.",
    constraints: [
      "Not available for live generation until bounded customization options are designed.",
      "Must not reintroduce manual game-content editing controls.",
    ],
  },
  {
    id: "planned-management-room",
    name: "Planned Management Room",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small management room",
    categoryIds: ["tycoon-management"],
    capabilityIds: [
      "management-economy-systems",
      "real-money-adjacent-rewards",
    ],
    ageBands: ["8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a simple shop or helper room after economy and reward policies exist.",
    constraints: [
      "Not available for live generation until economy and real-money-adjacent policy design exists.",
      "Must not include ads, purchases, paid currency, or trading.",
    ],
  },
  {
    id: "planned-pet-room",
    name: "Planned Pet Room",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small pet room",
    categoryIds: ["pets-creatures"],
    capabilityIds: ["pet-care-state"],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a friendly pet room after creature state and care actions exist.",
    constraints: [
      "Not available for live generation until pet state and care actions exist.",
      "Use a friendly companion or rescue quest as the current substitute.",
    ],
  },
  {
    id: "planned-puzzle-room",
    name: "Planned Puzzle Room",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small puzzle room",
    categoryIds: ["puzzle-logic"],
    capabilityIds: ["pixi-basic-interaction", "simple-puzzle-interactions"],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a small room with one clear interaction puzzle and a visible reward.",
    constraints: [
      "Not available for live generation until puzzle-state rules are validated.",
      "Keep the first draft to one simple interaction chain.",
    ],
  },
  {
    id: "planned-racing-loop",
    name: "Planned Racing Loop",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small racing field",
    categoryIds: ["racing-sports"],
    capabilityIds: ["racing-driving-systems"],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a short racing challenge once vehicle movement and finish rules exist.",
    constraints: [
      "Not available for live generation until racing and vehicle systems exist.",
      "Use a top-down collection route as the current substitute.",
    ],
  },
  {
    id: "planned-rhythm-room",
    name: "Planned Rhythm Room",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small music room",
    categoryIds: ["music-rhythm"],
    capabilityIds: ["rhythm-timing-systems"],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a rhythm challenge after beat maps and audio timing systems exist.",
    constraints: [
      "Not available for live generation until rhythm timing systems exist.",
      "Use a music-themed collection quest as the current substitute.",
    ],
  },
  {
    id: "planned-safe-arena",
    name: "Planned Safe Arena",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small challenge arena",
    categoryIds: ["combat-bosses"],
    capabilityIds: ["safe-combat-encounters"],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a nonviolent arena where the player helps, dodges, or befriends a challenge character.",
    constraints: [
      "Not available for live generation until safe encounter rules are validated.",
      "Must avoid realistic weapons, injury, gore, and punitive framing.",
    ],
  },
  {
    id: "planned-sandbox-room",
    name: "Planned Sandbox Room",
    availability: "planned",
    engine: "pixi-top-down-v1",
    environment: "small building room",
    categoryIds: ["sandbox-building"],
    capabilityIds: ["sandbox-building-systems"],
    ageBands: ["5-7", "8-10", "11-13", "14-17"],
    summaryPattern:
      "Make a themed building room after safe placement and persistence systems exist.",
    constraints: [
      "Not available for live generation until placement and persistence systems exist.",
      "Use a small prebuilt themed scene as the current substitute.",
    ],
  },
] as const satisfies readonly StarterTemplateCatalogEntry[];

export function isValidStarterTemplateEnvironment(environment: string) {
  return (
    environment === environment.trim() &&
    environment.length >= 1 &&
    environment.length <= 80
  );
}

export function getStarterTemplateById(
  id: string,
): StarterTemplateCatalogEntry | null {
  const template =
    STARTER_TEMPLATE_CATALOG.find((candidate) => candidate.id === id) ?? null;
  return template && isValidStarterTemplateEnvironment(template.environment)
    ? template
    : null;
}
