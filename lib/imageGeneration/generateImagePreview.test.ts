import { afterEach, describe, expect, test, vi } from "vitest";

import { generateImagePreview } from "./generateImagePreview";

describe("generateImagePreview", () => {
  const originalOpenAiKey = process.env.OPENAI_API_KEY;
  const originalFakeImageGeneration = process.env.FMS_FAKE_IMAGE_GENERATION;

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalFakeImageGeneration === undefined) {
      delete process.env.FMS_FAKE_IMAGE_GENERATION;
    } else {
      process.env.FMS_FAKE_IMAGE_GENERATION = originalFakeImageGeneration;
    }
    if (originalOpenAiKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = originalOpenAiKey;
    }
  });

  test("includes OpenAI response details when image generation fails", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            error: {
              message: "Invalid value for model.",
              type: "invalid_request_error",
              param: "model",
              code: "invalid_value",
            },
          }),
          {
            status: 400,
            headers: {
              "content-type": "application/json",
              "x-request-id": "req_debug_123",
            },
          },
        );
      }),
    );

    await expect(generateImagePreview("draw a dragon")).rejects.toThrow(
      /req_debug_123[\s\S]*Invalid value for model/,
    );
  });

  test("sends child-safe image instructions to OpenAI", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const fetchMock = vi.fn(async (...args: [string, RequestInit?]) => {
      void args;
      return new Response(
        JSON.stringify({
          data: [{ b64_json: Buffer.from("png").toString("base64") }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await generateImagePreview("draw a dragon sprite");

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init?.body as string) as {
      prompt: string;
    };
    expect(body.prompt).toContain("bright, friendly, non-violent");
    expect(body.prompt).toContain("No weapons, gore, horror");
    expect(body.prompt).toContain("Character idea: draw a dragon sprite");
  });

  test("uses prop instructions for Pixi prop asset previews", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const fetchMock = vi.fn(async (...args: [string, RequestInit?]) => {
      void args;
      return new Response(
        JSON.stringify({
          data: [{ b64_json: Buffer.from("png").toString("base64") }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await generateImagePreview("draw a glowing mushroom prop", {
      assetKind: "pixi-prop",
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init?.body as string) as {
      prompt: string;
    };
    expect(body.prompt).toContain("prop or decoration asset");
    expect(body.prompt).toContain("no character");
    expect(body.prompt).toContain("Prop idea: draw a glowing mushroom prop");
    expect(body.prompt).not.toContain("Character idea:");
  });

  test("requests a transparent background so the sprite drops cleanly into the canvas", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const fetchMock = vi.fn(async (...args: [string, RequestInit?]) => {
      void args;
      return new Response(
        JSON.stringify({
          data: [{ b64_json: Buffer.from("png").toString("base64") }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await generateImagePreview("draw a dragon sprite");

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init?.body as string) as {
      prompt: string;
      background?: string;
      output_format?: string;
    };
    expect(body.background).toBe("transparent");
    expect(body.output_format).toBe("png");
    expect(body.prompt).toContain("transparent background");
  });

  test("requests an opaque background for full-scene background previews", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const fetchMock = vi.fn(async (...args: [string, RequestInit?]) => {
      void args;
      return new Response(
        JSON.stringify({
          data: [{ b64_json: Buffer.from("png").toString("base64") }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await generateImagePreview("add a sky background", {
      assetKind: "background",
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init?.body as string) as {
      prompt: string;
      background?: string;
      output_format?: string;
    };
    expect(body.background).toBe("opaque");
    expect(body.output_format).toBe("png");
    expect(body.prompt).toContain("full rectangular background");
  });

  test("marks OpenAI moderation blocks with a friendly message", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            error: {
              message: "Your request was rejected by the safety system.",
              type: "image_generation_user_error",
              code: "moderation_blocked",
            },
          }),
          {
            status: 400,
            headers: {
              "content-type": "application/json",
              "x-request-id": "req_blocked_123",
            },
          },
        );
      }),
    );

    try {
      await generateImagePreview("draw a scary monster");
      expect.fail("Expected image generation to reject.");
    } catch (error) {
      expect((error as { userMessage?: string }).userMessage).toBe(
        "That image idea was blocked by the image safety system. Try a friendly character with no weapons or scary details.",
      );
    }
  });

  test("fake image generation uses a production-sized payload", async () => {
    process.env.FMS_FAKE_IMAGE_GENERATION = "1";

    const preview = await generateImagePreview("draw a dragon sprite");
    const base64 = preview.imageDataUrl.split(",")[1];
    const bytes = Buffer.from(base64, "base64");

    expect(preview.imageDataUrl).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(bytes.byteLength).toBeGreaterThan(1_000_000);
  });
});
