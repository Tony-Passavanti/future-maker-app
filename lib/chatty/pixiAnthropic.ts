import type {
  DomainOperationEnvelope,
  DomainOperation,
} from "@/lib/game-engine/domainOperations";
import {
  convertDomainOperationsToDocumentOperations,
  isArcadeObjectGameplayOnlyLabel,
  parseDomainOperationEnvelope,
} from "@/lib/game-engine/domainOperations";
import { parseSupportTextLines } from "@/lib/game-engine/supportText";
import type { GameDocument } from "@/lib/game-engine/types";

export type PixiChattyModelResult =
  | {
      kind: "operations";
      reply: string;
      envelope: DomainOperationEnvelope;
    }
  | {
      kind: "decline";
      reply: string;
    };

export type PixiChattyModelClient = (input: {
  prompt: string;
  document: GameDocument;
}) => Promise<PixiChattyModelResult>;

export class PixiChattyInvalidEditError extends Error {
  constructor() {
    super("Pixi Chatty returned an invalid edit.");
    this.name = "PixiChattyInvalidEditError";
  }
}

export const isPixiChattyInvalidEditError = (
  error: unknown,
): error is PixiChattyInvalidEditError =>
  error instanceof PixiChattyInvalidEditError ||
  (isRecord(error) && error.name === "PixiChattyInvalidEditError");

const MODEL = "claude-sonnet-4-6";
const MAX_OPERATIONS_PER_RESPONSE = 6;
const TOOL_NAME = "apply_pixi_domain_operations";
const HAZARD_MOVEMENT_VERBS = [
  "drift",
  "fall",
  "fly",
  "go",
  "move",
  "run",
  "travel",
] as const;
const HAZARD_SPEED_TARGET_FILLERS = new Set([
  "a",
  "at",
  "be",
  "can",
  "must",
  "movement",
  "need",
  "needs",
  "should",
  "then",
  "to",
  ...HAZARD_MOVEMENT_VERBS,
]);
const HAZARD_SPEED_DIRECTION_SUFFIXES = new Set([
  "",
  "not the player",
  "rate",
  "without changing frequency",
]);
const HAZARD_MOVEMENT_VERB_PATTERN = `(?:${HAZARD_MOVEMENT_VERBS.join("|")})`;
const NEGATED_HAZARD_SPEED_PATTERN = new RegExp(
  String.raw`\bhazards?\s+(?:(?:can|could|must|should|would)\s+)?not\s+(?:${HAZARD_MOVEMENT_VERB_PATTERN}\s+)?(?:any\s+)?(?:faster|slower)\b`,
);
const HAZARD_RATE_SPEED_PATTERN = new RegExp(
  String.raw`\b(?:make\s+)?(?:the\s+)?hazards?\s+(?:(?:should|must|can|needs?\s+to|to)\s+)?${HAZARD_MOVEMENT_VERB_PATTERN}\s+at\s+(?:a\s+)?(?:faster|slower)\s+rate\b`,
);
const HAZARD_RELATIVE_SPEED_PATTERN = new RegExp(
  String.raw`\b(?:make\s+)?(?:the\s+)?hazards?\s+(?:(?:should|must|can|needs?\s+to|to)\s+)?(?:${HAZARD_MOVEMENT_VERB_PATTERN}\s+)?(?:faster|slower|quickly|rapidly)\b`,
);
const HAZARD_FREQUENCY_SYSTEM_CONSTRAINT =
  "Routing precondition (overrides later general examples): Only when current_document has an arcade-loop with configured hazards, map spawn more hazards or spawn hazards more often to one change-arcade-hazard-frequency increase operation. Map the corresponding less-often or slower request to one decrease operation. For an arcade-loop without configured hazards, keep supported legacy spawn-rate requests on set-arcade-spawn-rate. Never emit a hazard-frequency operation without a configured hazard pool. ";
const HAZARD_SPEED_SYSTEM_CONSTRAINT =
  "Hazard-speed routing: Only handle hazard speed when current_document has an enabled arcade-loop with configured hazards. Map make hazards faster or slower to one change-arcade-hazard-global-speed operation. For one unambiguous existing hazard label, map a named faster or slower request to one change-arcade-hazard-type-speed operation using that type's exact id from current_document. Otherwise decline. Decline exact hazard-speed multipliers and ambiguous or unknown named targets. Never emit more than one hazard-speed operation in one response. ";
const HAZARD_MOTION_SYSTEM_CONSTRAINT =
  "Hazard-motion routing: Only handle hazard motion when current_document has an enabled arcade-loop with configured hazards. Map make movement less predictable to one set-arcade-hazard-movement-variety operation, advancing only one closed step from straight-only to mixed or mixed to varied. For one unambiguous existing hazard label that supports weave, map a named zigzag request to one set-arcade-hazard-type-motion operation using that type's exact id and the closed straight plus weave profile subset. Otherwise decline. Never emit unseeded randomness or more than one hazard-motion operation. ";
const HAZARD_ABUNDANCE_SYSTEM_CONSTRAINT =
  "Hazard-abundance routing: Only handle a request to add more of one unambiguous existing hazard label. Emit exactly one increase-arcade-hazard-type-abundance operation using that type's exact id from current_document. This operation adds no new hazard type and must not be used for global concurrency, spawn frequency, speed, motion, difficulty, unknown labels, or ambiguous labels. ";
const HAZARD_TYPE_ADDITION_SYSTEM_CONSTRAINT =
  "Hazard-type addition routing: For a request to add one distinct new hazard kind, emit exactly one add-arcade-hazard-type operation with one to three short safe descriptive terms from the request. Supply no ids, URLs, catalog details, tuning, or asset provenance. Do not use this operation to add more of an existing configured type. ";
const hasConfiguredArcadeHazards = (document: GameDocument): boolean =>
  document.systems.some(
    (system) =>
      system.id === "arcade-loop" &&
      system.enabled &&
      Boolean(system.hazards?.types.length),
  );
const ARCADE_COUNT_TOKEN = String.raw`(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen|score|pair|\d+)`;
const ARCADE_SPEED_FRACTION_TOKEN = String.raw`(?:half|quarter|third|fourth)`;
const ARCADE_SPEED_WORDED_MAGNITUDE_PATTERN = new RegExp(
  String.raw`\b(?:${ARCADE_COUNT_TOKEN}\s+(?:x|percent|times?)\s+(?:faster|slower)|(?:${ARCADE_COUNT_TOKEN}\s+(?:percent|times?)|${ARCADE_COUNT_TOKEN}\s*(?:%|x)|(?:a\s+)?${ARCADE_SPEED_FRACTION_TOKEN}|twice)\s+as\s+(?:fast|slow))\b`,
  "i",
);
const ARCADE_SPEED_WORDED_POST_MAGNITUDE_PATTERN = new RegExp(
  String.raw`\b(?:faster|slower)\s+by\s+${ARCADE_COUNT_TOKEN}(?:\s*(?:x|percent|times?))?\b`,
  "i",
);
const ARCADE_SPEED_WORDED_DIRECT_MAGNITUDE_PATTERN = new RegExp(
  String.raw`\bspeed(?:\s+of\s+[^.!?;,\r\n]{1,40})?\s*(?:to|at|=)\s*(?:${ARCADE_COUNT_TOKEN}(?:\s*(?:%|x)|\s+(?:percent|times?))?|(?:a\s+)?${ARCADE_SPEED_FRACTION_TOKEN}|twice)\b`,
  "i",
);
const ARCADE_TIME_UNIT = String.raw`(?:milliseconds?|frames?|seconds?|minutes?|hours?|days?|weeks?|months?|years?)`;
const ARCADE_SINGULAR_TIME_UNIT = String.raw`(?:millisecond|frame|second|minute|hour|day|week|month|year)`;
const canonicalizeHazardLabelToken = (token: string): string => {
  let singular = token;
  if (token.length > 3 && token.endsWith("ies")) {
    singular = token.slice(0, -3);
  } else if (
    token.length > 3 &&
    token.endsWith("s") &&
    !token.endsWith("ss") &&
    !token.endsWith("us") &&
    !token.endsWith("is")
  ) {
    singular = token.slice(0, -1);
  }
  if (singular.length > 2 && singular.endsWith("ie")) {
    return singular.slice(0, -2);
  }
  return singular.length > 3 && singular.endsWith("y")
    ? singular.slice(0, -1)
    : singular;
};
const ARCADE_CADENCE_PHRASE = String.raw`(?:(?:every|per|each)\s+(?:${ARCADE_COUNT_TOKEN}\s+)?${ARCADE_TIME_UNIT}|(?:once|twice|thrice)\s+(?:a|an|every)\s+${ARCADE_SINGULAR_TIME_UNIT}|${ARCADE_COUNT_TOKEN}\s+times?\s+(?:a|an|every|per|each)\s+${ARCADE_SINGULAR_TIME_UNIT})`;
const ARCADE_HAZARD_CADENCE_AFTER_PATTERN = new RegExp(
  String.raw`\bhazards?\b[^.!?]{0,40}\b${ARCADE_CADENCE_PHRASE}\b`,
);
const ARCADE_HAZARD_CADENCE_BEFORE_PATTERN = new RegExp(
  String.raw`\b${ARCADE_CADENCE_PHRASE}\b[^.!?]{0,40}\bhazards?\b`,
);
const ARCADE_SERIALIZED_COUNT_PATTERN = new RegExp(
  String.raw`\b${ARCADE_COUNT_TOKEN}(?:\s+hazards?)?\s+at\s+a\s+time\b`,
);
const ARCADE_UNTIL_CONCURRENCY_PATTERN = new RegExp(
  String.raw`\buntil\b[^.!?]{0,12}\b${ARCADE_COUNT_TOKEN}\b(?:\s+hazards?\b|[^.!?]{0,20}\b(?:on\s+screen|at\s+once|active|simultaneous(?:ly)?|together)\b)`,
);
const ARCADE_IMPERATIVE_CONCURRENCY_PATTERN = new RegExp(
  String.raw`(?:^|[.!?]\s*)(?:please\s+)?have\b[^.!?]{0,12}\b${ARCADE_COUNT_TOKEN}\b[^.!?]{0,12}\b(?:on\s+screen|at\s+once|active|simultaneous(?:ly)?|together)\b`,
);
const ARCADE_TARGET_HAZARD_COUNT_PATTERN = new RegExp(
  String.raw`\b(?:add|show|put|set|make|keep|want|need)\b[^.!?]{0,16}\b${ARCADE_COUNT_TOKEN}\s+hazards?\b`,
);
const ARCADE_EXISTENCE_COUNT_PATTERN = new RegExp(
  String.raw`\bthere\s+(?:will\s+be|should\s+be)\b[^.!?]{0,16}\b${ARCADE_COUNT_TOKEN}\b`,
);
const ARCADE_DIRECTIVE_EXISTENCE_COUNT_PATTERN = new RegExp(
  String.raw`\b(?:make\s+sure|ensure)\b[^.!?]{0,20}\bthere\s+are\b[^.!?]{0,8}\b${ARCADE_COUNT_TOKEN}\b`,
);
const ARCADE_PURPOSE_CONCURRENCY_COUNT_PATTERN = new RegExp(
  String.raw`\b(?:(?:add|show|put)\s+(?:more|another|extra)\s+hazards?|make\s+it)\b[^.!?]{0,30}\bso\s+(?:that\s+)?(?:(?:there\s+are|we\s+see)\s+)?(?:(?:only|exactly)\s+)?${ARCADE_COUNT_TOKEN}\b(?:\s+hazards?\b|[^.!?]{0,20}\b(?:on\s+screen|at\s+once|active|simultaneous(?:ly)?|together)\b)`,
);
const CHILD_PROVENANCE_PATTERN =
  /\b(?:found in (?:our )?collection|pre-?generated|stock (?:art|assets?)|existing assets?|art librar(?:y|ies)|shared assets?|asset packs?|collections?|catalogs?|shared|warehouses?|librar(?:y|ies)|packs?|reus(?:e|ed|ing)|provenance)\b/i;
const CHILD_PROVENANCE_GLOBAL_PATTERN =
  /\b(?:found in (?:our )?collection|pre-?generated|stock (?:art|assets?)|existing assets?|art librar(?:y|ies)|shared assets?|asset packs?|collections?|catalogs?|shared|warehouses?|librar(?:y|ies)|packs?|reus(?:e|ed|ing)|provenance)\b/gi;
const CHILD_FALSE_FRESH_ORIGIN_GLOBAL_PATTERN =
  /\b(?:brand[-\s]+new\s+art|unique\s+image|made\s+just\s+for\s+you|i\s+(?:draw|drew|drawn|drawing|generate|generated|generating)|fresh(?:ly)?|new(?:ly)?|unique|exclusive|draw|drew|drawn|drawing|generate|generated|generating|made\s+just)\b/gi;
