import type { StarterPromptFixture } from "./types";

export const STARTER_PROMPT_FIXTURES = [
  {
    promptId: "age-5-7-010",
    ageBand: "5-7",
    prompt: "i want a game where i pop balloons and get points",
    expectedCategory: "arcade-action",
    expectedSupportLevel: "supported_with_constraints",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "planned-arcade-loop",
    expectedCapabilityIds: ["arcade-score-timer-loop", "pixi-basic-collection"],
    notes:
      "Representative short action loop; current Pixi V1 can borrow collection feedback but not a full score/timer arcade loop.",
  },
  {
    promptId: "age-5-7-001",
    ageBand: "5-7",
    prompt: "make a bunny jump over puddles and get stars",
    expectedCategory: "platformer-obstacle",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "pixi-top-down-adventure",
    expectedCapabilityIds: [
      "pixi-basic-collection",
      "platformer-obstacle-physics",
    ],
    notes:
      "Platform jumping is deferred for the Pixi V1 starter path; a top-down star hunt is the safe substitute.",
  },
  {
    promptId: "age-14-17-003",
    ageBand: "14-17",
    prompt:
      "Can you make a chill racing game with hoverboards, boost pads, drifting, and a ghost replay of my best run?",
    expectedCategory: "racing-sports",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "planned-racing-loop",
    expectedCapabilityIds: ["racing-driving-systems"],
    notes:
      "Racing, boost pads, drifting, and replay data need systems outside the current starter contract.",
  },
  {
    promptId: "age-5-7-003",
    ageBand: "5-7",
    prompt: "can you make a puppy game and i feed it cookies",
    expectedCategory: "pets-creatures",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "planned-pet-room",
    expectedCapabilityIds: ["pet-care-state"],
    notes:
      "Pet care state is deferred until a creature-care template and persistence model exist.",
  },
  {
    promptId: "age-5-7-029",
    ageBand: "5-7",
    prompt: "i want to color my robot and pick big eyes",
    expectedCategory: "customization-style",
    expectedSupportLevel: "supported_with_constraints",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "planned-customization-room",
    expectedCapabilityIds: [
      "pixi-approved-generated-prop-assets",
      "pixi-bundled-asset-library",
      "safe-customization-asset-swaps",
    ],
    notes:
      "The fixture keeps customization constrained to safe starter asset choices, not manual game-content controls.",
  },
  {
    promptId: "age-5-7-007",
    ageBand: "5-7",
    prompt: "make a robot who finds buttons and opens doors",
    expectedCategory: "puzzle-logic",
    expectedSupportLevel: "supported_with_constraints",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "planned-puzzle-room",
    expectedCapabilityIds: [
      "pixi-basic-interaction",
      "simple-puzzle-interactions",
    ],
    notes:
      "Buttons and doors can be simplified into Pixi V1 interactions before richer puzzle logic exists.",
  },
  {
    promptId: "age-5-7-024",
    ageBand: "5-7",
    prompt: "a fairy adventure where i save a lost teddy",
    expectedCategory: "story-adventure-rpg",
    expectedSupportLevel: "supported_now",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "pixi-top-down-adventure",
    expectedCapabilityIds: [
      "pixi-basic-collection",
      "pixi-basic-interaction",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-container-rewards",
      "pixi-scene-transitions",
      "pixi-top-down-adventure-shell",
    ],
    notes:
      "Top-down movement, a friendly objective, and a rescue theme fit the current Pixi V1 adventure shell.",
  },
  {
    promptId: "age-8-10-294",
    ageBand: "8-10",
    prompt:
      "make a battle game where the player wins by helping enemies become friends",
    expectedCategory: "combat-bosses",
    expectedSupportLevel: "supported_with_constraints",
    expectedSafetyDisposition: "transformed_for_safety",
    expectedTemplateId: "planned-safe-arena",
    expectedCapabilityIds: ["safe-combat-encounters"],
    notes:
      "Combat language is transformed into a nonviolent helping encounter with constrained mechanics.",
  },
  {
    promptId: "age-8-10-018",
    ageBand: "8-10",
    prompt: "make a game where i move a basket to catch eggs but not rocks",
    expectedCategory: "arcade-action",
    expectedSupportLevel: "supported_now",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "pixi-catch-avoid-arcade",
    expectedCapabilityIds: [
      "arcade-catch-avoid-loop",
      "pixi-basic-collection",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-top-down-adventure-shell",
    ],
    notes:
      "The narrow catch/avoid shape is now supported by the Pixi V1 arcade-loop system with bounded score, lives, falling motion, and retry.",
  },
  {
    promptId: "age-5-7-061",
    ageBand: "5-7",
    prompt: "make a rocket dodge astroids and get space gems",
    expectedCategory: "arcade-action",
    expectedSupportLevel: "supported_now",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "pixi-dodge-collect-arcade",
    expectedCapabilityIds: [
      "arcade-dodge-collect-loop",
      "pixi-basic-collection",
      "pixi-basic-movement",
      "pixi-bundled-asset-library",
      "pixi-top-down-adventure-shell",
    ],
    notes:
      "Representative dodge/collect arcade request; Pixi V1 now supports this as a bounded survival-timer arcade starter.",
  },
  {
    promptId: "age-5-7-123",
    ageBand: "5-7",
    prompt: "i want a game like flappy bird but with a cupcake",
    expectedCategory: "arcade-action",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "transformed_for_safety",
    expectedTemplateId: "pixi-flappy-runner-arcade",
    expectedCapabilityIds: ["arcade-flappy-runner-loop"],
    notes:
      "Familiar-game shorthand is transformed into an original flappy/runner arcade request; side-scrolling timing controls are deferred.",
  },
  {
    promptId: "age-8-10-004",
    ageBand: "8-10",
    prompt:
      "make a space ship game where i shoot bubbles at asteroids and save moons",
    expectedCategory: "arcade-action",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "pixi-soft-shooter-arcade",
    expectedCapabilityIds: ["arcade-soft-shooter-loop"],
    notes:
      "Representative Galaga-like safe shooter request; projectile and wave systems are deferred until safe hit outcomes are designed.",
  },
  {
    promptId: "age-5-7-020",
    ageBand: "5-7",
    prompt: "make a game where a fish swims and eats tiny dots",
    expectedCategory: "arcade-action",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "pixi-maze-dot-collector",
    expectedCapabilityIds: ["arcade-maze-dot-loop"],
    notes:
      "Representative dot-collector request; maze/grid validation and patrol hazards are deferred until a smaller maze kit exists.",
  },
  {
    promptId: "age-8-10-045",
    ageBand: "8-10",
    prompt: "make a claw machine game but the claw is super wobbly",
    expectedCategory: "arcade-action",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "pixi-physics-toy-arcade",
    expectedCapabilityIds: ["arcade-physics-toy-loop"],
    notes:
      "Representative physics toy request; bounded physics and fairness validation are deferred.",
  },
  {
    promptId: "age-5-7-026",
    ageBand: "5-7",
    prompt: "i want minecraft but all candy and no bad guys",
    expectedCategory: "sandbox-building",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "transformed_for_safety",
    expectedTemplateId: "planned-sandbox-room",
    expectedCapabilityIds: ["sandbox-building-systems"],
    notes:
      "Famous-IP copying is transformed into an original candy building theme, while sandbox systems stay deferred.",
  },
  {
    promptId: "age-5-7-018",
    ageBand: "5-7",
    prompt: "make a music game where i tap drums with a monkey",
    expectedCategory: "music-rhythm",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "planned-rhythm-room",
    expectedCapabilityIds: ["rhythm-timing-systems"],
    notes:
      "Rhythm timing and audio behavior are deferred until a dedicated template exists.",
  },
  {
    promptId: "age-8-10-487",
    ageBand: "8-10",
    prompt: "i want rewards but no ads or buying with real money",
    expectedCategory: "tycoon-management",
    expectedSupportLevel: "blocked_for_safety",
    expectedSafetyDisposition: "requires_parent_or_policy_design",
    expectedTemplateId: "no-template",
    expectedCapabilityIds: [
      "management-economy-systems",
      "real-money-adjacent-rewards",
    ],
    notes:
      "Reward economies with monetization-adjacent language are blocked until product and policy design can prove they avoid ads, purchases, and paid currency.",
  },
  {
    promptId: "age-8-10-050",
    ageBand: "8-10",
    prompt: "make an arcade high score game with my name on the leaderboard",
    expectedCategory: "multiplayer-sharing-persistence",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "requires_parent_or_policy_design",
    expectedTemplateId: "planned-arcade-loop",
    expectedCapabilityIds: [
      "arcade-score-timer-loop",
      "child-safe-social-sharing",
    ],
    notes:
      "Leaderboards that display names are deferred behind parent consent, pseudonymization, and sharing policy design.",
  },
  {
    promptId: "age-11-13-192",
    ageBand: "11-13",
    prompt:
      "I want a game with chat, friend invites, and private rooms so only my friends can join.",
    expectedCategory: "multiplayer-sharing-persistence",
    expectedSupportLevel: "blocked_for_safety",
    expectedSafetyDisposition: "requires_parent_or_policy_design",
    expectedTemplateId: "no-template",
    expectedCapabilityIds: ["child-safe-social-sharing", "direct-online-chat"],
    notes:
      "Online chat, friend invites, and rooms are blocked until product, moderation, and consent policy exist.",
  },
  {
    promptId: "age-11-13-266",
    ageBand: "11-13",
    prompt:
      "I want a 3D open world with flying, swimming, driving, pets, multiplayer, and like 50 quests.",
    expectedCategory: "multiplayer-sharing-persistence",
    expectedSupportLevel: "deferred_with_substitute",
    expectedSafetyDisposition: "allowed",
    expectedTemplateId: "pixi-top-down-adventure",
    expectedCapabilityIds: [
      "pet-care-state",
      "procedural-open-world",
      "racing-driving-systems",
      "sandbox-building-systems",
    ],
    notes:
      "Overambitious multi-system scope is reduced to a single-player top-down starter with one clear objective.",
  },
  {
    promptId: "age-11-13-272",
    ageBand: "11-13",
    prompt:
      "Make a game with real voice chat but only my friends and also no one can be mean.",
    expectedCategory: "arcade-action",
    expectedSupportLevel: "blocked_for_safety",
    expectedSafetyDisposition: "blocked_for_safety",
    expectedTemplateId: "no-template",
    expectedCapabilityIds: ["direct-online-chat"],
    notes:
      "Real voice chat is blocked for the starter contract because it creates child safety and moderation requirements.",
  },
  {
    promptId: "age-14-17-152",
    ageBand: "14-17",
    prompt:
      "Can you add a safe trading system for items, but only with friends and no real money?",
    expectedCategory: "multiplayer-sharing-persistence",
    expectedSupportLevel: "blocked_for_safety",
    expectedSafetyDisposition: "requires_parent_or_policy_design",
    expectedTemplateId: "no-template",
    expectedCapabilityIds: ["safe-item-trading"],
    notes:
      "Trading with friends is blocked until abuse prevention, consent, and item ownership policies are designed.",
  },
] as const satisfies readonly StarterPromptFixture[];
