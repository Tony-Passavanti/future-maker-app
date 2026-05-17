import { afterEach, describe, expect, test, vi } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";

import { anthropicChattyModelClient } from "./anthropic";

function anthropicResponse(content: unknown[]) {
  return new Response(JSON.stringify({ content }), { status: 200 });
}

describe("anthropicChattyModelClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test("returns a decline when Anthropic responds without a tool call", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_FAKE_CHATTY", "0");
    const fetchMock = vi.fn(async () =>
      anthropicResponse([
        {
          type: "text",
          text: "Sorry, I can't do that quite yet!",
        },
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await anthropicChattyModelClient({
      prompt: "add enemies",
      config: DEFAULT_PLATFORMER_CONFIG,
    });

    expect(result).toEqual({
      kind: "decline",
      reply: "Sorry, I can't do that quite yet!",
    });
    const fetchCalls = fetchMock.mock.calls as unknown as [
      Parameters<typeof fetch>[0],
      RequestInit,
    ][];
    expect(JSON.parse(String(fetchCalls[0]?.[1]?.body))).toMatchObject({
      tool_choice: { type: "auto" },
    });
  });

  test("returns an edit with model reply text when Anthropic uses the edit tool", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_FAKE_CHATTY", "0");
    const editPayload = {
      schema_version: 1,
      edits: [{ type: "set_world_background_color", color: "#f9a8d4" }],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        anthropicResponse([
          { type: "text", text: "I made the background pink." },
          {
            type: "tool_use",
            name: "apply_platformer_edits",
            input: editPayload,
          },
        ]),
      ),
    );

    await expect(
      anthropicChattyModelClient({
        prompt: "change the background color to pink",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made the background pink.",
      editPayload,
    });
  });

  test("allows Anthropic to return bounded layout edit commands", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_FAKE_CHATTY", "0");
    const editPayload = {
      schema_version: 1,
      edits: [
        { type: "set_coin_count", level_id: "level-1", count: 4 },
        { type: "set_platform_count", level_id: "level-1", count: 5 },
        { type: "move_goal", level_id: "level-1", placement: "high" },
        { type: "add_level" },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        anthropicResponse([
          { type: "text", text: "I made the level feel bigger." },
          {
            type: "tool_use",
            name: "apply_platformer_edits",
            input: editPayload,
          },
        ]),
      ),
    );

    await expect(
      anthropicChattyModelClient({
        prompt: "add coins, platforms, a level, and move the door higher",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made the level feel bigger.",
      editPayload,
    });
  });

  test("advertises layout edit support in the Anthropic request", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_FAKE_CHATTY", "0");
    const fetchMock = vi.fn(async () =>
      anthropicResponse([
        {
          type: "text",
          text: "Sorry, I can't do that quite yet!",
        },
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);

    await anthropicChattyModelClient({
      prompt: "add more coins",
      config: DEFAULT_PLATFORMER_CONFIG,
    });

    const fetchCalls = fetchMock.mock.calls as unknown as [
      Parameters<typeof fetch>[0],
      RequestInit,
    ][];
    const requestBody = JSON.parse(String(fetchCalls[0]?.[1]?.body));

    expect(requestBody.system).toContain("Coin count");
    expect(requestBody.system).toContain("Platform count");
    expect(requestBody.system).toContain("Door position");
    expect(requestBody.system).toContain("Starting lives");
    expect(JSON.stringify(requestBody.tools[0].input_schema)).toContain(
      "set_coin_count",
    );
    expect(JSON.stringify(requestBody.tools[0].input_schema)).toContain(
      "add_level",
    );
    expect(JSON.stringify(requestBody.tools[0].input_schema)).toContain(
      "set_starting_lives",
    );
  });

  test("does not add a level for level-name prompts in fake mode", async () => {
    vi.stubEnv("FMS_FAKE_CHATTY", "1");

    await expect(
      anthropicChattyModelClient({
        prompt: "rename level 1 to Moon Base",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I renamed Level 1.",
      editPayload: {
        schema_version: 1,
        edits: [
          { type: "set_level_name", level_id: "level-1", name: "Moon Base" },
        ],
      },
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "what are the level names?",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Ask me to rename a specific level and tell me the new name.",
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "change level 1 harder",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made a small jump-height tweak.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "set_character_jump_velocity", jump_velocity: 760 }],
      },
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "rename level 1 to Moon Base and add more levels",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made the level feel bigger.",
      editPayload: {
        schema_version: 1,
        edits: [
          { type: "set_level_name", level_id: "level-1", name: "Moon Base" },
          { type: "add_level" },
        ],
      },
    });
  });

  test("does not add a level for non-creation level prompts in fake mode", async () => {
    vi.stubEnv("FMS_FAKE_CHATTY", "1");

    await expect(
      anthropicChattyModelClient({
        prompt: "make level 1 harder",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made a small jump-height tweak.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "set_character_jump_velocity", jump_velocity: 760 }],
      },
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "make a level harder",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made a small jump-height tweak.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "set_character_jump_velocity", jump_velocity: 760 }],
      },
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "no more levels",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made a small jump-height tweak.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "set_character_jump_velocity", jump_velocity: 760 }],
      },
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "don't add more levels",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made a small jump-height tweak.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "set_character_jump_velocity", jump_velocity: 760 }],
      },
    });
  });

  test("adds a level for plural add-level prompts in fake mode", async () => {
    vi.stubEnv("FMS_FAKE_CHATTY", "1");

    await expect(
      anthropicChattyModelClient({
        prompt: "add more levels",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made the level feel bigger.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "add_level" }],
      },
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "add a new level",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made the level feel bigger.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "add_level" }],
      },
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "create a new level",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made the level feel bigger.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "add_level" }],
      },
    });
  });

  test("requires explicit starting-lives edit intent in fake mode", async () => {
    vi.stubEnv("FMS_FAKE_CHATTY", "1");

    await expect(
      anthropicChattyModelClient({
        prompt: "how many lives do I have?",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Ask me to change starting lives and tell me a number.",
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "do I have lives left?",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Ask me to change starting lives and tell me a number.",
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "give me five lives",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made the level feel bigger.",
      editPayload: {
        schema_version: 1,
        edits: [{ type: "set_starting_lives", count: 5 }],
      },
    });
  });

  test("uses requested level ids for fake mode layout edits", async () => {
    vi.stubEnv("FMS_FAKE_CHATTY", "1");

    await expect(
      anthropicChattyModelClient({
        prompt: "add coins, add platforms, and move the door on level 3",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I made the level feel bigger.",
      editPayload: {
        schema_version: 1,
        edits: [
          { type: "set_coin_count", level_id: "level-3", count: 4 },
          { type: "set_platform_count", level_id: "level-3", count: 5 },
          { type: "move_goal", level_id: "level-3", placement: "high" },
        ],
      },
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "rename level 2 to Moon Base",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I renamed Level 2.",
      editPayload: {
        schema_version: 1,
        edits: [
          { type: "set_level_name", level_id: "level-2", name: "Moon Base" },
        ],
      },
    });
  });

  test("requires explicit layout edit intent in fake mode", async () => {
    vi.stubEnv("FMS_FAKE_CHATTY", "1");

    await expect(
      anthropicChattyModelClient({
        prompt: "how many coins are in level 1?",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Ask me to change coins, platforms, or the door.",
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "show me the platforms on level 1",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Ask me to change coins, platforms, or the door.",
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "where is the door in level 1?",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Ask me to change coins, platforms, or the door.",
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "are there coins in level 1?",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Ask me to change coins, platforms, or the door.",
    });

    await expect(
      anthropicChattyModelClient({
        prompt: "does level 1 have platforms?",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "decline",
      reply: "Ask me to change coins, platforms, or the door.",
    });
  });

  test("merges edits from every returned Anthropic edit tool call", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_FAKE_CHATTY", "0");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        anthropicResponse([
          { type: "text", text: "I changed the speed and background." },
          {
            type: "tool_use",
            name: "apply_platformer_edits",
            input: {
              schema_version: 1,
              edits: [{ type: "set_character_speed", speed: 420 }],
            },
          },
          {
            type: "tool_use",
            name: "apply_platformer_edits",
            input: {
              schema_version: 1,
              edits: [{ type: "set_world_background_color", color: "#f9a8d4" }],
            },
          },
        ]),
      ),
    );

    await expect(
      anthropicChattyModelClient({
        prompt: "make the character faster and the background pink",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).resolves.toEqual({
      kind: "edit",
      reply: "I changed the speed and background.",
      editPayload: {
        schema_version: 1,
        edits: [
          { type: "set_character_speed", speed: 420 },
          { type: "set_world_background_color", color: "#f9a8d4" },
        ],
      },
    });
  });

  test("rejects merged Anthropic edit tool calls with more than six total edits", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_FAKE_CHATTY", "0");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        anthropicResponse([
          {
            type: "tool_use",
            name: "apply_platformer_edits",
            input: {
              schema_version: 1,
              edits: [
                { type: "set_character_speed", speed: 300 },
                { type: "set_character_speed", speed: 310 },
                { type: "set_character_speed", speed: 320 },
                { type: "set_character_speed", speed: 330 },
              ],
            },
          },
          {
            type: "tool_use",
            name: "apply_platformer_edits",
            input: {
              schema_version: 1,
              edits: [
                { type: "set_character_jump_velocity", jump_velocity: 700 },
                { type: "set_character_jump_velocity", jump_velocity: 710 },
                { type: "set_character_jump_velocity", jump_velocity: 720 },
              ],
            },
          },
        ]),
      ),
    );

    await expect(
      anthropicChattyModelClient({
        prompt: "change too many things",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).rejects.toThrow("Anthropic response included too many edits.");
  });

  test("rejects mixed valid and malformed Anthropic edit tool calls", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("FMS_FAKE_CHATTY", "0");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        anthropicResponse([
          {
            type: "tool_use",
            name: "apply_platformer_edits",
            input: {
              schema_version: 1,
              edits: [{ type: "set_character_speed", speed: 420 }],
            },
          },
          {
            type: "tool_use",
            name: "apply_platformer_edits",
            input: {
              schema_version: 2,
              edits: [{ type: "set_world_background_color", color: "#f9a8d4" }],
            },
          },
        ]),
      ),
    );

    await expect(
      anthropicChattyModelClient({
        prompt: "make the character faster and the background pink",
        config: DEFAULT_PLATFORMER_CONFIG,
      }),
    ).rejects.toThrow("Anthropic response included an invalid edit payload.");
  });
});