const CHILD_FALSE_FRESH_ORIGIN_PATTERN = new RegExp(
  CHILD_FALSE_FRESH_ORIGIN_GLOBAL_PATTERN.source,
  "i",
);

export const PIXI_CHATTY_OPERATION_TOOL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["schemaVersion", "operations"],
  properties: {
    schemaVersion: { const: 1 },
    operations: {
      type: "array",
      minItems: 1,
      maxItems: MAX_OPERATIONS_PER_RESPONSE,
      items: {
        oneOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            properties: {
              type: { const: "make-player-move-faster" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            properties: {
              type: { const: "make-player-jump-higher" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "lives"],
            properties: {
              type: { const: "set-arcade-lives" },
              lives: { type: "integer", minimum: 1, maximum: 9 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "durationSeconds"],
            properties: {
              type: { const: "set-arcade-timer" },
              durationSeconds: { type: "integer", minimum: 1, maximum: 300 },
              endBehavior: { enum: ["complete", "game-over"] },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "preset"],
            properties: {
              type: { const: "set-arcade-difficulty" },
              preset: {
                enum: ["very-easy", "easy", "normal", "hard", "very-hard"],
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "direction"],
            properties: {
              type: { const: "change-arcade-difficulty" },
              direction: { enum: ["harder", "easier"] },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "direction"],
            properties: {
              type: { const: "change-arcade-hazard-concurrency" },
              direction: { const: "increase" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "spawnRateMultiplier"],
            properties: {
              type: { const: "set-arcade-spawn-rate" },
              spawnRateMultiplier: { type: "number", minimum: 0.5, maximum: 2 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "direction"],
            properties: {
              type: { const: "change-arcade-hazard-frequency" },
              direction: { enum: ["increase", "decrease"] },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "direction"],
            properties: {
              type: { const: "change-arcade-hazard-global-speed" },
              direction: { enum: ["increase", "decrease"] },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "hazardTypeId", "direction"],
            properties: {
              type: { const: "change-arcade-hazard-type-speed" },
              hazardTypeId: { type: "string", minLength: 1, maxLength: 80 },
              direction: { enum: ["increase", "decrease"] },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "movementVariety"],
            properties: {
              type: { const: "set-arcade-hazard-movement-variety" },
              movementVariety: {
                enum: ["straight-only", "mixed", "varied"],
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "hazardTypeId", "motionProfiles"],
            properties: {
              type: { const: "set-arcade-hazard-type-motion" },
              hazardTypeId: { type: "string", minLength: 1, maxLength: 80 },
              motionProfiles: {
                type: "array",
                minItems: 1,
                maxItems: 4,
                uniqueItems: true,
                items: {
                  enum: ["straight", "diagonal", "weave", "horizontal-sweep"],
                },
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "hazardTypeId"],
            properties: {
              type: { const: "increase-arcade-hazard-type-abundance" },
              hazardTypeId: { type: "string", minLength: 1, maxLength: 80 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "descriptionTerms"],
            properties: {
              type: { const: "add-arcade-hazard-type" },
              descriptionTerms: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 1, maxLength: 40 },
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            properties: {
              type: { const: "add-arcade-checkpoint" },
              sceneId: { type: "string", minLength: 1, maxLength: 80 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "role", "label"],
            properties: {
              type: { const: "set-arcade-object-label" },
              role: { enum: ["catch", "avoid"] },
              label: { type: "string", minLength: 1, maxLength: 40 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            properties: {
              type: { const: "add-treasure-chest-containing-gem" },
              sceneId: { type: "string", minLength: 1, maxLength: 80 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            properties: {
              type: { const: "add-night-forest-scene" },
              fromSceneId: { type: "string", minLength: 1, maxLength: 80 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            properties: {
              type: { const: "add-key-door-quest" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            anyOf: [{ required: ["tags"] }, { required: ["aliases"] }],
            properties: {
              type: { const: "add-shared-catalog-decoration" },
              sceneId: { type: "string", minLength: 1, maxLength: 80 },
              tags: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 1, maxLength: 40 },
              },
              aliases: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 1, maxLength: 40 },
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "role", "terms"],
            properties: {
              type: { const: "replace-visual-from-shared-catalog" },
              role: {
                enum: [
                  "arcade-player-object",
                  "collectible",
                  "hazard",
                  "background",
                  "player-character",
                  "npc",
                  "item",
                  "prop",
                ],
              },
              terms: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 1, maxLength: 40 },
              },
              entityId: { type: "string", minLength: 1, maxLength: 80 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "terms"],
            properties: {
              type: { const: "apply-shared-catalog-pack" },
              terms: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 1, maxLength: 40 },
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            anyOf: [{ required: ["tags"] }, { required: ["aliases"] }],
            properties: {
              type: { const: "change-player-avatar-from-catalog" },
              tags: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 1, maxLength: 40 },
              },
              aliases: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 1, maxLength: 40 },
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "lines"],
            properties: {
              type: { const: "set-key-door-support-text" },
              lines: {
                type: "array",
                minItems: 1,
                maxItems: 3,
                items: { type: "string", minLength: 1, maxLength: 80 },
              },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            properties: {
              type: { const: "set-goal-required-existing-item" },
              sceneId: { type: "string", minLength: 1, maxLength: 80 },
              goalEntityId: { type: "string", minLength: 1, maxLength: 80 },
              itemId: { type: "string", minLength: 1, maxLength: 80 },
            },
          },
        ],
      },
    },
  },
} as const;

export const fakePixiChattyModelClient: PixiChattyModelClient = async ({
  prompt,
  document,
}) => {
  const lowerPrompt = prompt.toLowerCase();
  const operation = deterministicOperationFromPrompt(lowerPrompt, document);
  if (!operation) {
    return {
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    };
  }

  const envelope: DomainOperationEnvelope = {
    schemaVersion: 1,
    operations: [operation],
  };
  if (process.env.FMS_FAKE_CHATTY_SURFACE_INVALID_EDITS === "1") {
    return {
      kind: "operations",
      reply: sanitizeChildFacingReply(
        replyForOperation(operation, document),
        "I updated your game.",
      ),
      envelope,
    };
  }

  if (operation.type !== "add-arcade-hazard-type") {
    const validation = convertDomainOperationsToDocumentOperations(
      document,
      envelope,
    );
    if (!validation.ok) {
      return {
        kind: "decline",
        reply: "Sorry, I can't do that quite yet!",
      };
    }
  }

  return {
    kind: "operations",
    reply: sanitizeChildFacingReply(
      replyForOperation(operation, document),
      "I updated your game.",
    ),
    envelope,
  };
};

export const pixiAnthropicChattyModelClient: PixiChattyModelClient = async ({
  prompt,
  document,
}) => {
  if (process.env.FMS_FAKE_CHATTY === "1") {
    return fakePixiChattyModelClient({ prompt, document });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured.");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 800,
      system:
        HAZARD_FREQUENCY_SYSTEM_CONSTRAINT +
        HAZARD_SPEED_SYSTEM_CONSTRAINT +
        HAZARD_MOTION_SYSTEM_CONSTRAINT +
        HAZARD_ABUNDANCE_SYSTEM_CONSTRAINT +
        HAZARD_TYPE_ADDITION_SYSTEM_CONSTRAINT +
        "You are Chatty, a kid-friendly Pixi JSON game editing assistant.\n\nUse only structured Pixi domain operations. You can make the player move faster, make the player jump higher, change arcade lives, arcade timer duration, arcade difficulty, simultaneous arcade hazard concurrency, relative arcade hazard spawn frequency, relative global or named arcade hazard speed, increase one existing named hazard type's abundance, add one distinct new hazard type, or arcade spawn rate for games that already have an arcade loop, rename arcade catch or avoid object labels for games that already have an arcade loop, add an arcade checkpoint for games that already have an arcade loop, add a treasure chest containing a gem, replace an existing compatible visual using short descriptive terms, apply one visual theme to compatible existing visuals, add one shared catalog decoration by safe tag or alias, swap the player avatar to one compatible shared catalog player-character by safe tag or alias, add a connected night forest scene, add one simple key-door quest to a game that already has an unlocked goal, make an existing unlocked goal require an existing inventory item, or generate one to three short guide support lines for an existing key-door game. Map relative difficulty wording such as make it harder or make it easier to one change-arcade-difficulty operation. Map an exact supported difficulty label to set-arcade-difficulty; the only labels are very-easy, easy, normal, hard, and very-hard. Map add more hazards to one change-arcade-hazard-concurrency increase operation. For hazard concurrency, emit only change-arcade-hazard-concurrency with direction increase. Decline exact concurrency and fewer-hazard requests. Map spawn more hazards or spawn hazards more often to one change-arcade-hazard-frequency increase operation. Map spawn hazards less often or make hazards spawn slower to one change-arcade-hazard-frequency decrease operation. Decline exact hazard-frequency requests. Do not map spawn more hazards to concurrency; it refers to spawn frequency. Do not map hazard rate, frequency, or more-often requests to concurrency. Do not map hazard interval requests such as every second or per second to concurrency. Do not map hazard-relative speed wording such as faster, slower, speed, quickly, or rapidly to concurrency. Do not map requests for a new, different, type, or kind of hazard to concurrency. Do not map named or qualified hazard requests such as add more rock hazards to concurrency. Qualified requests include both more rock hazards and more hazards of the rock type. Do not map add falling branches as another hazard to concurrency. Do not increase concurrency for one-at-a-time, singly, or individually wording. Use replace-visual-from-shared-catalog for one existing arcade player, collectible, hazard, or background, or one existing adventure player-character, npc, collectible, item, or prop. Use apply-shared-catalog-pack only for whole-theme requests. Supply only a closed role, one to three short descriptive terms, and an entityId only when current_document makes the target unambiguous; never supply asset IDs or URLs. Arcade object label changes must keep the object's current catch/avoid role and must not change score or life effects. Shared catalog decorations must use short safe tags or aliases from the requested object, such as mushroom, bush, rock, tree, sign, or bridge; player avatar swaps must use short safe tags or aliases for a compatible shared catalog player character; do not generate a new image for these operations. Guide support lines must be safe, plain text, based only on the structured current_document, and must not quote or preserve the child's wording. Child-facing reply text must describe visible objects or the theme without mentioning catalogs, warehouses, packs, libraries, existing/reused assets, or claiming that an image was newly drawn or generated. If the request does not map to those operations, reply with a short friendly decline. Do not generate code, imports, package changes, JSON patches, arbitrary scripts, open-ended dialogue graphs, relationship memory, or alternate endings.",
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            prompt,
            current_document: document,
          }),
        },
      ],
      tools: [
        {
          name: TOOL_NAME,
          description:
            "Apply bounded, validated domain operations to a Pixi JSON game document.",
          input_schema: PIXI_CHATTY_OPERATION_TOOL_SCHEMA,
        },
      ],
      tool_choice: { type: "auto" },
    }),
  });

  if (!response.ok) {
    throw new Error(`Anthropic request failed: ${response.status}`);
  }

  const body = (await response.json()) as unknown;
  if (!isRecord(body) || !Array.isArray(body.content)) {
    throw new Error("Anthropic response did not include content.");
  }

  const toolUses = body.content.filter(
    (item) =>
      isRecord(item) && item.type === "tool_use" && item.name === TOOL_NAME,
  );
  if (toolUses.length === 0) {
    const modelReply =
      body.content.map(textFromContentBlock).find(Boolean) ??
      "Sorry, I can't do that quite yet!";
    return {
      kind: "decline",
      reply: sanitizeChildFacingReply(
        modelReply,
        "Sorry, I can't do that quite yet!",
      ),
    };
  }

  const firstToolUseIndex = body.content.indexOf(toolUses[0]);
  const operations = toolUses.flatMap((toolUse) =>
    isRecord(toolUse) ? operationsFromToolInput(toolUse.input) : [],
  );
  if (operations.length > MAX_OPERATIONS_PER_RESPONSE) {
    throw new PixiChattyInvalidEditError();
  }
  const hazardFrequencyOperationCount = operations.filter(
    (operation) => operation.type === "change-arcade-hazard-frequency",
  ).length;
  if (
    hazardFrequencyOperationCount > 1 ||
    (hazardFrequencyOperationCount === 1 &&
      (!hasConfiguredArcadeHazards(document) ||
        operations.some(
          (operation) => operation.type === "set-arcade-spawn-rate",
        )))
  ) {
    throw new PixiChattyInvalidEditError();
  }
  const hazardSpeedOperations = operations.filter(
    (
      operation,
    ): operation is Extract<
      DomainOperation,
      | { type: "change-arcade-hazard-global-speed" }
      | { type: "change-arcade-hazard-type-speed" }
    > =>
      operation.type === "change-arcade-hazard-global-speed" ||
      operation.type === "change-arcade-hazard-type-speed",
  );
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  const configuredHazardTypes =
    arcadeSystem?.id === "arcade-loop" && arcadeSystem.enabled
      ? (arcadeSystem.hazards?.types ?? [])
      : [];
  const configuredHazardTypeIds = new Set(
    configuredHazardTypes.map((hazardType) => hazardType.id),
  );
  const configuredHazardLabelCounts = new Map<string, number>();
  if (arcadeSystem?.id === "arcade-loop" && arcadeSystem.enabled) {
    for (const hazardType of arcadeSystem.hazards?.types ?? []) {
      const label = hazardLabelIdentity(hazardType.label);
      configuredHazardLabelCounts.set(
        label,
        (configuredHazardLabelCounts.get(label) ?? 0) + 1,
      );
    }
  }
  const selectedNamedSpeedOperation = hazardSpeedOperations.find(
    (operation) => operation.type === "change-arcade-hazard-type-speed",
  );
  const hasInvalidSpeedDirection = hazardSpeedOperations.some(
    (operation) =>
      operation.direction !== "increase" && operation.direction !== "decrease",
  );
  const hasGlobalSpeedOperation = hazardSpeedOperations.some(
    (operation) => operation.type === "change-arcade-hazard-global-speed",
  );
  const normalizedPrompt = normalizePromptLabel(prompt);
  const hasOnlyMatchingRelativeSpeedOperations =
    operations.length > 0 &&
    operations.every(
      (operation) =>
        operation.type === "change-arcade-hazard-global-speed" ||
        operation.type === "change-arcade-hazard-type-speed" ||
        (operation.type === "make-player-move-faster" &&
          isExplicitPlayerSpeedRequest(normalizedPrompt)) ||
        (operation.type === "make-player-jump-higher" &&
          isExplicitPlayerJumpRequest(normalizedPrompt)) ||
        (operation.type === "change-arcade-hazard-frequency" &&
          isExplicitHazardSpawnSpeedRequest(normalizedPrompt)),
    );
  const configuredCanonicalLabelTokens = new Set(
    configuredHazardTypes.flatMap((hazardType) =>
      normalizePromptLabel(hazardType.label)
        .split(" ")
        .map(canonicalizeHazardLabelToken),
    ),
  );
  const canonicalPrompt = normalizedPrompt
    .split(" ")
    .map((token) => {
      const canonicalToken = canonicalizeHazardLabelToken(token);
      return configuredCanonicalLabelTokens.has(canonicalToken)
        ? canonicalToken
        : token;
    })
    .join(" ");
  const normalizedConfiguredHazardLabels = configuredHazardTypes
    .map((hazardType) =>
      normalizePromptLabel(hazardType.label)
        .split(" ")
        .map(canonicalizeHazardLabelToken)
        .join(" "),
    )
    .filter(Boolean)
    .sort((left, right) => right.length - left.length);
  const withoutConfiguredHazardLabels = (clause: string): string =>
    normalizedConfiguredHazardLabels.reduce((remainingClause, label) => {
      const labelPattern = label
        .split(" ")
        .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("\\s+");
      return remainingClause.replace(
        new RegExp(`\\b${labelPattern}\\b`, "g"),
        "",
      );
    }, clause);
  const canonicalPromptWithCommas = prompt
    .toLowerCase()
    .replace(/[^a-z0-9,]+/g, " ")
    .trim()
    .replace(/\b[a-z0-9]+\b/g, (token) => {
      const canonicalToken = canonicalizeHazardLabelToken(token);
      return configuredCanonicalLabelTokens.has(canonicalToken)
        ? canonicalToken
        : token;
    });
  const configuredLabelAlternation = normalizedConfiguredHazardLabels
    .map((label) => label.split(" ").join("\\s+"))
    .join("|");
  const protectedConfiguredLabelCommaIndices = new Set<number>();
  for (const label of normalizedConfiguredHazardLabels) {
    const labelAcrossPunctuation = label.split(" ").join("(?:\\s*,\\s*|\\s+)");
    for (const match of canonicalPromptWithCommas.matchAll(
      new RegExp(`\\b${labelAcrossPunctuation}\\b`, "g"),
    )) {
      const matchStart = match.index;
      const matchEnd = matchStart + match[0].length;
      for (let index = matchStart; index < matchEnd; index += 1) {
        if (canonicalPromptWithCommas[index] === ",") {
          protectedConfiguredLabelCommaIndices.add(index);
        }
      }
    }
  }
  const hasCommaSeparatedHazardTargets =
    configuredLabelAlternation.length > 0 &&
    new RegExp(
      `\\b(?:${configuredLabelAlternation})\\s*,\\s*(?:${configuredLabelAlternation})\\b`,
    ).test(canonicalPromptWithCommas);
  const protectedLabelSpans: Array<{ start: number; end: number }> = [];
  for (const label of normalizedConfiguredHazardLabels) {
    let searchFrom = 0;
    while (searchFrom < canonicalPrompt.length) {
      const start = canonicalPrompt.indexOf(label, searchFrom);
      if (start === -1) {
        break;
      }
      const end = start + label.length;
      const startsAtBoundary =
        start === 0 || canonicalPrompt[start - 1] === " ";
      const endsAtBoundary =
        end === canonicalPrompt.length || canonicalPrompt[end] === " ";
      if (startsAtBoundary && endsAtBoundary) {
        protectedLabelSpans.push({ start, end });
      }
      searchFrom = end;
    }
  }
  const promptClauses: string[] = [];
  let clauseStart = 0;
  for (const connector of canonicalPrompt.matchAll(
    /\b(?:(?:also|and|but|plus|whereas|while)|then(?=\s+(?:boost|can|change|could|decrease|have|increase|let|lower|make|must|need|raise|reduce|set|should|speed|want|would)\b))\b/g,
  )) {
    const connectorStart = connector.index;
    const connectorEnd = connectorStart + connector[0].length;
    const belongsToConfiguredLabel = protectedLabelSpans.some(
      ({ start, end }) => start <= connectorStart && connectorEnd <= end,
    );
    if (belongsToConfiguredLabel) {
      continue;
    }
    promptClauses.push(canonicalPrompt.slice(clauseStart, connectorStart));
    clauseStart = connectorEnd;
  }
  promptClauses.push(canonicalPrompt.slice(clauseStart));
  const normalizedPromptClauses = promptClauses
    .map((clause) => clause.trim())
    .filter(Boolean);
  const boundedRelativeSpeedSpans = [
    prompt,
    ...prompt.split(
      /(?:[.!?;,\r\n]+|\b(?:and|also|but|plus|whereas|while)\b)/i,
    ),
  ]
    .map((span) => span.trim())
    .filter(Boolean);
  const hasUnmatchedRelativeSpeedOutput =
    boundedRelativeSpeedSpans.some(isRelativeSpeedEditRequest) &&
    !hasOnlyMatchingRelativeSpeedOperations;
  const hazardTargetValidationSpans = isSpeedWordLabelAssignment(prompt)
    ? [prompt]
    : [prompt, ...normalizedPromptClauses];
  const hasUnknownHazardSpeedTarget = hazardTargetValidationSpans.some(
    (span) => {
      const normalizedSpan = normalizePromptLabel(span);
      return (
        (isRelativeSpeedEditRequest(span) ||
          hazardSpeedDirectionFromPrompt(span) !== null ||
          hazardSpeedMagnitudeFromPrompt(span)) &&
        !isSpeedWordLabelAssignment(span) &&
        !doesPromptRequestGlobalHazardSpeed(span) &&
        !configuredHazardTypes.some((hazardType) =>
          doesPromptReferenceHazardLabel(span, hazardType.label),
        ) &&
        !isExplicitPlayerSpeedRequest(normalizedSpan) &&
        !isExplicitPlayerJumpRequest(normalizedSpan) &&
        !isExplicitHazardSpawnSpeedRequest(normalizedSpan)
      );
    },
  );
  const speedIntentClauses = normalizedPromptClauses.filter((clause) => {
    if (
      isSpeedWordLabelAssignment(clause) ||
      !isRelativeSpeedEditRequest(withoutConfiguredHazardLabels(clause))
    ) {
      return false;
    }
    return (
      doesPromptRequestGlobalHazardSpeed(clause) ||
      configuredHazardTypes.some((hazardType) =>
        doesPromptReferenceHazardLabel(clause, hazardType.label),
      )
    );
  });
  const speedIntentClause =
    speedIntentClauses.length === 1 ? speedIntentClauses[0]! : null;
  const requestedSpeedDirection = speedIntentClause
    ? hazardSpeedDirectionFromPrompt(
        withoutConfiguredHazardLabels(speedIntentClause),
      )
    : null;
  const hasValidGlobalSpeedTarget =
    speedIntentClause !== null &&
    doesPromptRequestGlobalHazardSpeed(speedIntentClause);
  const hasContradictorySpeedDirection =
    requestedSpeedDirection !== null &&
    hazardSpeedOperations.some(
      (operation) => operation.direction !== requestedSpeedDirection,
    );
  const hasInvalidGlobalSpeedTarget =
    hasGlobalSpeedOperation && !hasValidGlobalSpeedTarget;
  const hasInvalidBothGlobalSpeedTarget =
    hasGlobalSpeedOperation &&
    /\bboth(?:\s+of)?(?:\s+(?:my|our|the|your))?\s+hazards?\b/.test(
      speedIntentClause ?? "",
    ) &&
    configuredHazardTypes.length !== 2;
  const promptNamesConfiguredHazardType =
    speedIntentClause !== null &&
    configuredHazardTypes.some((hazardType) =>
      doesPromptReferenceHazardLabel(speedIntentClause, hazardType.label),
    );
  const contiguousSpeedLabelMatches =
    speedIntentClause === null
      ? []
      : configuredHazardTypes
          .map((hazardType) => ({
            hazardType,
            canonicalLabel: normalizePromptLabel(hazardType.label)
              .split(" ")
              .map(canonicalizeHazardLabelToken)
              .join(" "),
          }))
          .map(({ hazardType, canonicalLabel }) => {
            const clause = ` ${speedIntentClause} `;
            const needle = ` ${canonicalLabel} `;
            const spans: Array<{ start: number; end: number }> = [];
            let searchFrom = 0;
            while (searchFrom < clause.length) {
              const start = clause.indexOf(needle, searchFrom);
              if (start < 0) {
                break;
              }
              spans.push({ start, end: start + needle.length });
              searchFrom = start + needle.length;
            }
            return { hazardType, canonicalLabel, spans };
          })
          .filter(({ spans }) => spans.length > 0);
  const speedClauseMatchingHazardTypes = contiguousSpeedLabelMatches
    .filter(({ canonicalLabel, spans }) =>
      spans.some(
        (span) =>
          !contiguousSpeedLabelMatches.some(
            (other) =>
              other.canonicalLabel.length > canonicalLabel.length &&
              other.spans.some(
                (otherSpan) =>
                  otherSpan.start <= span.start && otherSpan.end >= span.end,
              ),
          ),
      ),
    )
    .map(({ hazardType }) => hazardType);
  const speedIntentClauseIndex =
    speedIntentClause === null
      ? -1
      : normalizedPromptClauses.indexOf(speedIntentClause);
  const precedingClause =
    speedIntentClauseIndex > 0
      ? normalizedPromptClauses[speedIntentClauseIndex - 1]!
      : null;
  const configuredTargetTokenSequences = configuredHazardTypes.map(
    (hazardType) => hazardReferenceTokens(hazardType.label),
  );
  const configuredTargetTokens = new Set(configuredTargetTokenSequences.flat());
  const precedingTargetTokens =
    precedingClause === null
      ? []
      : hazardReferenceTokens(precedingClause).filter(
          (token) =>
            token !== "all" &&
            token !== "both" &&
            token !== "each" &&
            token !== "every" &&
            token !== "make" &&
            token !== "please",
        );
  const precedingClauseContainsOnlyHazardTargets =
    precedingTargetTokens.length > 0 &&
    (configuredTargetTokenSequences.some(
      (tokens) => tokens.join(" ") === precedingTargetTokens.join(" "),
    ) ||
      (hasCommaSeparatedHazardTargets &&
        precedingTargetTokens.every((token) =>
          configuredTargetTokens.has(token),
        )));
  const hasCoordinatedNamedSpeedTarget =
    precedingClause !== null &&
    hazardSpeedDirectionFromPrompt(precedingClause) === null &&
    precedingClauseContainsOnlyHazardTargets;
  const hasSpeedOperationWithoutDirection =
    hazardSpeedOperations.length > 0 && requestedSpeedDirection === null;
  const hasExplicitSpeedMagnitude = boundedRelativeSpeedSpans.some(
    (clause) =>
      (!isLabelAssignmentStructure(clause) ||
        /\b(?:set|change)\b[^.!?;,\r\n]{0,80}\bspeed\b[^.!?;,\r\n]{0,80}(?:\bto\b|\bat\b|=)/i.test(
          clause,
        )) &&
      hazardSpeedMagnitudeFromPrompt(clause) &&
      (/\bhazards?\b/i.test(clause) ||
        configuredHazardTypes.some((hazardType) =>
          doesPromptReferenceHazardLabel(clause, hazardType.label),
        )),
  );
  const promptRequestsValidatedHazardSpeed =
    requestedSpeedDirection !== null &&
    (hasValidGlobalSpeedTarget || promptNamesConfiguredHazardType);
  const hasMissingSpeedOperation =
    promptRequestsValidatedHazardSpeed && hazardSpeedOperations.length === 0;
  const hasAdditionalOperations =
    operations.length > hazardSpeedOperations.length;
  const promptWithoutConfiguredLabels = configuredHazardTypes.reduce(
    (remainingPrompt, hazardType) => {
      const escapedLabel = hazardType.label.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&",
      );
      return remainingPrompt.replace(new RegExp(escapedLabel, "gi"), "");
    },
    prompt,
  );
  const hasAdditionalStatement = /(?:[.;!?]+\s*|\r?\n+\s*)[a-z0-9]/i.test(
    promptWithoutConfiguredLabels.trim(),
  );
  const unpunctuatedThenIndex =
    promptWithoutConfiguredLabels.search(/\bthen\b/i);
  const commandCuePattern =
    /\b(?:add|boost|change|create|decrease|increase|lower|make|put|raise|reduce|remove|rename|set|spawn|speed\s+up|turn)\b/i;
  const hasUnpunctuatedSequencedCommand =
    unpunctuatedThenIndex > 0 &&
    isRelativeSpeedEditRequest(
      promptWithoutConfiguredLabels.slice(unpunctuatedThenIndex + 4),
    ) &&
    commandCuePattern.test(
      promptWithoutConfiguredLabels.slice(0, unpunctuatedThenIndex),
    );
  const hasIntroductorySequencedCommand =
    /^(?:after|before)\b/.test(normalizedPrompt) &&
    (normalizedPrompt.match(new RegExp(commandCuePattern.source, "g"))
      ?.length ?? 0) > 1;
  const commaIndices = [...canonicalPromptWithCommas.matchAll(/,/g)].map(
    (match) => match.index,
  );
  const hasUnsupportedSpeedCommaBoundary = commaIndices.some(
    (commaIndex, index) => {
      if (protectedConfiguredLabelCommaIndices.has(commaIndex)) {
        return false;
      }
      const leftStart = index === 0 ? 0 : commaIndices[index - 1]! + 1;
      const rightEnd =
        index === commaIndices.length - 1
          ? canonicalPromptWithCommas.length
          : commaIndices[index + 1]!;
      const leftSegment = canonicalPromptWithCommas.slice(
        leftStart,
        commaIndex,
      );
      const rightSegment = canonicalPromptWithCommas.slice(
        commaIndex + 1,
        rightEnd,
      );
      const normalizedLeft = normalizePromptLabel(leftSegment);
      const normalizedRight = normalizePromptLabel(rightSegment);
      const commaJoinsConfiguredTargets =
        configuredLabelAlternation.length > 0 &&
        new RegExp(`(?:${configuredLabelAlternation})\\s*$`).test(
          normalizedLeft,
        ) &&
        new RegExp(`^(?:${configuredLabelAlternation})\\b`).test(
          normalizedRight,
        );
      const isPolitePrefix = normalizedLeft === "please";
      const isSupportedTrailingConstraint = [
        "please",
        "not the player",
        "without changing frequency",
      ].includes(normalizedRight);
      return (
        !commaJoinsConfiguredTargets &&
        !isPolitePrefix &&
        !isSupportedTrailingConstraint
      );
    },
  );
  const hasCombinedSpeedRequest =
    promptRequestsValidatedHazardSpeed &&
    (normalizedPromptClauses.length > 1 ||
      hasAdditionalStatement ||
      hasUnsupportedSpeedCommaBoundary ||
      hasUnpunctuatedSequencedCommand ||
      hasIntroductorySequencedCommand);
  const hasUnrequestedAdditionalOperation =
    promptRequestsValidatedHazardSpeed && hasAdditionalOperations;
  const selectedNamedSpeedType =
    arcadeSystem?.id === "arcade-loop"
      ? arcadeSystem.hazards?.types.find(
          (hazardType) =>
            hazardType.id === selectedNamedSpeedOperation?.hazardTypeId,
        )
      : undefined;
  const hasInvalidNamedSpeedTarget =
    selectedNamedSpeedOperation !== undefined &&
    (selectedNamedSpeedType === undefined ||
      speedClauseMatchingHazardTypes.length !== 1 ||
      speedClauseMatchingHazardTypes[0]?.id !==
        selectedNamedSpeedOperation.hazardTypeId ||
      hasUnsupportedNamedHazardSpeedTargetShape(
        speedIntentClause ?? prompt,
        selectedNamedSpeedType?.label ?? "",
      ) ||
      hasUnsupportedHazardSpeedDirectionSuffix(
        withoutConfiguredHazardLabels(speedIntentClause ?? prompt),
      ) ||
      hasCoordinatedNamedSpeedTarget ||
      configuredHazardLabelCounts.get(
        hazardLabelIdentity(selectedNamedSpeedType.label),
      ) !== 1);
  if (
    hazardSpeedOperations.length > 1 ||
    hasUnmatchedRelativeSpeedOutput ||
    hasUnknownHazardSpeedTarget ||
    hasInvalidSpeedDirection ||
    hasSpeedOperationWithoutDirection ||
    hasExplicitSpeedMagnitude ||
    hasMissingSpeedOperation ||
    hasCombinedSpeedRequest ||
    hasUnrequestedAdditionalOperation ||
    hasContradictorySpeedDirection ||
    hasInvalidGlobalSpeedTarget ||
    hasInvalidBothGlobalSpeedTarget ||
    (hasGlobalSpeedOperation && promptNamesConfiguredHazardType) ||
    (hazardSpeedOperations.length === 1 &&
      !hasConfiguredArcadeHazards(document)) ||
    hasInvalidNamedSpeedTarget ||
    (selectedNamedSpeedOperation !== undefined &&
      !configuredHazardTypeIds.has(selectedNamedSpeedOperation.hazardTypeId))
  ) {
    throw new PixiChattyInvalidEditError();
  }

  const hazardAbundanceOperations = operations.filter(
    (
      operation,
    ): operation is Extract<
      DomainOperation,
      { type: "increase-arcade-hazard-type-abundance" }
    > => operation.type === "increase-arcade-hazard-type-abundance",
  );
  if (hazardAbundanceOperations.length > 0) {
    const abundanceOperation = hazardAbundanceOperations[0]!;
    const boundedPrompt = ` ${canonicalPrompt} `;
    const abundanceLabelMatches = configuredHazardTypes
      .map((hazardType) => ({
        hazardType,
        canonicalLabel: hazardLabelIdentity(hazardType.label),
      }))
      .map(({ hazardType, canonicalLabel }) => {
        const needle = ` ${canonicalLabel} `;
        const spans: Array<{ start: number; end: number }> = [];
        let searchFrom = 0;
        while (canonicalLabel.length > 0 && searchFrom < boundedPrompt.length) {
          const start = boundedPrompt.indexOf(needle, searchFrom);
          if (start < 0) break;
          spans.push({ start, end: start + needle.length });
          searchFrom = start + needle.length;
        }
        return { hazardType, canonicalLabel, spans };
      })
      .filter(({ spans }) => spans.length > 0);
    const promptTypes = abundanceLabelMatches
      .filter(({ canonicalLabel, spans }) =>
        spans.some(
          (span) =>
            !abundanceLabelMatches.some(
              (other) =>
                other.canonicalLabel.length > canonicalLabel.length &&
                other.spans.some(
                  (otherSpan) =>
                    otherSpan.start <= span.start && otherSpan.end >= span.end,
                ),
            ),
        ),
      )
      .map(({ hazardType }) => hazardType);
    const targetType = configuredHazardTypes.find(
      (hazardType) => hazardType.id === abundanceOperation.hazardTypeId,
    );
    const hasOneMatchingTarget =
      targetType !== undefined &&
      promptTypes.length === 1 &&
      promptTypes[0]?.id === targetType.id &&
      configuredHazardLabelCounts.get(hazardLabelIdentity(targetType.label)) ===
        1;
    const knownPromptOperation = deterministicOperationFromPrompt(
      prompt.toLowerCase(),
      document,
    );
    const promptMapsToKnownNonAbundanceOperation =
      knownPromptOperation !== null &&
      knownPromptOperation.type !== "increase-arcade-hazard-type-abundance";
    if (
      operations.length !== 1 ||
      hazardAbundanceOperations.length !== 1 ||
      !hasConfiguredArcadeHazards(document) ||
      hasExplicitPromptProhibition(normalizedPrompt) ||
      promptMapsToKnownNonAbundanceOperation ||
      !hasOneMatchingTarget
    ) {
      throw new PixiChattyInvalidEditError();
    }
  }

  const hazardTypeAdditionOperations = operations.filter(
    (
      operation,
    ): operation is Extract<
      DomainOperation,
      { type: "add-arcade-hazard-type" }
    > => operation.type === "add-arcade-hazard-type",
  );
  if (hazardTypeAdditionOperations.length > 0) {
    const parsed = parseDomainOperationEnvelope({
      schemaVersion: 1,
      operations: hazardTypeAdditionOperations,
    });
    const knownPromptOperation = deterministicOperationFromPrompt(
      prompt.toLowerCase(),
      document,
    );
    const promptMapsToKnownNonAdditionOperation =
      knownPromptOperation !== null &&
      knownPromptOperation.type !== "add-arcade-hazard-type";
    if (
      operations.length !== 1 ||
      hazardTypeAdditionOperations.length !== 1 ||
      !hasConfiguredArcadeHazards(document) ||
      hasExplicitPromptProhibition(normalizedPrompt) ||
      promptMapsToKnownNonAdditionOperation ||
      !parsed.ok
    ) {
      throw new PixiChattyInvalidEditError();
    }
  }

  const hazardMotionOperations = operations.filter(
    (
      operation,
    ): operation is Extract<
      DomainOperation,
      | { type: "set-arcade-hazard-movement-variety" }
      | { type: "set-arcade-hazard-type-motion" }
    > =>
      operation.type === "set-arcade-hazard-movement-variety" ||
      operation.type === "set-arcade-hazard-type-motion",
  );
  if (hazardMotionOperations.length > 0) {
    const motionOperation = hazardMotionOperations[0]!;
    const configuredMotionType =
      motionOperation.type === "set-arcade-hazard-type-motion"
        ? configuredHazardTypes.find(
            (hazardType) => hazardType.id === motionOperation.hazardTypeId,
          )
        : undefined;
    const currentMovementVariety =
      arcadeSystem?.id === "arcade-loop"
        ? (arcadeSystem.hazards?.tuning?.movementVariety ?? "straight-only")
        : "straight-only";
    const nextMovementVariety =
      currentMovementVariety === "straight-only"
        ? "mixed"
        : currentMovementVariety === "mixed"
          ? "varied"
          : null;
    const currentNamedProfiles =
      arcadeSystem?.id === "arcade-loop" && configuredMotionType
        ? arcadeSystem.hazards?.tuning?.types?.[configuredMotionType.id]
            ?.motionProfiles
        : undefined;
    const isRepeatedNamedMotion =
      currentNamedProfiles?.length === 2 &&
      currentNamedProfiles.includes("straight") &&
      currentNamedProfiles.includes("weave");
    const contiguousMotionLabelMatches = configuredHazardTypes
      .map((hazardType) => ({
        hazardType,
        canonicalLabel: normalizePromptLabel(hazardType.label)
          .split(" ")
          .map(canonicalizeHazardLabelToken)
          .join(" "),
      }))
      .map(({ hazardType, canonicalLabel }) => {
        const boundedPrompt = ` ${canonicalPrompt} `;
        const needle = ` ${canonicalLabel} `;
        const spans: Array<{ start: number; end: number }> = [];
        let searchFrom = 0;
        while (searchFrom < boundedPrompt.length) {
          const start = boundedPrompt.indexOf(needle, searchFrom);
          if (start < 0) break;
          spans.push({ start, end: start + needle.length });
          searchFrom = start + needle.length;
        }
        return { hazardType, canonicalLabel, spans };
      })
      .filter(({ spans }) => spans.length > 0);
    const motionPromptTypes = contiguousMotionLabelMatches
      .filter(({ canonicalLabel, spans }) =>
        spans.some(
          (span) =>
            !contiguousMotionLabelMatches.some(
              (other) =>
                other.canonicalLabel.length > canonicalLabel.length &&
                other.spans.some(
                  (otherSpan) =>
                    otherSpan.start <= span.start && otherSpan.end >= span.end,
                ),
            ),
        ),
      )
      .map(({ hazardType }) => hazardType);
    const hasOneMatchingNamedMotionType =
      configuredMotionType !== undefined &&
      motionPromptTypes.length === 1 &&
      motionPromptTypes[0]?.id === configuredMotionType.id &&
      configuredHazardLabelCounts.get(
        hazardLabelIdentity(configuredMotionType.label),
      ) === 1;
    const multiWordConfiguredLabelAlternation = normalizedConfiguredHazardLabels
      .filter((label) => label.includes(" "))
      .map((label) => label.split(" ").join("\\s+"))
      .join("|");
    const promptForKnownOperation =
      motionOperation.type === "set-arcade-hazard-type-motion" &&
      multiWordConfiguredLabelAlternation.length > 0
        ? canonicalPrompt.replace(
            new RegExp(`\\b(?:${multiWordConfiguredLabelAlternation})\\b`, "g"),
            "hazard",
          )
        : prompt.toLowerCase();
    const knownPromptOperation = deterministicOperationFromPrompt(
      promptForKnownOperation,
      document,
    );
    const promptMapsToKnownNonMotionOperation =
      knownPromptOperation !== null &&
      knownPromptOperation.type !== "set-arcade-hazard-movement-variety" &&
      knownPromptOperation.type !== "set-arcade-hazard-type-motion";
    const hasExplicitMotionProhibition =
      hasExplicitPromptProhibition(normalizedPrompt);
    const isValidMotionOperation =
      motionOperation.type === "set-arcade-hazard-movement-variety"
        ? motionPromptTypes.length === 0 &&
          motionOperation.movementVariety === nextMovementVariety
        : hasOneMatchingNamedMotionType &&
          configuredMotionType.motionProfiles.includes("weave") &&
          motionOperation.motionProfiles.length === 2 &&
          motionOperation.motionProfiles.includes("straight") &&
          motionOperation.motionProfiles.includes("weave") &&
          !isRepeatedNamedMotion;
    if (
      operations.length !== 1 ||
      hazardMotionOperations.length !== 1 ||
      !hasConfiguredArcadeHazards(document) ||
      hasExplicitMotionProhibition ||
      promptMapsToKnownNonMotionOperation ||
      !isValidMotionOperation
    ) {
      throw new PixiChattyInvalidEditError();
    }
  }

  const envelope: DomainOperationEnvelope = {
    schemaVersion: 1,
    operations,
  };
  const reply = operations.some(
    (operation) => operation.type === "set-key-door-support-text",
  )
    ? "I added a short guide hint."
    : operations.some(isSharedVisualOperation)
      ? replyForOperation(operations.find(isSharedVisualOperation)!)
      : (body.content
          .slice(0, firstToolUseIndex)
          .map(textFromContentBlock)
          .find(Boolean) ?? "I updated your game.");

  return {
    kind: "operations",
    reply: sanitizeChildFacingReply(reply, "I updated your game."),
    envelope,
  };
};

const deterministicOperationFromPrompt = (
  prompt: string,
  document: GameDocument,
): DomainOperation | null => {
  if (
    ["code", "javascript", "import", "package", "3d", "multiplayer"].some(
      (term) => prompt.includes(term),
    )
  ) {
    return null;
  }

  if (
    hasConfiguredArcadeHazards(document) &&
    prompt.trim().replace(/[.!?]+$/, "") ===
      "add falling branches as another hazard"
  ) {
    return {
      type: "add-arcade-hazard-type",
      descriptionTerms: ["falling branches"],
    };
  }

  const arcadeHazardAbundance = hasConfiguredArcadeHazards(document)
    ? arcadeHazardAbundanceFromPrompt(prompt, document)
    : null;
  if (arcadeHazardAbundance !== null) {
    return arcadeHazardAbundance;
  }

  const arcadeHazardMotion = hasConfiguredArcadeHazards(document)
    ? arcadeHazardMotionFromPrompt(prompt, document)
    : null;
  if (arcadeHazardMotion !== null) {
    return arcadeHazardMotion;
  }

  const arcadeHazardSpeed = hasConfiguredArcadeHazards(document)
    ? arcadeHazardSpeedFromPrompt(prompt, document)
    : null;
  if (arcadeHazardSpeed !== null) {
    return arcadeHazardSpeed;
  }

  if (
    isUnsupportedPlayerSpeedRequest(prompt) ||
    (isHazardSpeedRequest(prompt) &&
      !isExplicitPlayerSpeedRequest(prompt) &&
      !isExplicitPlayerJumpRequest(prompt) &&
      !isExplicitHazardSpawnSpeedRequest(prompt))
  ) {
    return null;
  }

  if (isExplicitPlayerSpeedRequest(prompt)) {
    return { type: "make-player-move-faster" };
  }

  if (prompt.includes("jump")) {
    return { type: "make-player-jump-higher" };
  }

  const arcadeLives = arcadeLivesFromPrompt(prompt);
  if (arcadeLives !== null) {
    return { type: "set-arcade-lives", lives: arcadeLives };
  }

  const arcadeTimer = arcadeTimerFromPrompt(prompt);
  if (arcadeTimer !== null) {
    return { type: "set-arcade-timer", durationSeconds: arcadeTimer };
  }

  const arcadeHazardConcurrency = arcadeHazardConcurrencyFromPrompt(prompt);
  if (arcadeHazardConcurrency !== null) {
    return arcadeHazardConcurrency;
  }

  const arcadeHazardFrequency = hasConfiguredArcadeHazards(document)
    ? arcadeHazardFrequencyFromPrompt(prompt)
    : null;
  if (arcadeHazardFrequency !== null) {
    return arcadeHazardFrequency;
  }

  const arcadeSpawnRate = arcadeSpawnRateFromPrompt(prompt);
  if (arcadeSpawnRate !== null) {
    return {
      type: "set-arcade-spawn-rate",
      spawnRateMultiplier: arcadeSpawnRate,
    };
  }

  const arcadeDifficulty = arcadeDifficultyFromPrompt(prompt);
  if (arcadeDifficulty !== null) {
    return arcadeDifficulty;
  }

  if (prompt.includes("checkpoint")) {
    return { type: "add-arcade-checkpoint" };
  }

  const sharedVisual = sharedVisualOperationFromPrompt(prompt, document);
  if (sharedVisual) {
    return sharedVisual;
  }

  const arcadeObjectLabel = arcadeObjectLabelFromPrompt(prompt, document);
  if (arcadeObjectLabel) {
    return arcadeObjectLabel;
  }

  if (
    /\bhazards?\b/.test(prompt) &&
    /\b(?:faster|slower|speed|quickly|rapidly)\b/.test(prompt)
  ) {
    return null;
  }

  if (prompt.includes("faster") || prompt.includes("speed")) {
    return { type: "make-player-move-faster" };
  }

  if (prompt.includes("chest") && prompt.includes("gem")) {
    return { type: "add-treasure-chest-containing-gem" };
  }

  const playerAvatar = playerAvatarFromPrompt(prompt);
  if (playerAvatar) {
    return playerAvatar;
  }

  const catalogDecoration = catalogDecorationFromPrompt(prompt);
  if (catalogDecoration) {
    return catalogDecoration;
  }

  if (prompt.includes("night") && prompt.includes("forest")) {
    return { type: "add-night-forest-scene" };
  }

  if (
    /\b(hint|guide|support|tip|clue)\b/.test(prompt) &&
    /\b(key|door|gate|lock|locked|unlock|quest)\b/.test(prompt)
  ) {
    const lines = fakeKeyDoorSupportLines(document);
    return lines ? { type: "set-key-door-support-text", lines } : null;
  }

  if (
    prompt.includes("missing key") ||
    prompt.includes("spare key") ||
    prompt.includes("moon key")
  ) {
    return { type: "set-goal-required-existing-item" };
  }

  if (
    /\bkey\b/.test(prompt) &&
    /\b(door|gate|lock|locked|unlock)\b/.test(prompt)
  ) {
    return { type: "add-key-door-quest" };
  }

  return null;
};

const arcadeObjectLabelFromPrompt = (
  prompt: string,
  document: GameDocument,
): Extract<DomainOperation, { type: "set-arcade-object-label" }> | null => {
  if (!/\b(change|make|rename|set|turn)\b/.test(prompt)) {
    return null;
  }

  const label = replacementLabelFromPrompt(prompt);
  if (!label) {
    return null;
  }
  if (isArcadeObjectGameplayOnlyLabel(label)) {
    return null;
  }

  const role = arcadeObjectRoleFromPrompt(prompt, document);
  if (!role) {
    return null;
  }

  return {
    type: "set-arcade-object-label",
    role,
    label,
  };
};

const sharedVisualOperationFromPrompt = (
  prompt: string,
  document: GameDocument,
): Extract<
  DomainOperation,
  | { type: "replace-visual-from-shared-catalog" }
  | { type: "apply-shared-catalog-pack" }
> | null => {
  const term = [
    "glow gem",
    "recycler rover",
    "clean can",
    "cloud pearl",
    "berry bloom",
    "golden acorn",
    "paper star",
    "crystal cave",
    "garden",
    "rooftop",
    "sky",
    "reef",
  ].find((candidate) => prompt.includes(candidate));
  if (!term) {
    return null;
  }

  if (
    /\b(set|theme|look)\b/.test(prompt) ||
    /\bmake (?:it|my game|the game)\b/.test(prompt)
  ) {
    return { type: "apply-shared-catalog-pack", terms: [term] };
  }

  if (/\b(good|catch|collect|collectible|points?)\b/.test(prompt)) {
    return {
      type: "replace-visual-from-shared-catalog",
      role: "collectible",
      terms: [term],
    };
  }
  if (/\b(bad|avoid|hazard|danger)\b/.test(prompt)) {
    return {
      type: "replace-visual-from-shared-catalog",
      role: "hazard",
      terms: [term],
    };
  }
  if (/\bbackground\b/.test(prompt)) {
    return {
      type: "replace-visual-from-shared-catalog",
      role: "background",
      terms: [term],
    };
  }
  if (/\b(catcher|player|character|avatar|hero)\b/.test(prompt)) {
    return {
      type: "replace-visual-from-shared-catalog",
      role: document.systems.some(
        (system) => system.id === "arcade-loop" && system.enabled,
      )
        ? "arcade-player-object"
        : "player-character",
      terms: [term],
    };
  }

  return null;
};

const replacementLabelFromPrompt = (prompt: string): string | null => {
  const patterns = [
    /\b(?:rename|change|set)\s+(?:the\s+)?[a-z][a-z -]*?\s+(?:to|into|as)\s+(?:the\s+)?([a-z][a-z -]*?)(?:\.|$)/,
    /\b(?:make|turn)\s+(?:the\s+)?[a-z][a-z -]*?\s+(?:be|become|into)\s+(?:the\s+)?([a-z][a-z -]*?)(?:\.|$)/,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(prompt);
    const candidate = match?.[1]?.replace(/\b(?:instead|please)\b/g, "").trim();
    if (candidate && candidate.length <= 40) {
      return titleCaseLabel(candidate);
    }
  }

  return null;
};

const arcadeObjectRoleFromPrompt = (
  prompt: string,
  document: GameDocument,
): "catch" | "avoid" | null => {
  if (/\b(catch|collect|collectible|good|point|points)\b/.test(prompt)) {
    return "catch";
  }

  if (
    /\b(avoid|hazard|bad|danger|damage|lose life|rock|rocks)\b/.test(prompt)
  ) {
    return "avoid";
  }

  const arcadeObjects = document.scenes.flatMap((scene) =>
    scene.entities.filter((entity) => Boolean(entity.components.arcadeObject)),
  );
  const target = arcadeObjects.find((entity) =>
    prompt.includes(normalizePromptLabel(entity.name)),
  );

  return target?.components.arcadeObject?.role ?? null;
};

const titleCaseLabel = (label: string): string =>
  label
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(" ");

const normalizePromptLabel = (label: string): string =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const hasExplicitPromptProhibition = (prompt: string): boolean =>
  /\b(?:do not|don t|never|not|without|(?:aren|can|couldn|didn|doesn|hadn|hasn|haven|isn|mustn|shouldn|wasn|weren|won|wouldn)\s+t)\b/.test(
    normalizePromptLabel(prompt),
  );

const playerAvatarFromPrompt = (
  prompt: string,
): Extract<
  DomainOperation,
  { type: "change-player-avatar-from-catalog" }
> | null => {
  if (
    !/\b(change|swap|set|make|turn)\b/.test(prompt) ||
    !/\b(player|character|avatar|hero)\b/.test(prompt)
  ) {
    return null;
  }

  if (/\b(girl|heroine)\b/.test(prompt) || prompt.includes("girl avatar")) {
    return {
      type: "change-player-avatar-from-catalog",
      tags: ["girl"],
      aliases: ["girl avatar"],
    };
  }

  return null;
};

const fakeKeyDoorSupportLines = (document: GameDocument): string[] | null => {
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  const goal = startScene?.entities.find(
    (entity) =>
      entity.kind === "goal" && entity.components.goal?.requiredItemId,
  );
  const requiredItemId = goal?.components.goal?.requiredItemId;
  const item = requiredItemId
    ? document.inventory.items.find(
        (candidate) => candidate.id === requiredItemId,
      )
    : null;
  const hasSameSceneSource = Boolean(
    startScene &&
    requiredItemId &&
    startScene.entities.some(
      (entity) =>
        entity.components.inventoryPickup?.itemId === requiredItemId ||
        entity.components.container?.rewardItemIds.includes(requiredItemId),
    ),
  );
  if (!goal || !item || !hasSameSceneSource) {
    return null;
  }

  return [
    `Look for the ${item.name} before the ${goal.name}.`,
    `Bring it back to open the ${goal.name}.`,
  ];
};

const arcadeLivesFromPrompt = (prompt: string): number | null => {
  if (!/\blives?\b/.test(prompt)) {
    return null;
  }

  const digitMatch = /\b([1-9])\b/.exec(prompt);
  return digitMatch ? Number(digitMatch[1]) : null;
};

const arcadeTimerFromPrompt = (prompt: string): number | null => {
  if (!/\b(timer|time|seconds?|minutes?)\b/.test(prompt)) {
    return null;
  }

  const minuteMatch = /\b([1-5])\s*(?:minutes?|mins?)\b/.exec(prompt);
  if (minuteMatch) {
    return Number(minuteMatch[1]) * 60;
  }

  const secondMatch = /\b([1-9][0-9]{0,2})\s*(?:seconds?|secs?)?\b/.exec(
    prompt,
  );
  if (!secondMatch) {
    return null;
  }

  const seconds = Number(secondMatch[1]);
  return seconds >= 1 && seconds <= 300 ? seconds : null;
};

const arcadeDifficultyFromPrompt = (
  prompt: string,
):
  | Extract<DomainOperation, { type: "set-arcade-difficulty" }>
  | Extract<DomainOperation, { type: "change-arcade-difficulty" }>
  | null => {
  if (/\beasier\b/.test(prompt)) {
    return { type: "change-arcade-difficulty", direction: "easier" };
  }

  if (/\bharder\b/.test(prompt)) {
    return { type: "change-arcade-difficulty", direction: "harder" };
  }

  if (/\bvery[\s-]+easy\b/.test(prompt)) {
    return { type: "set-arcade-difficulty", preset: "very-easy" };
  }
  if (/\bvery[\s-]+hard\b/.test(prompt)) {
    return { type: "set-arcade-difficulty", preset: "very-hard" };
  }
  if (/\beasy\b/.test(prompt)) {
    return { type: "set-arcade-difficulty", preset: "easy" };
  }
  if (/\bnormal\b/.test(prompt)) {
    return { type: "set-arcade-difficulty", preset: "normal" };
  }
  if (/\bhard\b/.test(prompt)) {
    return { type: "set-arcade-difficulty", preset: "hard" };
  }

  return null;
};

const arcadeHazardConcurrencyFromPrompt = (
  prompt: string,
): Extract<
  DomainOperation,
  { type: "change-arcade-hazard-concurrency" }
> | null => {
  const requestsFrequency =
    /\bspawn(?:s|ed|ing)?\s+(?:more|extra)\s+hazards?\b/.test(prompt) ||
    /\b(?:more|extra)\s+hazards?\s+(?:to\s+)?spawn\b/.test(prompt) ||
    /\bhazards?\b[^.!?]{0,40}\b(?:rate|frequency|often|frequently)\b/.test(
      prompt,
    ) ||
    /\b(?:rate|frequency|often|frequently)\b[^.!?]{0,40}\bhazards?\b/.test(
      prompt,
    ) ||
    ARCADE_HAZARD_CADENCE_AFTER_PATTERN.test(prompt) ||
    ARCADE_HAZARD_CADENCE_BEFORE_PATTERN.test(prompt) ||
    /\bhazards?\b[^.!?]{0,40}\b(?:intervals?|cadence)\b/.test(prompt) ||
    /\b(?:intervals?|cadence)\b[^.!?]{0,40}\bhazards?\b/.test(prompt);
  const requestsDistinctType =
    /\b(?:new|different)\s+hazards?\b/.test(prompt) ||
    /\b(?:types?|kinds?)\s+of\s+hazards?\b/.test(prompt) ||
    /\b(?:new|different|another)\s+hazards?\s+(?:types?|kinds?)\b/.test(
      prompt,
    ) ||
    /\bhazards?\s+(?:types?|kinds?)\b/.test(prompt) ||
    /\bhazards?\s+of\s+(?:the\s+)?[^.!?]{1,30}\s+(?:types?|kinds?)\b/.test(
      prompt,
    );
  const requestsSerialized =
    ARCADE_SERIALIZED_COUNT_PATTERN.test(prompt) ||
    /\b(?:several|multiple)(?:\s+hazards?)?\s+at\s+a\s+time\b/.test(prompt) ||
    /\b(?:singly|individually)\b/.test(prompt);
  const requestsExactConcurrency =
    ARCADE_UNTIL_CONCURRENCY_PATTERN.test(prompt) ||
    ARCADE_IMPERATIVE_CONCURRENCY_PATTERN.test(prompt) ||
    ARCADE_TARGET_HAZARD_COUNT_PATTERN.test(prompt) ||
    ARCADE_EXISTENCE_COUNT_PATTERN.test(prompt) ||
    ARCADE_DIRECTIVE_EXISTENCE_COUNT_PATTERN.test(prompt) ||
    ARCADE_PURPOSE_CONCURRENCY_COUNT_PATTERN.test(prompt);
  if (
    requestsFrequency ||
    requestsDistinctType ||
    requestsSerialized ||
    requestsExactConcurrency ||
    isHazardSpeedRequest(prompt)
  ) {
    return null;
  }

  return /\b(?:add|show|put)\s+(?:more|another|extra)\s+hazards?\b/.test(prompt)
    ? { type: "change-arcade-hazard-concurrency", direction: "increase" }
    : null;
};

const isNegatedHazardSpeedRequest = (prompt: string): boolean =>
  NEGATED_HAZARD_SPEED_PATTERN.test(prompt);

const isHazardSpeedRequest = (prompt: string): boolean =>
  HAZARD_RATE_SPEED_PATTERN.test(prompt) ||
  HAZARD_RELATIVE_SPEED_PATTERN.test(prompt) ||
  isNegatedHazardSpeedRequest(prompt) ||
  /\b(?:hazard's|hazards'|hazards?)\s+(?:movement\s+)?speed\b/.test(prompt) ||
  /\b(?:movement\s+)?speed\s+of\s+(?:the\s+)?hazards?\b/.test(prompt) ||
  /\bspeed\s+up\s+(?:the\s+)?hazards?\b/.test(prompt) ||
  /\b(?:faster|slower|quicker)\s+hazards?\b/.test(prompt) ||
  /\b(?:add|show|put)\s+(?:more|another|extra)\s+hazards?\s+(?:faster|slower|quickly|rapidly)\b/.test(
    prompt,
  ) ||
  /\bhazards?\s+(?:to\s+)?spawn\s+(?:more\s+)?(?:faster|slower|quickly|rapidly)\b/.test(
    prompt,
  ) ||
  /\b(?:increase|raise|boost|change|set|reduce|lower)\s+(?:the\s+)?hazards?\s+spawn\s+(?:rate|speed|frequency)\b/.test(
    prompt,
  );

const isSpeedWordLabelAssignment = (prompt: string): boolean => {
  const replacementLabel = replacementLabelFromPrompt(prompt.toLowerCase());
  return (
    replacementLabel !== null &&
    replacementLabel !== "Faster" &&
    replacementLabel !== "Slower"
  );
};

const isLabelAssignmentStructure = (prompt: string): boolean =>
  replacementLabelFromPrompt(prompt.toLowerCase()) !== null;

const isRelativeSpeedEditRequest = (prompt: string): boolean => {
  const normalizedPrompt = normalizePromptLabel(prompt);
  if (isSpeedWordLabelAssignment(prompt)) {
    return false;
  }
  const containsLabelAssignmentLanguage =
    /\b(?:rename|renamed|call|called|name|named|label|labeled)\b/i.test(prompt);
  if (
    isNegatedHazardSpeedRequest(normalizedPrompt) &&
    !containsLabelAssignmentLanguage
  ) {
    return true;
  }
  const hasPlayerOrJumpSpeedIntent =
    isExplicitPlayerSpeedRequest(normalizedPrompt) ||
    isUnsupportedPlayerSpeedRequest(normalizedPrompt) ||
    isExplicitPlayerJumpRequest(normalizedPrompt);
  if (hasPlayerOrJumpSpeedIntent && !isLabelAssignmentStructure(prompt)) {
    return true;
  }
  if (
    isExplicitHazardSpawnSpeedRequest(normalizedPrompt) &&
    !isSpeedWordLabelAssignment(prompt) &&
    !containsLabelAssignmentLanguage
  ) {
    return true;
  }
  for (const cue of prompt.matchAll(
    /\b(?:make|let|have|want|need|should|must|can|could|would|increase|raise|boost|change|set|reduce|lower|decrease|speed)\b/gi,
  )) {
    const boundedStatement = prompt
      .slice(cue.index, cue.index + 120)
      .split(/[.!?;,\r\n]/, 1)[0]!;
    const boundedStatementContainsLabelAssignmentLanguage =
      /\b(?:rename|renamed|call|called|name|named|label|labeled)\b/i.test(
        boundedStatement,
      );
    if (
      (hazardSpeedDirectionFromPrompt(boundedStatement) !== null ||
        isHazardSpeedRequest(normalizePromptLabel(boundedStatement))) &&
      !isSpeedWordLabelAssignment(boundedStatement) &&
      !boundedStatementContainsLabelAssignmentLanguage
    ) {
      return true;
    }
  }
  return false;
};

const isExplicitPlayerSpeedRequest = (prompt: string): boolean =>
  /\bmake\s+(?:the\s+)?(?:player|character|hero|avatar)\s+(?:move\s+)?faster\b/.test(
    prompt,
  ) ||
  /\bspeed\s+up\s+(?:the\s+)?(?:player|character|hero|avatar)\b/.test(prompt) ||
  /\b(?:increase|raise|boost|change|set)\s+(?:the\s+)?(?:player|character|hero|avatar)(?:'s)?\s+(?:movement\s+)?speed\b/.test(
    prompt,
  ) ||
  /\b(?:increase|raise|boost|change|set)\s+(?:the\s+)?speed\s+of\s+(?:the\s+)?(?:player|character|hero|avatar)\b/.test(
    prompt,
  ) ||
  /\b(?:increase|raise|boost)\s+(?:the\s+)?movement\s+speed\s+(?:so|to)\s+(?:the\s+)?(?:player|character|hero|avatar)\b/.test(
    prompt,
  );

const isUnsupportedPlayerSpeedRequest = (prompt: string): boolean =>
  /\b(?:change|set|reduce|lower|decrease)\s+(?:the\s+)?movement\s+speed\s+(?:so|to)\s+(?:the\s+)?(?:player|character|hero|avatar)\b/.test(
    prompt,
  ) ||
  /\b(?:reduce|lower|decrease)\s+(?:the\s+)?(?:player|character|hero|avatar)(?:'s)?\s+(?:movement\s+)?speed\b/.test(
    prompt,
  ) ||
  /\b(?:reduce|lower|decrease)\s+(?:the\s+)?(?:movement\s+)?speed\s+of\s+(?:the\s+)?(?:player|character|hero|avatar)\b/.test(
    prompt,
  );

const PLAYER_JUMP_HAZARD_SPEED_CONTEXT_PATTERN =
  /\bmake\s+(?:the\s+)?(?:player|character|hero|avatar)\s+jump\s+higher\b[^.!?]{0,20}\b(?:so\s+(?:(?:i|we|they|he|she)\s+can|(?:the\s+)?(?:player|character|hero|avatar)\s+can)|to)\s+(?:dodge|avoid)\s+(?:the\s+)?hazards?\s+(?:faster|quickly|rapidly|more\s+quickly)\b/;

const isExplicitPlayerJumpRequest = (prompt: string): boolean => {
  const contextualSpeed = prompt.match(
    PLAYER_JUMP_HAZARD_SPEED_CONTEXT_PATTERN,
  );
  if (!contextualSpeed || contextualSpeed.index === undefined) {
    return false;
  }

  const remainingPrompt =
    prompt.slice(0, contextualSpeed.index) +
    prompt.slice(contextualSpeed.index + contextualSpeed[0].length);
  return !isHazardSpeedRequest(remainingPrompt);
};

const isExplicitHazardSpawnSpeedRequest = (prompt: string): boolean =>
  /\bhazards?\s+(?:to\s+)?spawn\s+(?:more\s+)?(?:often|frequently|faster|slower|quickly|rapidly)\b/.test(
    prompt,
  ) ||
  /\bspawn\s+hazards?\s+(?:more\s+)?(?:often|frequently|faster|slower|quickly|rapidly)\b/.test(
    prompt,
  ) ||
  /\bincrease\s+(?:the\s+)?hazards?\s+spawn\s+(?:rate|speed|frequency)\b/.test(
    prompt,
  );

const arcadeHazardFrequencyFromPrompt = (
  prompt: string,
): Extract<
  DomainOperation,
  { type: "change-arcade-hazard-frequency" }
> | null => {
  if (
    /^\s*(?:spawn more hazards|spawn hazards more often)\s*[.!?]?\s*$/.test(
      prompt,
    )
  ) {
    return { type: "change-arcade-hazard-frequency", direction: "increase" };
  }

  if (
    /^\s*(?:spawn hazards less often|make hazards spawn slower)\s*[.!?]?\s*$/.test(
      prompt,
    )
  ) {
    return { type: "change-arcade-hazard-frequency", direction: "decrease" };
  }

  return null;
};

const arcadeHazardSpeedFromPrompt = (
  prompt: string,
  document: GameDocument,
): Extract<
  DomainOperation,
  | { type: "change-arcade-hazard-global-speed" }
  | { type: "change-arcade-hazard-type-speed" }
> | null => {
  const arcade = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
    return null;
  }
  const normalizedPrompt = normalizePromptLabel(prompt);

  for (const direction of ["increase", "decrease"] as const) {
    const adjective = direction === "increase" ? "faster" : "slower";
    if (
      normalizedPrompt === `make hazards ${adjective}` ||
      normalizedPrompt === `make the hazards ${adjective}`
    ) {
      return { type: "change-arcade-hazard-global-speed", direction };
    }

    const matches = arcade.hazards.types.filter(
      (hazardType) =>
        normalizedPrompt ===
        `make the ${normalizePromptLabel(hazardType.label)} ${adjective}`,
    );
    if (matches.length === 1) {
      return {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: matches[0]!.id,
        direction,
      };
    }
  }

  return null;
};

const arcadeHazardMotionFromPrompt = (
  prompt: string,
  document: GameDocument,
): Extract<
  DomainOperation,
  | { type: "set-arcade-hazard-movement-variety" }
  | { type: "set-arcade-hazard-type-motion" }
> | null => {
  const arcade = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
    return null;
  }
  const normalizedPrompt = normalizePromptLabel(prompt);
  if (
    [
      "make movement less predictable",
      "make hazard movement less predictable",
      "make hazards movement less predictable",
    ].includes(normalizedPrompt)
  ) {
    const current = arcade.hazards.tuning?.movementVariety ?? "straight-only";
    const movementVariety =
      current === "straight-only"
        ? "mixed"
        : current === "mixed"
          ? "varied"
          : null;
    return movementVariety === null
      ? null
      : { type: "set-arcade-hazard-movement-variety", movementVariety };
  }

  const matches = arcade.hazards.types.filter(
    (hazardType) =>
      normalizedPrompt ===
        `make the ${normalizePromptLabel(hazardType.label)} zigzag` &&
      hazardType.motionProfiles.includes("weave"),
  );
  if (matches.length !== 1) {
    return null;
  }
  const hazardType = matches[0]!;
  const motionProfiles = ["straight", "weave"] as const;
  const currentProfiles =
    arcade.hazards.tuning?.types?.[hazardType.id]?.motionProfiles;
  return currentProfiles?.length === motionProfiles.length &&
    motionProfiles.every((profile) => currentProfiles.includes(profile))
    ? null
    : {
        type: "set-arcade-hazard-type-motion",
        hazardTypeId: hazardType.id,
        motionProfiles: [...motionProfiles],
      };
};

