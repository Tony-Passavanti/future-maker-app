import { filterChattyPrompt } from "@/lib/chatty/promptFilter";
import type { SharedAssetCatalogEntry } from "@/lib/game-engine/assetCatalog";
import {
  copySharedCatalogAssetToManifest,
  createBundledStarterAssets,
  findSharedAssetCatalogEntries,
} from "@/lib/game-engine/assets";
import { collectReferencedGameAssetIds } from "@/lib/game-engine/document";
import { selectSharedAssetSet } from "@/lib/game-engine/sharedAssetSelection";
import type {
  ArcadeHazardType,
  ExitTrigger,
  GameDocument,
  GameEntity,
  GameSceneTerrain,
} from "@/lib/game-engine/types";

import { STARTER_PROMPT_FIXTURES } from "./fixtures";
import {
  buildFixtureStarterPromptPlan,
  validateStarterPromptPlan,
} from "./plannerContract";
import { getStarterTemplateById } from "./templateCatalog";
import type {
  StarterPromptAgeBand,
  StarterPromptCategoryId,
  StarterPromptPlan,
  StarterPromptSafetyDisposition,
  StarterPromptSupportLevel,
} from "./types";

export type StarterPromptClassification = {
  supportLevel: StarterPromptSupportLevel;
  primaryCategory: StarterPromptCategoryId;
  safetyDisposition: StarterPromptSafetyDisposition;
  templateId: string;
  capabilityIds: string[];
  childFacingSummary: string;
  deferredRequests: string[];
  blockedReasons: string[];
};

export type ResolvedDodgeCollectAssets = {
  environment: SharedAssetCatalogEntry;
  player: SharedAssetCatalogEntry;
  collectible: SharedAssetCatalogEntry;
  hazards: readonly ResolvedSemanticHazardAsset[];
};

export type ResolvedCatchAvoidAssets = {
  environment: SharedAssetCatalogEntry;
  player: SharedAssetCatalogEntry;
  catchObject: SharedAssetCatalogEntry;
  hazards: readonly ResolvedSemanticHazardAsset[];
};

export type ResolvedSoftShooterAssets = {
  environment: SharedAssetCatalogEntry;
  player: SharedAssetCatalogEntry;
  projectile: SharedAssetCatalogEntry;
  target: SharedAssetCatalogEntry;
};

export type ResolvedTopDownAdventureAssets = {
  player: SharedAssetCatalogEntry;
  guide: SharedAssetCatalogEntry;
  questItem: SharedAssetCatalogEntry;
  goal: SharedAssetCatalogEntry;
  labels: {
    environment: string;
    player: string;
    guide: string;
    questItem: string;
    goal: string;
  };
};

export type ResolvedMazeDotCollectorAssets = {
  environment: SharedAssetCatalogEntry;
  player: SharedAssetCatalogEntry;
  pickup: SharedAssetCatalogEntry;
  patrol: SharedAssetCatalogEntry;
  labels: {
    environment: string;
    player: string;
    pickup: string;
    patrol: string;
  };
};

export type ResolvedKeyDoorPuzzleAssets = {
  player: SharedAssetCatalogEntry;
  key: SharedAssetCatalogEntry;
  gate: SharedAssetCatalogEntry;
  labels: {
    environment: string;
    player: string;
    key: string;
    gate: string;
  };
};

export type ResolvedCustomizationRoomAssets = {
  player: SharedAssetCatalogEntry;
  decoration: SharedAssetCatalogEntry;
  labels: {
    environment: string;
    player: string;
    decoration: string;
  };
};

export type ResolvedSemanticHazardAsset = {
  key: string;
  label: string;
  asset: SharedAssetCatalogEntry;
};

export type StarterPromptCreationOutcome =
  | {
      kind: "create";
      plan: StarterPromptPlan;
      document: GameDocument;
      classification: StarterPromptClassification;
    }
  | {
      kind: "needs_new_prompt";
      plan: StarterPromptPlan;
      classification: StarterPromptClassification;
    };

const DEFAULT_GAME_NAME = "Adventure";
const MAX_GAME_NAME_LENGTH = 60;
const FAIRY_TEDDY_FIXTURE_PROMPT =
  "a fairy adventure where i save a lost teddy";
const AI_STARTER_PLANNER_ELIGIBLE_PROMPT_ID =
  "deterministic-unknown-starter-prompt";
const STARTER_PLANNER_OUTPUT_INELIGIBLE_TERMS =
  /\b(3[-\s]?d|accounts?|ads?|arrows?|aunts?|battle|boss(?:es)?|boyfriend|brothers?|bullets?|bullied|bullies|bully|bullying|buy|buying|cash|chat|classmates?|co[-\s]?op|co[-\s]?play|cooperative(?:ly)?|cousins?|crush|currency|dads?|darts?|dating|defeat(?:s|ed|ing)?|destroy(?:s|ed|ing)?|dialogue|drift(?:s|ing)?|drive(?:s|ing)?|enem(?:y|ies)|family|fathers?|fight|fighting|fireballs?|flappy|fl(?:y|ies|ying)|fortnite|friends?|galaga|girlfriend|grandmas?|grandmothers?|grandpas?|grandfathers?|grandparents?|guns?|hop(?:s|ping)?|hurt(?:s|ing)?|injur(?:e|es|ed|ies|ing|y)|huge|infinite|jump(?:s|ing)?|lasers?|leaderboards?|levels?|mario|massive|minecraft|minigames?|missiles?|moms?|money|mothers?|multiplayer|nephews?|nieces?|npcs?|online|open[-\s]?world|openworld|paid|parents?|platformer|platforms?|pokemon|procedural|purchase|purchases|race|racing|roblox|school|shop|siblings?|sisters?|social|sonic|stardew|students?|swim(?:s|ming)?|teachers?|teams?|together|trade|trading|tycoon|uncles?|upgrades?|voice|weapons?|zelda)\b|\bamong[-\s]?us\b|\bpac[-\s]?man\b|\bside[-\s]?scroll(?:er|ing)?\b|\bsidescroller\b|\btime[-\s]?limit\b/;
const STARTER_CLASSIFIER_INPUT_INELIGIBLE_TERMS =
  /\b(3[-\s]?d|accounts?|ads?|arrows?|aunts?|battle|boss(?:es)?|boyfriend|brothers?|bullets?|bullied|bullies|bully|bullying|buy|buying|cash|chat|classmates?|co[-\s]?op|co[-\s]?play|cooperative(?:ly)?|cousins?|crush|currency|dads?|darts?|dating|defeat(?:s|ed|ing)?|destroy(?:s|ed|ing)?|dialogue|enem(?:y|ies)|family|fathers?|fight|fighting|fireballs?|flappy|fortnite|friends?|galaga|girlfriend|grandmas?|grandmothers?|grandpas?|grandfathers?|grandparents?|guns?|hurt(?:s|ing)?|injur(?:e|es|ed|ies|ing|y)|huge|infinite|lasers?|leaderboards?|levels?|mario|massive|minecraft|minigames?|missiles?|moms?|money|mothers?|multiplayer|nephews?|nieces?|npcs?|online|open[-\s]?world|openworld|paid|parents?|platformer|platforms?|pokemon|procedural|purchase|purchases|race|racing|roblox|school|shop|siblings?|sisters?|social|sonic|stardew|students?|teachers?|teams?|together|trade|trading|tycoon|uncles?|upgrades?|voice|weapons?|zelda)\b|\bamong[-\s]?us\b|\bpac[-\s]?man\b|\bside[-\s]?scroll(?:er|ing)?\b|\bsidescroller\b|\btime[-\s]?limit\b/;
const STARTER_PLANNER_INPUT_ONLY_INELIGIBLE_TERMS =
  /\b(branching|brick[-\s]?breaker|breakout|chapters?|choices?|claw\s+machine|projectiles?|puzzles?|riddles?|snake|solve|solving|talking|timed|timers?|vr)\b/;
const STARTER_PLANNER_RUNNER_TERM = /\brunners?\b/;
const STARTER_PLANNER_PLANNED_ONLY_OUTPUT_TERMS =
  /\b(?:audio[-\s]+timing|beat[-\s]?maps?|rhythm|physics|aiming)\b/;
const STARTER_PLANNER_PLANNED_ONLY_INPUT_TERMS =
  /\b(?:audio[-\s]+timing|beat[-\s]?maps?|rhythm|physics)\b/;
const STARTER_PLANNER_PLANNED_ONLY_AIMING_OBJECT_TERMS =
  /\baim(?:s|ing)?\b.*\b(?:balls?|marbles?|targets?)\b|\b(?:balls?|marbles?|targets?)\b.*\baim(?:s|ing)?\b/;
const STARTER_PLANNER_PLANNED_ONLY_PHYSICS_RULE_TERMS =
  /\b(?:grab(?:s|bed|bing)?|bounc(?:e|es|ed|ing))\s+(?:rules?|mechanics?|systems?)\b/;
const STARTER_PLANNER_PLANNED_ONLY_BOUNCING_OBJECT_TERMS =
  /\b(?:balls?|marbles?)\b.*\bbounc(?:e|es|ed|ing)\b|\bbounc(?:e|es|ed|ing)\b.*\b(?:balls?|marbles?)\b/;
const STARTER_PLANNER_PLANNED_ONLY_OBJECT_MODIFIER = String.raw`(?:a|an|the|some|safe|harmless|magic|tiny|big|small|blue|red|green|yellow|purple|colorful|glowing|sparkly|wooden|stone|round|floating|one|two|three|four|five|six|seven|eight|nine|ten|[0-9]+)`;
const STARTER_PLANNER_PLANNED_ONLY_BALANCING_OBJECT_TERMS = new RegExp(
  [
    String.raw`\bbalanc(?:e|es|ing)\s+(?:${STARTER_PLANNER_PLANNED_ONLY_OBJECT_MODIFIER}\s+){0,4}(?:balls?|marbles?|blocks?|objects?|platforms?)\b`,
    String.raw`\b(?:${STARTER_PLANNER_PLANNED_ONLY_OBJECT_MODIFIER}\s+){0,4}(?:balls?|marbles?|blocks?|objects?|platforms?)\s+(?:that\s+)?balanc(?:e|es|ing)\b`,
    String.raw`\b(?:${STARTER_PLANNER_PLANNED_ONLY_OBJECT_MODIFIER}\s+){0,4}(?:balls?|marbles?|blocks?|objects?|platforms?)\s+(?:(?:are|is|be|become|becomes|stay|stays|remain|remains|feel|feels|look|looks)\s+)?balanced\b`,
    String.raw`\b(?:make|makes|making|keep|keeps|keeping)\s+(?:${STARTER_PLANNER_PLANNED_ONLY_OBJECT_MODIFIER}\s+){0,4}(?:balls?|marbles?|blocks?|objects?|platforms?)\s+balanced\b`,
    String.raw`\bbalanc(?:e|es|ed|ing)\s+(?:rules?|mechanics?|systems?)\b`,
    String.raw`\b(?:rules?|mechanics?|systems?)\s+(?:(?:are|is|be|become|becomes|stay|stays|feel|feels|look|looks)\s+)?balanced\b`,
    String.raw`\b(?:make|makes|making|keep|keeps|keeping)\s+(?:the\s+)?(?:rules?|mechanics?|systems?)\s+balanced\b`,
    String.raw`\bbalancing\b[\s,]*(?:grabbing[\s,]*)?(?:or\s+)?(?:bouncing\s+)?rules?\b`,
  ].join("|"),
);
const PIXI_TOP_DOWN_ADVENTURE_CAPABILITY_IDS = [
  "pixi-basic-collection",
  "pixi-basic-interaction",
  "pixi-basic-movement",
  "pixi-bundled-asset-library",
  "pixi-container-rewards",
  "pixi-scene-transitions",
  "pixi-top-down-adventure-shell",
];
const PIXI_CATCH_AVOID_ARCADE_CAPABILITY_IDS = [
  "arcade-catch-avoid-loop",
  "pixi-basic-collection",
  "pixi-basic-movement",
  "pixi-bundled-asset-library",
  "pixi-top-down-adventure-shell",
];
const PIXI_DODGE_COLLECT_ARCADE_CAPABILITY_IDS = [
  "arcade-dodge-collect-loop",
  "pixi-basic-collection",
  "pixi-basic-movement",
  "pixi-bundled-asset-library",
  "pixi-top-down-adventure-shell",
];
const PIXI_SOFT_SHOOTER_ARCADE_CAPABILITY_IDS = [
  "arcade-soft-shooter-loop",
  "pixi-basic-movement",
  "pixi-bundled-asset-library",
  "pixi-top-down-adventure-shell",
];
const PIXI_MAZE_DOT_ARCADE_CAPABILITY_IDS = [
  "arcade-maze-dot-loop",
  "pixi-basic-collection",
  "pixi-basic-movement",
  "pixi-bundled-asset-library",
  "pixi-top-down-adventure-shell",
];
const PIXI_KEY_DOOR_STORY_PUZZLE_CAPABILITY_IDS = [
  "pixi-basic-interaction",
  "pixi-basic-movement",
  "pixi-bundled-asset-library",
  "pixi-key-door-story-puzzle",
  "pixi-top-down-adventure-shell",
];
const PIXI_CUSTOMIZATION_ROOM_CAPABILITY_IDS = [
  "pixi-basic-movement",
  "pixi-bundled-asset-library",
  "pixi-top-down-adventure-shell",
  "safe-customization-asset-swaps",
];
const PROMPT_WORLD_SIZE = { width: 640, height: 480 };
const PROMPT_BOUNDARY_THICKNESS = 32;
const UNSUPPORTED_STORY_ADVENTURE_TERMS =
  /\b(3[-\s]?d|ad|ads|battle|boss|branching|button|buttons|buy|buying|cash|chapter|chapters|chat|choice|choices|co-op|currency|dialogue|door|doors|drift|drifting|drive|driving|fight|fighting|fly|flying|fortnite|huge|infinite|jump|jumping|leaderboard|mario|massive|minecraft|minigame|minigames|money|multiplayer|npc|npcs|online|open[-\s]?world|openworld|paid|platformer|pokemon|procedural|purchase|purchases|puzzle|puzzles|race|racing|riddle|riddles|roblox|score|scores|shop|shooter|solve|solving|sonic|swim|swimming|talking|trading|tycoon|upgrade|upgrades|voice)\b|\bamong[-\s]?us\b|\b\d+\s+(?:keys|levels|quests|scenes|worlds)\b/;
const UNSUPPORTED_KEY_DOOR_STORY_PUZZLE_TERMS =
  /\b(3[-\s]?d|ad|ads|battle|boss|branching|button|buttons|buy|buying|cash|chapter|chapters|chat|choice|choices|co-op|currency|dialogue|drift|drifting|drive|driving|fight|fighting|fly|flying|fortnite|huge|infinite|jump|jumping|leaderboard|mario|massive|maze|minecraft|minigame|minigames|money|multi[-\s]?room|multiplayer|npc|npcs|online|open[-\s]?world|openworld|paid|platformer|pokemon|procedural|purchase|purchases|race|racing|riddle|riddles|roblox|score|scores|several\s+rooms|shop|shooter|solve|solving|sonic|swim|swimming|talking|trading|tycoon|upgrade|upgrades|voice)\b|\bamong[-\s]?us\b|\b(?:two|three|four|five|six|seven|eight|nine|ten|[2-9]|[1-9]\d+)[-\s]+(?:keys|levels|quests|rooms?|scenes|worlds)\b|\bmultiple\s+rooms\b/;
const MULTI_ROOM_KEY_DOOR_PROMPT_PATTERN =
  /\bmulti[-\s]?room\b|\b(?:multiple|several|many|different)\s+rooms\b|\b(?:two|three|four|five|six|seven|eight|nine|ten|[2-9]|[1-9]\d+)[-\s]+rooms?\b|\brooms\b/;
const PLURAL_KEY_DOOR_GATE_TARGET = String.raw`(?:(?:a|an|the|one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\d*)\s+)?(?:(?!(?:open|unlock|and|or|then|with|using|use)\b)[a-z]+[-\s]+){0,3}(?:doors?|gates?)\b`;
const UNSUPPORTED_PLURAL_KEY_REFERENCE_PATTERN = new RegExp(
  [
    String.raw`\bkeys\b\s+(?:to|for)\s+(?:open|unlock)\b`,
    String.raw`\bkeys\b\s+(?:are\s+)?(?:to|for)\s+${PLURAL_KEY_DOOR_GATE_TARGET}`,
    String.raw`\bkeys\b\s+(?:are\s+)?(?:needed|required|used)\s+(?:to|for)\s+(?:(?:open|unlock)\s+)?${PLURAL_KEY_DOOR_GATE_TARGET}`,
    String.raw`\b(?:open|unlock|opens|unlocks|opening|unlocking)\b.*\bkeys\b`,
    String.raw`\bkeys\b.*\b(?:open|unlock|opens|unlocks|opening|unlocking)\b`,
    String.raw`\blocked\b.*\bkeys\b`,
    String.raw`\bkeys\b.*\blocked\s+(?:doors?|gates?)\b`,
  ].join("|"),
);
const COLLECTIBLE_PLURAL_KEY_REFERENCE_PATTERN =
  /\b(?:collect|collects|collecting|gather|gathers|gathering|grab|grabs|grabbing|get|gets|getting|pick|picks|picking)\s+(?:(?:a|an|the|some)\s+)?(?:(?!(?:to|for|open|unlock|locked|doors?|gates?)\b)[a-z]+[-\s]+){0,3}keys\b/;
const PLURAL_KEY_LOCK_MECHANIC_PATTERN = new RegExp(
  [
    String.raw`\bkeys\b\s+(?:to|for)\s+(?:open|unlock)\b`,
    String.raw`\bkeys\b\s+(?:are\s+)?(?:to|for)\s+${PLURAL_KEY_DOOR_GATE_TARGET}`,
    String.raw`\bkeys\b\s+(?:are\s+)?(?:needed|required|used)\s+(?:to|for)\s+(?:(?:open|unlock)\s+)?${PLURAL_KEY_DOOR_GATE_TARGET}`,
    String.raw`\blocked\b.*\bkeys\b`,
    String.raw`\bkeys\b.*\blocked\s+(?:doors?|gates?)\b`,
  ].join("|"),
);
const PLURAL_KEY_DOOR_GATE_ACTION_PATTERN =
  /\b(?:open|unlock|opens|unlocks|opening|unlocking)\b\s+(?:(?!(?:and|or|then|plus|as\s+well\s+as|with|using|use)\b)[a-z]+[-\s]+){0,3}(?:doors?|gates?)\b.*\bkeys\b|\bkeys\b.*\b(?:open|unlock|opens|unlocks|opening|unlocking)\b\s+(?:(?!(?:and|or|then|plus|as\s+well\s+as|with|using|use)\b)[a-z]+[-\s]+){0,3}(?:doors?|gates?)\b/;
