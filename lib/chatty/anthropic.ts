import type { PlatformerConfig } from "@/lib/platformer/types";

import type { ChattyEditPayload } from "./applyEdits";

export type ChattyModelResult =
  | { kind: "edit"; reply: string; editPayload: ChattyEditPayload }
  | { kind: "decline"; reply: string };

export type ChattyModelClient = (input: {
  prompt: string;
  config: PlatformerConfig;
}) => Promise<ChattyModelResult>;

const MODEL = "claude-sonnet-4-6";
const MAX_EDITS_PER_RESPONSE = 6;

const EDIT_TOOL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["schema_version", "edits"],
  properties: {
    schema_version: { const: 1 },
    edits: {
      type: "array",
      minItems: 1,
      maxItems: 6,
      items: {
        oneOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "color"],
            properties: {
              type: { const: "set_character_color" },
              color: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "name"],
            properties: {
              type: { const: "set_character_name" },
              name: { type: "string", minLength: 1, maxLength: 40 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "speed"],
            properties: {
              type: { const: "set_character_speed" },
              speed: { type: "number", minimum: 50, maximum: 1000 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "jump_velocity"],
            properties: {
              type: { const: "set_character_jump_velocity" },
              jump_velocity: { type: "number", minimum: 100, maximum: 2000 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "color"],
            properties: {
              type: { const: "set_world_background_color" },
              color: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "level_id", "name"],
            properties: {
              type: { const: "set_level_name" },
              level_id: { type: "string", minLength: 1, maxLength: 64 },
              name: { type: "string", minLength: 1, maxLength: 60 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "level_id", "count"],
            properties: {
              type: { const: "set_coin_count" },
              level_id: { type: "string", minLength: 1, maxLength: 64 },
              count: { type: "integer", minimum: 0, maximum: 80 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "level_id", "count"],
            properties: {
              type: { const: "set_platform_count" },
              level_id: { type: "string", minLength: 1, maxLength: 64 },
              count: { type: "integer", minimum: 1, maximum: 40 },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "level_id", "placement"],
            properties: {
              type: { const: "move_goal" },
              level_id: { type: "string", minLength: 1, maxLength: 64 },
              placement: { enum: ["low", "middle", "high"] },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type"],
            properties: {
              type: { const: "add_level" },
            },
          },
          {
            type: "object",
            additionalProperties: false,
            required: ["type", "count"],
            properties: {
              type: { const: "set_starting_lives" },
              count: { type: "integer", minimum: 1, maximum: 9 },
            },
          },
        ],
      },
    },
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function textFromContentBlock(value: unknown) {
  if (
    !isRecord(value) ||
    value.type !== "text" ||
    typeof value.text !== "string"
  ) {
    return null;
  }

  return value.text.trim() || null;
}

function editsFromToolInput(input: unknown): ChattyEditPayload["edits"] {
  if (
    !isRecord(input) ||
    input.schema_version !== 1 ||
    !Array.isArray(input.edits) ||
    input.edits.length < 1 ||
    input.edits.length > MAX_EDITS_PER_RESPONSE
  ) {
    throw new Error("Anthropic response included an invalid edit payload.");
  }

  return input.edits as ChattyEditPayload["edits"];
}

function hasExplicitAddLevelIntent(prompt: string) {
  const isNegated =
    /\b(do\s+not|don't|dont|never)\s+(add|create|make)\b.*\blevels?\b/.test(
      prompt,
    ) || /\bno\s+more\s+levels?\b/.test(prompt);

  return (
    !isNegated &&
    (/\b(add|create)\s+(a\s+|an\s+)?(new\s+|another\s+|extra\s+|more\s+)?levels?\b(?!\s+names?\b)/.test(
      prompt,
    ) ||
      /\bmake\s+(a\s+|an\s+)?(new|another|extra|more)\s+levels?\b(?!\s+names?\b)/.test(
        prompt,
      ))
  );
}

function hasLevelNameIntent(prompt: string) {
  return (
    /\b(rename|name)\s+(the\s+)?level\s+\d*\b/.test(prompt) ||
    /\b(set|change)\s+(the\s+)?level\s+(\d+\s+)?names?\b/.test(prompt)
  );
}

function hasReadOnlyLevelNameIntent(prompt: string) {
  return /\b(what|which|list|show|tell\s+me)\b.*\blevel\s+names?\b/.test(
    prompt,
  );
}

function hasStartingLivesIntent(prompt: string) {
  const mentionsLives = /\blives?\b/.test(prompt);

  return (
    mentionsLives &&
    !hasReadOnlyStartingLivesIntent(prompt) &&
    /\b(set|change|make|give|start|starting)\b.*\blives?\b/.test(prompt)
  );
}

function hasReadOnlyStartingLivesIntent(prompt: string) {
  return (
    /\b(how\s+many|what|show|tell\s+me)\b.*\blives?\b/.test(prompt) ||
    /\bdo\s+i\s+have\b.*\blives?\b/.test(prompt)
  );
}

function hasLayoutEditIntent(prompt: string) {
  return /\b(add|set|change|make|move|raise|lower|increase|decrease)\b.*\b(coins?|platforms?|doors?)\b/.test(
    prompt,
  );
}

function hasLayoutMention(prompt: string) {
  return /\b(coins?|platforms?|doors?)\b/.test(prompt);
}

function hasReadOnlyLayoutIntent(prompt: string) {
  return /\b(how\s+many|what|where|which|list|show|tell\s+me)\b.*\b(coins?|platforms?|doors?)\b/.test(
    prompt,
  );
}

function requestedLevelIdFromPrompt(prompt: string) {
  const match = /\blevel\s+(\d+)\b/.exec(prompt);
  const levelNumber = match ? Number(match[1]) : 1;
  return `level-${Math.max(1, levelNumber)}`;
}

function levelNameForReply(levelId: string) {
  return levelId.replace(/^level-/, "Level ");
}

export const fakeChattyModelClient: ChattyModelClient = async ({ prompt }) => {
  const lowerPrompt = prompt.toLowerCase();
  const wantsLevelName = hasLevelNameIntent(lowerPrompt);
  const wantsAddLevel = hasExplicitAddLevelIntent(lowerPrompt);
  const wantsStartingLives = hasStartingLivesIntent(lowerPrompt);
  const wantsLayoutEdit = hasLayoutEditIntent(lowerPrompt);
  const requestedLevelId = requestedLevelIdFromPrompt(lowerPrompt);
  if (lowerPrompt.includes("slow")) {
    await new Promise((resolve) => setTimeout(resolve, 750));
  }

  if (lowerPrompt.includes("unsupported")) {
    return {
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    };
  }

  if (hasReadOnlyLevelNameIntent(lowerPrompt)) {
    return {
      kind: "decline",
      reply: "Ask me to rename a specific level and tell me the new name.",
    };
  }

  if (hasReadOnlyStartingLivesIntent(lowerPrompt)) {
    return {
      kind: "decline",
      reply: "Ask me to change starting lives and tell me a number.",
    };
  }

  if (hasReadOnlyLayoutIntent(lowerPrompt)) {
    return {
      kind: "decline",
      reply: "Ask me to change coins, platforms, or the door.",
    };
  }

  if (
    hasLayoutMention(lowerPrompt) &&
    !wantsLayoutEdit &&
    !wantsAddLevel &&
    !wantsLevelName &&
    !wantsStartingLives
  ) {
    return {
      kind: "decline",
      reply: "Ask me to change coins, platforms, or the door.",
    };
  }

  if (
    wantsLayoutEdit ||
    wantsAddLevel ||
    wantsLevelName ||
    wantsStartingLives
  ) {
    const edits: ChattyEditPayload["edits"] = [];
    if (wantsLevelName) {
      edits.push({
        type: "set_level_name",
        level_id: requestedLevelId,
        name: "Moon Base",
      });
    }
    if (wantsStartingLives) {
      edits.push({
        type: "set_starting_lives",
        count: 5,
      });
    }
    if (wantsLayoutEdit && lowerPrompt.includes("coin")) {
      edits.push({
        type: "set_coin_count",
        level_id: requestedLevelId,
        count: 4,
      });
    }
    if (wantsLayoutEdit && lowerPrompt.includes("platform")) {
      edits.push({
        type: "set_platform_count",
        level_id: requestedLevelId,
        count: 5,
      });
    }
    if (wantsLayoutEdit && lowerPrompt.includes("door")) {
      edits.push({
        type: "move_goal",
        level_id: requestedLevelId,
        placement: "high",
      });
    }
    if (wantsAddLevel) {
      edits.push({ type: "add_level" });
    }

    return {
      kind: "edit",
      reply:
        edits.length === 1 && edits[0]?.type === "set_level_name"
          ? `I renamed ${levelNameForReply(requestedLevelId)}.`
          : "I made the level feel bigger.",
      editPayload: {
        schema_version: 1,
        edits,
      },
    };
  }

  if (lowerPrompt.includes("blue")) {
    return {
      kind: "edit",
      reply: "I changed the character color to blue.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "set_character_color", color: "#2563eb" }],
      },
    };
  }

  return {
    kind: "edit",
    reply: "I made a small jump-height tweak.",
    editPayload: {
      schema_version: 1,
      edits: [{ type: "set_character_jump_velocity", jump_velocity: 760 }],
    },
  };
};

export const anthropicChattyModelClient: ChattyModelClient = async ({
  prompt,
  config,
}) => {
  if (process.env.FMS_FAKE_CHATTY === "1") {
    return fakeChattyModelClient({ prompt, config });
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
        "You are Chatty, a kid-friendly game editing assistant for a platformer game.\n\nYou can make these changes:\n- Character color (any color)\n- Character name\n- Character speed (50-1000)\n- Character jump height (100-2000)\n- World background color (any color)\n- Level name\n- Coin count for a level\n- Platform count for a level\n- Door position for a level using low, middle, or high safe placements\n- Add a new level using a safe template\n- Starting lives (1-9)\n\nIf the user's request maps to one or more of these, call the apply_platformer_edits tool. Use the level ids from current_config, and default to level-1 when the request does not name a level. If adding a level, use the add_level command; the app will make it one step bigger than the previous highest level. If it does not, reply with a short, friendly sentence explaining that you can't do that yet. Do not force an unrelated edit. Do not generate code.",
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            prompt,
            current_config: config,
          }),
        },
      ],
      tools: [
        {
          name: "apply_platformer_edits",
          description:
            "Apply bounded, validated edits to the Platformer game config.",
          input_schema: EDIT_TOOL_SCHEMA,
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
      isRecord(item) &&
      item.type === "tool_use" &&
      item.name === "apply_platformer_edits",
  );
  if (toolUses.length === 0) {
    return {
      kind: "decline",
      reply:
        body.content.map(textFromContentBlock).find(Boolean) ??
        "Sorry, I can't do that quite yet!",
    };
  }

  const firstToolUseIndex = body.content.indexOf(toolUses[0]);

  const edits = toolUses.flatMap((toolUse) =>
    isRecord(toolUse) ? editsFromToolInput(toolUse.input) : [],
  );
  if (edits.length > MAX_EDITS_PER_RESPONSE) {
    throw new Error("Anthropic response included too many edits.");
  }

  return {
    kind: "edit",
    reply:
      body.content
        .slice(0, firstToolUseIndex)
        .map(textFromContentBlock)
        .find(Boolean) ?? "I updated your game.",
    editPayload: {
      schema_version: 1,
      edits,
    },
  };
};