const arcadeHazardAbundanceFromPrompt = (
  prompt: string,
  document: GameDocument,
): Extract<
  DomainOperation,
  { type: "increase-arcade-hazard-type-abundance" }
> | null => {
  const arcade = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (arcade?.id !== "arcade-loop" || !arcade.hazards) {
    return null;
  }
  const normalizedPrompt = normalizePromptLabel(prompt);
  const matches = arcade.hazards.types.filter(
    (hazardType) =>
      normalizedPrompt === `add more ${normalizePromptLabel(hazardType.label)}`,
  );
  return matches.length === 1
    ? {
        type: "increase-arcade-hazard-type-abundance",
        hazardTypeId: matches[0]!.id,
      }
    : null;
};

const canonicalHazardLabelTokens = (value: string): string[] =>
  normalizePromptLabel(value)
    .split(" ")
    .filter(Boolean)
    .map(canonicalizeHazardLabelToken);

const hazardLabelIdentity = (value: string): string =>
  canonicalHazardLabelTokens(value).join(" ");

const hazardReferenceTokens = (value: string): string[] =>
  canonicalHazardLabelTokens(value).filter(
    (token) =>
      token.length >= 3 &&
      token !== "the" &&
      token !== "type" &&
      token !== "hazard" &&
      token !== "hazards",
  );