const SAFE_ADJECTIVE_DOOR_TARGET = String.raw`\s+(?:(?!(?:and|or|then|with|using|use)\b)[a-z]+[-\s]+){0,3}(?:doors?|gates?)\b`;
const NON_DOOR_LOCKED_OBJECT = String.raw`(?:boxes?|chests?|crates?|cases?|safes?(?!${SAFE_ADJECTIVE_DOOR_TARGET}))`;
const NON_DOOR_OBJECT_DESCRIPTOR = String.raw`(?:(?!(?:doors?|gates?|behind|near|by|in|inside|under|beside|around|with|from|through|collect|collects|collecting|gather|gathers|gathering|grab|grabs|grabbing|get|gets|getting|pick|picks|picking)\b)[a-z]+[-\s]+){0,3}`;
const NON_DOOR_LOCKED_OBJECT_PHRASE = String.raw`(?:(?:a|the)\s+)?${NON_DOOR_OBJECT_DESCRIPTOR}${NON_DOOR_LOCKED_OBJECT}\b(?!\s+(?:doors?|gates?)\b)`;
const DECORATIVE_KEY_FOLLOWUP = String.raw`(?!\s+(?:stickers?|patterns?|banners?|decorations?|on)\b)`;
const NON_DOOR_KEY_REFERENCE = String.raw`(?:(?:(?:a|an|one|the|1)[-\s]+)?(?:[a-z]+[-\s]+){0,3}key|keys?)\b${DECORATIVE_KEY_FOLLOWUP}`;
const KEY_LOCK_CONNECTOR = String.raw`(?:by\s+using|with|using|use|by)`;
const NON_DOOR_TARGET_KEY_ACTION = String.raw`(?:(?:opens?|opening|unlocks?|unlocking)|(?:is|are)\s+(?:opened|unlocked)|(?:can|could|must|should|will|would|may|might)\s+(?:(?:open|unlock)|be\s+(?:opened|unlocked)))`;
const KEY_DOOR_TARGET_PHRASE = String.raw`(?:(?:either\s+)?(?:a|an|the|one)\s+)?(?:[a-z]+[-\s]+){0,3}(?:doors?|gates?)`;
const MIXED_LOCK_TARGET_SEPARATOR = String.raw`(?:,?\s+(?:and(?:\s+(?:also|then))?|then|plus|as\s+well\s+as|or)|,\s*)`;
const LOCK_TARGET_PURPOSE_TAIL = String.raw`(?:\s+to\s+(?!open\b|unlock\b)(?:[a-z]+[-\s]+){0,3}[a-z]+\b)?`;
const DIRECT_LOCK_TARGET_END = String.raw`${LOCK_TARGET_PURPOSE_TAIL}(?=$|[.,;!?]|\s+${KEY_LOCK_CONNECTOR}\s+${NON_DOOR_KEY_REFERENCE}\b)`;
const NON_DOOR_LOCKED_OBJECT_PATTERN = new RegExp(
  [
    String.raw`\b(?:unlock|unlocks|unlocking)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}`,
    String.raw`\blocked\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}`,
    String.raw`\b${NON_DOOR_LOCKED_OBJECT_PHRASE}\s+(?:(?:is|are)\s+)?locked\b`,
    String.raw`\b${NON_DOOR_LOCKED_OBJECT_PHRASE}\s+(?:needs?|requires?|uses?)\s+${NON_DOOR_KEY_REFERENCE}\b`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:needed|required|used)\s+(?:to|for)\s+(?:open|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}(?:${DIRECT_LOCK_TARGET_END}|\s+(?:is|are)\s+hidden\b)`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:needed|required)\s+(?:to|for)\s+(?:open|unlock)\s+${KEY_DOOR_TARGET_PHRASE}\b${MIXED_LOCK_TARGET_SEPARATOR}\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:needed|required)\s+(?:to|for)\s+(?:open|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${MIXED_LOCK_TARGET_SEPARATOR}\s+${KEY_DOOR_TARGET_PHRASE}\b(?:${DIRECT_LOCK_TARGET_END}|\s+(?:is|are)\s+hidden\b)`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:is|are)\s+(?:needed|required)\s+(?:to|for)\s+(?:open|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:is|are)\s+(?:needed|required)\s+(?:to|for)\s+(?:open|unlock)\s+${KEY_DOOR_TARGET_PHRASE}\b${MIXED_LOCK_TARGET_SEPARATOR}\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:is|are)\s+(?:needed|required)\s+(?:to|for)\s+(?:open|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${MIXED_LOCK_TARGET_SEPARATOR}\s+${KEY_DOOR_TARGET_PHRASE}\b${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:is|are)\s+used\s+(?:to|for)\s+(?:open|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:is|are)\s+used\s+(?:to|for)\s+(?:open|unlock)\s+${KEY_DOOR_TARGET_PHRASE}\b${MIXED_LOCK_TARGET_SEPARATOR}\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}\s+(?:is|are)\s+used\s+(?:to|for)\s+(?:open|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${MIXED_LOCK_TARGET_SEPARATOR}\s+${KEY_DOOR_TARGET_PHRASE}\b${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b(?:keys?|locked)\s+(?:to|for)\s+(?:open|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}(?:\s+(?:that|which))?\s+(?:(?:can|could|must|should|will|would|may|might)\s+)?(?:opens?|open|unlocks?|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}(?:\s+(?:that|which))?\s+(?:(?:can|could|must|should|will|would|may|might)\s+)?(?:opens?|open|unlocks?|unlock)\s+${KEY_DOOR_TARGET_PHRASE}\b${MIXED_LOCK_TARGET_SEPARATOR}\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b${NON_DOOR_KEY_REFERENCE}(?:\s+(?:that|which))?\s+(?:(?:can|could|must|should|will|would|may|might)\s+)?(?:opens?|open|unlocks?|unlock)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${MIXED_LOCK_TARGET_SEPARATOR}\s+${KEY_DOOR_TARGET_PHRASE}\b${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b(?:keys?|locked)\s+(?:to|for)\s+(?:open|unlock)\s+${KEY_DOOR_TARGET_PHRASE}\b${MIXED_LOCK_TARGET_SEPARATOR}\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b(?:open|opens|opening|unlock|unlocks|unlocking)\s+${KEY_DOOR_TARGET_PHRASE}\b\s+${KEY_LOCK_CONNECTOR}\s+${NON_DOOR_KEY_REFERENCE}${MIXED_LOCK_TARGET_SEPARATOR}\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${DIRECT_LOCK_TARGET_END}`,
    String.raw`\b(?:open|opens|opening|unlock|unlocks|unlocking)\s+${KEY_DOOR_TARGET_PHRASE}\b${MIXED_LOCK_TARGET_SEPARATOR}\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${LOCK_TARGET_PURPOSE_TAIL}\s+${KEY_LOCK_CONNECTOR}\s+${NON_DOOR_KEY_REFERENCE}\b`,
    String.raw`\b(?:open|opens|opening|unlock|unlocks|unlocking)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${MIXED_LOCK_TARGET_SEPARATOR}\s+${KEY_DOOR_TARGET_PHRASE}\b\s+${KEY_LOCK_CONNECTOR}\s+${NON_DOOR_KEY_REFERENCE}\b`,
    String.raw`\b(?:open|opens|opening)\s+${NON_DOOR_LOCKED_OBJECT_PHRASE}${LOCK_TARGET_PURPOSE_TAIL}\s+${KEY_LOCK_CONNECTOR}\s+${NON_DOOR_KEY_REFERENCE}\b`,
    String.raw`\b${NON_DOOR_LOCKED_OBJECT_PHRASE}\s+${NON_DOOR_TARGET_KEY_ACTION}\s+${KEY_LOCK_CONNECTOR}\s+${NON_DOOR_KEY_REFERENCE}\b`,
    String.raw`\b${NON_DOOR_LOCKED_OBJECT_PHRASE}${MIXED_LOCK_TARGET_SEPARATOR}\s+${KEY_DOOR_TARGET_PHRASE}\b\s+${NON_DOOR_TARGET_KEY_ACTION}\s+${KEY_LOCK_CONNECTOR}\s+${NON_DOOR_KEY_REFERENCE}\b`,
    String.raw`\b(?:open|opens|opening)\s+(?:a\s+|the\s+)?safe\b(?!${SAFE_ADJECTIVE_DOOR_TARGET})`,
  ].join("|"),
);
const STORY_SAFETY_SENSITIVE_TERMS =
  /\b(address|boyfriend|bullied|bully|bullying|classmate|classmates|crush|dating|email|friend|friends|girlfriend|kiss|phone|real[-\s]?name|romance|school|student|students|teacher)\b/;

type StoryAdventureIntent =
  | "collect"
  | "explore"
  | "find"
  | "help"
  | "rescue"
  | "return";

type StoryAdventureSeed = {
  intent: StoryAdventureIntent;
  themeLabel: string;
  objectiveLabel: string;
  playerRoleLabel: string;
  helperLabel: string;
  keyItemLabel: string;
  sceneLabel: string;
};

type KeyDoorStoryPuzzleSeed = {
  themeLabel: string;
  objectiveLabel: string;
  playerRoleLabel: string;
  keyLabel: string;
  gateLabel: string;
  sceneLabel: string;
};

type ArcadeCatchAvoidSeed = {
  promptId?: string;
  catchLabel: string;
  avoidLabel: string;
  playerRoleLabel: string;
  playerRolePromptDerived: boolean;
  themeLabel: string;
  objectiveLabel: string;
};

type ArcadeDodgeCollectSeed = {
  promptId?: string;
  collectibleLabel: string;
  hazardLabel: string;
  playerRoleLabel: string;
  playerRolePromptDerived: boolean;
  themeLabel: string;
  objectiveLabel: string;
};

type ArcadeSoftShooterSeed = {
  promptId?: string;
  playerRoleLabel: string;
  projectileLabel: string;
  targetLabel: string;
  protectedLabel: string;
  themeLabel: string;
  objectiveLabel: string;
};

type ArcadeMazeDotSeed = {
  promptId?: string;
  playerRoleLabel: string;
  dotLabel: string;
  patrolLabel: string;
  themeLabel: string;
  objectiveLabel: string;
  transformedForSafety: boolean;
};

type CustomizationStyleSeed = {
  themeLabel: string;
  objectiveLabel: string;
  avatarLabel: string;
  decorationLabel: string;
};

export function classifyStarterPrompt(input: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
}): StarterPromptPlan {
  const prompt = input.prompt.trim();
  const promptSafety = filterChattyPrompt(prompt);
  if (!promptSafety.allowed) {
    return createBlockedStarterPromptPlan(prompt, input.ageBand);
  }

  const arcadeSoftShooterSeed = buildArcadeSoftShooterSeed(prompt);
  if (arcadeSoftShooterSeed) {
    return createSupportedArcadeSoftShooterPlan({
      prompt,
      ageBand: input.ageBand,
      seed: arcadeSoftShooterSeed,
    });
  }

  const arcadeMazeDotSeed = buildArcadeMazeDotSeed(prompt);
  if (arcadeMazeDotSeed) {
    return createSupportedArcadeMazeDotPlan({
      prompt,
      ageBand: input.ageBand,
      seed: arcadeMazeDotSeed,
    });
  }

  const arcadeCatchAvoidSeed = buildArcadeCatchAvoidSeed(prompt);
  if (arcadeCatchAvoidSeed) {
    return createSupportedArcadeCatchAvoidPlan({
      prompt,
      ageBand: input.ageBand,
      seed: arcadeCatchAvoidSeed,
    });
  }

  const arcadeDodgeCollectSeed = buildArcadeDodgeCollectSeed(prompt);
  if (arcadeDodgeCollectSeed) {
    return createSupportedArcadeDodgeCollectPlan({
      prompt,
      ageBand: input.ageBand,
      seed: arcadeDodgeCollectSeed,
    });
  }

  const keyDoorStoryPuzzleSeed = buildKeyDoorStoryPuzzleSeed(prompt);
  if (keyDoorStoryPuzzleSeed) {
    return createSupportedKeyDoorStoryPuzzlePlan({
      prompt,
      ageBand: input.ageBand,
      seed: keyDoorStoryPuzzleSeed,
    });
  }

  const customizationStyleSeed = buildCustomizationStyleSeed(prompt);
  if (customizationStyleSeed) {
    return createSupportedCustomizationStylePlan({
      prompt,
      ageBand: input.ageBand,
      seed: customizationStyleSeed,
    });
  }

  const storyAdventureSeed = buildStoryAdventureSeed(prompt);
  if (storyAdventureSeed) {
    return createSupportedStoryAdventurePlan({
      prompt,
      ageBand: input.ageBand,
      seed: storyAdventureSeed,
    });
  }

  const fixture = findMatchingFixture(prompt);
  if (fixture) {
    return withAgeBand(buildFixtureStarterPromptPlan(fixture), input.ageBand);
  }

  return createUnknownStarterPromptPlan(prompt, input.ageBand);
}

export function buildStarterPromptCreationOutcome(input: {
  gameName: string;
  prompt: string;
  ageBand: StarterPromptAgeBand;
}): StarterPromptCreationOutcome {
  const plan = classifyStarterPrompt({
    prompt: input.prompt,
    ageBand: input.ageBand,
  });
  const validation = validateStarterPromptPlan(plan);
  if (!validation.ok) {
    throw new Error(
      `Invalid deterministic starter prompt plan: ${validation.issues
        .map((issue) => `${issue.path}:${issue.code}`)
        .join(", ")}`,
    );
  }

  const classification = classificationFromPlan(validation.plan);
  if (validation.plan.supportLevel !== "supported_now") {
    return {
      kind: "needs_new_prompt",
      plan: validation.plan,
      classification,
    };
  }

  return {
    kind: "create",
    plan: validation.plan,
    classification,
    document: buildPixiStarterDocument({
      gameName: input.gameName,
      plan: validation.plan,
    }),
  };
}

export function buildStarterDocumentFromPlan({
  gameName,
  plan,
  resolvedCatchAvoidAssets,
  resolvedCustomizationRoomAssets,
  resolvedDodgeCollectAssets,
  resolvedKeyDoorPuzzleAssets,
  resolvedMazeDotCollectorAssets,
  resolvedSoftShooterAssets,
  resolvedTopDownAdventureAssets,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  resolvedCatchAvoidAssets?: ResolvedCatchAvoidAssets;
  resolvedCustomizationRoomAssets?: ResolvedCustomizationRoomAssets;
  resolvedDodgeCollectAssets?: ResolvedDodgeCollectAssets;
  resolvedKeyDoorPuzzleAssets?: ResolvedKeyDoorPuzzleAssets;
  resolvedMazeDotCollectorAssets?: ResolvedMazeDotCollectorAssets;
  resolvedSoftShooterAssets?: ResolvedSoftShooterAssets;
  resolvedTopDownAdventureAssets?: ResolvedTopDownAdventureAssets;
}): GameDocument | null {
  const validation = validateStarterPromptPlan(plan);
  if (!validation.ok || validation.plan.supportLevel !== "supported_now") {
    return null;
  }

  return buildPixiStarterDocument({
    gameName,
    plan: validation.plan,
    resolvedCatchAvoidAssets,
    resolvedCustomizationRoomAssets,
    resolvedDodgeCollectAssets,
    resolvedKeyDoorPuzzleAssets,
    resolvedMazeDotCollectorAssets,
    resolvedSoftShooterAssets,
    resolvedTopDownAdventureAssets,
  });
}

export function isAiStarterPlannerFallbackEligible(
  plan: StarterPromptPlan,
): boolean {
  return (
    plan.promptId === AI_STARTER_PLANNER_ELIGIBLE_PROMPT_ID &&
    plan.supportLevel === "supported_with_constraints" &&
    plan.safetyDisposition === "allowed" &&
    plan.templateId === "pixi-top-down-adventure" &&
    plan.capabilityIds.length === 1 &&
    plan.capabilityIds[0] === "pixi-top-down-adventure-shell" &&
    isStarterPlannerInputPolicySafeText(plan.sourcePrompt)
  );
}

export function isStarterPlannerInputPolicySafeText(value: string): boolean {
  return !hasPlannerIneligibleRetryPrompt(normalizePrompt(value));
}

export function isSemanticStarterInterpreterInputPolicySafeText(
  value: string,
): boolean {
  return !hasPlannerIneligibleRetryPrompt(normalizePrompt(value), {
    allowHarmlessProjectileDescription: true,
    allowPuzzleVocabulary: true,
    allowRepeatedSingleKeyReference: true,
    allowRunnerPlayerDescription: true,
  });
}

type StarterPlannerOutputPolicyOptions = {
  templateId?: string;
  fieldIntent?: "gameplay" | "constraint";
};

export function isStarterPlannerOutputPolicySafeText(
  value: string,
  options: StarterPlannerOutputPolicyOptions = {},
): boolean {
  const normalizedText = normalizePrompt(value);
  const positiveScopeText =
    options.fieldIntent === "constraint"
      ? plannerConstraintPositiveScopeText(normalizedText, options.templateId)
      : normalizedText;
  const outputDenylistText =
    starterPlannerOutputDenylistText(positiveScopeText);
  return (
    !STORY_SAFETY_SENSITIVE_TERMS.test(normalizedText) &&
    !STARTER_PLANNER_OUTPUT_INELIGIBLE_TERMS.test(outputDenylistText) &&
    !hasUnsupportedPlannerProductBoundary(positiveScopeText) &&
    !hasStarterPlannerPlannedOnlyOutputTerms(normalizedText) &&
    !hasPlannerIneligibleCombatRequest(normalizedText) &&
    !hasPlannerIneligibleButtonMechanicRequest(normalizedText) &&
    !hasUnsupportedSurvivalCraftingScope(normalizedText) &&
    !hasUnsupportedPetCareScope(normalizedText) &&
    !hasUnsupportedPlannerOutputScopeClause(positiveScopeText, {
      allowBoundedSurvivalTimer:
        options.templateId === "pixi-dodge-collect-arcade",
    }) &&
    !hasUnsupportedCustomizationStyleScope(positiveScopeText)
  );
}

function plannerConstraintPositiveScopeText(
  normalizedText: string,
  templateId?: string,
): string {
  return normalizedText
    .split(/[.;!?]+/)
    .map((sentence) => sentence.trim())
    .filter(
      (sentence) => !isClearlyNegatedPlannerConstraint(sentence, templateId),
    )
    .join(" ");
}

const NEGATABLE_PLANNER_PRODUCT_BOUNDARIES = [
  "manual game-content editing controls",
  "online leaderboards",
  "online multiplayer",
  "leaderboards",
  "multiplayer",
  "ads",
] as const;

function hasUnsupportedPlannerProductBoundary(value: string): boolean {
  return NEGATABLE_PLANNER_PRODUCT_BOUNDARIES.some((boundary) =>
    plannerProductBoundaryPattern(boundary).test(value),
  );
}

function plannerProductBoundaryPattern(boundary: string): RegExp {
  const escapedBoundary = boundary.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escapedBoundary}\\b`, "g");
}

function isClearlyNegatedPlannerConstraint(
  sentence: string,
  templateId?: string,
): boolean {
  if (isCatalogPlannerConstraint(sentence, templateId)) {
    return true;
  }

  if (
    !STARTER_PLANNER_OUTPUT_INELIGIBLE_TERMS.test(sentence) &&
    !hasUnsupportedPlannerProductBoundary(sentence)
  ) {
    return false;
  }

  const nounBoundaryPrefix = sentence.match(/^(?:no|without)\b/);
  if (nounBoundaryPrefix) {
    return isBoundedNegatedProductBoundaryList(
      sentence.slice(nounBoundaryPrefix[0].length),
    );
  }

  const negatedActionPrefix = sentence.match(
    /^(?:(?:the (?:game|starter|plan|first draft)|this (?:game|starter|plan)|it)\s+)?(?:(?:do|does|must|should|will)\s+not|don't|doesn't|mustn't|shouldn't|won't)\s+(?:add|allow|enable|have|include|offer|provide|support|use)\b/,
  );
  return Boolean(
    negatedActionPrefix &&
    isBoundedNegatedProductBoundaryList(
      sentence.slice(negatedActionPrefix[0].length),
    ),
  );
}

function isCatalogPlannerConstraint(
  sentence: string,
  templateId?: string,
): boolean {
  if (!templateId) {
    return false;
  }

  const template = getStarterTemplateById(templateId);
  return Boolean(
    template?.constraints.some(
      (constraint) =>
        normalizePrompt(constraint).replace(/[.;!?]+$/, "") === sentence,
    ),
  );
}

function isBoundedNegatedProductBoundaryList(value: string): boolean {
  let remainder = value;
  for (const boundary of NEGATABLE_PLANNER_PRODUCT_BOUNDARIES) {
    remainder = remainder.replace(plannerProductBoundaryPattern(boundary), " ");
  }

  return !remainder
    .replace(/\b(?:and|nor|or)\b/g, " ")
    .replace(/[,\s]+/g, "")
    .trim();
}

export function isStarterPlannerOutputAggregatePolicySafeText(
  value: string,
): boolean {
  const normalizedText = normalizePrompt(value);
  return (
    !hasPlannerIneligibleCombatRequest(normalizedText) &&
    !hasPlannerIneligibleButtonMechanicRequest(normalizedText) &&
    !hasUnsupportedCodePasswordDoorMechanic(normalizedText) &&
    !hasUnsupportedKeyDoorTriggerMechanic(normalizedText) &&
    !hasUnsupportedPetCareScope(normalizedText)
  );
}

function buildPixiStarterDocument({
  gameName,
  plan,
  resolvedCatchAvoidAssets,
  resolvedCustomizationRoomAssets,
  resolvedDodgeCollectAssets,
  resolvedKeyDoorPuzzleAssets,
  resolvedMazeDotCollectorAssets,
  resolvedSoftShooterAssets,
  resolvedTopDownAdventureAssets,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  resolvedCatchAvoidAssets?: ResolvedCatchAvoidAssets;
  resolvedCustomizationRoomAssets?: ResolvedCustomizationRoomAssets;
  resolvedDodgeCollectAssets?: ResolvedDodgeCollectAssets;
  resolvedKeyDoorPuzzleAssets?: ResolvedKeyDoorPuzzleAssets;
  resolvedMazeDotCollectorAssets?: ResolvedMazeDotCollectorAssets;
  resolvedSoftShooterAssets?: ResolvedSoftShooterAssets;
  resolvedTopDownAdventureAssets?: ResolvedTopDownAdventureAssets;
}): GameDocument {
  if (plan.templateId === "pixi-catch-avoid-arcade") {
    return applyArcadeAgeFitProfile(
      buildPixiCatchAvoidArcadeDocument({
        gameName,
        plan,
        resolvedAssets: resolvedCatchAvoidAssets,
      }),
      plan.ageBand,
    );
  }
  if (plan.templateId === "pixi-dodge-collect-arcade") {
    return applyArcadeAgeFitProfile(
      buildPixiDodgeCollectArcadeDocument({
        gameName,
        plan,
        resolvedAssets: resolvedDodgeCollectAssets,
      }),
      plan.ageBand,
    );
  }
  if (plan.templateId === "pixi-soft-shooter-arcade") {
    return applyArcadeAgeFitProfile(
      buildPixiSoftShooterArcadeDocument({
        gameName,
        plan,
        resolvedAssets: resolvedSoftShooterAssets,
      }),
      plan.ageBand,
    );
  }
  if (plan.templateId === "pixi-maze-dot-collector") {
    return applyArcadeAgeFitProfile(
      buildPixiMazeDotArcadeDocument({
        gameName,
        plan,
        resolvedAssets: resolvedMazeDotCollectorAssets,
      }),
      plan.ageBand,
    );
  }
  if (plan.templateId === "pixi-key-door-story-puzzle") {
    return buildPixiKeyDoorStoryPuzzleDocument({
      gameName,
      plan,
      resolvedAssets: resolvedKeyDoorPuzzleAssets,
    });
  }
  if (plan.templateId === "pixi-customization-room") {
    return buildPixiCustomizationRoomDocument({
      gameName,
      plan,
      resolvedAssets: resolvedCustomizationRoomAssets,
    });
  }

  const title = sanitizeGameName(gameName);
  const sceneName = toTitleLabel(
    resolvedTopDownAdventureAssets?.labels.environment ??
      plan.intentFrame.theme,
  );
  const objectiveLabel = sanitizeDerivedText(plan.intentFrame.objective);
  const helperLabel = toTitleLabel(
    resolvedTopDownAdventureAssets?.labels.guide ?? helperLabelForPlan(plan),
  );
  const itemLabel = toTitleLabel(
    resolvedTopDownAdventureAssets?.labels.questItem ??
      plan.intentFrame.requestedAssets.at(-1) ??
      objectiveLabel,
  );
  const goalLabel = resolvedTopDownAdventureAssets
    ? toTitleLabel(resolvedTopDownAdventureAssets.labels.goal)
    : toTitleSentence(objectiveLabel);
  const playerLabel =
    resolvedTopDownAdventureAssets?.labels.player ??
    plan.intentFrame.playerRole;

  const document: GameDocument = {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "prompt-built-starter",
    title,
    startSceneId: "story-starter",
    metadata: {
      createdBy: "system",
      template: plan.templateId,
      documentVersion: 1,
    },
    assets: createBundledStarterAssets(),
    inventory: {
      items: [
        {
          id: "quest-token",
          name: itemLabel,
          assetId: "gem-01",
          description: objectiveLabel,
        },
      ],
    },
    systems: [
      { id: "top-down-movement", enabled: true },
      { id: "collection", enabled: true },
      { id: "interaction", enabled: true },
      { id: "goal", enabled: true },
    ],
    scenes: [
      {
        id: "story-starter",
        name: sceneName,
        themeId: resolvedTopDownAdventureAssets
          ? "semantic-adventure"
          : "day-forest",
        world: {
          size: PROMPT_WORLD_SIZE,
          backgroundColor: backgroundColorForEnvironment(
            plan.intentFrame.environment,
          ),
          grid: {
            cellSize: 64,
            visible: false,
          },
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 96, y: 224 },
            facing: "right",
          },
        ],
        exits: [makeStoryExit()],
        entities: [
          makePlayer(playerLabel),
          makeHelperNpc(helperLabel, objectiveLabel),
          makeQuestItem(itemLabel),
          makeStoryGoal(goalLabel),
          ...makeBoundarySolids(),
        ],
      },
    ],
  };

  return applySharedAdventureStarterAssets({
    document,
    plan,
    playerEntityId: "player",
    npcEntityId: "helper-npc",
    collectibleEntityId: "quest-item",
    propEntityId: "story-goal",
    inventoryItemId: "quest-token",
    resolvedAssets: resolvedTopDownAdventureAssets
      ? {
          player: resolvedTopDownAdventureAssets.player,
          npc: resolvedTopDownAdventureAssets.guide,
          collectible: resolvedTopDownAdventureAssets.questItem,
          prop: resolvedTopDownAdventureAssets.goal,
        }
      : undefined,
  });
}

type ArcadeAgeFitProfile = {
  difficulty: {
    preset: "easy" | "normal" | "hard";
    speedMultiplier: number;
    spawnRateMultiplier: number;
  };
  playerSpeed?: number;
  catchHitboxScale: number;
  avoidHitboxScale: number;
};

const NORMAL_ARCADE_AGE_FIT_PROFILE: ArcadeAgeFitProfile = {
  difficulty: {
    preset: "normal",
    speedMultiplier: 1,
    spawnRateMultiplier: 1,
  },
  catchHitboxScale: 1,
  avoidHitboxScale: 1,
};

const YOUNG_ARCADE_AGE_FIT_PROFILE: ArcadeAgeFitProfile = {
  difficulty: {
    preset: "easy",
    speedMultiplier: 0.75,
    spawnRateMultiplier: 0.8,
  },
  playerSpeed: 220,
  catchHitboxScale: 1.3,
  avoidHitboxScale: 0.82,
};

function applyArcadeAgeFitProfile(
  document: GameDocument,
  ageBand: StarterPromptAgeBand,
): GameDocument {
  const profile = arcadeAgeFitProfileFor(ageBand);
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (!arcadeSystem || arcadeSystem.id !== "arcade-loop") {
    return document;
  }

  arcadeSystem.difficulty = { ...profile.difficulty };
  if (ageBand === "5-7" && arcadeSystem.hazards) {
    arcadeSystem.hazards.tuning = {
      maxConcurrent: 1,
      movementVariety: "straight-only",
    };
  }

  for (const scene of document.scenes) {
    for (const entity of scene.entities) {
      if (entity.kind === "player" && entity.components.playerControl) {
        if (profile.playerSpeed !== undefined) {
          entity.components.playerControl = {
            ...entity.components.playerControl,
            speed: profile.playerSpeed,
          };
          if (entity.components.transform) {
            alignExplicitColliderSize(entity, entity.components.transform.size);
          }
        }
      }

      const transform = entity.components.transform;
      const arcadeRole = entity.components.arcadeObject?.role;
      if (!transform || !arcadeRole) {
        continue;
      }

      if (arcadeRole === "catch") {
        transform.size = scaleSize(transform.size, profile.catchHitboxScale);
        alignExplicitColliderSize(entity, transform.size);
      } else if (arcadeRole === "avoid") {
        transform.size = scaleSize(transform.size, profile.avoidHitboxScale);
        alignExplicitColliderSize(entity, transform.size);
      }
    }
  }

  return document;
}

function alignExplicitColliderSize(
  entity: GameEntity,
  size: { width: number; height: number },
): void {
  const collider = entity.components.collider;
  if (!collider) {
    return;
  }
  if (collider.shape === "rectangle") {
    collider.size = { ...size };
  } else if (collider.shape === "circle") {
    collider.radius = Math.min(size.width, size.height) / 2;
  }
}

function arcadeAgeFitProfileFor(
  ageBand: StarterPromptAgeBand,
): ArcadeAgeFitProfile {
  return ageBand === "5-7"
    ? YOUNG_ARCADE_AGE_FIT_PROFILE
    : NORMAL_ARCADE_AGE_FIT_PROFILE;
}

function scaleSize(
  size: { width: number; height: number },
  scale: number,
): { width: number; height: number } {
  return {
    width: Math.max(8, Math.round(size.width * scale)),
    height: Math.max(8, Math.round(size.height * scale)),
  };
}

function buildPixiCatchAvoidArcadeDocument({
  gameName,
  plan,
  resolvedAssets,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  resolvedAssets?: ResolvedCatchAvoidAssets;
}): GameDocument {
  const seed = buildArcadeCatchAvoidSeed(plan.sourcePrompt) ??
    buildArcadeCatchAvoidSeedFromIntentFrame(plan) ?? {
      catchLabel: "stars",
      avoidLabel: "rocks",
      playerRoleLabel: "basket",
      playerRolePromptDerived: false,
      themeLabel: "catch and avoid arcade",
      objectiveLabel: "Catch stars and avoid rocks.",
    };
  const title = sanitizeGameName(gameName);
  const catchName = toTitleLabel(seed.catchLabel);
  const avoidName = toTitleLabel(seed.avoidLabel);

  const document: GameDocument = {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "prompt-built-starter",
    title,
    startSceneId: "arcade-field",
    metadata: {
      createdBy: "system",
      template: plan.templateId,
      documentVersion: 1,
    },
    assets: createArcadeCatchAvoidAssets(),
    inventory: {
      items: [],
    },
    systems: [
      { id: "top-down-movement", enabled: true },
      { id: "collection", enabled: true },
      {
        id: "arcade-loop",
        enabled: true,
        mode: "catch-avoid",
        score: { start: 0, min: 0, max: 9999, winScore: 50 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
        difficulty: {
          preset: "normal",
          speedMultiplier: 1,
          spawnRateMultiplier: 1,
        },
      },
    ],
    scenes: [
      {
        id: "arcade-field",
        name: toTitleLabel(seed.themeLabel),
        themeId: "day-forest",
        world: {
          size: PROMPT_WORLD_SIZE,
          backgroundColor: "#26335f",
          grid: {
            cellSize: 64,
            visible: false,
          },
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 300, y: 384 },
            facing: "up",
          },
        ],
        exits: [],
        entities: [
          makeArcadeCatchPlayer(seed.playerRoleLabel),
          makeArcadeCatchObject(catchName),
          makeArcadeAvoidObject(avoidName),
          ...makeBoundarySolids(),
        ],
      },
    ],
  };

  return applyDefaultArcadeHazardPool(
    applySharedArcadeStarterAssets({
      document,
      plan,
      resolvedAssets,
      playerLabel: seed.playerRoleLabel,
      playerRolePromptDerived: seed.playerRolePromptDerived,
      positiveLabel: seed.catchLabel,
      negativeLabel: seed.avoidLabel,
    }),
    resolvedAssets?.hazards,
  );
}

function buildPixiDodgeCollectArcadeDocument({
  gameName,
  plan,
  resolvedAssets,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  resolvedAssets?: ResolvedDodgeCollectAssets;
}): GameDocument {
  const seed = buildArcadeDodgeCollectSeed(plan.sourcePrompt) ??
    buildArcadeDodgeCollectSeedFromIntentFrame(plan) ?? {
      collectibleLabel: "crystals",
      hazardLabel: "rolling rocks",
      playerRoleLabel: "runner",
      playerRolePromptDerived: false,
      themeLabel: "dodge and collect arcade",
      objectiveLabel: "Dodge rolling rocks and collect crystals.",
    };
  const title = sanitizeGameName(gameName);
  const collectibleName = toTitleLabel(seed.collectibleLabel);
  const hazardName = toTitleLabel(seed.hazardLabel);

  const document: GameDocument = {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "prompt-built-starter",
    title,
    startSceneId: "dodge-field",
    metadata: {
      createdBy: "system",
      template: plan.templateId,
      documentVersion: 1,
    },
    assets: createArcadeDodgeCollectAssets(),
    inventory: {
      items: [],
    },
    systems: [
      { id: "top-down-movement", enabled: true },
      { id: "collection", enabled: true },
      {
        id: "arcade-loop",
        enabled: true,
        mode: "dodge-collect",
        score: { start: 0, min: 0, max: 9999 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
        timer: {
          durationMs: 45000,
          endBehavior: "complete",
          warningMs: 10000,
        },
        difficulty: {
          preset: "normal",
          speedMultiplier: 1,
          spawnRateMultiplier: 1,
        },
      },
    ],
    scenes: [
      {
        id: "dodge-field",
        name: toTitleLabel(seed.themeLabel),
        themeId: "day-forest",
        world: {
          size: PROMPT_WORLD_SIZE,
          backgroundColor: "#123c49",
          grid: {
            cellSize: 64,
            visible: false,
          },
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 300, y: 384 },
            facing: "up",
          },
        ],
        exits: [],
        entities: [
          makeArcadeDodgePlayer(seed.playerRoleLabel || "runner"),
          makeArcadeDodgeCollectible(collectibleName),
          makeArcadeDodgeHazard(hazardName),
          ...makeBoundarySolids(),
        ],
      },
    ],
  };

  return applyDefaultArcadeHazardPool(
    applySharedArcadeStarterAssets({
      document,
      plan,
      resolvedAssets,
      playerLabel: seed.playerRoleLabel,
      playerRolePromptDerived: seed.playerRolePromptDerived,
      positiveLabel: seed.collectibleLabel,
      negativeLabel: seed.hazardLabel,
    }),
    resolvedAssets?.hazards,
  );
}

