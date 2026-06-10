import type { StarterPromptCapability } from "./types";

export const STARTER_PROMPT_CAPABILITIES = [
  {
    id: "arcade-catch-avoid-loop",
    name: "Arcade catch and avoid loop",
    status: "supported_now",
    categoryIds: ["arcade-action"],
    requiredRuntimeSystems: [
      "arcade-loop",
      "falling-motion",
      "score",
      "lives",
      "retry",
    ],
    rationale:
      "Pixi V1 now supports bounded catch/avoid arcade documents with score, lives, falling objects, game-over, and retry.",
    childFacingSubstitute: null,
  },
  {
    id: "arcade-dodge-collect-loop",
    name: "Arcade dodge and collect loop",
    status: "deferred",
    categoryIds: ["arcade-action"],
    requiredRuntimeSystems: [
      "arcade-loop",
      "moving-hazards",
      "optional-collectibles",
      "survival-goals",
    ],
    rationale:
      "Dodge and collect arcade prompts need moving hazards and survival goals beyond the current falling-object catch/avoid starter.",
    childFacingSubstitute:
      "Start with a catch-and-avoid arcade game now, then add moving hazards after the dodge game exists.",
  },
  {
    id: "arcade-flappy-runner-loop",
    name: "Arcade flappy and runner loop",
    status: "deferred",
    categoryIds: ["arcade-action"],
    requiredRuntimeSystems: [
      "side-scroll-motion",
      "timing-obstacles",
      "lane-or-flight-controls",
    ],
    rationale:
      "Flappy and runner prompts need side-scrolling motion, timing obstacles, and tuned jump or lane controls beyond the current catch/avoid loop.",
    childFacingSubstitute:
      "Start with a catch-and-avoid arcade game now, then add flappy or runner motion after that kit exists.",
  },
  {
    id: "arcade-maze-dot-loop",
    name: "Arcade maze and dot loop",
    status: "deferred",
    categoryIds: ["arcade-action"],
    requiredRuntimeSystems: [
      "grid-validation",
      "dot-collection",
      "patrol-hazards",
    ],
    rationale:
      "Maze and dot-collector prompts need grid validation, pickups, and simple patrol hazards before they can be generated safely.",
    childFacingSubstitute:
      "Start with a small collection arcade game now, then add maze paths and patrol hazards after the maze kit exists.",
  },
  {
    id: "arcade-physics-toy-loop",
    name: "Arcade physics toy loop",
    status: "deferred",
    categoryIds: ["arcade-action"],
    requiredRuntimeSystems: [
      "bounded-physics",
      "aim-or-balance-controls",
      "fairness-validation",
    ],
    rationale:
      "Claw, slingshot, magnet, orbit, and stacking prompts need bounded physics and fairness validation before they can be generated reliably.",
    childFacingSubstitute:
      "Start with a simple arcade game now, then add careful physics toys after the physics kit exists.",
  },
  {
    id: "arcade-score-timer-loop",
    name: "Arcade score and timer loop",
    status: "deferred",
    categoryIds: ["arcade-action"],
    requiredRuntimeSystems: ["score", "timer", "lives", "difficulty-scaling"],
    rationale:
      "Arcade prompts need score, timer, lives, and difficulty systems that are not part of the current Pixi V1 starter shell.",
    childFacingSubstitute:
      "Start with a collection quest now, then add scores and timers after the arcade loop exists.",
  },
  {
    id: "arcade-soft-shooter-loop",
    name: "Arcade soft shooter loop",
    status: "deferred",
    categoryIds: ["arcade-action"],
    requiredRuntimeSystems: [
      "projectiles",
      "wave-spawning",
      "safe-hit-outcomes",
    ],
    rationale:
      "Soft-shooter prompts need harmless projectiles, wave spawning, cooldowns, and safe hit outcomes beyond the current catch/avoid loop.",
    childFacingSubstitute:
      "Start with a catch-and-avoid arcade game now, then add safe bubble or paint projectiles after the shooter kit exists.",
  },
  {
    id: "child-safe-social-sharing",
    name: "Child-safe sharing",
    status: "deferred",
    categoryIds: ["multiplayer-sharing-persistence"],
    requiredRuntimeSystems: [
      "parent-approval",
      "pseudonymous-sharing",
      "moderation",
    ],
    rationale:
      "Sharing requires parent approval, moderation, and pseudonymous presentation before it can be offered.",
    childFacingSubstitute:
      "Keep the game private for now and make a single-player version that can be reviewed later.",
  },
  {
    id: "direct-online-chat",
    name: "Direct online chat",
    status: "blocked",
    categoryIds: ["multiplayer-sharing-persistence"],
    requiredRuntimeSystems: ["moderation", "consent", "abuse-prevention"],
    rationale:
      "Direct child chat introduces safety, consent, and moderation requirements outside the starter contract.",
    childFacingSubstitute:
      "Use safe non-chat interactions such as signs, NPC dialogue, or preset messages after policy design exists.",
  },
  {
    id: "management-economy-systems",
    name: "Management economy systems",
    status: "deferred",
    categoryIds: ["tycoon-management"],
    requiredRuntimeSystems: ["inventory", "pricing", "upgrades", "balancing"],
    rationale:
      "Tycoon and shop prompts need resource, pricing, and upgrade models that do not exist in the starter contract.",
    childFacingSubstitute:
      "Start with a simple quest about finding or delivering items instead of a full shop economy.",
  },
  {
    id: "pet-care-state",
    name: "Pet care state",
    status: "deferred",
    categoryIds: ["pets-creatures"],
    requiredRuntimeSystems: ["creature-state", "needs", "care-actions"],
    rationale:
      "Pet prompts need durable creature state and care actions before they can be safely generated.",
    childFacingSubstitute:
      "Make a friendly companion or rescue quest now, then add care meters later.",
  },
  {
    id: "pixi-approved-generated-prop-assets",
    name: "Approved generated prop assets",
    status: "supported_now",
    categoryIds: [
      "arcade-action",
      "customization-style",
      "story-adventure-rpg",
    ],
    requiredRuntimeSystems: ["asset-approval", "public-asset-promotion"],
    rationale:
      "The app already supports generated image previews that become public assets only after approval.",
    childFacingSubstitute: null,
  },
  {
    id: "pixi-basic-collection",
    name: "Basic collection",
    status: "supported_now",
    categoryIds: [
      "arcade-action",
      "platformer-obstacle",
      "story-adventure-rpg",
    ],
    requiredRuntimeSystems: ["collision", "collectible-entities"],
    rationale:
      "Pixi V1 already supports collectible entities in the starter document.",
    childFacingSubstitute: null,
  },
  {
    id: "pixi-basic-interaction",
    name: "Basic interaction",
    status: "supported_now",
    categoryIds: ["puzzle-logic", "story-adventure-rpg"],
    requiredRuntimeSystems: ["interactions", "dialogue"],
    rationale:
      "Pixi V1 already supports basic interaction prompts, dialogue, and container opening.",
    childFacingSubstitute: null,
  },
  {
    id: "pixi-basic-movement",
    name: "Basic top-down movement",
    status: "supported_now",
    categoryIds: ["story-adventure-rpg", "arcade-action"],
    requiredRuntimeSystems: ["top-down-movement", "collision"],
    rationale:
      "Pixi V1 already supports top-down player movement through a bounded scene.",
    childFacingSubstitute: null,
  },
  {
    id: "pixi-bundled-asset-library",
    name: "Bundled asset library",
    status: "supported_now",
    categoryIds: ["customization-style", "story-adventure-rpg", "puzzle-logic"],
    requiredRuntimeSystems: ["asset-manifest", "asset-rendering"],
    rationale:
      "Pixi V1 starter documents already render bundled player, terrain, prop, and UI assets.",
    childFacingSubstitute: null,
  },
  {
    id: "pixi-container-rewards",
    name: "Container rewards",
    status: "supported_now",
    categoryIds: ["story-adventure-rpg", "puzzle-logic"],
    requiredRuntimeSystems: ["container-interactions", "inventory-events"],
    rationale:
      "Pixi V1 already supports opening a container and receiving a contained item.",
    childFacingSubstitute: null,
  },
  {
    id: "pixi-key-door-story-puzzle",
    name: "Key-door story puzzle",
    status: "supported_now",
    categoryIds: ["story-adventure-rpg", "puzzle-logic"],
    requiredRuntimeSystems: [
      "inventory-pickups",
      "item-gated-goals",
      "top-down-movement",
    ],
    rationale:
      "Pixi V1 now supports visible inventory pickups and goals that require a collected item before completion.",
    childFacingSubstitute: null,
  },
  {
    id: "pixi-scene-transitions",
    name: "Scene transitions",
    status: "supported_now",
    categoryIds: ["story-adventure-rpg"],
    requiredRuntimeSystems: ["goal-entities", "scene-loading"],
    rationale:
      "Pixi V1 supports goal entities that move the player between scenes.",
    childFacingSubstitute: null,
  },
  {
    id: "pixi-top-down-adventure-shell",
    name: "Pixi top-down adventure shell",
    status: "supported_now",
    categoryIds: ["story-adventure-rpg", "puzzle-logic", "arcade-action"],
    requiredRuntimeSystems: ["pixi-top-down-v1", "game-document-v1"],
    rationale:
      "The current new-engine starter path already creates and plays a Pixi top-down adventure document.",
    childFacingSubstitute: null,
  },
  {
    id: "platformer-obstacle-physics",
    name: "Platformer obstacle physics",
    status: "deferred",
    categoryIds: ["platformer-obstacle"],
    requiredRuntimeSystems: ["gravity", "jumping", "platform-collision"],
    rationale:
      "The legacy Platformer exists, but this starter contract targets Pixi V1 and does not change legacy runtime behavior.",
    childFacingSubstitute:
      "Turn jumps and obstacles into a top-down path with things to find or avoid.",
  },
  {
    id: "procedural-open-world",
    name: "Procedural open world",
    status: "deferred",
    categoryIds: ["sandbox-building", "multiplayer-sharing-persistence"],
    requiredRuntimeSystems: ["chunk-streaming", "generation-rules", "saves"],
    rationale:
      "Large or infinite worlds require generation, streaming, and persistence systems outside the starter contract.",
    childFacingSubstitute:
      "Make one small hand-built scene with a clear goal instead of an open world.",
  },
  {
    id: "racing-driving-systems",
    name: "Racing and driving systems",
    status: "deferred",
    categoryIds: ["racing-sports"],
    requiredRuntimeSystems: ["vehicle-physics", "laps", "finish-lines"],
    rationale:
      "Racing prompts need vehicle movement, lap rules, and course validation that are not part of Pixi V1.",
    childFacingSubstitute:
      "Make a top-down collection route now, then add racing rules later.",
  },
  {
    id: "real-money-adjacent-rewards",
    name: "Real-money-adjacent rewards",
    status: "blocked",
    categoryIds: ["tycoon-management", "multiplayer-sharing-persistence"],
    requiredRuntimeSystems: ["policy-review", "parent-approval"],
    rationale:
      "Ads, purchasing, gacha, and monetization-adjacent reward loops need explicit product and policy design.",
    childFacingSubstitute:
      "Use earned in-game collectibles with no ads, purchases, or trading.",
  },
  {
    id: "rhythm-timing-systems",
    name: "Rhythm timing systems",
    status: "deferred",
    categoryIds: ["music-rhythm"],
    requiredRuntimeSystems: ["beat-map", "audio-timing", "latency-handling"],
    rationale:
      "Rhythm prompts need beat maps and audio timing systems that are outside the Pixi V1 starter contract.",
    childFacingSubstitute:
      "Make a music-themed collection quest now, then add timing challenges later.",
  },
  {
    id: "safe-combat-encounters",
    name: "Safe combat encounters",
    status: "supported_with_constraints",
    categoryIds: ["combat-bosses"],
    requiredRuntimeSystems: ["encounter-rules", "nonviolent-outcomes"],
    rationale:
      "Combat language can be transformed into nonviolent helping, dodging, or friendship encounters.",
    childFacingSubstitute:
      "Use silly, nonviolent challenges where everyone is safe and no realistic weapons appear.",
  },
  {
    id: "safe-customization-asset-swaps",
    name: "Safe customization asset swaps",
    status: "supported_now",
    categoryIds: ["customization-style"],
    requiredRuntimeSystems: ["approved-assets", "bounded-visual-options"],
    rationale:
      "Pixi V1 can now choose from safe bounded shared catalog assets without adding manual game-content editing controls.",
    childFacingSubstitute: null,
  },
  {
    id: "safe-item-trading",
    name: "Safe item trading",
    status: "blocked",
    categoryIds: ["multiplayer-sharing-persistence"],
    requiredRuntimeSystems: [
      "item-ownership",
      "abuse-prevention",
      "parent-approval",
    ],
    rationale:
      "Trading between children needs item ownership, abuse prevention, and parent approval policy before implementation.",
    childFacingSubstitute:
      "Keep items in the single-player game and avoid trading until safety rules exist.",
  },
  {
    id: "sandbox-building-systems",
    name: "Sandbox building systems",
    status: "deferred",
    categoryIds: ["sandbox-building"],
    requiredRuntimeSystems: ["placement", "editing", "persistence"],
    rationale:
      "Sandbox building requires placement tools and persistence outside the current Chatty-only editor direction.",
    childFacingSubstitute:
      "Make a small themed scene with preplaced objects instead of free building.",
  },
  {
    id: "simple-puzzle-interactions",
    name: "Simple puzzle interactions",
    status: "supported_with_constraints",
    categoryIds: ["puzzle-logic"],
    requiredRuntimeSystems: ["interactions", "state-flags"],
    rationale:
      "Simple button, key, and door ideas can be simplified into current Pixi interactions before richer puzzle state exists.",
    childFacingSubstitute:
      "Use one clear interaction puzzle rather than a full puzzle system.",
  },
] as const satisfies readonly StarterPromptCapability[];

export function getCapabilityById(id: string): StarterPromptCapability | null {
  return (
    STARTER_PROMPT_CAPABILITIES.find((capability) => capability.id === id) ??
    null
  );
}

export function isCapabilitySupportedNow(id: string): boolean {
  return getCapabilityById(id)?.status === "supported_now";
}