const hazardSpeedDirectionFromPrompt = (
  prompt: string,
): "increase" | "decrease" | null => {
  const normalizedPrompt = normalizePromptLabel(prompt);
  const directionStart = normalizedPrompt.search(
    /\b(?:faster|slower|speed up|(?:boost|decrease|increase|lower|raise|reduce)(?=[^.!?;,\r\n]{0,80}\bspeed\b))\b/,
  );
  const speedPredicatePrefix =
    directionStart < 0
      ? normalizedPrompt
      : normalizedPrompt.slice(0, directionStart);
  const hasPostPredicateProhibition =
    /\b(?:faster|slower)\s+(?:(?:are|can|is|must|should|will)\s+not|(?:aren|can|couldn|didn|doesn|hadn|hasn|haven|isn|mustn|shouldn|wasn|weren|won|wouldn)\s+t)\b/.test(
      normalizedPrompt,
    );
  if (
    hasExplicitPromptProhibition(speedPredicatePrefix) ||
    hasPostPredicateProhibition
  ) {
    return null;
  }
  const tokens = new Set(normalizedPrompt.split(" "));
  const requestsFaster =
    tokens.has("faster") ||
    /\bspeed up\b/.test(normalizedPrompt) ||
    (tokens.has("speed") &&
      ["boost", "increase", "raise"].some((token) => tokens.has(token)));
  const requestsSlower =
    tokens.has("slower") ||
    (tokens.has("speed") &&
      ["decrease", "lower", "reduce"].some((token) => tokens.has(token)));
  if (requestsFaster === requestsSlower) {
    return null;
  }
  return requestsFaster ? "increase" : "decrease";
};