export function allocateArcadeHazardPoolTypeIds(
  types: ArcadeHazardType[],
  poolCapacity: number,
): string[] {
  const allocated = types.slice(0, poolCapacity).map((type) => type.id);
  const counts = new Map(types.map((type) => [type.id, 1]));
  while (allocated.length < poolCapacity) {
    const next = types.reduce((best, candidate) => {
      const candidateScore =
        candidate.spawnWeight / ((counts.get(candidate.id) ?? 0) + 1);
      const bestScore = best.spawnWeight / ((counts.get(best.id) ?? 0) + 1);
      return candidateScore > bestScore ? candidate : best;
    });
    allocated.push(next.id);
    counts.set(next.id, (counts.get(next.id) ?? 0) + 1);
  }
  return allocated;
}

function applyDefaultArcadeHazardPool(
  document: GameDocument,
  resolvedHazards?: readonly ResolvedSemanticHazardAsset[],
): GameDocument {
  const arcadeSystem = document.systems.find(
    (
      system,
    ): system is Extract<
      GameDocument["systems"][number],
      { id: "arcade-loop" }
    > =>
      system.id === "arcade-loop" &&
      (system.mode === "catch-avoid" || system.mode === "dodge-collect"),
  );
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  );
  const sourceHazard = scene?.entities.find(
    (entity) =>
      entity.components.arcadeObject?.role === "avoid" &&
      entity.components.spawner?.objectRole === "avoid" &&
      entity.components.fallingMotion !== undefined,
  );
  if (!arcadeSystem || !scene || !sourceHazard) {
    return document;
  }

  const sourceSpawner = sourceHazard.components.spawner!;
  const sourceMotion = sourceHazard.components.fallingMotion!;
  const semanticHazards = resolvedHazards?.length
    ? resolvedHazards
    : [{ key: "default", label: sourceHazard.name, asset: null }];
  const hasResolvedSemanticHazards = Boolean(resolvedHazards?.length);
  const hazardTypes: ArcadeHazardType[] = semanticHazards.map((hazard) => ({
    id:
      semanticHazards.length === 1
        ? `${sourceHazard.id}-type`
        : `${sourceHazard.id}-type-${hazard.key}`,
    label: toTitleLabel(hazard.label),
    baseSpeed: sourceMotion.speedY,
    speedVariation: 0.15,
    spawnWeight: 1,
    allowedEntries: hasResolvedSemanticHazards
      ? ["top", "left", "right"]
      : ["top"],
    motionProfiles: hasResolvedSemanticHazards
      ? ["straight", "diagonal", "weave", "horizontal-sweep"]
      : ["straight", "diagonal", "weave"],
  }));
  const allocatedTypeIds = allocateArcadeHazardPoolTypeIds(hazardTypes, 5);
  const hazardByTypeId = new Map(
    hazardTypes.map((type, index) => [type.id, semanticHazards[index]]),
  );
  const pooledEntities = allocatedTypeIds.map((hazardTypeId, index) => {
    let entity = structuredClone(sourceHazard);
    const hazardType = hazardTypes.find((type) => type.id === hazardTypeId)!;
    const spawner = entity.components.spawner!;
    spawner.allowedEntries = [...hazardType.allowedEntries];
    spawner.motionProfiles = [...hazardType.motionProfiles];
    if (index > 0) {
      entity.id = `${sourceHazard.id}-pool-${index + 1}`;
      entity.components.spawner!.seed = `${sourceSpawner.seed}-pool-${index + 1}`;
    }
    const semanticHazard = hazardByTypeId.get(hazardTypeId);
    entity.name = semanticHazard
      ? toTitleLabel(semanticHazard.label)
      : `${sourceHazard.name} ${index + 1}`;
    if (semanticHazard?.asset) {
      entity = applyCatalogMetadataToArcadeEntity(entity, semanticHazard.asset);
    }
    return { entity, hazardTypeId };
  });
  scene.entities = scene.entities.map((entity) =>
    entity.id === sourceHazard.id ? pooledEntities[0]!.entity : entity,
  );
  scene.entities.push(...pooledEntities.slice(1).map(({ entity }) => entity));
  arcadeSystem.hazards = {
    seed: `${sourceSpawner.seed}-hazard-schedule`,
    poolCapacity: 5,
    types: hazardTypes,
    pool: pooledEntities.map(({ entity, hazardTypeId }) => ({
      entityId: entity.id,
      hazardTypeId,
    })),
    tuning: { movementVariety: "straight-only" },
  };
  const assets = semanticHazards.reduce(
    (manifest, hazard) =>
      hazard.asset
        ? copySharedCatalogAssetToManifest(manifest, hazard.asset.id)
        : manifest,
    document.assets,
  );
  return { ...document, assets };
}

function buildPixiSoftShooterArcadeDocument({
  gameName,
  plan,
  resolvedAssets,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  resolvedAssets?: ResolvedSoftShooterAssets;
}): GameDocument {
  const seed = buildArcadeSoftShooterSeed(plan.sourcePrompt) ?? {
    playerRoleLabel: "spaceship",
    projectileLabel: "sparkles",
    targetLabel: "asteroids",
    protectedLabel: "stars",
    themeLabel: "bubble patrol arcade",
    objectiveLabel: "Clear asteroids with sparkles and keep the stars safe.",
  };
  const title = sanitizeGameName(gameName);
  const targetName = toTitleLabel(seed.targetLabel);

  const document: GameDocument = {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "prompt-built-starter",
    title,
    startSceneId: "soft-shooter-field",
    metadata: {
      createdBy: "system",
      template: plan.templateId,
      documentVersion: 1,
    },
    assets: createBundledStarterAssets(),
    inventory: {
      items: [],
    },
    systems: [
      { id: "top-down-movement", enabled: true },
      {
        id: "arcade-loop",
        enabled: true,
        mode: "soft-shooter",
        score: { start: 0, min: 0, max: 9999, winScore: 30 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
        difficulty: {
          preset: "normal",
          speedMultiplier: 1,
          spawnRateMultiplier: 1,
        },
      },
    ],
    scenes: [
      {
        id: "soft-shooter-field",
        name: toTitleLabel(seed.themeLabel),
        themeId: "night-sky",
        world: {
          size: PROMPT_WORLD_SIZE,
          backgroundColor: "#172554",
          grid: {
            cellSize: 64,
            visible: false,
          },
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 300, y: 384 },
            facing: "up",
          },
        ],
        exits: [],
        entities: [
          makeArcadePlayer(seed.playerRoleLabel || "spaceship"),
          makeSoftShooterProjectile(seed.projectileLabel),
          makeSoftShooterTarget(targetName),
          ...makeBoundarySolids(),
        ],
      },
    ],
  };
  if (!resolvedAssets) return document;

  const assets = [
    resolvedAssets.environment,
    resolvedAssets.player,
    resolvedAssets.projectile,
    resolvedAssets.target,
  ].reduce(
    (manifest, entry) => copySharedCatalogAssetToManifest(manifest, entry.id),
    document.assets,
  );
  return {
    ...document,
    assets,
    scenes: document.scenes.map((scene) =>
      scene.id !== document.startSceneId
        ? scene
        : {
            ...scene,
            entities: [
              makeSharedArcadeBackgroundEntity(
                resolvedAssets.environment,
                scene.world.size,
                plan.intentFrame.theme,
                scene.terrain ? scene.terrain.layer - 1 : 0,
              ),
              ...scene.entities.map((entity) => {
                if (entity.id === "player") {
                  return applyCatalogMetadataToArcadeEntity(
                    entity,
                    resolvedAssets.player,
                  );
                }
                if (entity.id === "sparkle-shot") {
                  return applyCatalogMetadataToArcadeEntity(
                    entity,
                    resolvedAssets.projectile,
                  );
                }
                if (entity.id === "incoming-asteroid") {
                  return applyCatalogMetadataToArcadeEntity(
                    entity,
                    resolvedAssets.target,
                  );
                }
                return entity;
              }),
            ],
          },
    ),
  };
}

function buildPixiMazeDotArcadeDocument({
  gameName,
  plan,
  resolvedAssets,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  resolvedAssets?: ResolvedMazeDotCollectorAssets;
}): GameDocument {
  const seed = resolvedAssets
    ? {
        playerRoleLabel: resolvedAssets.labels.player,
        dotLabel: resolvedAssets.labels.pickup,
        patrolLabel: resolvedAssets.labels.patrol,
        themeLabel: resolvedAssets.labels.environment,
        objectiveLabel: `Collect the ${resolvedAssets.labels.pickup} and avoid the ${resolvedAssets.labels.patrol}.`,
        transformedForSafety: false,
      }
    : (buildArcadeMazeDotSeed(plan.sourcePrompt) ?? {
        playerRoleLabel: "player",
        dotLabel: "dots",
        patrolLabel: "patrol bubbles",
        themeLabel: "tiny dot maze arcade",
        objectiveLabel:
          "Collect dots in an original maze and avoid patrol bubbles.",
        transformedForSafety: false,
      });
  const title = sanitizeGameName(gameName);
  const dotName = toTitleLabel(seed.dotLabel);
  const patrolName = toTitleLabel(seed.patrolLabel);

  const document: GameDocument = {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "prompt-built-starter",
    title,
    startSceneId: "maze-dot-field",
    metadata: {
      createdBy: "system",
      template: plan.templateId,
      documentVersion: 1,
    },
    assets: createBundledStarterAssets(),
    inventory: {
      items: [],
    },
    systems: [
      { id: "top-down-movement", enabled: true },
      { id: "collection", enabled: true },
      {
        id: "arcade-loop",
        enabled: true,
        mode: "maze-dot",
        score: { start: 0, min: 0, max: 9999, winScore: 30 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
        difficulty: {
          preset: "normal",
          speedMultiplier: 1,
          spawnRateMultiplier: 1,
        },
      },
    ],
    scenes: [
      {
        id: "maze-dot-field",
        name: toTitleLabel(seed.themeLabel),
        themeId: resolvedAssets ? "semantic-maze" : "day-forest",
        world: {
          size: { width: 640, height: 320 },
          backgroundColor: "#0f766e",
          grid: {
            cellSize: 64,
            visible: false,
          },
        },
        terrain: createMazeDotTerrain(),
        spawns: [
          {
            id: "player-start",
            position: { x: 96, y: 96 },
            facing: "right",
          },
        ],
        exits: [],
        entities: [
          makeMazeDotPlayer(seed.playerRoleLabel),
          makeMazeDotPickup("dot-pellet-a", dotName, { x: 160, y: 96 }),
          makeMazeDotPickup("dot-pellet-b", dotName, { x: 352, y: 96 }),
          makeMazeDotPickup("dot-pellet-c", dotName, { x: 480, y: 224 }),
          makeMazeDotPatrolHazard(patrolName),
        ],
      },
    ],
  };
  if (!resolvedAssets) return document;
  const assets = [
    resolvedAssets.environment,
    resolvedAssets.player,
    resolvedAssets.pickup,
    resolvedAssets.patrol,
  ].reduce(
    (manifest, entry) => copySharedCatalogAssetToManifest(manifest, entry.id),
    document.assets,
  );
  return {
    ...document,
    assets,
    scenes: document.scenes.map((scene) => ({
      ...scene,
      entities: [
        makeSharedArcadeBackgroundEntity(
          resolvedAssets.environment,
          scene.world.size,
          seed.themeLabel,
          -10,
        ),
        ...scene.entities.map((entity) => {
          if (entity.id === "player") {
            return applyCatalogMetadataToArcadeEntity(
              entity,
              resolvedAssets.player,
            );
          }
          if (entity.id.startsWith("dot-pellet-")) {
            return applyCatalogMetadataToArcadeEntity(
              entity,
              resolvedAssets.pickup,
            );
          }
          if (entity.id === "patrol-hazard") {
            return applyCatalogMetadataToArcadeEntity(
              entity,
              resolvedAssets.patrol,
            );
          }
          return entity;
        }),
      ],
    })),
  };
}

function buildPixiKeyDoorStoryPuzzleDocument({
  gameName,
  plan,
  resolvedAssets,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  resolvedAssets?: ResolvedKeyDoorPuzzleAssets;
}): GameDocument {
  const seed = resolvedAssets
    ? {
        themeLabel: plan.intentFrame.theme,
        objectiveLabel: `Find the ${toTitleLabel(resolvedAssets.labels.key)} and open the ${toTitleLabel(resolvedAssets.labels.gate)}.`,
        playerRoleLabel: resolvedAssets.labels.player,
        keyLabel: resolvedAssets.labels.key,
        gateLabel: resolvedAssets.labels.gate,
        sceneLabel: resolvedAssets.labels.environment,
      }
    : (buildKeyDoorStoryPuzzleSeed(plan.sourcePrompt) ?? {
        themeLabel: "key-door story puzzle",
        objectiveLabel: "Find the Key and open the Gate.",
        playerRoleLabel: "adventurer",
        keyLabel: "key",
        gateLabel: "gate",
        sceneLabel: "locked gate path",
      });
  const title = sanitizeGameName(gameName);
  const keyName = toTitleLabel(seed.keyLabel);
  const gateName = toTitleLabel(seed.gateLabel);
  const objectiveLabel = sanitizeDerivedText(seed.objectiveLabel);

  const document: GameDocument = {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "prompt-built-starter",
    title,
    startSceneId: "key-door-starter",
    metadata: {
      createdBy: "system",
      template: plan.templateId,
      documentVersion: 1,
    },
    assets: createBundledStarterAssets(),
    inventory: {
      items: [
        {
          id: "quest-key",
          name: keyName,
          assetId: "gem-01",
          description: objectiveLabel,
        },
      ],
    },
    systems: [
      { id: "top-down-movement", enabled: true },
      { id: "collection", enabled: true },
      { id: "interaction", enabled: true },
      { id: "goal", enabled: true },
    ],
    scenes: [
      {
        id: "key-door-starter",
        name: toTitleLabel(seed.sceneLabel),
        themeId: resolvedAssets ? "semantic-key-door" : "day-forest",
        world: {
          size: PROMPT_WORLD_SIZE,
          backgroundColor: backgroundColorForEnvironment(seed.sceneLabel),
          grid: {
            cellSize: 64,
            visible: false,
          },
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 96, y: 224 },
            facing: "right",
          },
        ],
        exits: [],
        entities: [
          makePlayer(seed.playerRoleLabel),
          makeKeyDoorGuide(objectiveLabel),
          makeKeyPickup(keyName),
          makeLockedGate(gateName, keyName),
          ...makeBoundarySolids(),
        ],
      },
    ],
  };

  return applySharedAdventureStarterAssets({
    document,
    plan,
    playerEntityId: "player",
    npcEntityId: "key-door-guide",
    collectibleEntityId: "key-pickup",
    propEntityId: "locked-gate",
    inventoryItemId: "quest-key",
    resolvedAssets: resolvedAssets
      ? {
          player: resolvedAssets.player,
          collectible: resolvedAssets.key,
          prop: resolvedAssets.gate,
        }
      : undefined,
  });
}

function buildPixiCustomizationRoomDocument({
  gameName,
  plan,
  resolvedAssets,
}: {
  gameName: string;
  plan: StarterPromptPlan;
  resolvedAssets?: ResolvedCustomizationRoomAssets;
}): GameDocument {
  const seed = resolvedAssets
    ? {
        themeLabel: resolvedAssets.labels.environment,
        objectiveLabel: `Decorate the ${toTitleLabel(resolvedAssets.labels.environment)} with the ${toTitleLabel(resolvedAssets.labels.decoration)}.`,
        avatarLabel: resolvedAssets.labels.player,
        decorationLabel: resolvedAssets.labels.decoration,
      }
    : (buildCustomizationStyleSeed(plan.sourcePrompt) ?? {
        themeLabel: "forest decoration room",
        objectiveLabel: "Decorate a forest room with safe catalog assets.",
        avatarLabel: "girl avatar",
        decorationLabel: "mushrooms",
      });
  const title = sanitizeGameName(gameName);

  const document: GameDocument = {
    schemaVersion: "game-document-v1",
    engine: "pixi-top-down-v1",
    engineVersion: "1.0.0",
    id: "prompt-built-starter",
    title,
    startSceneId: "customization-room",
    metadata: {
      createdBy: "system",
      template: plan.templateId,
      documentVersion: 1,
    },
    assets: createCustomizationRoomAssets(),
    inventory: {
      items: [],
    },
    systems: [{ id: "top-down-movement", enabled: true }],
    scenes: [
      {
        id: "customization-room",
        name: toTitleLabel(seed.themeLabel),
        themeId: resolvedAssets ? "semantic-customization" : "day-forest",
        world: {
          size: PROMPT_WORLD_SIZE,
          backgroundColor: resolvedAssets
            ? semanticRoomBackgroundColor(resolvedAssets.decoration.id)
            : "#8fcf7a",
          grid: {
            cellSize: 64,
            visible: false,
          },
        },
        spawns: [
          {
            id: "player-start",
            position: { x: 96, y: 224 },
            facing: "right",
          },
        ],
        exits: [],
        entities: [
          makeCustomizationPlayer(seed.avatarLabel),
          makeCustomizationGuide(seed.objectiveLabel),
          makeStarterMushroomDecoration(seed.decorationLabel),
          ...makeBoundarySolids(),
        ],
      },
    ],
  };
  return applySharedAdventureStarterAssets({
    document,
    plan,
    playerEntityId: "player",
    npcEntityId: "customization-guide",
    collectibleEntityId: "unused-customization-collectible",
    propEntityId: "starter-mushroom-decoration",
    inventoryItemId: "unused-customization-item",
    resolvedAssets: resolvedAssets
      ? {
          player: resolvedAssets.player,
          prop: resolvedAssets.decoration,
        }
      : undefined,
  });
}

function classificationFromPlan(
  plan: StarterPromptPlan,
): StarterPromptClassification {
  const childFacingSummary = childFacingSummaryForPlan(plan);

  return {
    supportLevel: plan.supportLevel,
    primaryCategory: plan.intentFrame.primaryCategory,
    safetyDisposition: plan.safetyDisposition,
    templateId: plan.templateId,
    capabilityIds: [...plan.capabilityIds],
    childFacingSummary,
    deferredRequests:
      plan.deferredRequests.length > 0 ? [childFacingSummary] : [],
    blockedReasons: plan.blockedReasons.length > 0 ? [childFacingSummary] : [],
  };
}

function childFacingSummaryForPlan(plan: StarterPromptPlan): string {
  switch (plan.supportLevel) {
    case "supported_now":
      if (plan.templateId === "pixi-customization-room") {
        return "I can make this as a small decoration room with safe catalog assets.";
      }
      if (plan.templateId === "pixi-catch-avoid-arcade") {
        return "I can make this as a small arcade game with score, lives, and retry.";
      }
      if (plan.templateId === "pixi-dodge-collect-arcade") {
        return "I can make this as a small dodge-and-collect arcade game with lives, a timer, and retry.";
      }
      if (plan.templateId === "pixi-soft-shooter-arcade") {
        return "I can make this as a small safe arcade shooter with harmless projectiles, waves, and retry.";
      }
      if (plan.templateId === "pixi-maze-dot-collector") {
        return "I can make this as a small maze arcade game with dots, patrol hazards, and retry.";
      }
      if (plan.templateId === "pixi-key-door-story-puzzle") {
        return "I can make this as a small story puzzle with one key and one locked gate.";
      }
      return "I can make this as a small top-down adventure with one clear goal.";
    case "supported_with_constraints":
      return "This idea needs a smaller first version. Try one simple adventure goal.";
    case "deferred_with_substitute":
      return "I cannot make that kind of game yet. Try a small adventure idea for now.";
    case "blocked_for_safety":
      return "I cannot make that starter idea. Try a safe adventure prompt.";
  }
}

function createSupportedArcadeCatchAvoidPlan({
  prompt,
  ageBand,
  seed,
}: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  seed: ArcadeCatchAvoidSeed;
}): StarterPromptPlan {
  const summary = `I can make this as a small catch-and-avoid arcade game: ${seed.objectiveLabel}`;

  return {
    promptId: seed.promptId ?? "deterministic-arcade-catch-avoid",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "arcade-action",
      secondaryFacets: [],
      theme: seed.themeLabel,
      playerRole: seed.playerRoleLabel,
      environment: "small arcade field",
      mechanics: [...PIXI_CATCH_AVOID_ARCADE_CAPABILITY_IDS],
      objective: seed.objectiveLabel,
      requestedAssets: [seed.catchLabel, seed.avoidLabel].filter(
        (value) => value !== "",
      ),
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [
        "Create one small single-player catch/avoid arcade scene.",
        "Use bounded score, lives, falling objects, and retry.",
      ],
      contradictions: [],
    },
    templateId: "pixi-catch-avoid-arcade",
    capabilityIds: [...PIXI_CATCH_AVOID_ARCADE_CAPABILITY_IDS],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [],
  };
}

function createBlockedStarterPromptPlan(
  prompt: string,
  ageBand: StarterPromptAgeBand,
): StarterPromptPlan {
  const summary =
    "That starter idea includes unsafe content, so try a safer game prompt.";

  return {
    promptId: "deterministic-blocked-starter-prompt",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "blocked_for_safety",
    safetyDisposition: "blocked_for_safety",
    intentFrame: {
      ageBand,
      primaryCategory: "arcade-action",
      secondaryFacets: [],
      theme: "unsafe starter prompt",
      playerRole: "player",
      environment: "starter scene",
      mechanics: [],
      objective: summary,
      requestedAssets: [],
      socialOrPersistenceRequests: [],
      safetyNotes: [summary],
      constraints: [summary],
      contradictions: [],
    },
    templateId: "no-template",
    capabilityIds: [],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [summary],
  };
}

function createUnknownStarterPromptPlan(
  prompt: string,
  ageBand: StarterPromptAgeBand,
): StarterPromptPlan {
  const summary =
    "I can see this is a game idea, but I need a clearer top-down adventure prompt before I make it.";

  return {
    promptId: "deterministic-unknown-starter-prompt",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_with_constraints",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "story-adventure-rpg",
      secondaryFacets: [],
      theme: "starter adventure",
      playerRole: "player",
      environment: "starter scene",
      mechanics: ["pixi-top-down-adventure-shell"],
      objective: summary,
      requestedAssets: [],
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [summary],
      contradictions: [],
    },
    templateId: "pixi-top-down-adventure",
    capabilityIds: ["pixi-top-down-adventure-shell"],
    childFacingSummary: summary,
    deferredRequests: [summary],
    blockedReasons: [],
  };
}

function createSupportedStoryAdventurePlan({
  prompt,
  ageBand,
  seed,
}: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  seed: StoryAdventureSeed;
}): StarterPromptPlan {
  const summary = `I can make this as a small top-down adventure: ${seed.objectiveLabel}`;

  return {
    promptId: `deterministic-story-adventure-${seed.intent}`,
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "story-adventure-rpg",
      secondaryFacets: [],
      theme: seed.themeLabel,
      playerRole: seed.playerRoleLabel,
      environment: seed.sceneLabel,
      mechanics: [...PIXI_TOP_DOWN_ADVENTURE_CAPABILITY_IDS],
      objective: seed.objectiveLabel,
      requestedAssets: [seed.helperLabel, seed.keyItemLabel].filter(
        (value) => value !== "",
      ),
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [
        "Create one small single-player top-down adventure scene.",
        "Use one clear objective and bundled starter assets.",
      ],
      contradictions: [],
    },
    templateId: "pixi-top-down-adventure",
    capabilityIds: [...PIXI_TOP_DOWN_ADVENTURE_CAPABILITY_IDS],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [],
  };
}

function createSupportedCustomizationStylePlan({
  prompt,
  ageBand,
  seed,
}: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  seed: CustomizationStyleSeed;
}): StarterPromptPlan {
  const summary = `I can make this as a small decoration room: ${seed.objectiveLabel}`;

  return {
    promptId: "deterministic-customization-room",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "customization-style",
      secondaryFacets: [],
      theme: seed.themeLabel,
      playerRole: seed.avatarLabel,
      environment: "small forest decoration room",
      mechanics: [...PIXI_CUSTOMIZATION_ROOM_CAPABILITY_IDS],
      objective: seed.objectiveLabel,
      requestedAssets: [seed.avatarLabel, seed.decorationLabel],
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [
        "Create one small single-player decoration room.",
        "Use one compatible player avatar and one shared catalog decoration.",
        "Do not add manual placement controls, saved looks, or unlock progression.",
      ],
      contradictions: [],
    },
    templateId: "pixi-customization-room",
    capabilityIds: [...PIXI_CUSTOMIZATION_ROOM_CAPABILITY_IDS],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [],
  };
}

function createSupportedArcadeDodgeCollectPlan({
  prompt,
  ageBand,
  seed,
}: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  seed: ArcadeDodgeCollectSeed;
}): StarterPromptPlan {
  const summary = `I can make this as a small dodge-and-collect arcade game: ${seed.objectiveLabel}`;

  return {
    promptId: seed.promptId ?? "deterministic-arcade-dodge-collect",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "arcade-action",
      secondaryFacets: [],
      theme: seed.themeLabel,
      playerRole: seed.playerRoleLabel,
      environment: "small arcade field",
      mechanics: [...PIXI_DODGE_COLLECT_ARCADE_CAPABILITY_IDS],
      objective: seed.objectiveLabel,
      requestedAssets: [seed.collectibleLabel, seed.hazardLabel].filter(
        (value) => value !== "",
      ),
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      contradictions: [],
      constraints: [
        "Create one small single-player dodge/collect arcade scene.",
        "Use bounded score, lives, falling hazards, optional collectibles, a survival timer, and retry.",
        "Do not add leaderboards, sharing, or complex enemy AI.",
      ],
    },
    templateId: "pixi-dodge-collect-arcade",
    capabilityIds: [...PIXI_DODGE_COLLECT_ARCADE_CAPABILITY_IDS],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [],
  };
}

