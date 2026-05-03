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
});