const hazardSpeedMagnitudeFromPrompt = (prompt: string): boolean =>
  /\b\d+(?:\.\d+)?\s*(?:x|%|percent|times?)?\s+(?:faster|slower)\b/i.test(
    prompt,
  ) ||
  ARCADE_SPEED_WORDED_MAGNITUDE_PATTERN.test(prompt) ||
  ARCADE_SPEED_WORDED_POST_MAGNITUDE_PATTERN.test(prompt) ||
  ARCADE_SPEED_WORDED_DIRECT_MAGNITUDE_PATTERN.test(prompt) ||
  /\b(?:double|halve)\b[^.!?;,\r\n]{0,40}\b(?:hazards?|speed)\b/i.test(
    prompt,
  ) ||
  /\b(?:faster|slower)\s+by\s+\d+(?:\.\d+)?(?:\s*(?:x|%|percent|times?))?\b/i.test(
    prompt,
  ) ||
  /\bspeed(?:\s+of\s+[^.!?;,\r\n]{1,40})?\s*(?:to|at|=)\s*\d+(?:\.\d+)?\b/i.test(
    prompt,
  );

const hazardFrequencyDirectionFromPrompt = (
  prompt: string,
): "increase" | "decrease" | null => {
  let hasHazardSubject = false;
  const directions = normalizePromptLabel(prompt)
    .split(/\b(?:also|and|plus)\b/)
    .map((clause) => {
      const trimmedClause = clause.trim();
      if (/\bhazards?\b/.test(trimmedClause)) {
        hasHazardSubject = true;
      }
      const subjectExpandedClause =
        hasHazardSubject && /^spawn (more|less) often$/.test(trimmedClause)
          ? trimmedClause.replace(/^spawn /, "spawn hazards ")
          : trimmedClause;
      return arcadeHazardFrequencyFromPrompt(subjectExpandedClause)?.direction;
    })
    .filter(
      (direction): direction is "increase" | "decrease" =>
        direction !== undefined,
    );
  return directions.length === 1 ? directions[0]! : null;
};