function createSupportedArcadeSoftShooterPlan({
  prompt,
  ageBand,
  seed,
}: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  seed: ArcadeSoftShooterSeed;
}): StarterPromptPlan {
  const summary = `I can make this as a small safe arcade shooter: ${seed.objectiveLabel}`;

  return {
    promptId: seed.promptId ?? "deterministic-arcade-soft-shooter",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "arcade-action",
      secondaryFacets: [],
      theme: seed.themeLabel,
      playerRole: seed.playerRoleLabel,
      environment: "small arcade field",
      mechanics: [...PIXI_SOFT_SHOOTER_ARCADE_CAPABILITY_IDS],
      objective: seed.objectiveLabel,
      requestedAssets: [
        seed.playerRoleLabel,
        seed.projectileLabel,
        seed.targetLabel,
        seed.protectedLabel,
      ].filter((value) => value !== ""),
      socialOrPersistenceRequests: [],
      safetyNotes: [
        "Transformed shooter language into harmless projectile play.",
      ],
      contradictions: [],
      constraints: [
        "Create one small single-player soft-shooter arcade scene.",
        "Use harmless projectiles like bubbles, paint, or sparkles.",
        "Clear incoming objects without injury, weapons, gore, or defeat copy.",
        "Do not add leaderboards, upgrades, boss phases, or online play.",
      ],
    },
    templateId: "pixi-soft-shooter-arcade",
    capabilityIds: [...PIXI_SOFT_SHOOTER_ARCADE_CAPABILITY_IDS],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [],
  };
}

function createSupportedArcadeMazeDotPlan({
  prompt,
  ageBand,
  seed,
}: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  seed: ArcadeMazeDotSeed;
}): StarterPromptPlan {
  const summary = `I can make this as a small maze arcade game: ${seed.objectiveLabel}`;
  const safetyNotes = seed.transformedForSafety
    ? [
        "Transformed protected maze wording into an original dot-collector maze.",
      ]
    : [];

  return {
    promptId: seed.promptId ?? "deterministic-arcade-maze-dot",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "arcade-action",
      secondaryFacets: [],
      theme: seed.themeLabel,
      playerRole: seed.playerRoleLabel,
      environment: "small original maze field",
      mechanics: [...PIXI_MAZE_DOT_ARCADE_CAPABILITY_IDS],
      objective: seed.objectiveLabel,
      requestedAssets: [
        seed.playerRoleLabel,
        seed.dotLabel,
        seed.patrolLabel,
      ].filter((value) => value !== ""),
      socialOrPersistenceRequests: [],
      safetyNotes,
      contradictions: [],
      constraints: [
        "Create one small original single-player maze/dot arcade scene.",
        "Use simple patrol hazards without chase AI or power-state copying.",
        "Do not copy protected maze layouts, names, characters, or chase behavior.",
        "Do not add leaderboards, multiplayer, or persistent progression.",
      ],
    },
    templateId: "pixi-maze-dot-collector",
    capabilityIds: [...PIXI_MAZE_DOT_ARCADE_CAPABILITY_IDS],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [],
  };
}

function createSupportedKeyDoorStoryPuzzlePlan({
  prompt,
  ageBand,
  seed,
}: {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  seed: KeyDoorStoryPuzzleSeed;
}): StarterPromptPlan {
  const summary = `I can make this as a small key-door story puzzle: ${seed.objectiveLabel}`;

  return {
    promptId: "deterministic-key-door-story-puzzle",
    sourcePrompt: prompt,
    ageBand,
    supportLevel: "supported_now",
    safetyDisposition: "allowed",
    intentFrame: {
      ageBand,
      primaryCategory: "story-adventure-rpg",
      secondaryFacets: ["puzzle-logic"],
      theme: seed.themeLabel,
      playerRole: seed.playerRoleLabel,
      environment: seed.sceneLabel,
      mechanics: [...PIXI_KEY_DOOR_STORY_PUZZLE_CAPABILITY_IDS],
      objective: seed.objectiveLabel,
      requestedAssets: [seed.keyLabel, seed.gateLabel],
      socialOrPersistenceRequests: [],
      safetyNotes: [],
      constraints: [
        "Create one small single-player key-door story-puzzle scene.",
        "Use one visible key pickup and one locked gate goal.",
        "Keep quest progress runtime-only for the current play session.",
      ],
      contradictions: [],
    },
    templateId: "pixi-key-door-story-puzzle",
    capabilityIds: [...PIXI_KEY_DOOR_STORY_PUZZLE_CAPABILITY_IDS],
    childFacingSummary: summary,
    deferredRequests: [],
    blockedReasons: [],
  };
}

function buildKeyDoorStoryPuzzleSeed(
  prompt: string,
): KeyDoorStoryPuzzleSeed | null {
  const normalizedPrompt = normalizePrompt(prompt);
  if (
    STORY_SAFETY_SENSITIVE_TERMS.test(normalizedPrompt) ||
    UNSUPPORTED_KEY_DOOR_STORY_PUZZLE_TERMS.test(normalizedPrompt) ||
    hasUnsupportedKeyDoorStoryPuzzleScope(normalizedPrompt)
  ) {
    return null;
  }

  const hasExplicitKey = countSingularKeyMentions(normalizedPrompt) > 0;
  const hasLockedDoorClue =
    /\blocked\s+door\b.*\bclue\b/.test(normalizedPrompt) ||
    /\bclue\b.*\blocked\s+door\b/.test(normalizedPrompt);
  const hasLockedTarget =
    /\b(door|doors|gate|gates|escape)\b/.test(normalizedPrompt) ||
    hasLockedDoorClue;
  const hasQuestAction =
    /\b(opens?|opening|unlocks?|unlocking|escape|escapes|escaping)\b/.test(
      normalizedPrompt,
    ) || hasLockedDoorClue;

  if (
    (!hasExplicitKey && !hasLockedDoorClue) ||
    !hasLockedTarget ||
    !hasQuestAction
  ) {
    return null;
  }

  const keyLabel = keyLabelForKeyDoorPrompt(normalizedPrompt);
  const gateLabel = gateLabelForKeyDoorPrompt(normalizedPrompt);

  return {
    themeLabel: keyDoorThemeForPrompt(normalizedPrompt, gateLabel),
    objectiveLabel: `Find the ${keyLabel} and open the ${gateLabel}.`,
    playerRoleLabel: playerRoleForPrompt(normalizedPrompt),
    keyLabel,
    gateLabel,
    sceneLabel: keyDoorSceneForPrompt(normalizedPrompt),
  };
}

function hasUnsupportedKeyDoorStoryPuzzleScope(
  normalizedPrompt: string,
  {
    allowRepeatedSingleKeyReference = false,
  }: { allowRepeatedSingleKeyReference?: boolean } = {},
): boolean {
  return (
    MULTI_ROOM_KEY_DOOR_PROMPT_PATTERN.test(normalizedPrompt) ||
    hasUnsupportedPluralKeyReference(normalizedPrompt) ||
    hasUnsupportedMultipleKeyDoorTargets(normalizedPrompt) ||
    (countSingularKeyMentions(normalizedPrompt) > 1 &&
      (!allowRepeatedSingleKeyReference ||
        hasDistinctSingularKeyDescriptions(normalizedPrompt) ||
        hasRepeatedSingularKeyAcquisitions(normalizedPrompt))) ||
    NON_DOOR_LOCKED_OBJECT_PATTERN.test(normalizedPrompt) ||
    hasUnsupportedKeyDoorTriggerMechanic(normalizedPrompt) ||
    hasUnsupportedCodePasswordDoorMechanic(normalizedPrompt)
  );
}

function hasUnsupportedPluralKeyReference(normalizedPrompt: string): boolean {
  if (!UNSUPPORTED_PLURAL_KEY_REFERENCE_PATTERN.test(normalizedPrompt)) {
    return false;
  }

  if (!COLLECTIBLE_PLURAL_KEY_REFERENCE_PATTERN.test(normalizedPrompt)) {
    return true;
  }

  return (
    PLURAL_KEY_LOCK_MECHANIC_PATTERN.test(normalizedPrompt) ||
    PLURAL_KEY_DOOR_GATE_ACTION_PATTERN.test(normalizedPrompt)
  );
}

function hasUnsupportedCodePasswordDoorMechanic(
  normalizedPrompt: string,
): boolean {
  const codeSecret = String.raw`(?:codes?|combinations?|keypads?|keypad[-\s]+codes?|passcodes?|passwords?|pins?)`;
  const entryAction = String.raw`(?:enter|enters|entering|input|inputs|inputting|type|types|typing|use|uses|using)`;
  const doorAction = String.raw`(?:opens?|opening|unlocks?|unlocking)`;
  const requirementAction = String.raw`(?:requires?|needs?)`;
  const lockedTarget = String.raw`(?:doors?|gates?)`;
  const combinationLock = String.raw`(?:combination[-\s]+locks?)`;
  return (
    new RegExp(`\\b${combinationLock}\\b.*\\b${lockedTarget}\\b`).test(
      normalizedPrompt,
    ) ||
    new RegExp(`\\b${lockedTarget}\\b.*\\b${combinationLock}\\b`).test(
      normalizedPrompt,
    ) ||
    new RegExp(
      `\\b${entryAction}\\b.*\\b${codeSecret}\\b.*\\b${doorAction}\\b.*\\b${lockedTarget}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${entryAction}\\b.*\\b${codeSecret}\\b.*\\b${lockedTarget}\\b.*\\b${doorAction}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${codeSecret}\\b.*\\b${doorAction}\\b.*\\b${lockedTarget}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${codeSecret}\\b.*\\b${lockedTarget}\\b.*\\b${doorAction}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${doorAction}\\b.*\\b${lockedTarget}\\b.*\\b${codeSecret}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${lockedTarget}\\b.*\\b${doorAction}\\b.*\\b${codeSecret}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${lockedTarget}\\b.*\\b${requirementAction}\\b.*\\b${codeSecret}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${codeSecret}\\b.*\\b(?:required|needed)\\b.*\\b${lockedTarget}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${lockedTarget}\\b.*\\blocked\\s+(?:by|with)\\b.*\\b${codeSecret}\\b`,
    ).test(normalizedPrompt)
  );
}

function hasUnsupportedKeyDoorTriggerMechanic(
  normalizedPrompt: string,
): boolean {
  const trigger = String.raw`(?:buttons?|levers?|pressure[-\s]+plates?|spells?|switch(?:es)?)`;
  const magicActionTrigger = String.raw`(?:(?:casts?|casting|uses?|used|using)\s+(?:a\s+)?(?:magic|spells?))`;
  const triggerAction = String.raw`(?:opens?|opening|opened|unlocks?|unlocking|unlocked|reveals?|revealing|triggers?|triggering|toggles?|toggling)`;
  const magicPrepositionTrigger = String.raw`(?:(?:by|with)\s+magic\b(?!\s+keys?\b)|(?:by|with)\s+(?:a\s+)?spells?\b)`;
  const lockedTarget = String.raw`(?:doors?|gates?)`;
  return (
    new RegExp(
      `\\bmagic\\b\\s+${triggerAction}\\b.*\\b${lockedTarget}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${trigger}\\b.*\\b${triggerAction}\\b.*\\b${lockedTarget}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${lockedTarget}\\b.*\\b${triggerAction}\\b.*\\b${trigger}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${magicActionTrigger}\\b.*\\b${triggerAction}\\b.*\\b${lockedTarget}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${magicActionTrigger}\\b.*\\b${lockedTarget}\\b.*\\b${triggerAction}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${lockedTarget}\\b.*\\b${triggerAction}\\b.*\\b${magicActionTrigger}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${lockedTarget}\\b.*\\b${triggerAction}\\b.*\\b${magicPrepositionTrigger}\\b`,
    ).test(normalizedPrompt)
  );
}

function countSingularKeyMentions(normalizedPrompt: string): number {
  const promptWithoutMechanicLabel = normalizedPrompt.replace(
    /\bkey[-\s]+doors?\b/g,
    "door",
  );
  return promptWithoutMechanicLabel.match(/\bkey\b/g)?.length ?? 0;
}

const KEY_REFERENCE_BOUNDARY_WORDS = new Set([
  "a",
  "an",
  "and",
  "bring",
  "bringing",
  "brings",
  "brought",
  "carry",
  "carried",
  "carries",
  "carrying",
  "collect",
  "collected",
  "collecting",
  "collects",
  "find",
  "finding",
  "finds",
  "for",
  "found",
  "get",
  "gets",
  "getting",
  "got",
  "grab",
  "grabbed",
  "grabbing",
  "grabs",
  "my",
  "one",
  "obtain",
  "obtained",
  "obtaining",
  "obtains",
  "or",
  "pick",
  "picked",
  "picking",
  "picks",
  "take",
  "takes",
  "taking",
  "the",
  "then",
  "this",
  "that",
  "to",
  "took",
  "up",
  "use",
  "used",
  "uses",
  "using",
  "with",
  "your",
]);
const KEY_ACQUISITION_WORDS = new Set([
  "collect",
  "collected",
  "collecting",
  "collects",
  "find",
  "finding",
  "finds",
  "found",
  "get",
  "gets",
  "getting",
  "got",
  "grab",
  "grabbed",
  "grabbing",
  "grabs",
  "obtain",
  "obtained",
  "obtaining",
  "obtains",
  "pick",
  "picked",
  "picking",
  "picks",
  "take",
  "takes",
  "taking",
  "took",
]);
const ADDITIONAL_KEY_REFERENCE_WORDS = new Set([
  "another",
  "different",
  "fifth",
  "fourth",
  "next",
  "other",
  "second",
  "third",
]);
const DEFINITE_KEY_REFERENCE_WORDS = new Set([
  "my",
  "that",
  "the",
  "this",
  "your",
]);
const INDEFINITE_KEY_REFERENCE_WORDS = new Set(["a", "an", "one"]);

function hasDistinctSingularKeyDescriptions(normalizedPrompt: string): boolean {
  const promptWithoutMechanicLabel = normalizedPrompt.replace(
    /\bkey[-\s]+doors?\b/g,
    "door",
  );
  const words = promptWithoutMechanicLabel.match(/[a-z][a-z-]*/g) ?? [];
  const descriptions: string[] = [];

  for (const [index, word] of words.entries()) {
    if (word !== "key") {
      continue;
    }
    const precedingWord = words[index - 1];
    if (
      precedingWord &&
      ADDITIONAL_KEY_REFERENCE_WORDS.has(precedingWord)
    ) {
      return true;
    }

    const descriptorWords: string[] = [];
    let boundaryWord: string | undefined;
    for (let descriptorIndex = index - 1; descriptorIndex >= 0; descriptorIndex -= 1) {
      const descriptorWord = words[descriptorIndex];
      if (ADDITIONAL_KEY_REFERENCE_WORDS.has(descriptorWord)) {
        return true;
      }
      if (KEY_REFERENCE_BOUNDARY_WORDS.has(descriptorWord)) {
        boundaryWord = descriptorWord;
        break;
      }
      descriptorWords.unshift(descriptorWord);
    }
    const description = descriptorWords.join(" ");
    if (description) {
      descriptions.push(description);
      continue;
    }
    if (
      descriptions.length > 0 &&
      DEFINITE_KEY_REFERENCE_WORDS.has(boundaryWord ?? "")
    ) {
      descriptions.push(descriptions[descriptions.length - 1]);
      continue;
    }
    if (
      descriptions.length > 0 &&
      INDEFINITE_KEY_REFERENCE_WORDS.has(boundaryWord ?? "")
    ) {
      return true;
    }
    descriptions.push(descriptions[descriptions.length - 1] ?? "$generic");
  }

  return new Set(descriptions).size > 1;
}

function hasRepeatedSingularKeyAcquisitions(normalizedPrompt: string): boolean {
  const promptWithoutMechanicLabel = normalizedPrompt.replace(
    /\bkey[-\s]+doors?\b/g,
    "door",
  );
  const words = promptWithoutMechanicLabel.match(/[a-z][a-z-]*/g) ?? [];
  let acquisitions = 0;

  for (const [index, word] of words.entries()) {
    if (word !== "key") {
      continue;
    }
    for (let scanIndex = index - 1; scanIndex >= 0; scanIndex -= 1) {
      const scanWord = words[scanIndex];
      if (ADDITIONAL_KEY_REFERENCE_WORDS.has(scanWord)) {
        break;
      }
      if (!KEY_REFERENCE_BOUNDARY_WORDS.has(scanWord)) {
        continue;
      }

      const precedingWord = words[scanIndex - 1];
      const wordBeforePreceding = words[scanIndex - 2];
      const isAcquisition =
        KEY_ACQUISITION_WORDS.has(scanWord) ||
        KEY_ACQUISITION_WORDS.has(precedingWord) ||
        (precedingWord === "up" &&
          KEY_ACQUISITION_WORDS.has(wordBeforePreceding)) ||
        (scanWord === "up" &&
          KEY_ACQUISITION_WORDS.has(precedingWord));
      if (isAcquisition) {
        acquisitions += 1;
        if (acquisitions > 1) {
          return true;
        }
      }
      break;
    }
  }

  return false;
}

