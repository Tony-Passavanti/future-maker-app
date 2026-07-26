import type {
  DomainOperationEnvelope,
  DomainOperation,
} from "@/lib/game-engine/domainOperations";
import {
  convertDomainOperationsToDocumentOperations,
  isArcadeObjectGameplayOnlyLabel,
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
            required: ["type", "maxConcurrent"],
            properties: {
              type: { const: "set-arcade-hazard-concurrency" },
              maxConcurrent: { type: "integer", minimum: 1, maximum: 5 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "direction"],
            properties: {
              type: { const: "change-arcade-hazard-concurrency" },
              direction: { enum: ["increase", "decrease"] },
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
            required: ["type", "frequencyMultiplier"],
            properties: {
              type: { const: "set-arcade-hazard-frequency" },
              frequencyMultiplier: {
                type: "number",
                minimum: 0.5,
                maximum: 2,
                multipleOf: 0.1,
              },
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
            required: ["type", "speedMultiplier"],
            properties: {
              type: { const: "set-arcade-hazard-global-speed" },
              speedMultiplier: {
                type: "number",
                minimum: 0.5,
                maximum: 2,
                multipleOf: 0.1,
              },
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
            required: ["type", "hazardTypeId", "speedMultiplier"],
            properties: {
              type: { const: "set-arcade-hazard-type-speed" },
              hazardTypeId: { type: "string", minLength: 1, maxLength: 80 },
              speedMultiplier: {
                type: "number",
                minimum: 0.5,
                maximum: 2,
                multipleOf: 0.1,
              },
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
  const operation = fakeOperationFromPrompt(lowerPrompt, document);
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
        replyForOperation(operation),
        "I updated your game.",
      ),
      envelope,
    };
  }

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

  return {
    kind: "operations",
    reply: sanitizeChildFacingReply(
      replyForOperation(operation),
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
        "You are Chatty, a kid-friendly Pixi JSON game editing assistant.\n\nUse only structured Pixi domain operations. You can make the player move faster, make the player jump higher, change arcade lives, arcade timer duration, arcade difficulty, arcade spawn rate, global hazard speed, or one existing named hazard type's speed for games that already have an arcade loop, rename arcade catch or avoid object labels for games that already have an arcade loop, add an arcade checkpoint for games that already have an arcade loop, add a treasure chest containing a gem, replace an existing compatible visual using short descriptive terms, apply one visual theme to compatible existing visuals, add one shared catalog decoration by safe tag or alias, swap the player avatar to one compatible shared catalog player-character by safe tag or alias, add a connected night forest scene, add one simple key-door quest to a game that already has an unlocked goal, make an existing unlocked goal require an existing inventory item, or generate one to three short guide support lines for an existing key-door game. For named hazard speed edits, use only a hazardTypeId present in current_document; use global hazard speed operations when the request applies to every hazard. Use replace-visual-from-shared-catalog for one existing arcade player, collectible, hazard, or background, or one existing adventure player-character, npc, collectible, item, or prop. Use apply-shared-catalog-pack only for whole-theme requests. Supply only a closed role, one to three short descriptive terms, and an entityId only when current_document makes the target unambiguous; never supply asset IDs or URLs. Arcade object label changes must keep the object's current catch/avoid role and must not change score or life effects. Shared catalog decorations must use short safe tags or aliases from the requested object, such as mushroom, bush, rock, tree, sign, or bridge; player avatar swaps must use short safe tags or aliases for a compatible player character, such as girl or girl avatar; do not generate a new image for these operations. Guide support lines must be safe, plain text, based only on the structured current_document, and must not quote or preserve the child's wording. Child-facing reply text must describe visible objects or the theme without mentioning catalogs, warehouses, packs, libraries, existing/reused assets, or claiming that an image was newly drawn or generated. If the request does not map to those operations, reply with a short friendly decline. Do not generate code, imports, package changes, JSON patches, arbitrary scripts, open-ended dialogue graphs, relationship memory, or alternate endings.",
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

const fakeOperationFromPrompt = (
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

  const arcadeSpawnRate = arcadeSpawnRateFromPrompt(prompt);
  if (arcadeSpawnRate !== null) {
    return {
      type: "set-arcade-spawn-rate",
      spawnRateMultiplier: arcadeSpawnRate,
    };
  }

  const arcadeHazardSpeed = arcadeHazardSpeedFromPrompt(prompt, document);
  if (arcadeHazardSpeed === "invalid") {
    return null;
  }
  if (arcadeHazardSpeed === "player") {
    return { type: "make-player-move-faster" };
  }
  if (arcadeHazardSpeed) {
    return arcadeHazardSpeed;
  }

  const arcadeDifficulty = arcadeDifficultyFromPrompt(prompt);
  if (arcadeDifficulty !== null) {
    return { type: "set-arcade-difficulty", preset: arcadeDifficulty };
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
): "easy" | "normal" | "hard" | null => {
  if (/\b(easier|easy)\b/.test(prompt)) {
    return "easy";
  }

  if (/\b(harder|hard)\b/.test(prompt)) {
    return "hard";
  }

  if (/\bnormal\b/.test(prompt)) {
    return "normal";
  }

  return null;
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

const explicitSpeedTargetFromPrompt = (prompt: string): string | null => {
  const prepositionalDirectionTargetMatch =
    /\b(?:increase|raise|decrease|reduce)\s+(?:the\s+)?speed\s+of\s+(?:the\s+)?(.{1,60})$/.exec(
      prompt,
    );
  const directionLedTargetMatch =
    /\b(?:increase|raise|decrease|reduce)\s+(?:the\s+)?(.{1,60}?)\s+speed\b(.*)$/.exec(
      prompt,
    );
  const directionLedTarget = prepositionalDirectionTargetMatch?.[1]
    ? prepositionalDirectionTargetMatch[1]
        .split(/\b(?:so|because)\b/, 1)[0]
        .trim()
    : directionLedTargetMatch?.[1]
      ? `${directionLedTargetMatch[1]} ${
          directionLedTargetMatch[2]?.split(/\b(?:so|because)\b/, 1)[0] ?? ""
        }`.trim()
      : null;
  return (
    /\bmake\s+(?:the\s+)?(.{1,60}?)\s+(?:(?:go|move|run)\s+)?(?:much\s+)?(?:faster|slower)\b/.exec(
      prompt,
    )?.[1] ??
    directionLedTarget ??
    /^(?:please\s+)?(?!(?:make|set|speed\s+up|slow\s+down|increase|raise|decrease|reduce)\b)(?:the\s+)?(.{1,60}?)\s+(?:(?:go|move|run)\s+)?(?:much\s+)?(?:faster|slower)\b/.exec(
      prompt,
    )?.[1] ??
    /\b(?:speed\s+up|slow\s+down)\s+(?:the\s+)?(.{1,60}?)(?=\s+(?:so|because)\b|[.!?]|$)/.exec(
      prompt,
    )?.[1] ??
    /\bset\s+(?:the\s+)?speed\s+of\s+(?:the\s+)?(.{1,60}?)\s+(?:to|at|=)\s*[+-]?\d+(?:\.\d+)?\b/.exec(
      prompt,
    )?.[1] ??
    /\bset\s+(?:the\s+)?(.{1,60}?)\s+speed\s+(?:(?:to|at)\b|=)/.exec(
      prompt,
    )
      ?.[1] ??
    null
  );
};

const arcadeHazardSpeedFromPrompt = (
  prompt: string,
  document: GameDocument,
): Extract<
  DomainOperation,
  {
    type:
      | "set-arcade-hazard-global-speed"
      | "change-arcade-hazard-global-speed"
      | "set-arcade-hazard-type-speed"
      | "change-arcade-hazard-type-speed";
  }
> | "invalid" | "player" | null => {
  if (
    !/\b(speed|faster|slower)\b/.test(prompt) &&
    !/\bslow\s+down\b/.test(prompt)
  ) {
    const unsupportedSpeedTarget =
      /\bmake\s+(?:the\s+)?(.{1,60}?)\s+speed(?:y|ier)\b/.exec(prompt)?.[1];
    if (unsupportedSpeedTarget) {
      const normalizedTarget = normalizePromptLabel(unsupportedSpeedTarget);
      return new Set(["player", "character", "hero", "avatar"]).has(
        normalizedTarget,
      )
        ? "player"
        : "invalid";
    }
    return null;
  }
  const playerTarget = "(?:player|character|hero|avatar)";
  const playerSpeedPatterns = [
    new RegExp(
      `\\b(?:the\\s+)?${playerTarget}\\s+(?:(?:move|go|run)\\s+)?(?:much\\s+)?faster\\b`,
    ),
    new RegExp(`\\bspeed\\s+up\\s+(?:the\\s+)?${playerTarget}\\b`),
    new RegExp(
      `\\b(?:increase|raise)\\s+(?:the\\s+)?${playerTarget}(?:'s)?\\s+speed\\b`,
    ),
    new RegExp(
      `\\b(?:increase|raise)\\s+(?:the\\s+)?speed\\s+of\\s+(?:the\\s+)?${playerTarget}\\b`,
    ),
    new RegExp(
      `\\bset\\s+(?:the\\s+)?${playerTarget}(?:'s)?\\s+speed(?:\\s+(?:to|at|=)\\s*[+-]?\\d+(?:\\.\\d+)?)?\\b`,
    ),
    new RegExp(
      `\\bset\\s+(?:the\\s+)?speed\\s+of\\s+(?:the\\s+)?${playerTarget}\\s+(?:to|at|=)\\s*[+-]?\\d+(?:\\.\\d+)?\\b`,
    ),
    new RegExp(
      `\\b(?:the\\s+)?${playerTarget}(?:'s)?\\s+speed\\s+(?:to|at|=)\\s*[+-]?\\d+(?:\\.\\d+)?\\b`,
    ),
  ];
  const targetsPlayerSpeed = playerSpeedPatterns.some((pattern) =>
    pattern.test(prompt),
  );
  const targetsGlobalHazardSpeed =
    /\b(?:all\s+|every\s+|the\s+)?hazards?\s+(?:(?:go|move)\s+)?(?:much\s+)?(?:speed|faster|slower)\b/.test(
      prompt,
    ) ||
    /\b(?:speed\s+up|slow\s+down)\s+(?:all\s+|every\s+|the\s+)?hazards?\b/.test(
      prompt,
    ) ||
    /\bspeed\s+of\s+(?:all\s+|every\s+|the\s+)?hazards?\b/.test(
      prompt,
    );
  const explicitTarget = explicitSpeedTargetFromPrompt(prompt);
  const normalizedExplicitTarget = explicitTarget
    ? normalizePromptLabel(explicitTarget).replace(/\s+(?:now|please)$/, "")
    : null;
  const genericPlayerTarget = new Set(["it", "me", "him", "her", "them"]);
  if (targetsPlayerSpeed) {
    const promptWithoutPlayerSpeed = playerSpeedPatterns.reduce(
      (remaining, pattern) => remaining.replace(pattern, ""),
      prompt,
    );
    return arcadeHazardSpeedFromPrompt(promptWithoutPlayerSpeed, document)
      ? "invalid"
      : "player";
  }
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    if (targetsGlobalHazardSpeed) {
      return "invalid";
    }
    if (!normalizedExplicitTarget) {
      return null;
    }
    return genericPlayerTarget.has(normalizedExplicitTarget)
      ? "player"
      : "invalid";
  }

  const normalizedPrompt = ` ${normalizePromptLabel(prompt)} `;
  const typeMatches = arcadeSystem.hazards.types
    .flatMap((type) => {
      const matches = [type.label, type.id]
        .map(normalizePromptLabel)
        .filter(Boolean)
        .flatMap((phrase) => {
          const matchedPhrase = ` ${phrase} `;
          const occurrences = [];
          let start = normalizedPrompt.indexOf(matchedPhrase);
          while (start >= 0) {
            occurrences.push({
              score: phrase.length,
              start: start + 1,
              end: start + 1 + phrase.length,
            });
            start = normalizedPrompt.indexOf(matchedPhrase, start + 1);
          }
          return occurrences;
        })
        .sort((left, right) => right.score - left.score);
      return matches[0]
        ? [{ type, score: matches[0].score, matches }]
        : [];
    })
    .sort((left, right) => right.score - left.score);
  const hasSeparatelyNamedTargets = typeMatches.some((left, leftIndex) =>
    typeMatches.slice(leftIndex + 1).some(
      (right) =>
        left.matches.some((leftMatch) =>
          right.matches.some(
            (rightMatch) =>
              leftMatch.end <= rightMatch.start ||
              rightMatch.end <= leftMatch.start,
          ),
        ),
    ),
  );
  if (
    hasSeparatelyNamedTargets ||
    typeMatches[0] &&
    typeMatches[1] &&
    typeMatches[0].score === typeMatches[1].score
  ) {
    return "invalid";
  }
  const namedType = typeMatches[0]?.type;
  const targetsEveryHazard =
    /\b(?:all|every|global)\s+(?:the\s+)?hazards?\b/.test(prompt) ||
    /\bhazards?\s+(?:globally|everywhere)\b/.test(prompt) ||
    (!namedType && /\bhazards?\b/.test(prompt));
  const hasOnlyBenignTargetModifiers = (remainder: string) =>
    remainder === "" ||
    /^(?:a\s+(?:little|bit|lot)|slightly|some|more|less|please|now|right\s+now|for\s+me|if\s+you\s+can)(?:\s+(?:please|now))?$/.test(
      remainder,
    );
  const remainderAfterAllowedTarget = (allowedTargets: string[]) => {
    if (!normalizedExplicitTarget) {
      return null;
    }
    const matchedTarget = allowedTargets
      .sort((left, right) => right.length - left.length)
      .find(
        (target) =>
          normalizedExplicitTarget === target ||
          normalizedExplicitTarget.startsWith(`${target} `),
      );
    return matchedTarget
      ? normalizedExplicitTarget.slice(matchedTarget.length).trim()
      : null;
  };
  if (targetsEveryHazard) {
    const globalRemainder = remainderAfterAllowedTarget([
      "hazard",
      "hazards",
      "all hazard",
      "all hazards",
      "all the hazard",
      "all the hazards",
      "every hazard",
      "every hazards",
      "every the hazard",
      "every the hazards",
      "global hazard",
      "global hazards",
    ]);
    if (
      globalRemainder === null ||
      !hasOnlyBenignTargetModifiers(globalRemainder)
    ) {
      return "invalid";
    }
  }
  if (namedType && !targetsEveryHazard) {
    const allowedTargets = [namedType.label, namedType.id]
      .flatMap((value) => {
        const phrase = normalizePromptLabel(value);
        return [
          phrase,
          `${phrase} hazard`,
          `${phrase} hazards`,
          `all ${phrase}`,
          `all the ${phrase}`,
          `every ${phrase}`,
          `every the ${phrase}`,
        ];
      });
    const targetRemainder = remainderAfterAllowedTarget(allowedTargets);
    if (
      targetRemainder === null ||
      !hasOnlyBenignTargetModifiers(targetRemainder)
    ) {
      return "invalid";
    }
  }
  if (!namedType && !targetsEveryHazard) {
    if (!normalizedExplicitTarget) {
      return null;
    }
    return genericPlayerTarget.has(normalizedExplicitTarget)
      ? "player"
      : "invalid";
  }

  const exactMatch =
    /\bspeed\s+(?:multiplier\s+)?(?:to|at|=)\s*([+-]?\d+(?:\.\d+)?)\b/.exec(
      prompt,
    ) ??
    /\bset\s+(?:the\s+)?speed\s+of\s+(?:the\s+)?.{1,60}?\s+(?:to|at|=)\s*([+-]?\d+(?:\.\d+)?)\b/.exec(
      prompt,
    );
  const exactMultiplier = exactMatch?.[1] ? Number(exactMatch[1]) : null;
  if (exactMultiplier !== null) {
    if (
      exactMultiplier < 0.5 ||
      exactMultiplier > 2 ||
      !Number.isInteger(exactMultiplier * 10)
    ) {
      return "invalid";
    }
    return namedType && !targetsEveryHazard
      ? {
          type: "set-arcade-hazard-type-speed",
          hazardTypeId: namedType.id,
          speedMultiplier: exactMultiplier,
        }
      : {
          type: "set-arcade-hazard-global-speed",
          speedMultiplier: exactMultiplier,
        };
  }

  const direction = /\b(slower|decrease|reduce)\b|\bslow\s+down\b/.test(prompt)
    ? "decrease"
    : /\b(faster|increase|raise)\b|\bspeed\s+up\b/.test(prompt)
      ? "increase"
      : null;
  if (!direction) {
    return "invalid";
  }
  return namedType && !targetsEveryHazard
    ? {
        type: "change-arcade-hazard-type-speed",
        hazardTypeId: namedType.id,
        direction,
      }
    : { type: "change-arcade-hazard-global-speed", direction };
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

const replyForOperation = (operation: DomainOperation): string => {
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
      return `I changed the arcade difficulty to ${operation.preset}.`;
    case "change-arcade-difficulty":
      return `I made the arcade difficulty ${operation.direction}.`;
    case "set-arcade-hazard-concurrency":
      return `I set the arcade hazard concurrency to ${operation.maxConcurrent}.`;
    case "change-arcade-hazard-concurrency":
      return `I changed the arcade hazard concurrency to ${operation.direction}.`;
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
        ? "I made all hazards faster."
        : "I made all hazards slower.";
    case "set-arcade-hazard-type-speed":
      return `I set ${operation.hazardTypeId} hazard speed to ${operation.speedMultiplier}.`;
    case "change-arcade-hazard-type-speed":
      return operation.direction === "increase"
        ? `I made ${operation.hazardTypeId} hazards faster.`
        : `I made ${operation.hazardTypeId} hazards slower.`;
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