const hasUnsupportedHazardSpeedDirectionSuffix = (prompt: string): boolean => {
  if (
    /\b(?:boost|decrease|increase|lower|raise|reduce)\s+(?:the\s+)?speed\s+of\s+(?:the\s+)?hazards?\b/.test(
      normalizePromptLabel(prompt),
    )
  ) {
    return false;
  }
  const tokens = normalizePromptLabel(prompt).split(" ");
  const adjectiveDirectionIndex = tokens.findIndex(
    (token) => token === "faster" || token === "slower",
  );
  const nounSpeedIndex = tokens.findLastIndex(
    (token, index) => token === "speed" && tokens[index + 1] !== "up",
  );
  const directionIndex =
    adjectiveDirectionIndex >= 0 ? adjectiveDirectionIndex : nounSpeedIndex;
  if (directionIndex < 0) {
    return false;
  }
  const directionSuffix = tokens
    .slice(directionIndex + 1)
    .filter((token) => token !== "please");
  return !HAZARD_SPEED_DIRECTION_SUFFIXES.has(directionSuffix.join(" "));
};

const hasUnsupportedNamedHazardSpeedTargetShape = (
  prompt: string,
  hazardLabel: string,
): boolean => {
  const promptTokens = normalizePromptLabel(prompt)
    .split(" ")
    .map(canonicalizeHazardLabelToken);
  const labelTokens = normalizePromptLabel(hazardLabel)
    .split(" ")
    .map(canonicalizeHazardLabelToken);
  const labelStart = promptTokens.findIndex((_, start) =>
    labelTokens.every(
      (token, offset) => promptTokens[start + offset] === token,
    ),
  );
  const adjectiveDirectionIndex = promptTokens.findIndex(
    (token, index) =>
      index >= labelStart + labelTokens.length &&
      (token === "faster" || token === "slower"),
  );
  const nounSpeedIndex = promptTokens.findIndex(
    (token, index) =>
      index >= labelStart + labelTokens.length && token === "speed",
  );
  const verbSpeedUpIndex = promptTokens.findIndex(
    (token, index) => token === "speed" && promptTokens[index + 1] === "up",
  );
  const directionIndex =
    adjectiveDirectionIndex >= 0 ? adjectiveDirectionIndex : nounSpeedIndex;
  const directionPrecedesLabel =
    verbSpeedUpIndex >= 0 && verbSpeedUpIndex < labelStart;
  if (labelStart < 0 || (directionIndex < 0 && !directionPrecedesLabel)) {
    return true;
  }
  const labelPreceder = promptTokens[labelStart - 1];
  const hasUnsupportedPrefixQualifier =
    labelPreceder !== undefined &&
    !new Set([
      "all",
      "can",
      "could",
      "decrease",
      "each",
      "every",
      "have",
      "increase",
      "let",
      "lower",
      "make",
      "must",
      "my",
      "need",
      "our",
      "please",
      "raise",
      "reduce",
      "should",
      "the",
      "want",
      "would",
      "your",
    ]).has(labelPreceder);
  if (hasUnsupportedPrefixQualifier) {
    return true;
  }
  const targetSuffixEnd =
    directionIndex > labelStart ? directionIndex : promptTokens.length;
  return promptTokens
    .slice(labelStart + labelTokens.length, targetSuffixEnd)
    .filter((token) => token !== "please")
    .some((token) => !HAZARD_SPEED_TARGET_FILLERS.has(token));
};