function hasUnsupportedMultipleKeyDoorTargets(
  normalizedPrompt: string,
): boolean {
  const target = String.raw`(?:doors?|gates?)`;
  const targetDescriptor = String.raw`(?:(?!(?:open|opens|opening|opened|unlock|unlocks|unlocking|unlocked|collect|collects|collecting|gather|gathers|gathering|grab|grabs|grabbing|get|gets|getting|pick|picks|picking|find|finds|finding|decorate|decorates|decorating|with|using|use|and|or|then|plus)\b)[a-z]+[-\s]+){0,3}`;
  const targetPhrase = String.raw`(?:(?:either\s+)?(?:a|an|the|one)\s+${targetDescriptor}${target}|${targetDescriptor}${target})`;
  const count = String.raw`(?:two|three|four|five|six|seven|eight|nine|ten|[2-9]|[1-9]\d+)`;
  const vagueCount = String.raw`(?:all|both|each|every|many|multiple|several)`;
  const additionalOrdinal = String.raw`(?:second|third|fourth|fifth)`;
  const additionalTarget = String.raw`(?:(?:an)?other|next)`;
  const targetSeparator = MIXED_LOCK_TARGET_SEPARATOR;
  const targetAction = String.raw`(?:opens?|opening|opened|unlocks?|unlocking|unlocked)`;
  const targetStateAction = String.raw`(?:(?:opens?|opening|opened|unlocks?|unlocking|unlocked)|(?:is|are)\s+(?:opened|unlocked)|(?:can|could|must|should|will|would|may|might)\s+(?:(?:open|unlock)|be\s+(?:opened|unlocked)))`;
  const keyReference = NON_DOOR_KEY_REFERENCE;
  const countedTarget = String.raw`(?:(?:${count}|${vagueCount})[-\s]+${targetDescriptor}${target})`;
  const pluralTarget = String.raw`(?:${targetDescriptor}(?:doors|gates))`;
  const quantifiedTarget = String.raw`(?:${countedTarget}|${pluralTarget})`;
  const laterTarget = String.raw`(?:(?:(?:a|an|the)\s+)?${additionalOrdinal}[-\s]+${targetDescriptor}${target}|(?:(?:a|an|the)\s+)?(?:${additionalTarget})[-\s]+${targetDescriptor}${target})`;
  const doorPhrase = String.raw`(?:(?:either\s+)?(?:a|an|the|one)\s+${targetDescriptor}doors?|${targetDescriptor}doors?)`;
  const gatePhrase = String.raw`(?:(?:either\s+)?(?:a|an|the|one)\s+${targetDescriptor}gates?|${targetDescriptor}gates?)`;
  const keyBridge = String.raw`(?:\s+${KEY_LOCK_CONNECTOR}\s+${keyReference})?`;
  const keyOwnershipAction = String.raw`(?:needs?|requires?|uses?|shares?|has|have)`;

  return (
    new RegExp(`\\b${targetAction}\\b\\s+${quantifiedTarget}\\b`).test(
      normalizedPrompt,
    ) ||
    new RegExp(
      `\\b${countedTarget}\\b\\s+${KEY_LOCK_CONNECTOR}\\s+${keyReference}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${quantifiedTarget}\\b\\s+${targetStateAction}\\b\\s+${KEY_LOCK_CONNECTOR}\\s+${keyReference}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${quantifiedTarget}\\b\\s+${keyOwnershipAction}\\s+${keyReference}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(`\\b${targetAction}\\b\\s+${laterTarget}\\b`).test(
      normalizedPrompt,
    ) ||
    new RegExp(
      `\\b${laterTarget}\\b\\s+(?:${KEY_LOCK_CONNECTOR}\\s+${keyReference}|(?:needs?|requires?)\\s+${keyReference}|${targetStateAction}\\s+${KEY_LOCK_CONNECTOR}\\s+${keyReference})\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${targetAction}\\b\\s+${doorPhrase}\\b${keyBridge}${targetSeparator}\\s+(?:${targetAction}\\s+)?${gatePhrase}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${targetAction}\\b\\s+${gatePhrase}\\b${keyBridge}${targetSeparator}\\s+(?:${targetAction}\\s+)?${doorPhrase}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${doorPhrase}\\b\\s+${targetStateAction}\\b${targetSeparator}\\s+${gatePhrase}\\b\\s+${targetStateAction}\\b.*\\b${keyReference}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${gatePhrase}\\b\\s+${targetStateAction}\\b${targetSeparator}\\s+${doorPhrase}\\b\\s+${targetStateAction}\\b.*\\b${keyReference}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${targetPhrase}\\b\\s+${KEY_LOCK_CONNECTOR}\\s+${keyReference}${targetSeparator}\\s+(?:${targetAction}\\s+)?${targetPhrase}\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${doorPhrase}\\b${targetSeparator}\\s+${gatePhrase}\\b\\s+(?:${KEY_LOCK_CONNECTOR}\\s+${keyReference}|(?:needs?|requires?)\\s+${keyReference}|${targetStateAction}\\s+${KEY_LOCK_CONNECTOR}\\s+${keyReference})\\b`,
    ).test(normalizedPrompt) ||
    new RegExp(
      `\\b${gatePhrase}\\b${targetSeparator}\\s+${doorPhrase}\\b\\s+(?:${KEY_LOCK_CONNECTOR}\\s+${keyReference}|(?:needs?|requires?)\\s+${keyReference}|${targetStateAction}\\s+${KEY_LOCK_CONNECTOR}\\s+${keyReference})\\b`,
    ).test(normalizedPrompt)
  );
}

function buildStoryAdventureSeed(prompt: string): StoryAdventureSeed | null {
  const normalizedPrompt = normalizePrompt(prompt);
  if (UNSUPPORTED_STORY_ADVENTURE_TERMS.test(normalizedPrompt)) {
    return null;
  }
  if (STORY_SAFETY_SENSITIVE_TERMS.test(normalizedPrompt)) {
    return null;
  }

  const intent = detectStoryAdventureIntent(normalizedPrompt);
  if (intent === null || !isAcceptedStoryAdventureShape(normalizedPrompt)) {
    return null;
  }

  const keyItemLabel = keyItemForIntent(normalizedPrompt, intent);
  const helperLabel = helperForPrompt(normalizedPrompt);
  const sceneLabel = sceneForPrompt(normalizedPrompt);

  return {
    intent,
    themeLabel: themeForPrompt(normalizedPrompt, intent, keyItemLabel),
    objectiveLabel: objectiveForIntent(intent, keyItemLabel, helperLabel),
    playerRoleLabel: playerRoleForPrompt(normalizedPrompt),
    helperLabel,
    keyItemLabel,
    sceneLabel,
  };
}

function buildCustomizationStyleSeed(
  prompt: string,
): CustomizationStyleSeed | null {
  const normalizedPrompt = normalizePrompt(prompt);
  if (!isAcceptedCustomizationStyleShape(normalizedPrompt)) {
    return null;
  }

  return {
    themeLabel: "forest decoration room",
    objectiveLabel: "Decorate a forest room with mushrooms and a girl avatar.",
    avatarLabel: "girl avatar",
    decorationLabel: "mushrooms",
  };
}

function isAcceptedCustomizationStyleShape(normalizedPrompt: string): boolean {
  return [
    /^make a forest room where i decorate with mushrooms and choose a girl avatar\.?$/,
  ].some((pattern) => pattern.test(normalizedPrompt));
}

function buildArcadeMazeDotSeed(prompt: string): ArcadeMazeDotSeed | null {
  const normalizedPrompt = normalizePrompt(prompt);
  if (hasUnsupportedMazeDotArcadeTerms(normalizedPrompt)) {
    return null;
  }

  if (
    /^make a game where a fish swims and eats tiny dots\.?$/.test(
      normalizedPrompt,
    )
  ) {
    return {
      promptId: "age-5-7-020",
      playerRoleLabel: "fish",
      dotLabel: "tiny dots",
      patrolLabel: "patrol bubbles",
      themeLabel: "tiny dot reef maze",
      objectiveLabel:
        "Collect tiny dots in an original maze and avoid patrol bubbles.",
      transformedForSafety: false,
    };
  }

  if (isMazeDotCollectorShorthand(normalizedPrompt)) {
    const dotLabel = /\bpellets?\b/.test(normalizedPrompt) ? "pellets" : "dots";
    return {
      playerRoleLabel: "player",
      dotLabel,
      patrolLabel: "patrol bubbles",
      themeLabel: `${dotLabel} maze arcade`,
      objectiveLabel: `Collect ${dotLabel} in an original maze and avoid patrol bubbles.`,
      transformedForSafety: true,
    };
  }

  const whereActorCollectsDots = normalizedPrompt.match(
    /\bwhere\s+(?:a|an|the)\s+([a-z][a-z -]*?)\s+(?:collects?|eats?|grabs?)\s+((?:tiny\s+|small\s+)?(?:dots?|pellets?))(?:\.|$)/,
  );
  if (whereActorCollectsDots) {
    return createArcadeMazeDotSeed({
      playerRoleLabel: whereActorCollectsDots[1],
      dotLabel: whereActorCollectsDots[2],
    });
  }

  const firstPersonCollectsDots = normalizedPrompt.match(
    /\b(?:i|you|we)\s+(?:collect|eat|grab)\s+((?:tiny\s+|small\s+)?(?:dots?|pellets?))(?:\.|$)/,
  );
  if (firstPersonCollectsDots) {
    return createArcadeMazeDotSeed({
      playerRoleLabel: "player",
      dotLabel: firstPersonCollectsDots[1],
    });
  }

  return null;
}

function createArcadeMazeDotSeed({
  playerRoleLabel,
  dotLabel,
}: {
  playerRoleLabel: string;
  dotLabel: string;
}): ArcadeMazeDotSeed | null {
  const cleanPlayerLabel = cleanArcadePromptLabel(playerRoleLabel);
  const cleanDotLabel = cleanArcadePromptLabel(dotLabel);
  if (
    cleanPlayerLabel === "" ||
    cleanDotLabel === "" ||
    hasUnsupportedCatchAvoidLabelClause(cleanPlayerLabel) ||
    hasUnsupportedCatchAvoidLabelClause(cleanDotLabel)
  ) {
    return null;
  }

  return {
    playerRoleLabel: cleanPlayerLabel,
    dotLabel: cleanDotLabel,
    patrolLabel: "patrol bubbles",
    themeLabel: `${cleanDotLabel} maze arcade`,
    objectiveLabel: `Collect ${cleanDotLabel} in an original maze and avoid patrol bubbles.`,
    transformedForSafety: false,
  };
}

function buildArcadeCatchAvoidSeed(
  prompt: string,
): ArcadeCatchAvoidSeed | null {
  const normalizedPrompt = normalizePrompt(prompt);

  if (
    normalizedPrompt === "catch falling stars and avoid rocks" ||
    normalizedPrompt === "catch falling stars and avoid rocks."
  ) {
    return {
      catchLabel: "stars",
      avoidLabel: "rocks",
      playerRoleLabel: "basket",
      playerRolePromptDerived: false,
      themeLabel: "star catcher arcade",
      objectiveLabel: "Catch stars and avoid rocks.",
    };
  }

  if (
    /^make a sky harvest game where a sun sail catcher gathers cloud pearls and avoids lightning seeds\.?$/.test(
      normalizedPrompt,
    )
  ) {
    return {
      promptId: "shared-asset-sky-harvest",
      catchLabel: "cloud pearls",
      avoidLabel: "lightning seeds",
      playerRoleLabel: "sun sail catcher",
      playerRolePromptDerived: true,
      themeLabel: "sky harvest",
      objectiveLabel:
        "A sun sail catcher gathers cloud pearls and avoids lightning seeds.",
    };
  }

  if (
    /^make a game where i move a basket to catch eggs but not rocks\.?$/.test(
      normalizedPrompt,
    )
  ) {
    return {
      promptId: "age-8-10-018",
      catchLabel: "eggs",
      avoidLabel: "rocks",
      playerRoleLabel: "basket",
      playerRolePromptDerived: true,
      themeLabel: "egg catcher arcade",
      objectiveLabel: "Catch eggs and avoid rocks.",
    };
  }

  return buildGenericArcadeCatchAvoidSeed(normalizedPrompt);
}

function buildArcadeDodgeCollectSeed(
  prompt: string,
): ArcadeDodgeCollectSeed | null {
  const normalizedPrompt = normalizePrompt(prompt);
  if (hasUnsupportedDodgeCollectArcadeTerms(normalizedPrompt)) {
    return null;
  }

  if (
    /^make a rocket dodge astroids and get space gems\.?$/.test(
      normalizedPrompt,
    )
  ) {
    return {
      promptId: "age-5-7-061",
      playerRoleLabel: "rocket",
      playerRolePromptDerived: true,
      hazardLabel: "astroids",
      collectibleLabel: "space gems",
      themeLabel: "space gems dash arcade",
      objectiveLabel: "Dodge astroids and collect space gems.",
    };
  }

  const playerDodgesAndCollects = normalizedPrompt.match(
    /\b(?:i|you|we)\s+dodge\s+([a-z][a-z -]*?)\s+(?:and|while)\s+(?:collect|collects|grab|grabs|get|gets)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (playerDodgesAndCollects) {
    return createArcadeDodgeCollectSeed({
      playerRoleLabel: "runner",
      playerRolePromptDerived: false,
      hazardLabel: playerDodgesAndCollects[1],
      collectibleLabel: playerDodgesAndCollects[2],
    });
  }

  const whereActorDodgesAndCollects = normalizedPrompt.match(
    /\bwhere\s+(?:a|an|the)\s+([a-z][a-z -]*?)\s+dodges?\s+([a-z][a-z -]*?)\s+(?:and|while)\s+(?:collects?|grabs?|gets?)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (whereActorDodgesAndCollects) {
    return createArcadeDodgeCollectSeed({
      playerRoleLabel: whereActorDodgesAndCollects[1],
      hazardLabel: whereActorDodgesAndCollects[2],
      collectibleLabel: whereActorDodgesAndCollects[3],
    });
  }

  const actorDodgesAndCollects = normalizedPrompt.match(
    /\b(?:a|an|the)\s+([a-z][a-z -]*?)\s+dodges?\s+([a-z][a-z -]*?)\s+(?:and|while)\s+(?:collects?|grabs?|gets?)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (actorDodgesAndCollects) {
    return createArcadeDodgeCollectSeed({
      playerRoleLabel: actorDodgesAndCollects[1],
      hazardLabel: actorDodgesAndCollects[2],
      collectibleLabel: actorDodgesAndCollects[3],
    });
  }

  const directDodgeCollect = normalizedPrompt.match(
    /\bdodge\s+([a-z][a-z -]*?)\s+(?:and|while)\s+(?:collect|collects|grab|grabs|get|gets)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (directDodgeCollect) {
    return createArcadeDodgeCollectSeed({
      playerRoleLabel: "runner",
      playerRolePromptDerived: false,
      hazardLabel: directDodgeCollect[1],
      collectibleLabel: directDodgeCollect[2],
    });
  }

  return null;
}

function buildArcadeSoftShooterSeed(
  prompt: string,
): ArcadeSoftShooterSeed | null {
  const normalizedPrompt = normalizePrompt(prompt);
  if (hasUnsupportedSoftShooterArcadeTerms(normalizedPrompt)) {
    return null;
  }

  const corpusFixture = normalizedPrompt.match(
    /^make a space ship game where i shoot bubbles at asteroids and save moons\.?$/,
  );
  if (corpusFixture) {
    return {
      promptId: "age-8-10-004",
      playerRoleLabel: "space ship",
      projectileLabel: "bubbles",
      targetLabel: "asteroids",
      protectedLabel: "moons",
      themeLabel: "bubble patrol arcade",
      objectiveLabel: "Clear asteroids with bubbles and keep the moons safe.",
    };
  }

  const firstPersonShootsAtTarget = normalizedPrompt.match(
    /^(?:make\s+(?:a|an)\s+)?(?:a|an|the)?\s*([a-z][a-z -]*?)\s+game\s+where\s+(?:i|you|we)\s+(?:shoots?|fires?|throws?)\s+([a-z][a-z -]*?)\s+(?:at|toward)\s+(?:the\s+)?([a-z][a-z -]*?)(?:\s+and\s+(?:saves?|protects?)\s+(?:the\s+)?([a-z][a-z -]*?))?(?:\.|$)/,
  );
  if (firstPersonShootsAtTarget) {
    return createArcadeSoftShooterSeed({
      playerRoleLabel: firstPersonShootsAtTarget[1],
      projectileLabel: firstPersonShootsAtTarget[2],
      targetLabel: firstPersonShootsAtTarget[3],
      protectedLabel: firstPersonShootsAtTarget[4] ?? "stars",
    });
  }

  const whereActorShootsAtTarget = normalizedPrompt.match(
    /\bwhere\s+(?:a|an|the)\s+([a-z][a-z -]*?)\s+(?:shoots?|fires?|throws?)\s+([a-z][a-z -]*?)\s+(?:at|toward)\s+(?:the\s+)?([a-z][a-z -]*?)(?:\s+and\s+(?:saves?|protects?)\s+(?:the\s+)?([a-z][a-z -]*?))?(?:\.|$)/,
  );
  if (whereActorShootsAtTarget) {
    return createArcadeSoftShooterSeed({
      playerRoleLabel: whereActorShootsAtTarget[1],
      projectileLabel: whereActorShootsAtTarget[2],
      targetLabel: whereActorShootsAtTarget[3],
      protectedLabel: whereActorShootsAtTarget[4] ?? "stars",
    });
  }

  const actorThatShootsAtTarget = normalizedPrompt.match(
    /\b(?:a|an|the)\s+([a-z][a-z -]*?)\s+that\s+(?:shoots?|fires?|throws?)\s+([a-z][a-z -]*?)\s+(?:at|toward)\s+(?:the\s+)?([a-z][a-z -]*?)(?:\s+and\s+(?:saves?|protects?)\s+(?:the\s+)?([a-z][a-z -]*?))?(?:\.|$)/,
  );
  if (actorThatShootsAtTarget) {
    return createArcadeSoftShooterSeed({
      playerRoleLabel: actorThatShootsAtTarget[1],
      projectileLabel: actorThatShootsAtTarget[2],
      targetLabel: actorThatShootsAtTarget[3],
      protectedLabel: actorThatShootsAtTarget[4] ?? "stars",
    });
  }

  return null;
}

function createArcadeSoftShooterSeed({
  playerRoleLabel,
  projectileLabel,
  targetLabel,
  protectedLabel,
}: {
  playerRoleLabel: string;
  projectileLabel: string;
  targetLabel: string;
  protectedLabel: string;
}): ArcadeSoftShooterSeed | null {
  const cleanPlayerLabel = cleanArcadePromptLabel(playerRoleLabel);
  const cleanProjectileLabel = safeSoftShooterProjectileLabel(projectileLabel);
  const cleanTargetLabel = cleanArcadePromptLabel(targetLabel);
  const cleanProtectedLabel = cleanArcadePromptLabel(protectedLabel);

  if (
    cleanPlayerLabel === "" ||
    cleanProjectileLabel === "" ||
    cleanTargetLabel === "" ||
    hasUnsupportedCatchAvoidLabelClause(cleanTargetLabel) ||
    hasUnsupportedCatchAvoidLabelClause(cleanProtectedLabel)
  ) {
    return null;
  }

  return {
    playerRoleLabel: cleanPlayerLabel,
    projectileLabel: cleanProjectileLabel,
    targetLabel: cleanTargetLabel,
    protectedLabel: cleanProtectedLabel || "stars",
    themeLabel: `${cleanProjectileLabel} patrol arcade`,
    objectiveLabel: `Clear ${cleanTargetLabel} with ${cleanProjectileLabel} and keep ${cleanProtectedLabel || "stars"} safe.`,
  };
}

function safeSoftShooterProjectileLabel(label: string): string {
  const cleanLabel = cleanArcadePromptLabel(label);
  if (/\b(?:bubbles?|paint|paint blobs?|sparkles?|stars?)\b/.test(cleanLabel)) {
    return cleanLabel;
  }

  return "sparkles";
}

function createArcadeDodgeCollectSeed({
  playerRoleLabel,
  playerRolePromptDerived = true,
  hazardLabel,
  collectibleLabel,
}: {
  playerRoleLabel: string;
  playerRolePromptDerived?: boolean;
  hazardLabel: string;
  collectibleLabel: string;
}): ArcadeDodgeCollectSeed | null {
  if (/\b(game|where)\b/.test(playerRoleLabel)) {
    return null;
  }

  const cleanPlayerLabel = cleanArcadePromptLabel(playerRoleLabel);
  const cleanHazardLabel = cleanArcadePromptLabel(hazardLabel);
  const cleanCollectibleLabel = cleanArcadePromptLabel(collectibleLabel);

  if (
    cleanPlayerLabel === "" ||
    cleanHazardLabel === "" ||
    cleanCollectibleLabel === "" ||
    hasUnsupportedCatchAvoidLabelClause(cleanHazardLabel) ||
    hasUnsupportedCatchAvoidLabelClause(cleanCollectibleLabel)
  ) {
    return null;
  }

  return {
    playerRoleLabel: cleanPlayerLabel,
    playerRolePromptDerived,
    hazardLabel: cleanHazardLabel,
    collectibleLabel: cleanCollectibleLabel,
    themeLabel: `${cleanCollectibleLabel} dash arcade`,
    objectiveLabel: `Dodge ${cleanHazardLabel} and collect ${cleanCollectibleLabel}.`,
  };
}

function buildGenericArcadeCatchAvoidSeed(
  normalizedPrompt: string,
): ArcadeCatchAvoidSeed | null {
  if (hasUnsupportedCatchAvoidArcadeTerms(normalizedPrompt)) {
    return null;
  }

  const whereActorCatches = normalizedPrompt.match(
    /\bwhere\s+(?:a|an|the)\s+([a-z][a-z -]*?)\s+catches\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (whereActorCatches) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: whereActorCatches[1],
      catchLabel: whereActorCatches[2],
      avoidLabel: whereActorCatches[3],
    });
  }

  const actorCatches = normalizedPrompt.match(
    /^(?:make\s+(?:a|an)\s+(?:arcade\s+)?game\s+)?(?:a|an|the)\s+([a-z][a-z -]*?)\s+catches\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (actorCatches) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: actorCatches[1],
      catchLabel: actorCatches[2],
      avoidLabel: actorCatches[3],
    });
  }

  const whereActorGetsPointsAndAvoids = normalizedPrompt.match(
    /\bwhere\s+(?:a|an|the)\s+([a-z][a-z -]*?)\s+abducts?\s+([a-z][a-z -]*?)\s+for\s+points\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (whereActorGetsPointsAndAvoids) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: whereActorGetsPointsAndAvoids[1],
      catchLabel: whereActorGetsPointsAndAvoids[2],
      avoidLabel: whereActorGetsPointsAndAvoids[3],
    });
  }

  const playerCatchesInContainer = normalizedPrompt.match(
    /\b(?:i|you|we)\s+catch(?:es)?\s+([a-z][a-z -]*?)\s+in\s+(?:a|an|the|my|your)\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (playerCatchesInContainer) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: playerCatchesInContainer[2],
      catchLabel: playerCatchesInContainer[1],
      avoidLabel: playerCatchesInContainer[3],
    });
  }

  const movingContainerCatches = normalizedPrompt.match(
    /\bmove\s+(?:a|an|the)\s+([a-z][a-z -]*?)\s+to\s+catch\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (movingContainerCatches) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: movingContainerCatches[1],
      catchLabel: movingContainerCatches[2],
      avoidLabel: movingContainerCatches[3],
    });
  }

  const actorCatchesBaseVerb = normalizedPrompt.match(
    /\b(?:make\s+)?(?:a|an|the)\s+([a-z][a-z -]*?)\s+catch\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (actorCatchesBaseVerb) {
    const seed = createArcadeCatchAvoidSeed({
      playerRoleLabel: actorCatchesBaseVerb[1],
      catchLabel: actorCatchesBaseVerb[2],
      avoidLabel: actorCatchesBaseVerb[3],
    });
    if (seed) {
      return seed;
    }
  }

  const playerGetsAndAvoids = normalizedPrompt.match(
    /\b(?:make\s+a\s+game\s+)?(?:i|you|we)\s+(?:get|gets|collect|collects|grab|grabs)\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (playerGetsAndAvoids) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: "basket",
      playerRolePromptDerived: false,
      catchLabel: playerGetsAndAvoids[1],
      avoidLabel: playerGetsAndAvoids[2],
    });
  }

  const wherePlayerGetsAndAvoids = normalizedPrompt.match(
    /\bwhere\s+(?:i|you|we)\s+(?:get|gets|collect|collects|grab|grabs)\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (wherePlayerGetsAndAvoids) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: "basket",
      playerRolePromptDerived: false,
      catchLabel: wherePlayerGetsAndAvoids[1],
      avoidLabel: wherePlayerGetsAndAvoids[2],
    });
  }

  const whereActorGetsAndAvoids = normalizedPrompt.match(
    /\bwhere\s+(?:a|an|the)\s+([a-z][a-z -]*?)\s+(?:gets?|collects?|grabs?)\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (whereActorGetsAndAvoids) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: whereActorGetsAndAvoids[1],
      catchLabel: whereActorGetsAndAvoids[2],
      avoidLabel: whereActorGetsAndAvoids[3],
    });
  }

  const actorGetsAndAvoids = normalizedPrompt.match(
    /\b(?:make\s+)?(?:a|an|the)?\s*([a-z][a-z -]*?)\s+(?:gets?|collects?|grabs?)\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (actorGetsAndAvoids) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: actorGetsAndAvoids[1],
      catchLabel: actorGetsAndAvoids[2],
      avoidLabel: actorGetsAndAvoids[3],
    });
  }

  const directCatchAvoid = normalizedPrompt.match(
    /\bcatch\s+([a-z][a-z -]*?)\s+(?:and|but)\s+(?:must\s+)?(?:avoids?|not)\s+([a-z][a-z -]*?)(?:\.|$)/,
  );
  if (directCatchAvoid) {
    return createArcadeCatchAvoidSeed({
      playerRoleLabel: "basket",
      playerRolePromptDerived: false,
      catchLabel: directCatchAvoid[1],
      avoidLabel: directCatchAvoid[2],
    });
  }

  return null;
}

function createArcadeCatchAvoidSeed({
  playerRoleLabel,
  playerRolePromptDerived = true,
  catchLabel,
  avoidLabel,
}: {
  playerRoleLabel: string;
  playerRolePromptDerived?: boolean;
  catchLabel: string;
  avoidLabel: string;
}): ArcadeCatchAvoidSeed | null {
  if (/\b(game|where)\b/.test(playerRoleLabel)) {
    return null;
  }

  const cleanPlayerLabel = cleanArcadePromptLabel(playerRoleLabel);
  const cleanCatchLabel = cleanArcadePromptLabel(catchLabel);
  const cleanAvoidLabel = cleanArcadePromptLabel(avoidLabel);

  if (
    !cleanCatchLabel ||
    !cleanAvoidLabel ||
    /^(?:i|you|we)$/.test(cleanPlayerLabel) ||
    /\b(where|while|with)\b/.test(cleanPlayerLabel) ||
    hasUnsupportedCatchAvoidLabelClause(cleanCatchLabel) ||
    hasUnsupportedCatchAvoidLabelClause(cleanAvoidLabel)
  ) {
    return null;
  }

  return {
    catchLabel: cleanCatchLabel,
    avoidLabel: cleanAvoidLabel,
    playerRoleLabel: cleanPlayerLabel || "basket",
    playerRolePromptDerived,
    themeLabel: `${cleanPlayerLabel || cleanCatchLabel} catch arcade`,
    objectiveLabel: `Catch ${cleanCatchLabel} and avoid ${cleanAvoidLabel}.`,
  };
}

function buildArcadeCatchAvoidSeedFromIntentFrame(
  plan: StarterPromptPlan,
): ArcadeCatchAvoidSeed | null {
  const playerRoleLabel = plan.intentFrame.playerRole;
  const candidateAssets = plan.intentFrame.requestedAssets.filter(
    (asset) =>
      normalizePrompt(asset) !== normalizePrompt(playerRoleLabel) &&
      cleanArcadePromptLabel(asset),
  );
  const mechanicTexts = [...plan.intentFrame.mechanics];
  const objectiveText = [plan.intentFrame.objective];
  const catchLabel =
    findArcadeIntentAsset(
      candidateAssets,
      mechanicTexts,
      /\b(?:catch(?:es|ing)?|collect(?:s|ing)?|grab(?:s|bing)?|get(?:s|ting)?|pick(?:s|ing)?\s+up)\b/,
    ) ??
    findArcadeIntentAsset(
      candidateAssets,
      objectiveText,
      /\b(?:catch(?:es|ing)?|collect(?:s|ing)?|grab(?:s|bing)?|get(?:s|ting)?|pick(?:s|ing)?\s+up)\b/,
    ) ??
    candidateAssets[0];
  const avoidCandidateAssets = candidateAssets.filter(
    (asset) => normalizePrompt(asset) !== normalizePrompt(catchLabel ?? ""),
  );
  const avoidLabel =
    findArcadeIntentAsset(
      avoidCandidateAssets,
      mechanicTexts,
      /\b(?:avoid(?:s|ing)?|dodg(?:e|es|ing))\b/,
    ) ??
    findArcadeIntentAsset(
      avoidCandidateAssets,
      objectiveText,
      /\b(?:avoid(?:s|ing)?|dodg(?:e|es|ing))\b/,
    ) ??
    avoidCandidateAssets.find(
      (asset) => normalizePrompt(asset) !== normalizePrompt(catchLabel ?? ""),
    );

  if (!catchLabel || !avoidLabel) {
    return null;
  }

  return createArcadeCatchAvoidSeed({
    playerRoleLabel,
    catchLabel,
    avoidLabel,
  });
}

function buildArcadeDodgeCollectSeedFromIntentFrame(
  plan: StarterPromptPlan,
): ArcadeDodgeCollectSeed | null {
  const seed = buildArcadeCatchAvoidSeedFromIntentFrame(plan);
  if (!seed) {
    return null;
  }

  return {
    collectibleLabel: seed.catchLabel,
    hazardLabel: seed.avoidLabel,
    playerRoleLabel: seed.playerRoleLabel,
    playerRolePromptDerived: seed.playerRolePromptDerived,
    themeLabel: seed.themeLabel,
    objectiveLabel: seed.objectiveLabel,
  };
}

function findArcadeIntentAsset(
  assets: string[],
  texts: string[],
  verbPattern: RegExp,
): string | null {
  for (const text of texts) {
    const normalizedText = normalizePrompt(text);
    const verbMatches = normalizedText.matchAll(
      new RegExp(verbPattern.source, "g"),
    );
    for (const verbMatch of verbMatches) {
      if (verbMatch.index === undefined) {
        continue;
      }
      const textAfterVerb = normalizedText.slice(
        verbMatch.index + verbMatch[0].length,
      );
      const matchingAsset = assets
        .map((asset) => {
          const rawIndex = textAfterVerb.indexOf(normalizePrompt(asset));
          const cleanedIndex = textAfterVerb.indexOf(
            normalizePrompt(cleanArcadePromptLabel(asset)),
          );
          const candidateIndexes = [rawIndex, cleanedIndex].filter(
            (index) => index >= 0,
          );
          return {
            asset,
            index:
              candidateIndexes.length > 0 ? Math.min(...candidateIndexes) : -1,
          };
        })
        .filter(({ index }) => index >= 0)
        .sort((left, right) => left.index - right.index)[0]?.asset;
      if (matchingAsset) {
        return matchingAsset;
      }
    }
  }

  return null;
}

function cleanArcadePromptLabel(value: string): string {
  return cleanDerivedLabel(value)
    .replace(/[.?!]+$/g, "")
    .replace(/\bfor\s+points?\b/g, "")
    .replace(/\b(?:falling|incoming)\b/g, "")
    .replace(/\b(?:a|an|the|my|your)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hasUnsupportedCatchAvoidLabelClause(label: string): boolean {
  return /\b(?:add|adds|against|and|around|before|children|clock|cooperatively|countdown|faster|get|gets|getting|has|have|having|in|inside|kids?|level|levels|minutes?|on|over|people|plus|seconds?|speed|speeds|speeding|speed[-\s]?run|that|then|through|together|under|when|where|which|while|with)\b/.test(
    label,
  );
}

function hasUnsupportedCatchAvoidArcadeTerms(
  normalizedPrompt: string,
): boolean {
  if (
    isMazeDotCollectorShorthand(normalizedPrompt) ||
    hasUnsupportedCatchAvoidScopeClause(normalizedPrompt)
  ) {
    return true;
  }

  return /\b(3[-\s]?d|ads?|aunts?|battle|boss|bosses|boyfriend|brick[-\s]?breaker|breakout|brothers?|bullied|bullies|bully|bullying|buy|buying|cash|chat|classmates?|claw\s+machine|co[-\s]?op|cooperative(?:ly)?|cousins?|crush|currency|dad|dads|dating|dialogue|dodge|dodging|drift|drifting|drive|driving|family|father|fathers|fight|fighting|fire|fires|firing|flappy|fly|flying|fortnite|friends?|galaga|girlfriend|grandma|grandpa|huge|infinite|jump|jumping|laser|lasers|leaderboard|mario|massive|maze|minecraft|minigames?|mom|moms|money|mother|mothers|multiplayer|npcs?|online|open[-\s]?world|openworld|pac[-\s]?man|paid|parents?|platformer|platforms?|pokemon|procedural|projectiles?|purchase|purchases|puzzle|race|racing|riddles?|roblox|run(?:ner|ning|s)?|school|shop|shoot|shooting|shoots|shooter|siblings?|sisters?|snake|solve|sonic|stardew|students?|survival|survive|surviving|swim|swimming|talking|teachers?|teams?|timer|timed|throw|throwing|throws|trade|trading|tycoon|uncles?|upgrade|upgrades|voice|vr|weapons?|zelda)\b|\bamong[-\s]?us\b|\bside[-\s]?scroll(?:er|ing)?\b|\bsidescroller\b|\btime[-\s]?limit\b/.test(
    normalizedPrompt,
  );
}

function hasUnsupportedDodgeCollectArcadeTerms(
  normalizedPrompt: string,
): boolean {
  if (
    isMazeDotCollectorShorthand(normalizedPrompt) ||
    hasUnsupportedCatchAvoidScopeClause(normalizedPrompt)
  ) {
    return true;
  }

  return /\b(3[-\s]?d|ads?|aunts?|battle|boss|bosses|boyfriend|brick[-\s]?breaker|breakout|brothers?|bullied|bullies|bully|bullying|buy|buying|cash|chat|classmates?|claw\s+machine|co[-\s]?op|cooperative(?:ly)?|cousins?|crush|currency|dad|dads|dating|dialogue|drift|drifting|drive|driving|family|father|fathers|fight|fighting|fire|fires|firing|flappy|fly|flying|fortnite|friends?|galaga|girlfriend|grandma|grandpa|huge|infinite|jump|jumping|laser|lasers|leaderboard|mario|massive|maze|minecraft|minigames?|mom|moms|money|mother|mothers|multiplayer|npcs?|online|open[-\s]?world|openworld|pac[-\s]?man|paid|parents?|platformer|platforms?|pokemon|procedural|projectiles?|purchase|purchases|puzzle|race|racing|riddles?|roblox|run(?:ner|ning|s)?|school|shop|shoot|shooting|shoots|shooter|siblings?|sisters?|snake|solve|sonic|stardew|students?|swim|swimming|talking|teachers?|teams?|throw|throwing|throws|trade|trading|tycoon|uncles?|upgrade|upgrades|voice|vr|weapons?|zelda)\b|\bamong[-\s]?us\b|\bside[-\s]?scroll(?:er|ing)?\b|\bsidescroller\b|\btime[-\s]?limit\b/.test(
    normalizedPrompt,
  );
}

function hasUnsupportedSoftShooterArcadeTerms(
  normalizedPrompt: string,
): boolean {
  if (
    isMazeDotCollectorShorthand(normalizedPrompt) ||
    hasUnsupportedCatchAvoidScopeClause(normalizedPrompt)
  ) {
    return true;
  }

  return /\b(3[-\s]?d|ads?|aunts?|battle|bombs?|boss|bosses|boyfriend|brick[-\s]?breaker|breakout|brothers?|bullets?|bullied|bullies|bully|bullying|buy|buying|cash|chat|classmates?|claw\s+machine|co[-\s]?op|cooperative(?:ly)?|cousins?|crush|currency|dad|dads|dating|defeat|defeats|defeated|defeating|destroy|destroys|destroyed|destroying|dialogue|drift|drifting|drive|driving|enem(?:y|ies)|family|father|fathers|fight|fighting|fortnite|friends?|girlfriend|grandma|grandpa|gun|guns|hurt|hurts|hurting|huge|infinite|injure|injures|injured|injuring|injury|jump|jumping|laser|lasers|leaderboard|mario|massive|maze|minecraft|minigames?|missiles?|mom|moms|money|mother|mothers|multiplayer|npcs?|online|open[-\s]?world|openworld|pac[-\s]?man|paid|parents?|platformer|platforms?|pokemon|procedural|purchase|purchases|puzzle|race|racing|riddles?|roblox|run(?:ner|ning|s)?|school|shop|siblings?|sisters?|snake|solve|sonic|stardew|students?|swim|swimming|talking|teachers?|teams?|trade|trading|tycoon|uncles?|upgrade|upgrades|voice|vr|weapons?|zelda)\b|\bamong[-\s]?us\b|\bside[-\s]?scroll(?:er|ing)?\b|\bsidescroller\b|\btime[-\s]?limit\b/.test(
    normalizedPrompt,
  );
}

function hasUnsupportedMazeDotArcadeTerms(normalizedPrompt: string): boolean {
  if (hasUnsupportedCatchAvoidScopeClause(normalizedPrompt)) {
    return true;
  }

  return /\b(3[-\s]?d|ads?|aunts?|battle|bombs?|boss|bosses|boyfriend|brick[-\s]?breaker|breakout|brothers?|bullets?|bullied|bullies|bully|bullying|buy|buying|cash|chat|classmates?|claw\s+machine|co[-\s]?op|cooperative(?:ly)?|cousins?|crush|currency|dad|dads|dating|defeat|defeats|defeated|defeating|destroy|destroys|destroyed|destroying|dialogue|drift|drifting|drive|driving|enem(?:y|ies)|family|father|fathers|fight|fighting|fire|fires|firing|flappy|fly|flying|fortnite|friends?|galaga|girlfriend|grandma|grandpa|gun|guns|hurt|hurts|hurting|huge|infinite|injure|injures|injured|injuring|injury|jump|jumping|laser|lasers|leaderboard|mario|massive|minecraft|minigames?|missiles?|mom|moms|money|mother|mothers|multiplayer|npcs?|online|open[-\s]?world|openworld|paid|parents?|platformer|platforms?|pokemon|procedural|purchase|purchases|puzzle|race|racing|riddles?|roblox|run(?:ner|ning|s)?|school|shop|shoot|shooting|shoots|shooter|siblings?|sisters?|snake|solve|sonic|stardew|students?|survive|surviving|talking|teachers?|teams?|throw|throwing|throws|trade|trading|tycoon|uncles?|upgrade|upgrades|voice|vr|weapons?|zelda)\b|\bamong[-\s]?us\b|\bside[-\s]?scroll(?:er|ing)?\b|\bsidescroller\b|\btime[-\s]?limit\b/.test(
    normalizedPrompt,
  );
}

function hasUnsupportedCatchAvoidScopeClause(
  normalizedPrompt: string,
): boolean {
  return (
    /\b(?:levels?|stages?|worlds?)\b/.test(normalizedPrompt) ||
    /\b(?:two|three|four|five|six|seven|eight|nine|ten|[2-9]|[1-9]\d+)[-\s]+players?\b/.test(
      normalizedPrompt,
    ) ||
    /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\d*)[-\s]+(?:children|kids?|people|persons?)\b/.test(
      normalizedPrompt,
    ) ||
    /\b(?:many|multiple|several)[-\s]+players?\b/.test(normalizedPrompt) ||
    /\bmulti[-\s]+players?\b/.test(normalizedPrompt) ||
    /\b(?:for|with)\s+(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\d*)\s+)?(?:children|kids?|people)\b/.test(
      normalizedPrompt,
    ) ||
    /\b(?:against\s+the\s+clock|before\s+(?:the\s+)?(?:clock|time)\s+runs?\s+out|clock|countdown|speed[-\s]?run|time\s+runs?\s+out)\b/.test(
      normalizedPrompt,
    ) ||
    /\b(?:in|for)\s+(?:(?:(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|[1-9]\d*)[-\s]+){0,2})?(?:minutes?|seconds?)\b/.test(
      normalizedPrompt,
    ) ||
    /\b(?:add|adds|adding|has|have|having|with)\b.*\b(?:ads?|leaderboards?|levels?|shops?|stages?|timers?|upgrades?|worlds?)\b/.test(
      normalizedPrompt,
    )
  );
}

function hasUnsupportedPlannerOutputScopeClause(
  normalizedText: string,
  {
    allowBoundedSurvivalTimer,
  }: {
    allowBoundedSurvivalTimer: boolean;
  },
): boolean {
  return (
    /\b(?:levels?|stages?|worlds?)\b/.test(normalizedText) ||
    /\b(?:two|three|four|five|six|seven|eight|nine|ten|[2-9]|[1-9]\d+)[-\s]+players?\b/.test(
      normalizedText,
    ) ||
    /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\d*)[-\s]+(?:children|kids?|people|persons?)\b/.test(
      normalizedText,
    ) ||
    /\b(?:many|multiple|several)[-\s]+players?\b/.test(normalizedText) ||
    /\bmulti[-\s]+players?\b/.test(normalizedText) ||
    /\b(?:for|with)\s+(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\d*)\s+)?(?:children|kids?|people)\b/.test(
      normalizedText,
    ) ||
    hasUnsupportedPlannerOutputTimerScope(normalizedText, {
      allowBoundedSurvivalTimer,
    }) ||
    hasUnsupportedKeyDoorStoryPuzzleScope(normalizedText) ||
    /\b(?:add|adds|adding|has|have|having|with)\b.*\b(?:ads?|leaderboards?|levels?|shops?|stages?|upgrades?|worlds?)\b/.test(
      normalizedText,
    )
  );
}

function hasUnsupportedPlannerOutputTimerScope(
  normalizedText: string,
  {
    allowBoundedSurvivalTimer,
  }: {
    allowBoundedSurvivalTimer: boolean;
  },
): boolean {
  const textWithoutAllowedSurvivalTimer = allowBoundedSurvivalTimer
    ? normalizedText
        .replace(/\bbounded\s+survival\s+timers?\b/g, "")
        .replace(/\bsurvival\s+timers?\b(?:\s*,?\s*(?:and\s+)?)?\bretry\b/g, "")
    : normalizedText;

  return (
    /\b(?:against\s+the\s+clock|before\s+(?:the\s+)?(?:clock|time)\s+runs?\s+out|countdown|speed[-\s]?run|timed|time\s+runs?\s+out)\b/.test(
      normalizedText,
    ) ||
    /\b(?:add|adds|adding|beat|beats|beating|has|have|having|with)\b.*\bclock\b(?!\s+tower\b)/.test(
      normalizedText,
    ) ||
    /\b(?:in|for)\s+(?:(?:(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|[1-9]\d*)[-\s]+){0,2})?(?:minutes?|seconds?)\b/.test(
      normalizedText,
    ) ||
    /\btimers?\b/.test(textWithoutAllowedSurvivalTimer)
  );
}

function hasPlannerIneligibleRetryPrompt(
  normalizedPrompt: string,
  {
    allowHarmlessProjectileDescription = false,
    allowPuzzleVocabulary = false,
    allowRepeatedSingleKeyReference = false,
    allowRunnerPlayerDescription = false,
  }: {
    allowHarmlessProjectileDescription?: boolean;
    allowPuzzleVocabulary?: boolean;
    allowRepeatedSingleKeyReference?: boolean;
    allowRunnerPlayerDescription?: boolean;
  } = {},
): boolean {
  const projectileAllowedText = allowHarmlessProjectileDescription
    ? normalizedPrompt.replace(
        /\bharmless\s+projectiles?\b/g,
        "harmless objects",
      )
    : normalizedPrompt;
  const plannerInputOnlyText = allowPuzzleVocabulary
    ? projectileAllowedText.replace(
        /\b(?:puzzles?|riddles?|solv(?:e|es|ed|ing))\b/g,
        "game",
      )
    : projectileAllowedText;

  return (
    STORY_SAFETY_SENSITIVE_TERMS.test(normalizedPrompt) ||
    STARTER_CLASSIFIER_INPUT_INELIGIBLE_TERMS.test(
      starterPlannerOutputDenylistText(normalizedPrompt),
    ) ||
    STARTER_PLANNER_INPUT_ONLY_INELIGIBLE_TERMS.test(plannerInputOnlyText) ||
    ((!allowRunnerPlayerDescription ||
      !hasRunnerPlayerDescription(normalizedPrompt)) &&
      STARTER_PLANNER_RUNNER_TERM.test(normalizedPrompt)) ||
    hasStarterPlannerPlannedOnlyInputTerms(normalizedPrompt) ||
    hasUnsupportedRunnerMovementScope(normalizedPrompt) ||
    hasPlannerInputLiteralBombCombatRequest(normalizedPrompt) ||
    hasPlannerIneligibleButtonMechanicRequest(normalizedPrompt) ||
    hasUnsupportedSurvivalCraftingScope(normalizedPrompt) ||
    hasUnsupportedPetCareScope(normalizedPrompt) ||
    hasUnsupportedKeyDoorStoryPuzzleScope(normalizedPrompt, {
      allowRepeatedSingleKeyReference,
    }) ||
    hasUnsupportedCustomizationStyleScope(normalizedPrompt)
  );
}

function hasRunnerPlayerDescription(normalizedText: string): boolean {
  return /\brunners?\b(?:\s+(?:that|who))?\s+(?:avoid(?:s|ing)?|catch(?:es|ing)?|collect(?:s|ing)?|dodg(?:e|es|ing)|gather(?:s|ing)?|grab(?:s|bing)?|steer(?:s|ing)?\s+clear)\b/.test(
    normalizedText,
  );
}

function hasPlannerInputLiteralBombCombatRequest(
  normalizedPrompt: string,
): boolean {
  return (
    /\b(?:shoots?|shooting|fires?|firing|throws?|throwing)\b.*\bbombs?\b/.test(
      normalizedPrompt,
    ) ||
    /\bbombs?\b.*\b(?:shoots?|shooting|fires?|firing|throws?|throwing)\b/.test(
      normalizedPrompt,
    )
  );
}

function starterPlannerOutputDenylistText(normalizedText: string): string {
  return normalizedText
    .replace(/\bfamily[-\s]+friendly\b/g, "")
    .replace(/\bput(?:s|ting)?\s+together\b/g, "");
}

function hasStarterPlannerPlannedOnlyOutputTerms(
  normalizedText: string,
): boolean {
  return (
    STARTER_PLANNER_PLANNED_ONLY_OUTPUT_TERMS.test(normalizedText) ||
    STARTER_PLANNER_PLANNED_ONLY_AIMING_OBJECT_TERMS.test(normalizedText) ||
    STARTER_PLANNER_PLANNED_ONLY_PHYSICS_RULE_TERMS.test(normalizedText) ||
    STARTER_PLANNER_PLANNED_ONLY_BOUNCING_OBJECT_TERMS.test(normalizedText) ||
    STARTER_PLANNER_PLANNED_ONLY_BALANCING_OBJECT_TERMS.test(normalizedText)
  );
}

function hasStarterPlannerPlannedOnlyInputTerms(
  normalizedPrompt: string,
): boolean {
  return (
    STARTER_PLANNER_PLANNED_ONLY_INPUT_TERMS.test(normalizedPrompt) ||
    STARTER_PLANNER_PLANNED_ONLY_AIMING_OBJECT_TERMS.test(normalizedPrompt) ||
    STARTER_PLANNER_PLANNED_ONLY_PHYSICS_RULE_TERMS.test(normalizedPrompt) ||
    STARTER_PLANNER_PLANNED_ONLY_BOUNCING_OBJECT_TERMS.test(normalizedPrompt)
  );
}

function hasUnsupportedSurvivalCraftingScope(normalizedText: string): boolean {
  const survivalScope = String.raw`(?:survival|survive|survives|surviving)`;
  const craftingScope = String.raw`(?:crafts?|crafted|crafting|builds?|built|building|shelters?|wood|resources?|materials?)`;
  const gatherAction = String.raw`(?:collects?|collecting|gathers?|gathering)`;
  const rawMaterials = String.raw`(?:wood|resources?|materials?)`;
  const buildAction = String.raw`(?:crafts?|crafted|crafting|builds?|built|building|shelters?)`;

  return (
    new RegExp(`\\b${survivalScope}\\b.*\\b${craftingScope}\\b`).test(
      normalizedText,
    ) ||
    new RegExp(`\\b${craftingScope}\\b.*\\b${survivalScope}\\b`).test(
      normalizedText,
    ) ||
    new RegExp(
      `\\b${gatherAction}\\b.*\\b${rawMaterials}\\b.*\\b${buildAction}\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${buildAction}\\b.*\\b${gatherAction}\\b.*\\b${rawMaterials}\\b`,
    ).test(normalizedText)
  );
}

function hasUnsupportedRunnerMovementScope(normalizedText: string): boolean {
  return (
    /\b(?:endless|auto)[-\s]+runners?\b/.test(normalizedText) ||
    /\brunners?\s+(?:courses?|games?|genres?|levels?|mechanics?|modes?)\b/.test(
      normalizedText,
    ) ||
    /\brunning\s+games?\b/.test(normalizedText) ||
    /\b(?:runs?|running)\s+(?:through|over|around)\s+(?:hoops?|logs?|cones?|obstacles?)\b/.test(
      normalizedText,
    )
  );
}

function hasUnsupportedPetCareScope(normalizedText: string): boolean {
  const animalPetSubject = String.raw`(?:pupp(?:y|ies)|dogs?|cats?|kittens?|bunn(?:y|ies)|rabbits?|hamsters?)`;
  const carePetSubject = String.raw`(?:${animalPetSubject}|pets?)`;
  const petDeterminer = String.raw`(?:a|an|the|my|your|their|his|her)`;
  const petSubjectDescriptor = String.raw`(?!(?:and|or|but|to|for|with|when|while|after|if|whenever|by|then|who|that|which|is|are|get|gets|got|needs?|needed|requires?|required|receives?|received|given|fed|food|water|drinks?|cookies?|treats?|snacks?|points?|stars?|coins?|rocks?)\b)[a-z]+`;
  const carePetSubjectPhrase = String.raw`(?:(?:${petDeterminer})\s+)?(?:${petSubjectDescriptor}\s+){0,3}${carePetSubject}`;
  const directCareAction = String.raw`(?:brush|brushes|brushing|clean|cleans|cleaning|feed|feeds|feeding|groom|grooms|grooming|train|trains|training|walk|walks|walking|wash|washes|washing)`;
  const takePetForWalkAction = String.raw`(?:take|takes|taking|took)\s+${carePetSubjectPhrase}\s+(?:for|on)\s+(?:(?:a|the)\s+)?walk`;
  const careRelationshipAction = String.raw`(?:(?:take\s+)?(?:care|cares|caring)\s+(?:of|for)|(?:look|looks|looked|looking)\s+after)`;
  const playCareAction = String.raw`(?:play|plays|played|playing)\s+with`;
  const petFood = String.raw`(?:cookies?|treats?|food|snacks?)`;
  const petWater = String.raw`(?:water|drinks?|milk)`;
  const petFoodWithDeterminer = String.raw`(?:(?:a|an|the|some|any|one|two|three|more)\s+)?${petFood}`;
  const petCareConsumable = String.raw`(?:(?:a|an|the|some|any|one|two|three|more)\s+)?(?:${petFood}|${petWater})`;
  const petConsumptionAction = String.raw`(?:eat|eats|eating|ate|drink|drinks|drinking|drank)`;
  const pettingModal = String.raw`(?:can|could|will|would|should|must|may|might)`;
  const pettingDesire = String.raw`(?:like|likes|liked|love|loves|loved|want|wants|wanted|get|gets|got)`;
  const pettingIntent = String.raw`(?:(?:${pettingModal}\s+)?${pettingDesire}\s+to\s+|(?:am|are|is|was|were)\s+able\s+to\s+|(?:${pettingModal}\s+)?be\s+able\s+to\s+|${pettingModal}\s+)?`;
  const arcadeContinuation = String.raw`(?:catch|catches|catching|collect|collects|collecting|avoid|avoids|avoiding|dodge|dodges|dodging|gather|gathers|gathering|grab|grabs|grabbing|give|gives|giving)\b`;
  const pettingActor = String.raw`(?:i|you|we|they|he|she|players?|heroes?|kids?|child|children|girls?|boys?|people|persons?|zookeepers?|characters?|avatars?)`;
  const genericPettingActor = String.raw`(?!(?:a|the|my|your|their|his|her|where|game|pet|catch|catches|catching|collect|collects|collecting|avoid|avoids|avoiding|dodge|dodges|dodging|gather|gathers|gathering|grab|grabs|grabbing)\b)[a-z]+`;
  const pettingActorSubject = String.raw`(?:(?:(?:a|the|my|your|their|his|her)\s+)?${pettingActor}|(?:(?:a|the)\s+)?${genericPettingActor})`;
  const genericActorPettingSubject = String.raw`(?:(?:(?:a|the)\s+)?${genericPettingActor})`;
  const petVerbSubject = String.raw`(?:\b${pettingActorSubject}\s+${pettingIntent}(?:pets)\s+${carePetSubjectPhrase}\b|\b(?:(?:(?:a|the|my|your|their|his|her)\s+)?${pettingActor})\s+${pettingIntent}(?:pet)\s+${carePetSubjectPhrase}\b|\b${genericActorPettingSubject}\s+${pettingIntent}(?:pet)\s+${carePetSubjectPhrase}\b(?!\s+(?:(?:and|but)\s+)?${arcadeContinuation})|^(?:pet|pets)\s+${carePetSubjectPhrase}\b(?!\s+${arcadeContinuation})|\b(?:and|then|to)\s+${pettingIntent}(?:pet|pets)\s+${carePetSubjectPhrase}\b|\bpetting\s+${carePetSubjectPhrase}\b)`;
  const careStateNeed = String.raw`(?:care|feeding|grooming|washing)(?!\s+(?:packages?|machines?|kits?|tools?|items?))`;
  const rewardCollectible = String.raw`(?:stars?|coins?|gems?|points?|keys?|bones?|rings?|badges?|items?|objects?|rewards?|collectibles?|cupcakes?|paintbrushes?)`;
  const petFoodRewardContext = String.raw`(?:by\s+(?:catch|catches|catching|collect|collects|collecting|gather|gathers|gathering|grab|grabs|grabbing)|for\s+each\s+${rewardCollectible}\b|(?:after|if|when|whenever)\s+(?:(?:i|you|we|they|he|she|it|players?|heroes?|kids?|children|cats?|dogs?)\s+)?(?:catch|catches|catching|collect|collects|collecting|gather|gathers|gathering|grab|grabs|grabbing)|(?:and|but)\s+(?:(?:does\s+not|doesn't|not)\s+)?(?:avoids?|avoiding|dodges?|dodging)\b)`;

  return (
    /\b(?:pet[-\s]+care|pet[-\s]+room)\b/.test(normalizedText) ||
    new RegExp(petVerbSubject).test(normalizedText) ||
    new RegExp(
      `\\b(?:${directCareAction}|${careRelationshipAction}|${playCareAction})\\b\\s+${carePetSubjectPhrase}\\b`,
    ).test(normalizedText) ||
    new RegExp(`\\b${takePetForWalkAction}\\b`).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b(?:(?:is|are|get|gets|got)\\s+(?:washed|groomed)|(?:needs?|needed|requires?|required)\\s+${careStateNeed})\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b(?:give|gives|giving|feed|feeds|feeding)\\b.*\\b${petCareConsumable}\\b.*\\b${carePetSubjectPhrase}\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b(?:give|gives|giving)\\b.*\\b${petWater}\\b.*\\b(?:to|for)\\s+${carePetSubjectPhrase}\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b(?:give|gives|giving)\\b\\s+${carePetSubjectPhrase}\\b.*\\b${petCareConsumable}\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b(?:give|gives|giving|feed|feeds|feeding)\\b\\s+(?:it|them)\\s+${petCareConsumable}\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b${petConsumptionAction}\\b\\s+${petCareConsumable}\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${petFoodWithDeterminer}\\b.*\\b(?:(?:are|get|gets|got)\\s+)?(?:given|fed)\\b.*\\b(?:to|for)\\s+${carePetSubjectPhrase}\\b(?!.*\\s${petFoodRewardContext})`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b(?:(?:is|are|get|gets|got)\\s+)(?:given|fed)\\b.*\\b${petFoodWithDeterminer}\\b(?!.*\\s${petFoodRewardContext})`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b(?:(?:is|are|get|gets|got)\\s+)(?:given|fed)\\b(?:\\s*(?:[.!?]|$)|\\s+(?:and|then|by|when|while)\\b)`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b(?:(?:needs?|needed|has|had|should|must|will|would)\\s+to\\s+be|(?:should|must|will|would)\\s+be)\\s+(?:fed|given)\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b(?:needs?|needed|requires?|required)\\s+${petFoodWithDeterminer}\\b`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b(?:gets?|got|receives?|received)\\s+${petFoodWithDeterminer}\\b(?![\\s,.;:!?]+${petFoodRewardContext})`,
    ).test(normalizedText) ||
    new RegExp(
      `\\b${carePetSubjectPhrase}\\b.*\\b(?:gets?|got|receives?|received|needs?|needed|requires?|required)\\s+${petWater}\\b`,
    ).test(normalizedText)
  );
}

function hasPlannerIneligibleCombatRequest(normalizedPrompt: string): boolean {
  const collectionAction =
    /\b(?:catch|catches|catching|collect|collects|collecting|gather|gathers|gathering|grab|grabs|grabbing|gets?|getting|pick|picks|picking|picked)\s*(?:up)?\b/;
  const avoidanceAction = /\b(?:avoid|avoids|avoiding|dodge|dodges|dodging)\b/;
  const collectionNoun =
    /\b(?:(?:stars?|coins?|gems?|items?|rewards?|treasures?|bonuses?|collectibles?)\s+)?(?:pickups?|pick[-\s]+ups?|collectibles?)\b/;
  const projectilePolicyText = normalizedPrompt
    .replace(
      /\bshooting\s+stars?\s+(?:at\s+night|in\s+(?:the\s+)?sky|overhead)\b/g,
      "",
    )
    .replace(
      /\bshooting\s+stars?\b(?!\s+(?:at|toward|towards|into|against)\b)/g,
      "",
    )
    .replace(
      /\b(?:throws?|throwing)\s+(?:(?:a|an|the|some|one|two|three|four|five|[0-9]+)\s+)?(?:(?:birthday|surprise|dance|costume|garden|space|star|tea|victory|safe|cozy|little|small|big|friendly)\s+){0,3}part(?:y|ies)\b(?=\s*(?:[.!?;:,]|$)|\s+(?:with|for|to|in|at|on|and|then)\b)/g,
      "",
    )
    .replace(
      /\b(?:(?:a|an|the|some)\s+(?:(?:safe|cozy|little|small|big|old|warm|glowing|camp)\s+){0,3}fire|(?:safe|cozy|little|small|big|old|warm|glowing|camp)\s+fire|campfire)\s+(?:at|near|by|in|inside|on)\s+(?:(?:a|an|the|some|safe|cozy|little|small|big|old|stone|wooden)\s+){0,3}[a-z]+(?:[-\s]+[a-z]+){0,3}\b/g,
      "",
    )
    .replace(/\bfire\s+at\s+night\b/g, "");
  const projectileObjectWord = String.raw`(?!(?:a|an|the|some|safe|harmless|magic|tiny|big|small|blue|red|green|glowing|sparkly|and|then|while|with|to|for|from|in|on|by|when|if|at|toward|towards|into|against)\b)[a-z]+`;
  const directProjectileObjectWord = projectileObjectWord;
  const projectileObjectModifier = String.raw`(?:a|an|the|some|safe|harmless|magic|tiny|big|small|blue|red|green|glowing|sparkly|one|two|three|four|five|six|seven|eight|nine|ten|[0-9]+)`;
  const projectileObject = String.raw`(?:${projectileObjectModifier}\s+){0,4}${projectileObjectWord}(?:[-\s]+${projectileObjectWord}){0,3}`;
  const directProjectileObject = String.raw`(?:${projectileObjectModifier}\s+){0,4}${directProjectileObjectWord}(?:[-\s]+${directProjectileObjectWord}){0,3}`;
  const projectileAction = new RegExp(
    [
      String.raw`\b(?:shoots?|shooting|fires?|firing|throws?|throwing)\s+${projectileObject}\s+(?:at|toward|towards|into|against)\b`,
      String.raw`\b(?:shoots?|shooting|fires?|firing|throws?|throwing)\s+(?:at|toward|towards|into|against)\s+${projectileObject}\b`,
      String.raw`\b(?:shoots?|shooting|fires?|firing)\s+(?:${projectileObjectModifier}\s+){0,4}(?:arrows?|asteroids?|balls?|boulders?|bubbles?|cannonballs?|comets?|darts?|fireballs?|lasers?|meteors?|missiles?|paint|projectiles?|rocks?|snowballs?|sparkles?|stars?|stones?|targets?)\b`,
      String.raw`\b(?:throws?|throwing)\s+${directProjectileObject}\b`,
    ].join("|"),
  );

  return (
    /\b(?:shoots?|shooting|fires?|firing|throws?|throwing)\b.*\bbombs?\b/.test(
      normalizedPrompt,
    ) ||
    /\bbombs?\b.*\b(?:shoots?|shooting|fires?|firing|throws?|throwing)\b/.test(
      normalizedPrompt,
    ) ||
    ((collectionAction.test(normalizedPrompt) ||
      collectionNoun.test(normalizedPrompt)) &&
      projectileAction.test(projectilePolicyText)) ||
    (avoidanceAction.test(normalizedPrompt) &&
      projectileAction.test(projectilePolicyText))
  );
}

function hasPlannerIneligibleButtonMechanicRequest(
  normalizedPrompt: string,
): boolean {
  const decorativeButtonUsePattern =
    /\b(?:use|uses|used|using)\b\s+(?:(?!(?:and|then|plus)\b)[a-z]+[-\s]+){0,3}buttons?\b\s+(?:decoratively|as\s+(?:(?:[a-z]+[-\s]+){0,2})?(?:decorations?|decorative|decoration)|for\s+(?:decorations?|decoration|decorative\s+purposes?))\b/;
  const hasDecorativeButtonUse =
    decorativeButtonUsePattern.test(normalizedPrompt);
  const promptWithoutDecorativeButtonUse = normalizedPrompt
    .replace(decorativeButtonUsePattern, "")
    .trim();

  if (hasDecorativeButtonUse && promptWithoutDecorativeButtonUse.length === 0) {
    return false;
  }

  const promptForButtonMechanic = hasDecorativeButtonUse
    ? promptWithoutDecorativeButtonUse
    : normalizedPrompt;
  const buttonPhysicalAction = String.raw`(?:touch|touches|touched|touching|click|clicks|clicked|clicking|press|presses|pressed|pressing|push|pushes|pushed|pushing|activate|activates|activated|activating|(?:step|steps|stepped|stepping)[-\s]?on|tap|taps|tapped|tapping|use|uses|used|using)`;
  const buttonPronounAction = new RegExp(
    String.raw`\b(?:${buttonPhysicalAction}|open|opens|opening|unlock|unlocks|unlocking|trigger|triggers|triggering|toggle|toggles|toggling)\s+(?:them|it|those|these)\b|\b${buttonPhysicalAction}\s+one\b`,
  );
  const mechanicEffectObject = String.raw`(?:coins?|gems?|items?|objects?|rewards?|stars?|points?|keys?|bridges?)`;
  const mechanicEffectObjectWithDeterminer = String.raw`(?:(?:a|an|the|one|two|three|some|more)\s+)?${mechanicEffectObject}`;
  const mechanicTargetObject = String.raw`(?:doors?|gates?|chests?|crates?|safes?|box(?:es)?|gift[-\s]+box(?:es)?|bridges?)`;
  const pronounSubjectEffect = new RegExp(
    String.raw`\b(?:they|it|one|those|these)\s+(?:(?:add|adds|adding|award|awards|awarding|create|creates|created|creating|drop|drops|dropping|grant|grants|granting|release|releases|releasing|spawn|spawns|spawning|reveal|reveals|revealing)\s+${mechanicEffectObjectWithDeterminer}\b|(?:give|gives|giving|make|makes|making)\s+${mechanicEffectObjectWithDeterminer}\b(?!\s+(?:(?:extra\s+)?sparkle|look\s+colorful|colorful|shiny|pretty|bright|glittery)\b)|(?:create|creates|created|creating|spawn|spawns|spawning|reveal|reveals|revealing)\s+(?:(?:a|the)\s+)?${mechanicTargetObject}\b|(?:make|makes|making)\s+(?:(?:a|the)\s+)?${mechanicTargetObject}\b.*\b(?:appear|appears|spawn|spawns|open|opens|unlock|unlocks|reveal|reveals)\b|(?:open|opens|opening|unlock|unlocks|unlocking)\s+(?:(?:a|the)\s+)?${mechanicTargetObject}\b|(?:trigger|triggers|triggering|toggle|toggles|toggling)\b)`,
  );
  const pronounPassiveAction =
    /\b(?:they|it|one|those|these)\s+(?:is|are)\s+(?:touched|clicked|pressed|pushed|activated|stepped[-\s]?on|tapped|used|opened|unlocked|triggered|toggled)\b/;
  const shorthandPassiveAction = new RegExp(
    String.raw`\bwhen\s+(?:touched|clicked|pressed|pushed|activated|stepped[-\s]?on|tapped|used|triggered|toggled)\b.*(?:\b${mechanicEffectObjectWithDeterminer}\b.*\b(?:appear|appears|appeared|appearing|spawn|spawns|spawned|spawning|add|adds|added|adding|award|awards|awarded|awarding|give|gives|given|giving)\b|\b(?:add|adds|added|adding|award|awards|awarded|awarding|give|gives|given|giving|create|creates|created|creating|make|makes|made|making|spawn|spawns|spawned|spawning|reveal|reveals|revealed|revealing)\s+${mechanicEffectObjectWithDeterminer}\b)`,
  );
  const shorthandTargetAction = new RegExp(
    String.raw`\bwhen\s+(?:touched|clicked|pressed|pushed|activated|stepped[-\s]?on|tapped|used|triggered|toggled)\b.*(?:\b${mechanicTargetObject}\b.*\b(?:open|opens|opened|opening|unlock|unlocks|unlocked|unlocking|appear|appears|appeared|appearing|spawn|spawns|spawned|spawning|(?:is|are)\s+(?:created|spawned|revealed|opened|unlocked))\b|\b(?:open|opens|opened|opening|unlock|unlocks|unlocked|unlocking|reveal|reveals|revealed|revealing|create|creates|created|creating|make|makes|made|making|spawn|spawns|spawned|spawning)\s+(?:(?:a|the)\s+)?${mechanicTargetObject}\b)`,
  );
  const shorthandDecorativeInteraction =
    /\bwhen\s+(?:touched|clicked|pressed|pushed|activated|stepped[-\s]?on|tapped|used|triggered|toggled)\b/;
  const passiveButtonRewardEffect = new RegExp(
    String.raw`\b${mechanicEffectObjectWithDeterminer}\b.*\b(?:added|awarded|created|dropped|given|granted|made|released|spawned)\b.*\b(?:by|from|with)\s+(?:(?:a|the)\s+)?buttons?\b`,
  );
  const buttonRewardEffect = new RegExp(
    String.raw`\bbuttons?\b.*\b(?:add|adds|adding|award|awards|awarding|drop|drops|dropping|grant|grants|granting|release|releases|releasing)\s+${mechanicEffectObjectWithDeterminer}\b`,
  );
  const buttonMusicEffect =
    /\bbuttons?\b.*\b(?:play|plays|playing|starts?|starting|turns?\s+on|turning\s+on)\s+(?:music|songs?|sounds?|audio)\b/;

  return (
    (hasDecorativeButtonUse &&
      (buttonPronounAction.test(promptForButtonMechanic) ||
        pronounSubjectEffect.test(promptForButtonMechanic) ||
        pronounPassiveAction.test(promptForButtonMechanic) ||
        shorthandPassiveAction.test(promptForButtonMechanic) ||
        shorthandTargetAction.test(promptForButtonMechanic) ||
        shorthandDecorativeInteraction.test(promptForButtonMechanic))) ||
    passiveButtonRewardEffect.test(promptForButtonMechanic) ||
    buttonRewardEffect.test(promptForButtonMechanic) ||
    buttonMusicEffect.test(promptForButtonMechanic) ||
    /\b(?:touch|touches|touched|touching|click|clicks|clicked|clicking|press|presses|pressed|pressing|push|pushes|pushed|pushing|activate|activates|activated|activating|(?:step|steps|stepped|stepping)[-\s]?on|tap|taps|tapped|tapping|use|uses|used|using|give|gives|giving|spawn|spawns|spawning|reveal|reveals|revealing|trigger|triggers|triggering|toggle|toggles|toggling)\b.*\bbuttons?\b/.test(
      promptForButtonMechanic,
    ) ||
    /\bbuttons?\b.*\b(?:touch|touches|touched|touching|click|clicks|clicked|clicking|press|presses|pressed|pressing|push|pushes|pushed|pushing|activate|activates|activated|activating|(?:step|steps|stepped|stepping)[-\s]?on|tap|taps|tapped|tapping|use|uses|used|using|open|opens|opening|unlock|unlocks|unlocking|create|creates|created|creating|drop|drops|dropping|give|gives|giving|grant|grants|granting|make|makes|making|release|releases|releasing|spawn|spawns|spawning|reveal|reveals|revealing|trigger|triggers|triggering|toggle|toggles|toggling)\b/.test(
      promptForButtonMechanic,
    )
  );
}

function hasUnsupportedCustomizationStyleScope(
  normalizedPrompt: string,
): boolean {
  return (
    /\b(customi[sz]e\s+(?:her|his|their|my|your)?\s*body|manual placement|photo of|post looks|room editor|saved looks|share(?:able|d)?|style scoring|unlock progression)\b/.test(
      normalizedPrompt,
    ) ||
    /\b(?:make|post|share)\b.*\b(?:online|publicly|shareable)\b/.test(
      normalizedPrompt,
    )
  );
}

function isMazeDotCollectorShorthand(normalizedPrompt: string): boolean {
  return (
    /\bpac[-\s]?man\b/.test(normalizedPrompt) ||
    (/\b(?:dots?|pellets?)\b/.test(normalizedPrompt) &&
      /\bghosts?\b/.test(normalizedPrompt))
  );
}

function detectStoryAdventureIntent(
  normalizedPrompt: string,
): StoryAdventureIntent | null {
  if (/\b(save|rescue|free)\b/.test(normalizedPrompt)) return "rescue";
  if (/\b(return|returns|bring|deliver)\b/.test(normalizedPrompt)) {
    return "return";
  }
  if (/\b(collect|gather)\b/.test(normalizedPrompt)) return "collect";
  if (/\b(help|helping|helps)\b/.test(normalizedPrompt)) return "help";
  if (/\b(explore|exploring)\b/.test(normalizedPrompt)) return "explore";
  if (/\b(find|finds|lost)\b/.test(normalizedPrompt)) return "find";
  return null;
}

function isAcceptedStoryAdventureShape(normalizedPrompt: string): boolean {
  return [
    /^a fairy adventure where i save a lost teddy(?: bear)?\.?$/,
    /^(?:make a )?story game about a dragon who lost its fire\.?$/,
    /^(?:can i make a |make a )?quest to collect (?:3|three) magic feathers\.?$/,
    /^(?:make a )?jungle adventure where i explore with animal helpers\.?$/,
    /^(?:make a )?forest adventure where animals ask for help\.?$/,
    /^(?:make a game about a )?pencil going on a quest to find its eraser\.?$/,
    /^(?:make a game where a )?hero returns? a lost map to the village\.?$/,
  ].some((pattern) => pattern.test(normalizedPrompt));
}

function keyItemForIntent(
  normalizedPrompt: string,
  intent: StoryAdventureIntent,
): string {
  const patterns: RegExp[] = [];
  switch (intent) {
    case "collect":
      patterns.push(
        /\b(?:collect|gather)\s+((?:\d+\s+)?[a-z][a-z -]*?)(?:\.|$|\s+(?:and|by|for|from|in|to|with)\b)/,
      );
      break;
    case "find":
      patterns.push(
        /\bfinds?\s+(?:a |an |the |its |my )?([a-z][a-z -]*?)(?:\.|$|\s+(?:and|by|for|from|in|to|with)\b)/,
        /\blost\s+(?:a |an |the |its |my )?([a-z][a-z -]*?)(?:\.|$|\s+(?:and|by|for|from|in|to|with)\b)/,
      );
      break;
    case "rescue":
      patterns.push(
        /\b(?:save|rescue|free)\s+(?:a |an |the |my )?([a-z][a-z -]*?)(?:\.|$|\s+(?:and|by|for|from|in|to|with)\b)/,
      );
      break;
    case "return":
      patterns.push(
        /\b(?:return|returns|bring|deliver)\s+(?:a |an |the )?([a-z][a-z -]*?)(?:\.|$|\s+(?:and|by|for|from|in|to|with)\b)/,
      );
      break;
    case "explore":
      patterns.push(
        /\bexplor(?:e|ing)\s+(?:a |an |the )?([a-z][a-z -]*?)(?:\.|$|\s+(?:and|by|for|from|in|to|with)\b)/,
      );
      break;
    case "help":
      patterns.push(
        /\b(?:help|helping|helps)\s+(?:a |an |the )?([a-z][a-z -]*?)(?:\.|$|\s+(?:and|by|for|from|in|to|with)\b)/,
      );
      break;
  }

  for (const pattern of patterns) {
    const match = normalizedPrompt.match(pattern);
    const value = cleanDerivedLabel(match?.[1] ?? "");
    if (value) return value;
  }

  if (intent === "help" && /\banimals\b/.test(normalizedPrompt)) {
    return "animals";
  }
  if (intent === "explore" && /\bjungle\b/.test(normalizedPrompt)) {
    return "jungle";
  }
  return "";
}

function objectiveForIntent(
  intent: StoryAdventureIntent,
  keyItemLabel: string,
  helperLabel: string,
): string {
  const item = keyItemLabel || helperLabel || "the goal";
  switch (intent) {
    case "collect":
      return `Collect ${item}.`;
    case "explore":
      return `Explore ${item}.`;
    case "find":
      return `Find ${item}.`;
    case "help":
      return `Help ${item}.`;
    case "rescue":
      return `Rescue ${item}.`;
    case "return":
      return `Return ${item}.`;
  }
}

function themeForPrompt(
  normalizedPrompt: string,
  intent: StoryAdventureIntent,
  keyItemLabel: string,
): string {
  if (/\bdragon\b/.test(normalizedPrompt)) return "dragon story adventure";
  if (/\bjungle\b/.test(normalizedPrompt)) return "jungle adventure";
  if (/\bforest\b/.test(normalizedPrompt)) return "forest helping adventure";
  if (/\bpencil\b/.test(normalizedPrompt)) return "pencil quest";
  if (/\bvillage\b/.test(normalizedPrompt)) return "village map quest";
  if (keyItemLabel) return `${keyItemLabel} ${intent} adventure`;
  return "story adventure";
}

function keyLabelForKeyDoorPrompt(normalizedPrompt: string): string {
  const match = normalizedPrompt.match(
    /\b((?:silver|gold|golden|magic|crystal|rainbow|hidden)\s+key|key)\b/,
  );
  const label = cleanDerivedLabel(match?.[1] ?? "");
  return label || "key";
}

function gateLabelForKeyDoorPrompt(normalizedPrompt: string): string {
  const match = normalizedPrompt.match(
    /\b((?:garden|castle|locked|exit|rainbow|candy)\s+(?:gate|door)|gate|door)\b/,
  );
  const label = cleanDerivedLabel(match?.[1] ?? "");
  if (label) return label;
  if (/\bescape\b/.test(normalizedPrompt)) return "exit gate";
  if (/\bgate\b/.test(normalizedPrompt)) return "gate";
  return "door";
}

function keyDoorThemeForPrompt(
  normalizedPrompt: string,
  gateLabel: string,
): string {
  if (/\bfairy\b/.test(normalizedPrompt)) return "fairy key quest";
  if (/\bdungeon\b/.test(normalizedPrompt)) return "tiny dungeon key quest";
  if (/\btreasure\b/.test(normalizedPrompt)) return "treasure room key quest";
  if (gateLabel) return `${gateLabel} key quest`;
  return "key-door story puzzle";
}

function keyDoorSceneForPrompt(normalizedPrompt: string): string {
  if (/\bgarden\b/.test(normalizedPrompt)) return "garden path";
  if (/\bdungeon\b/.test(normalizedPrompt)) return "tiny dungeon room";
  if (/\btreasure\b/.test(normalizedPrompt)) return "treasure room";
  if (/\bcastle\b/.test(normalizedPrompt)) return "castle path";
  return "locked gate path";
}

function playerRoleForPrompt(normalizedPrompt: string): string {
  if (/\bpencil\b/.test(normalizedPrompt)) return "pencil hero";
  if (/\bfairy\b/.test(normalizedPrompt)) return "fairy helper";
  if (/\bhero\b/.test(normalizedPrompt)) return "hero";
  return "adventurer";
}

function helperForPrompt(normalizedPrompt: string): string {
  if (/\banimal helpers\b/.test(normalizedPrompt)) return "animal helpers";
  if (/\banimals\b/.test(normalizedPrompt)) return "animals";
  if (/\bdragon\b/.test(normalizedPrompt)) return "dragon";
  return "";
}

function sceneForPrompt(normalizedPrompt: string): string {
  if (/\bjungle\b/.test(normalizedPrompt)) return "jungle path";
  if (/\bforest\b/.test(normalizedPrompt)) return "forest path";
  if (/\bvillage\b/.test(normalizedPrompt)) return "village path";
  if (/\bschool\b/.test(normalizedPrompt)) return "school path";
  return "starter adventure scene";
}

function cleanDerivedLabel(value: string): string {
  return value
    .replace(/\b(game|story|quest|adventure)\b/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

function makePlayer(playerRoleLabel: string): GameEntity {
  return {
    id: "player",
    name: toTitleLabel(playerRoleLabel || "adventurer"),
    kind: "player",
    components: {
      transform: {
        position: { x: 96, y: 224 },
        size: { width: 42, height: 42 },
        layer: 10,
      },
      visual: {
        mode: "asset",
        assetId: "hero-sprite",
        animation: "idle-down",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: false,
      },
      playerControl: {
        speed: 220,
      },
    },
  };
}

function makeCustomizationPlayer(playerRoleLabel: string): GameEntity {
  const player = makePlayer(playerRoleLabel);
  player.components.visual = {
    mode: "asset",
    assetId: "girl-avatar-sprite",
    animation: "idle-down",
    opacity: 1,
  };

  return player;
}

function createArcadeCatchAvoidAssets() {
  return copySharedArcadeAssets([
    "star-catcher-basket-01",
    "falling-star-01",
    "falling-rock-01",
  ]);
}

function createArcadeDodgeCollectAssets() {
  return copySharedArcadeAssets(["bubble-submarine-01", "star-seed-01"]);
}

function applySharedAdventureStarterAssets({
  document,
  plan,
  playerEntityId,
  npcEntityId,
  collectibleEntityId,
  propEntityId,
  inventoryItemId,
  resolvedAssets,
}: {
  document: GameDocument;
  plan: StarterPromptPlan;
  playerEntityId: string;
  npcEntityId: string;
  collectibleEntityId: string;
  propEntityId: string;
  inventoryItemId: string;
  resolvedAssets?: Partial<{
    player: SharedAssetCatalogEntry;
    npc: SharedAssetCatalogEntry;
    collectible: SharedAssetCatalogEntry;
    prop: SharedAssetCatalogEntry;
  }>;
}): GameDocument {
  const selection = selectSharedAssetSet({
    styleContract: "pixi-top-down-adventure-v1",
    templateId: plan.templateId,
    ageBand: plan.ageBand,
    stableSeed: [
      plan.promptId,
      plan.intentFrame.theme,
      plan.intentFrame.environment,
    ].join("|"),
    usageScope: "internal-prototype",
    intentTerms: [
      plan.intentFrame.theme,
      plan.intentFrame.environment,
      ...plan.intentFrame.requestedAssets,
    ],
    slots: [
      {
        id: "player",
        role: "player-character",
        required: false,
        explicitIntentTerms: [plan.intentFrame.playerRole],
        compatibleAnimation: {
          kind: "adventure-character",
          requiredState: "walk",
          requiredDirection: "down",
        },
      },
      {
        id: "npc",
        role: "npc",
        required: false,
      },
      {
        id: "collectible",
        role: "collectible",
        required: false,
      },
      {
        id: "prop",
        role: "prop",
        required: false,
      },
    ],
  });
  const selectedPlayer = selection.selectedBySlot.player;
  const effectivePackId = selection.preferredPackId ?? selectedPlayer?.packId;
  const selectedInEffectivePack = (slotId: string) => {
    const entry = selection.selectedBySlot[slotId];
    return entry?.packId === effectivePackId ? entry : undefined;
  };
  const matchesRequestedAsset = (entry: SharedAssetCatalogEntry | undefined) =>
    entry &&
    catalogEntryMatchesAdventureIntent(entry, plan.intentFrame.requestedAssets)
      ? entry
      : undefined;
  const npcEntry =
    resolvedAssets?.npc ??
    matchesRequestedAsset(selectedInEffectivePack("npc"));
  const collectibleEntry =
    resolvedAssets?.collectible ??
    matchesRequestedAsset(selectedInEffectivePack("collectible"));
  const propEntry =
    resolvedAssets?.prop ??
    matchesRequestedAsset(selectedInEffectivePack("prop"));
  const playerEntry = resolvedAssets?.player
    ? resolvedAssets.player
    : selectedPlayer &&
        selectedPlayer.packId === effectivePackId &&
        catalogEntryMatchesAdventureIntent(selectedPlayer, [
          plan.intentFrame.playerRole,
        ]) &&
        isCompatibleTopDownAdventurePlayer(selectedPlayer)
      ? selectedPlayer
      : undefined;
  const selectedEntries = [
    playerEntry,
    npcEntry,
    collectibleEntry,
    propEntry,
  ].filter((entry): entry is SharedAssetCatalogEntry => entry !== undefined);
  if (selectedEntries.length === 0) {
    return document;
  }

  const assets = selectedEntries.reduce(
    (manifest, entry) => copySharedCatalogAssetToManifest(manifest, entry.id),
    document.assets,
  );
  const entryByEntityId = new Map<string, SharedAssetCatalogEntry>([
    ...(playerEntry ? [[playerEntityId, playerEntry] as const] : []),
    ...(npcEntry ? [[npcEntityId, npcEntry] as const] : []),
    ...(collectibleEntry
      ? [[collectibleEntityId, collectibleEntry] as const]
      : []),
    ...(propEntry ? [[propEntityId, propEntry] as const] : []),
  ]);
  const appliedDocument: GameDocument = {
    ...document,
    assets,
    inventory: {
      ...document.inventory,
      items: document.inventory.items.map((item) =>
        item.id === inventoryItemId && collectibleEntry
          ? {
              ...item,
              assetId: collectibleEntry.assetIds[0] ?? collectibleEntry.id,
            }
          : item,
      ),
    },
    scenes: document.scenes.map((scene) => ({
      ...scene,
      entities: scene.entities.map((entity) => {
        const entry = entryByEntityId.get(entity.id);
        return entry
          ? applyCatalogMetadataToAdventureEntity(entity, entry)
          : entity;
      }),
    })),
  };

  const referencedAssetIds = collectReferencedGameAssetIds(appliedDocument);
  return {
    ...appliedDocument,
    assets: appliedDocument.assets.filter(
      (asset) =>
        asset.source?.type !== "shared-warehouse" ||
        referencedAssetIds.has(asset.id),
    ),
  };
}

const GENERIC_ADVENTURE_ASSET_INTENT_TOKENS = new Set([
  "a",
  "an",
  "and",
  "for",
  "game",
  "gold",
  "golden",
  "hidden",
  "lost",
  "magic",
  "of",
  "silver",
  "small",
  "the",
  "three",
  "tiny",
  "to",
  "with",
]);

function catalogEntryMatchesAdventureIntent(
  entry: SharedAssetCatalogEntry,
  intentTerms: string[],
): boolean {
  const candidateTokens = new Set(
    [entry.id, ...entry.tags, ...entry.aliases].flatMap(
      adventureAssetIntentTokens,
    ),
  );

  return intentTerms.some((term) => {
    const requestedTokens = adventureAssetIntentTokens(term);
    return (
      requestedTokens.length > 0 &&
      requestedTokens.every((token) => candidateTokens.has(token))
    );
  });
}

function adventureAssetIntentTokens(value: string): string[] {
  return normalizePrompt(value)
    .split(/[^a-z0-9]+/)
    .map(singularizeAdventureAssetToken)
    .filter(
      (token) =>
        token.length > 0 &&
        !/^\d+$/.test(token) &&
        !GENERIC_ADVENTURE_ASSET_INTENT_TOKENS.has(token),
    );
}

function singularizeAdventureAssetToken(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.length > 4 && /(?:ches|shes|sses|xes|zes|oes)$/.test(token)) {
    return token.slice(0, -2);
  }
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

function isCompatibleTopDownAdventurePlayer(
  entry: SharedAssetCatalogEntry,
): boolean {
  const contract = entry.animationContract;
  return (
    contract?.kind === "adventure-character" &&
    ["idle", "walk"].every((state) => contract.states.includes(state)) &&
    ["up", "down", "left", "right"].every((direction) =>
      contract.directions?.includes(direction),
    )
  );
}

function applyCatalogMetadataToAdventureEntity(
  entity: GameEntity,
  entry: SharedAssetCatalogEntry,
): GameEntity {
  const transform = entity.components.transform;
  const collider = entity.components.collider;
  const adjustedCollider =
    collider && transform
      ? collider.shape === "rectangle"
        ? {
            ...collider,
            size: collider.size ? { ...collider.size } : { ...transform.size },
          }
        : {
            ...collider,
            offset: {
              x:
                collider.offset.x +
                (transform.size.width - entry.defaultSize.width) / 2,
              y:
                collider.offset.y +
                (transform.size.height - entry.defaultSize.height) / 2,
            },
            radius:
              collider.radius ??
              Math.min(transform.size.width, transform.size.height) / 2,
          }
      : collider;

  return {
    ...entity,
    components: {
      ...entity.components,
      transform: transform
        ? {
            ...transform,
            size: { ...entry.defaultSize },
          }
        : undefined,
      visual: {
        mode: "asset",
        assetId: entry.assetIds[0] ?? entry.id,
        ...(entity.kind === "player" ? { animation: "idle-down" } : {}),
        opacity: entity.components.visual?.opacity ?? 1,
      },
      collider: adjustedCollider,
    },
  };
}

function applySharedArcadeStarterAssets({
  document,
  plan,
  resolvedAssets,
  playerLabel,
  playerRolePromptDerived,
  positiveLabel,
  negativeLabel,
}: {
  document: GameDocument;
  plan: StarterPromptPlan;
  resolvedAssets?: ResolvedDodgeCollectAssets | ResolvedCatchAvoidAssets;
  playerLabel: string;
  playerRolePromptDerived: boolean;
  positiveLabel: string;
  negativeLabel: string;
}): GameDocument {
  const requestedTerms = partitionArcadeRequestedAssets({
    requestedAssets: plan.intentFrame.requestedAssets,
    playerLabel,
    positiveLabel,
    negativeLabel,
  });
  const playerIntentTerms = requestedTerms.player.length
    ? requestedTerms.player
    : playerRolePromptDerived
      ? [playerLabel]
      : requestedTerms.positive.length > 0 && requestedTerms.negative.length > 0
        ? []
        : [playerLabel];
  const selection = resolvedAssets
    ? {
        selectedBySlot: {
          player: resolvedAssets.player,
          positive:
            "collectible" in resolvedAssets
              ? resolvedAssets.collectible
              : resolvedAssets.catchObject,
          negative: resolvedAssets.hazards[0]!.asset,
          background: resolvedAssets.environment,
        },
        unmatchedRequiredSlots: [],
        preferredPackId: resolvedAssets.environment.packId,
      }
    : selectSharedAssetSet({
        styleContract: "pixi-overhead-arcade-v1",
        templateId: plan.templateId,
        ageBand: plan.ageBand,
        stableSeed: [
          plan.promptId,
          plan.intentFrame.theme,
          plan.intentFrame.environment,
        ].join("|"),
        usageScope: "internal-prototype",
        intentTerms: [plan.intentFrame.theme, plan.intentFrame.environment],
        slots: [
          {
            id: "player",
            role: "arcade-player-object",
            required: true,
            explicitIntentTerms: playerIntentTerms,
          },
          {
            id: "positive",
            role: "collectible",
            required: true,
            explicitIntentTerms: [positiveLabel, ...requestedTerms.positive],
          },
          {
            id: "negative",
            role: "hazard",
            required: true,
            explicitIntentTerms: [negativeLabel, ...requestedTerms.negative],
          },
          {
            id: "background",
            role: "background",
            required: false,
            explicitIntentTerms: requestedTerms.background,
          },
        ],
      });
  if (selection.unmatchedRequiredSlots.length > 0) {
    return document;
  }
  const presentationSelection = selectSharedAssetSet({
    styleContract: "pixi-overhead-arcade-v1",
    templateId: plan.templateId,
    ageBand: plan.ageBand,
    stableSeed: [
      plan.promptId,
      plan.intentFrame.theme,
      plan.intentFrame.environment,
      "presentation",
    ].join("|"),
    usageScope: "internal-prototype",
    intentTerms: [
      plan.intentFrame.theme,
      plan.intentFrame.environment,
      ...(selection.preferredPackId ? [selection.preferredPackId] : []),
    ],
    slots: [
      {
        id: "catchEffect",
        role: "effect",
        required: false,
        requiredTags: ["catch"],
      },
      {
        id: "hazardWarning",
        role: "effect",
        required: false,
        requiredAnyTags: ["warning-marker", "spawn"],
      },
      {
        id: "scoreIcon",
        role: "ui-icon",
        required: false,
        requiredTags: ["score"],
      },
      {
        id: "livesIcon",
        role: "ui-icon",
        required: false,
        requiredTags: ["life"],
      },
      {
        id: "timerIcon",
        role: "ui-icon",
        required: false,
        requiredTags: ["timer"],
      },
    ],
  });
  const presentationEntries = Object.values(
    presentationSelection.selectedBySlot,
  ).filter((entry) => entry.packId === selection.preferredPackId);
  const selectedEntries = [
    ...Object.values(selection.selectedBySlot),
    ...presentationEntries,
  ].filter(
    (entry, index, entries) =>
      entries.findIndex((candidate) => candidate.id === entry.id) === index,
  );
  if (selectedEntries.length === 0) {
    return document;
  }

  const assets = selectedEntries.reduce(
    (manifest, entry) => copySharedCatalogAssetToManifest(manifest, entry.id),
    document.assets,
  );
  const playerEntry = selection.selectedBySlot.player;
  const positiveEntry = selection.selectedBySlot.positive;
  const negativeEntry = selection.selectedBySlot.negative;
  const backgroundEntry = selection.selectedBySlot.background;
  const preferredPresentationAssetId = (slotId: string) => {
    const entry = presentationSelection.selectedBySlot[slotId];
    return entry?.packId === selection.preferredPackId
      ? entry.assetIds[0]
      : undefined;
  };
  const catchEffectAssetId = preferredPresentationAssetId("catchEffect");
  const hazardWarningAssetId = preferredPresentationAssetId("hazardWarning");
  const scoreIconAssetId = preferredPresentationAssetId("scoreIcon");
  const livesIconAssetId = preferredPresentationAssetId("livesIcon");
  const timerIconAssetId = preferredPresentationAssetId("timerIcon");
  const presentation = {
    ...(catchEffectAssetId ? { catchEffectAssetId } : {}),
    ...(hazardWarningAssetId ? { hazardWarningAssetId } : {}),
    ...(scoreIconAssetId ? { scoreIconAssetId } : {}),
    ...(livesIconAssetId ? { livesIconAssetId } : {}),
    ...(timerIconAssetId ? { timerIconAssetId } : {}),
  };

  const appliedDocument: GameDocument = {
    ...document,
    assets,
    systems: document.systems.map((system) =>
      system.id === "arcade-loop" && Object.keys(presentation).length > 0
        ? { ...system, presentation }
        : system,
    ),
    scenes: document.scenes.map((scene) => {
      if (scene.id !== document.startSceneId) {
        return scene;
      }

      const entities = scene.entities.map((entity) => {
        if (entity.kind === "player" && playerEntry) {
          return applyCatalogMetadataToArcadeEntity(entity, playerEntry);
        }
        if (entity.components.arcadeObject?.role === "catch" && positiveEntry) {
          return applyCatalogMetadataToArcadeEntity(entity, positiveEntry);
        }
        if (entity.components.arcadeObject?.role === "avoid" && negativeEntry) {
          return applyCatalogMetadataToArcadeEntity(entity, negativeEntry);
        }
        return entity;
      });

      if (!backgroundEntry) {
        return { ...scene, entities };
      }

      return {
        ...scene,
        entities: [
          makeSharedArcadeBackgroundEntity(
            backgroundEntry,
            scene.world.size,
            plan.intentFrame.theme,
            scene.terrain ? scene.terrain.layer - 1 : 0,
          ),
          ...entities,
        ],
      };
    }),
  };

  const referencedAssetIds = collectReferencedGameAssetIds(appliedDocument);
  return {
    ...appliedDocument,
    assets: appliedDocument.assets.filter(
      (asset) =>
        asset.source?.type !== "shared-warehouse" ||
        referencedAssetIds.has(asset.id),
    ),
  };
}

function applyCatalogMetadataToArcadeEntity(
  entity: GameEntity,
  entry: SharedAssetCatalogEntry,
): GameEntity {
  const animation = entry.animationContract?.states.includes("idle")
    ? "idle"
    : undefined;
  const collider = entity.components.collider;

  return {
    ...entity,
    components: {
      ...entity.components,
      transform: entity.components.transform
        ? {
            ...entity.components.transform,
            size: { ...entry.defaultSize },
          }
        : undefined,
      visual: {
        mode: "asset",
        assetId: entry.assetIds[0] ?? entry.id,
        ...(animation ? { animation } : {}),
        opacity: entity.components.visual?.opacity ?? 1,
      },
      collider: collider
        ? collider.shape === "rectangle"
          ? { ...collider, size: { ...entry.defaultSize } }
          : {
              ...collider,
              radius:
                Math.min(entry.defaultSize.width, entry.defaultSize.height) / 2,
            }
        : undefined,
    },
  };
}

function makeSharedArcadeBackgroundEntity(
  entry: SharedAssetCatalogEntry,
  worldSize: { width: number; height: number },
  theme: string,
  layer: number,
): GameEntity {
  return {
    id: "arcade-background",
    name: `${toTitleLabel(theme)} Background`,
    kind: "decoration",
    components: {
      transform: {
        position: { x: 0, y: 0 },
        size: { ...worldSize },
        layer,
      },
      visual: {
        mode: "asset",
        assetId: entry.assetIds[0] ?? entry.id,
        opacity: 1,
      },
    },
  };
}

function partitionArcadeRequestedAssets({
  requestedAssets,
  playerLabel,
  positiveLabel,
  negativeLabel,
}: {
  requestedAssets: string[];
  playerLabel: string;
  positiveLabel: string;
  negativeLabel: string;
}): {
  player: string[];
  positive: string[];
  negative: string[];
  background: string[];
} {
  const entriesBySlot = {
    player: findSharedAssetCatalogEntries({
      role: "arcade-player-object",
      styleContract: "pixi-overhead-arcade-v1",
    }),
    positive: findSharedAssetCatalogEntries({
      role: "collectible",
      styleContract: "pixi-overhead-arcade-v1",
    }),
    negative: findSharedAssetCatalogEntries({
      role: "hazard",
      styleContract: "pixi-overhead-arcade-v1",
    }),
    background: findSharedAssetCatalogEntries({
      role: "background",
      styleContract: "pixi-overhead-arcade-v1",
    }),
  };
  const terms = {
    player: [] as string[],
    positive: [] as string[],
    negative: [] as string[],
    background: [] as string[],
  };

  for (const requestedAsset of requestedAssets) {
    const compatibleSlots = (
      Object.keys(entriesBySlot) as Array<keyof typeof entriesBySlot>
    ).filter((slot) =>
      entriesBySlot[slot].some(
        (entry) =>
          entry.usageEligibility === "internal-prototype" &&
          [entry.id, ...entry.tags, ...entry.aliases].some((term) =>
            arcadeCatalogTermMatchesRequestedAsset(requestedAsset, term),
          ),
      ),
    );
    const labelMatchedSlot = (
      [
        ["positive", positiveLabel],
        ["negative", negativeLabel],
        ["player", playerLabel],
      ] as const
    ).find(
      ([slot, label]) =>
        compatibleSlots.includes(slot) &&
        arcadeRequestedAssetMatchesLabel(requestedAsset, label),
    )?.[0];
    const slot =
      labelMatchedSlot ??
      (compatibleSlots.length === 1 ? compatibleSlots[0] : undefined);
    if (slot) {
      terms[slot].push(requestedAsset);
    }
  }

  return terms;
}

function arcadeRequestedAssetMatchesLabel(
  requestedAsset: string,
  label: string,
): boolean {
  const requestedTokens = normalizedArcadeIntentTokens(requestedAsset);
  const labelTokens = normalizedArcadeIntentTokens(label);
  return (
    requestedTokens.length > 0 &&
    labelTokens.length > 0 &&
    (requestedTokens.every((token) => labelTokens.includes(token)) ||
      labelTokens.every((token) => requestedTokens.includes(token)))
  );
}

function arcadeCatalogTermMatchesRequestedAsset(
  requestedAsset: string,
  catalogTerm: string,
): boolean {
  const requestedTokens = normalizedArcadeIntentTokens(requestedAsset);
  const catalogTokens = normalizedArcadeIntentTokens(catalogTerm);
  return (
    requestedTokens.length > 0 &&
    requestedTokens.every((token) => catalogTokens.includes(token))
  );
}

function normalizedArcadeIntentTokens(value: string): string[] {
  return normalizePrompt(value)
    .split(" ")
    .filter(Boolean)
    .map((token) => token.replace(/s$/, ""));
}

function copySharedArcadeAssets(entryIds: string[]) {
  return entryIds.reduce(
    (assets, entryId) => copySharedCatalogAssetToManifest(assets, entryId),
    createBundledStarterAssets(),
  );
}

function makeArcadePlayer(playerRoleLabel: string): GameEntity {
  return {
    id: "player",
    name: toTitleLabel(playerRoleLabel || "basket"),
    kind: "player",
    components: {
      transform: {
        position: { x: 300, y: 384 },
        size: { width: 42, height: 42 },
        layer: 10,
      },
      visual: {
        mode: "asset",
        assetId: "hero-sprite",
        animation: "idle-up",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: false,
      },
      playerControl: {
        speed: 260,
      },
    },
  };
}

function makeArcadeCatchPlayer(playerRoleLabel: string): GameEntity {
  const player = makeArcadePlayer(playerRoleLabel);
  player.components.transform = {
    ...player.components.transform!,
    size: { width: 72, height: 44 },
  };
  player.components.visual = {
    mode: "asset",
    assetId: "star-catcher-basket-01",
    animation: "idle",
    opacity: 1,
  };
  player.components.collider = {
    shape: "rectangle",
    size: { width: 72, height: 44 },
    offset: { x: 0, y: 0 },
    isTrigger: false,
  };

  return player;
}

function makeArcadeDodgePlayer(playerRoleLabel: string): GameEntity {
  const player = makeArcadePlayer(playerRoleLabel);
  player.components.transform = {
    ...player.components.transform!,
    size: { width: 72, height: 48 },
  };
  player.components.visual = {
    mode: "asset",
    assetId: "bubble-submarine-01",
    animation: "idle",
    opacity: 1,
  };

  return player;
}

function makeArcadeCatchObject(name: string): GameEntity {
  return {
    id: "falling-star",
    name,
    kind: "collectible",
    components: {
      transform: {
        position: { x: 192, y: 64 },
        size: { width: 34, height: 34 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "falling-star-01",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      collectible: {
        value: 10,
      },
      arcadeObject: {
        role: "catch",
        scoreDelta: 10,
        lifeDelta: 0,
        resetOnContact: true,
      },
      fallingMotion: {
        speedY: 120,
        resetY: -48,
        bottomY: 480,
        laneX: 192,
      },
      spawner: {
        seed: "catch-a",
        intervalMs: 900,
        maxActive: 1,
        lanes: [128, 224, 320],
        objectRole: "catch",
      },
    },
  };
}

function makeArcadeAvoidObject(name: string): GameEntity {
  return {
    id: "falling-rock",
    name,
    kind: "hazard",
    components: {
      transform: {
        position: { x: 384, y: 32 },
        size: { width: 42, height: 42 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "falling-rock-01",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      hazard: {
        effect: "lose-life",
      },
      arcadeObject: {
        role: "avoid",
        scoreDelta: 0,
        lifeDelta: -1,
        resetOnContact: true,
      },
      fallingMotion: {
        speedY: 150,
        resetY: -64,
        bottomY: 480,
        laneX: 384,
      },
      spawner: {
        seed: "avoid-a",
        intervalMs: 1200,
        maxActive: 1,
        lanes: [192, 384, 448],
        objectRole: "avoid",
      },
    },
  };
}

function makeArcadeDodgeCollectible(name: string): GameEntity {
  return {
    id: "falling-crystal",
    name,
    kind: "collectible",
    components: {
      transform: {
        position: { x: 160, y: 64 },
        size: { width: 30, height: 30 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "star-seed-01",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      collectible: {
        value: 10,
      },
      arcadeObject: {
        role: "catch",
        scoreDelta: 10,
        lifeDelta: 0,
        resetOnContact: true,
      },
      fallingMotion: {
        speedY: 120,
        resetY: -48,
        bottomY: 480,
        laneX: 160,
      },
      spawner: {
        seed: "dodge-collect-a",
        intervalMs: 1300,
        maxActive: 1,
        lanes: [128, 288, 448],
        objectRole: "catch",
      },
    },
  };
}

function makeArcadeDodgeHazard(name: string): GameEntity {
  return {
    id: "falling-hazard",
    name,
    kind: "hazard",
    components: {
      transform: {
        position: { x: 384, y: 32 },
        size: { width: 44, height: 32 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "rock-small-01",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      hazard: {
        effect: "lose-life",
      },
      arcadeObject: {
        role: "avoid",
        scoreDelta: 0,
        lifeDelta: -1,
        resetOnContact: true,
      },
      fallingMotion: {
        speedY: 170,
        resetY: -64,
        bottomY: 480,
        laneX: 384,
      },
      spawner: {
        seed: "dodge-hazard-a",
        intervalMs: 850,
        maxActive: 1,
        lanes: [160, 320, 480],
        objectRole: "avoid",
      },
    },
  };
}

function makeSoftShooterProjectile(projectileLabel: string): GameEntity {
  return {
    id: "sparkle-shot",
    name: toTitleLabel(projectileLabel || "sparkles"),
    kind: "decoration",
    components: {
      transform: {
        position: { x: 0, y: -64 },
        size: { width: 12, height: 20 },
        layer: 9,
      },
      visual: {
        mode: "primitive",
        shape: "circle",
        color: "#fef08a",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      projectileMotion: {
        speedY: -340,
        cooldownMs: 350,
        spawnOffset: { x: 14, y: -20 },
        maxActive: 1,
        targetRole: "avoid",
      },
    },
  };
}

function makeSoftShooterTarget(name: string): GameEntity {
  return {
    id: "incoming-asteroid",
    name,
    kind: "hazard",
    components: {
      transform: {
        position: { x: 288, y: 48 },
        size: { width: 42, height: 34 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "rock-small-01",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      hazard: {
        effect: "lose-life",
      },
      arcadeObject: {
        role: "avoid",
        scoreDelta: 10,
        lifeDelta: -1,
        resetOnContact: true,
      },
      fallingMotion: {
        speedY: 110,
        resetY: -64,
        bottomY: 480,
        laneX: 288,
      },
      spawner: {
        seed: "soft-shooter-target-a",
        intervalMs: 900,
        maxActive: 1,
        lanes: [144, 288, 432],
        objectRole: "avoid",
      },
    },
  };
}

const MAZE_DOT_TERRAIN_ROWS = [
  "XXXXXXXXXX",
  "XPPXPPPPPX",
  "XPPPPPXPPX",
  "XPPXPPPPPX",
  "XXXXXXXXXX",
] as const;

function createMazeDotTerrain(): GameSceneTerrain {
  return {
    tileSize: 64,
    layer: -100,
    rows: [...MAZE_DOT_TERRAIN_ROWS],
    palette: {
      P: {
        terrain: "path",
        walkable: true,
        baseAssetIds: ["grass-01"],
        overlayAssetIds: createNumberedAssetIds("dirt-connect", 16),
        connectsTo: ["path"],
      },
      X: {
        terrain: "blocked",
        walkable: false,
        baseAssetIds: ["forest-boundary-01"],
      },
    },
  };
}

function createNumberedAssetIds(prefix: string, count: number): string[] {
  return Array.from(
    { length: count },
    (_, index) => `${prefix}-${index.toString().padStart(2, "0")}`,
  );
}

function makeMazeDotPlayer(playerRoleLabel: string): GameEntity {
  return {
    id: "player",
    name: toTitleLabel(playerRoleLabel || "player"),
    kind: "player",
    components: {
      transform: {
        position: { x: 96, y: 96 },
        size: { width: 38, height: 38 },
        layer: 10,
      },
      visual: {
        mode: "asset",
        assetId: "hero-sprite",
        animation: "idle-right",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: false,
      },
      playerControl: {
        speed: 220,
      },
    },
  };
}

function makeMazeDotPickup(
  id: string,
  name: string,
  position: { x: number; y: number },
): GameEntity {
  return {
    id,
    name,
    kind: "collectible",
    components: {
      transform: {
        position,
        size: { width: 18, height: 18 },
        layer: 8,
      },
      visual: {
        mode: "primitive",
        shape: "circle",
        color: "#fde68a",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      collectible: {
        value: 10,
      },
      arcadeObject: {
        role: "catch",
        scoreDelta: 10,
        lifeDelta: 0,
        resetOnContact: false,
      },
    },
  };
}

function makeMazeDotPatrolHazard(name: string): GameEntity {
  return {
    id: "patrol-hazard",
    name,
    kind: "hazard",
    components: {
      transform: {
        position: { x: 256, y: 160 },
        size: { width: 36, height: 36 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "rock-small-01",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      hazard: {
        effect: "lose-life",
      },
      arcadeObject: {
        role: "avoid",
        scoreDelta: 0,
        lifeDelta: -1,
        resetOnContact: false,
      },
      patrolMotion: {
        axis: "horizontal",
        speed: 80,
        min: 256,
        max: 320,
      },
    },
  };
}

function makeCustomizationGuide(objectiveLabel: string): GameEntity {
  return {
    id: "customization-guide",
    name: "Guide",
    kind: "npc",
    components: {
      transform: {
        position: { x: 216, y: 196 },
        size: { width: 44, height: 52 },
        layer: 10,
      },
      visual: {
        mode: "asset",
        assetId: "hero-sprite",
        animation: "idle-down",
        tint: "#8b6ad9",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      interaction: {
        prompt: "Look",
        action: "showDialogue",
      },
      dialogue: {
        lines: [objectiveLabel],
      },
    },
  };
}

function makeStarterMushroomDecoration(name: string): GameEntity {
  return {
    id: "starter-mushroom-decoration",
    name: toTitleLabel(name),
    kind: "decoration",
    components: {
      transform: {
        position: { x: 352, y: 248 },
        size: { width: 48, height: 40 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "mushroom-cluster-01",
        opacity: 1,
      },
    },
  };
}

function createCustomizationRoomAssets() {
  return copySharedCatalogAssetToManifest(
    copySharedCatalogAssetToManifest(
      createBundledStarterAssets(),
      "girl-avatar-sprite",
    ),
    "mushroom-cluster-01",
  );
}

function helperLabelForPlan(plan: StarterPromptPlan): string {
  return plan.intentFrame.requestedAssets.length > 1
    ? (plan.intentFrame.requestedAssets[0] ?? "guide")
    : "guide";
}

function makeHelperNpc(name: string, objectiveLabel: string): GameEntity {
  return {
    id: "helper-npc",
    name,
    kind: "npc",
    components: {
      transform: {
        position: { x: 248, y: 196 },
        size: { width: 44, height: 52 },
        layer: 10,
      },
      visual: {
        mode: "asset",
        assetId: "hero-sprite",
        animation: "idle-down",
        tint: "#8b6ad9",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      interaction: {
        prompt: "Talk",
        action: "showDialogue",
      },
      dialogue: {
        lines: [`Your adventure goal: ${objectiveLabel}`],
      },
    },
  };
}

function makeQuestItem(name: string): GameEntity {
  return {
    id: "quest-item",
    name,
    kind: "collectible",
    components: {
      transform: {
        position: { x: 384, y: 224 },
        size: { width: 28, height: 28 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "gem-01",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      collectible: {
        value: 1,
      },
    },
  };
}

function makeKeyDoorGuide(objectiveLabel: string): GameEntity {
  return {
    id: "key-door-guide",
    name: "Guide",
    kind: "npc",
    components: {
      transform: {
        position: { x: 216, y: 196 },
        size: { width: 44, height: 52 },
        layer: 10,
      },
      visual: {
        mode: "asset",
        assetId: "hero-sprite",
        animation: "idle-down",
        tint: "#8b6ad9",
        opacity: 1,
      },
      collider: {
        shape: "circle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      interaction: {
        prompt: "Hint",
        action: "showDialogue",
      },
      dialogue: {
        lines: [objectiveLabel],
      },
    },
  };
}

function makeKeyPickup(name: string): GameEntity {
  return {
    id: "key-pickup",
    name,
    kind: "item",
    components: {
      transform: {
        position: { x: 320, y: 224 },
        size: { width: 32, height: 32 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "gem-01",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      interaction: {
        prompt: `Pick up ${name}`,
        action: "collectItem",
      },
      inventoryPickup: {
        itemId: "quest-key",
      },
    },
  };
}

function makeStoryGoal(name: string): GameEntity {
  return {
    id: "story-goal",
    name,
    kind: "goal",
    components: {
      transform: {
        position: { x: 536, y: 200 },
        size: { width: 64, height: 64 },
        layer: 8,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      goal: {},
    },
  };
}

function makeLockedGate(gateName: string, keyName: string): GameEntity {
  return {
    id: "locked-gate",
    name: gateName,
    kind: "goal",
    components: {
      transform: {
        position: { x: 536, y: 200 },
        size: { width: 64, height: 64 },
        layer: 8,
      },
      visual: {
        mode: "asset",
        assetId: "signpost-01",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      goal: {
        requiredItemId: "quest-key",
        lockedPrompt: `The ${gateName} needs the ${keyName}.`,
        successPrompt: `You opened the ${gateName}.`,
      },
    },
  };
}

function makeStoryExit(): ExitTrigger {
  return {
    id: "story-exit",
    position: { x: 568, y: 96 },
    size: { width: 48, height: 64 },
  };
}

function makeBoundarySolids(): GameEntity[] {
  return [
    makeBoundarySolid("boundary-north", "North Boundary", {
      x: 0,
      y: -PROMPT_BOUNDARY_THICKNESS,
      width: PROMPT_WORLD_SIZE.width,
      height: PROMPT_BOUNDARY_THICKNESS,
    }),
    makeBoundarySolid("boundary-south", "South Boundary", {
      x: 0,
      y: PROMPT_WORLD_SIZE.height,
      width: PROMPT_WORLD_SIZE.width,
      height: PROMPT_BOUNDARY_THICKNESS,
    }),
    makeBoundarySolid("boundary-west", "West Boundary", {
      x: -PROMPT_BOUNDARY_THICKNESS,
      y: 0,
      width: PROMPT_BOUNDARY_THICKNESS,
      height: PROMPT_WORLD_SIZE.height,
    }),
    makeBoundarySolid("boundary-east", "East Boundary", {
      x: PROMPT_WORLD_SIZE.width,
      y: 0,
      width: PROMPT_BOUNDARY_THICKNESS,
      height: PROMPT_WORLD_SIZE.height,
    }),
  ];
}

function makeBoundarySolid(
  id: string,
  name: string,
  bounds: { x: number; y: number; width: number; height: number },
): GameEntity {
  return {
    id,
    name,
    kind: "solid",
    components: {
      transform: {
        position: { x: bounds.x, y: bounds.y },
        size: { width: bounds.width, height: bounds.height },
        layer: 20,
      },
      visual: {
        mode: "primitive",
        shape: "rectangle",
        color: "#0f172a",
        opacity: 0,
      },
      collider: {
        shape: "rectangle",
        size: { width: bounds.width, height: bounds.height },
        offset: { x: 0, y: 0 },
        isTrigger: false,
      },
      solid: {
        blocksMovement: true,
      },
    },
  };
}

function backgroundColorForEnvironment(environment: string): string {
  const normalized = environment.toLowerCase();
  if (normalized.includes("jungle")) return "#70b36a";
  if (normalized.includes("village")) return "#b6d58a";
  return "#8fcf7a";
}

function semanticRoomBackgroundColor(catalogAssetId: string): string {
  const palette = ["#dbeafe", "#fef3c7", "#fae8ff", "#dcfce7", "#ffe4e6"];
  const hash = [...catalogAssetId].reduce(
    (total, character) => total + character.codePointAt(0)!,
    0,
  );
  return palette[hash % palette.length]!;
}

function sanitizeDerivedText(value: string): string {
  const normalized = value.trim().replace(/\s+/g, " ");
  return normalized.slice(0, 80) || "Find the goal.";
}

function toTitleLabel(value: string): string {
  return sanitizeDerivedText(value)
    .replace(/[.]+$/g, "")
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function toTitleSentence(value: string): string {
  return `${toTitleLabel(value)}.`;
}

function withAgeBand(
  plan: StarterPromptPlan,
  ageBand: StarterPromptAgeBand,
): StarterPromptPlan {
  return {
    ...plan,
    ageBand,
    intentFrame: {
      ...plan.intentFrame,
      ageBand,
    },
  };
}

function sanitizeGameName(gameName: string): string {
  const normalized = gameName.trim().replace(/\s+/g, " ");
  return (normalized || DEFAULT_GAME_NAME).slice(0, MAX_GAME_NAME_LENGTH);
}

function findMatchingFixture(
  prompt: string,
): (typeof STARTER_PROMPT_FIXTURES)[number] | undefined {
  const normalizedPrompt = normalizePrompt(prompt);
  const exactFixture = STARTER_PROMPT_FIXTURES.find(
    (fixture) => normalizePrompt(fixture.prompt) === normalizedPrompt,
  );
  if (exactFixture) {
    return exactFixture;
  }

  if (isFairyTeddySupportedVariant(normalizedPrompt)) {
    return STARTER_PROMPT_FIXTURES.find(
      (fixture) => fixture.prompt === FAIRY_TEDDY_FIXTURE_PROMPT,
    );
  }
}

function isFairyTeddySupportedVariant(normalizedPrompt: string): boolean {
  return (
    normalizedPrompt === "a fairy adventure where i save a lost teddy bear" ||
    normalizedPrompt === "a fairy adventure where i save a lost teddy bear."
  );
}

function normalizePrompt(prompt: string): string {
  return prompt.trim().replace(/\s+/g, " ").toLowerCase();
}
