import type { PlatformerConfig } from "@/lib/platformer/types";

import type { ChattyEditPayload } from "./applyEdits";

export type ChattyModelResult = {
  reply: string;
  editPayload: ChattyEditPayload;
};

export type ChattyModelClient = (input: {
  prompt: string;
  config: PlatformerConfig;
}) => Promise<ChattyModelResult>;

const MODEL = "claude-sonnet-4-6";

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
        ],
      },
    },
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export const fakeChattyModelClient: ChattyModelClient = async ({ prompt }) => {
  const lowerPrompt = prompt.toLowerCase();
  if (lowerPrompt.includes("slow")) {
    await new Promise((resolve) => setTimeout(resolve, 750));
  }

  if (lowerPrompt.includes("blue")) {
    return {
      reply: "I changed the character color to blue.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "set_character_color", color: "#2563eb" }],
      },
    };
  }

  return {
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
        "You are Chatty, a kid-friendly game editing assistant. Return exactly one tool call that edits the provided Platformer config. Do not generate code.",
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
      tool_choice: { type: "tool", name: "apply_platformer_edits" },
    }),
  });

  if (!response.ok) {
    throw new Error(`Anthropic request failed: ${response.status}`);
  }

  const body = (await response.json()) as unknown;
  if (!isRecord(body) || !Array.isArray(body.content)) {
    throw new Error("Anthropic response did not include content.");
  }

  const toolUse = body.content.find(
    (item) =>
      isRecord(item) &&
      item.type === "tool_use" &&
      item.name === "apply_platformer_edits",
  );
  if (!isRecord(toolUse)) {
    throw new Error("Anthropic response did not include a tool call.");
  }

  return {
    reply: "I updated your game.",
    editPayload: toolUse.input as ChattyEditPayload,
  };
};