const doesPromptRequestGlobalHazardSpeed = (prompt: string): boolean => {
  const tokens = normalizePromptLabel(prompt).split(" ");
  if (hazardFrequencyDirectionFromPrompt(prompt) !== null) {
    return false;
  }
  const genericPreceders = new Set([
    "all",
    "both",
    "boost",
    "can",
    "could",
    "each",
    "decrease",
    "every",
    "have",
    "hazard",
    "hazards",
    "increase",
    "let",
    "lower",
    "make",
    "my",
    "need",
    "of",
    "our",
    "please",
    "raise",
    "reduce",
    "should",
    "the",
    "up",
    "want",
    "would",
    "your",
  ]);
  const genericHazardIndex = tokens.findIndex(
    (token, index) =>
      (token === "hazard" || token === "hazards") &&
      (index === 0 || genericPreceders.has(tokens[index - 1]!)),
  );
  const adjectiveDirectionIndex = tokens.findIndex(
    (token) => token === "faster" || token === "slower",
  );
  const nounSpeedIndex = tokens.findLastIndex(
    (token, index) => token === "speed" && tokens[index + 1] !== "up",
  );
  const verbSpeedUpIndex = tokens.findIndex(
    (token, index) => token === "speed" && tokens[index + 1] === "up",
  );
  const directionIndex =
    adjectiveDirectionIndex >= 0 ? adjectiveDirectionIndex : nounSpeedIndex;
  const directionPrecedesTarget =
    (directionIndex >= 0 && directionIndex < genericHazardIndex) ||
    (verbSpeedUpIndex >= 0 && verbSpeedUpIndex < genericHazardIndex);
  const targetSuffixEnd =
    directionIndex > genericHazardIndex ? directionIndex : tokens.length;
  const targetSuffix = tokens
    .slice(genericHazardIndex + 1, targetSuffixEnd)
    .filter((token) => token !== "please");
  const hasUnsupportedPostTargetDirectionSuffix =
    directionPrecedesTarget &&
    !HAZARD_SPEED_DIRECTION_SUFFIXES.has(targetSuffix.join(" "));
  const allKindsQualifierPrefix =
    targetSuffix.length >= 3 &&
    targetSuffix[0] === "of" &&
    ["all", "each", "every"].includes(targetSuffix[1]!) &&
    ["kind", "kinds", "type", "types"].includes(targetSuffix[2]!);
  const isAllKindsQualifier =
    allKindsQualifierPrefix &&
    targetSuffix
      .slice(3)
      .every((token) => HAZARD_SPEED_TARGET_FILLERS.has(token));
  const hasUnsupportedTargetSuffix =
    hasUnsupportedPostTargetDirectionSuffix ||
    (!directionPrecedesTarget &&
      !isAllKindsQualifier &&
      targetSuffix.some((token) => !HAZARD_SPEED_TARGET_FILLERS.has(token)));
  return (
    genericHazardIndex >= 0 &&
    !hasUnsupportedTargetSuffix &&
    !hasUnsupportedHazardSpeedDirectionSuffix(prompt) &&
    hazardSpeedDirectionFromPrompt(prompt) !== null
  );
};

const doesPromptReferenceHazardLabel = (
  prompt: string,
  hazardLabel: string,
): boolean => {
  const promptTokens = canonicalHazardLabelTokens(prompt);
  const labelTokens = canonicalHazardLabelTokens(hazardLabel);
  return labelTokens.length > 0
    ? promptTokens.some((_, start) =>
        labelTokens.every(
          (token, offset) => promptTokens[start + offset] === token,
        ),
      )
    : false;
};

const arcadeSpawnRateFromPrompt = (prompt: string): number | null => {
  if (!/\b(spawn|spawns|rate)\b/.test(prompt)) {
    return null;
  }

  if (/\b(slower|less|fewer)\b/.test(prompt)) {
    return 0.8;
  }

  if (/\b(faster|more|increase)\b/.test(prompt)) {
    return 1.25;
  }

  return null;
};

const catalogDecorationFromPrompt = (
  prompt: string,
): Extract<
  DomainOperation,
  { type: "add-shared-catalog-decoration" }
> | null => {
  if (!/\b(add|place|put)\b/.test(prompt)) {
    return null;
  }

  for (const term of ["mushroom", "bush", "rock", "tree", "sign", "bridge"]) {
    if (prompt.includes(term)) {
      return {
        type: "add-shared-catalog-decoration",
        tags: [term],
        aliases: [term],
      };
    }
  }

  return null;
};

const replyForOperation = (
  operation: DomainOperation,
  document?: GameDocument,
): string => {
  switch (operation.type) {
    case "make-player-jump-higher":
      return "I made the character jump higher.";
    case "make-player-move-faster":
      return "I made the character move faster.";
    case "set-arcade-lives":
      return `I changed the arcade lives to ${operation.lives}.`;
    case "set-arcade-timer":
      return `I changed the arcade timer to ${operation.durationSeconds} seconds.`;
    case "set-arcade-difficulty":
      return `I changed the arcade difficulty to ${operation.preset.replace("-", " ")}.`;
    case "change-arcade-difficulty":
      return `I made the arcade difficulty ${operation.direction}.`;
    case "set-arcade-hazard-concurrency":
      return `I set the arcade hazard concurrency to ${operation.maxConcurrent}.`;
    case "change-arcade-hazard-concurrency":
      return operation.direction === "increase"
        ? "I made one more hazard appear at the same time."
        : "I made one fewer hazard appear at the same time.";
    case "set-arcade-hazard-frequency":
      return `I set the arcade hazard frequency to ${operation.frequencyMultiplier}.`;
    case "change-arcade-hazard-frequency":
      return operation.direction === "increase"
        ? "I made hazards spawn more often."
        : "I made hazards spawn less often.";
    case "set-arcade-hazard-global-speed":
      return `I set the global hazard speed to ${operation.speedMultiplier}.`;
    case "change-arcade-hazard-global-speed":
      return operation.direction === "increase"
        ? "I made hazards faster."
        : "I made hazards slower.";
    case "set-arcade-hazard-type-speed":
      return `I set ${operation.hazardTypeId} hazard speed to ${operation.speedMultiplier}.`;
    case "change-arcade-hazard-type-speed":
      const hazardLabel = document?.systems
        .find((system) => system.id === "arcade-loop")
        ?.hazards?.types.find(
          (hazardType) => hazardType.id === operation.hazardTypeId,
        )?.label;
      return hazardLabel
        ? `I made ${hazardLabel} move ${operation.direction === "increase" ? "faster" : "slower"}.`
        : `I changed ${operation.hazardTypeId} hazard speed to ${operation.direction}.`;
    case "set-arcade-hazard-movement-variety":
      return "I made hazard movement more varied.";
    case "set-arcade-hazard-type-motion": {
      const hazardLabel = document?.systems
        .find((system) => system.id === "arcade-loop")
        ?.hazards?.types.find(
          (hazardType) => hazardType.id === operation.hazardTypeId,
        )?.label;
      return hazardLabel
        ? `I made ${hazardLabel} move in a gentle weave.`
        : `I changed ${operation.hazardTypeId} hazard movement.`;
    }
    case "increase-arcade-hazard-type-abundance": {
      const hazardLabel = document?.systems
        .find((system) => system.id === "arcade-loop")
        ?.hazards?.types.find(
          (hazardType) => hazardType.id === operation.hazardTypeId,
        )?.label;
      return hazardLabel
        ? `I added more ${hazardLabel}.`
        : `I increased ${operation.hazardTypeId} hazard abundance.`;
    }
    case "add-arcade-hazard-type":
      return `I added ${safeSharedVisualLabel(operation.descriptionTerms)} as another hazard.`;
    case "set-arcade-spawn-rate":
      return `I changed the arcade spawn rate to ${operation.spawnRateMultiplier}.`;
    case "add-arcade-checkpoint":
      return "I added an arcade checkpoint.";
    case "set-arcade-object-label":
      return `I renamed the ${operation.role} objects to ${operation.label}.`;
    case "add-treasure-chest-containing-gem":
      return "I added a treasure chest with a gem inside.";
    case "add-night-forest-scene":
      return "I added a night forest level.";
    case "add-key-door-quest":
      return "I added a key-door quest.";
    case "add-shared-catalog-decoration": {
      const [rawLabel] = operation.aliases ?? operation.tags ?? [];
      const label = rawLabel ? safeSharedVisualLabel([rawLabel]) : null;
      return label ? `I added a ${label} decoration.` : "I added a decoration.";
    }
    case "change-player-avatar-from-catalog": {
      const [rawLabel] = operation.aliases ?? operation.tags ?? [];
      const label = rawLabel ? safeSharedVisualLabel([rawLabel]) : null;
      return label
        ? `I changed the player avatar to the ${label}.`
        : "I changed the player avatar.";
    }
    case "replace-visual-from-shared-catalog": {
      const label = safeSharedVisualLabel(operation.terms);
      switch (operation.role) {
        case "collectible":
          return `I changed the good objects to ${pluralizeVisualLabel(label)}.`;
        case "hazard":
          return `I changed the avoid objects to ${pluralizeVisualLabel(label)}.`;
        case "background":
          return `I gave your game a ${label} background.`;
        case "arcade-player-object":
        case "player-character":
          return `I changed the player to the ${label}.`;
        case "npc":
          return `I changed the helper character to the ${label}.`;
        case "item":
        case "prop":
          return `I changed the object to the ${label}.`;
      }
    }
    case "apply-shared-catalog-pack":
      return `I gave your game a ${safeSharedVisualLabel(operation.terms)} look.`;
    case "set-key-door-support-text":
      return "I added a short guide hint.";
    case "set-goal-required-existing-item":
      return "I made the locked gate need an existing key.";
    case "repair-missing-key-for-goal":
      return "I repaired the locked gate key.";
  }
};

const pluralizeVisualLabel = (label: string): string =>
  label.endsWith("s") ? label : `${label}s`;

const safeSharedVisualLabel = (terms: string[]): string =>
  terms
    .join(" ")
    .replace(CHILD_PROVENANCE_GLOBAL_PATTERN, "")
    .replace(CHILD_FALSE_FRESH_ORIGIN_GLOBAL_PATTERN, "")
    .replace(/\s+/g, " ")
    .trim() || "different design";

const sanitizeChildFacingReply = (reply: string, fallback: string): string =>
  CHILD_PROVENANCE_PATTERN.test(reply) ||
  CHILD_FALSE_FRESH_ORIGIN_PATTERN.test(reply)
    ? fallback
    : reply;

const isSharedVisualOperation = (
  operation: DomainOperation,
): operation is Extract<
  DomainOperation,
  | { type: "replace-visual-from-shared-catalog" }
  | { type: "apply-shared-catalog-pack" }
  | { type: "add-shared-catalog-decoration" }
  | { type: "change-player-avatar-from-catalog" }
> =>
  operation.type === "replace-visual-from-shared-catalog" ||
  operation.type === "apply-shared-catalog-pack" ||
  operation.type === "add-shared-catalog-decoration" ||
  operation.type === "change-player-avatar-from-catalog";

const PIXI_CHATTY_ALLOWED_OPERATION_TYPES = new Set<string>(
  PIXI_CHATTY_OPERATION_TOOL_SCHEMA.properties.operations.items.oneOf.map(
    (operationSchema) => operationSchema.properties.type.const,
  ),
);

const operationsFromToolInput = (input: unknown): DomainOperation[] => {
  if (
    !isRecord(input) ||
    input.schemaVersion !== 1 ||
    !Array.isArray(input.operations) ||
    input.operations.length < 1 ||
    input.operations.length > MAX_OPERATIONS_PER_RESPONSE
  ) {
    throw new PixiChattyInvalidEditError();
  }

  const operations = input.operations.map((operation, index) => {
    if (
      !isRecord(operation) ||
      typeof operation.type !== "string" ||
      !PIXI_CHATTY_ALLOWED_OPERATION_TYPES.has(operation.type)
    ) {
      throw new PixiChattyInvalidEditError();
    }
    if (
      operation.type === "set-arcade-hazard-concurrency" ||
      (operation.type === "change-arcade-hazard-concurrency" &&
        operation.direction !== "increase")
    ) {
      throw new PixiChattyInvalidEditError();
    }
    if (isRecord(operation) && operation.type === "set-key-door-support-text") {
      const parsedLines = parseSupportTextLines(
        operation.lines,
        `operations[${index}].lines`,
      );
      if (!parsedLines.ok) {
        throw new PixiChattyInvalidEditError();
      }

      return {
        type: "set-key-door-support-text",
        lines: parsedLines.lines,
      } satisfies DomainOperation;
    }

    return operation as DomainOperation;
  });
  if (
    operations.some(
      (operation) => operation.type === "repair-missing-key-for-goal",
    )
  ) {
    throw new PixiChattyInvalidEditError();
  }

  return operations;
};

const textFromContentBlock = (value: unknown) => {
  if (
    !isRecord(value) ||
    value.type !== "text" ||
    typeof value.text !== "string"
  ) {
    return null;
  }

  return value.text.trim() || null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
