import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  createDeterministicEmbeddingClient,
  embedSemanticSlotDescription,
  loadSemanticAssetIndex,
} from "./embeddings";
import { createOpenAiEmbeddingClient } from "./embeddings.server";

describe("loadSemanticAssetIndex", () => {
  it("rejects an index generated from a different catalog fingerprint", () => {
    expect(() =>
      loadSemanticAssetIndex(
        {
          schemaVersion: 1,
          model: "text-embedding-3-small",
          dimensions: 3,
          catalogFingerprint: "stale-catalog-fingerprint",
          entries: [],
        },
        {
          model: "text-embedding-3-small",
          dimensions: 3,
          catalogFingerprint: "current-catalog-fingerprint",
        },
      ),
    ).toThrowError("Semantic asset index catalog fingerprint mismatch.");
  });

  it.each([
    {
      label: "model",
      index: { model: "other-model", dimensions: 3 },
      message: "Semantic asset index model mismatch.",
    },
    {
      label: "dimensions",
      index: { model: "text-embedding-3-small", dimensions: 4 },
      message: "Semantic asset index dimensions mismatch.",
    },
  ])(
    "rejects an index with mismatched $label metadata",
    ({ index, message }) => {
      expect(() =>
        loadSemanticAssetIndex(
          {
            schemaVersion: 1,
            catalogFingerprint: "catalog-fingerprint",
            entries: [],
            ...index,
          },
          {
            model: "text-embedding-3-small",
            dimensions: 3,
            catalogFingerprint: "catalog-fingerprint",
          },
        ),
      ).toThrowError(message);
    },
  );

  it("rejects malformed vectors before exposing the index", () => {
    expect(() =>
      loadSemanticAssetIndex(
        {
          schemaVersion: 1,
          model: "text-embedding-3-small",
          dimensions: 3,
          catalogFingerprint: "catalog-fingerprint",
          entries: [
            {
              catalogEntryId: "snow-hazard",
              sourceTextHash: "source-hash",
              vector: [1, Number.NaN, 3],
            },
          ],
        },
        {
          model: "text-embedding-3-small",
          dimensions: 3,
          catalogFingerprint: "catalog-fingerprint",
        },
      ),
    ).toThrowError("Semantic asset index is invalid.");
  });
});

describe("embedding clients", () => {
  it("produces stable bounded vectors with the deterministic fake", async () => {
    const client = createDeterministicEmbeddingClient({
      model: "fake-embedding-model",
      dimensions: 4,
    });

    const first = await client.embed("snowy mountain courier");
    const repeated = await client.embed("snowy mountain courier");
    const different = await client.embed("coral submarine");

    expect(first).toEqual(repeated);
    expect(first).toHaveLength(4);
    expect(first).not.toEqual(different);
    expect(first.every((value) => Number.isFinite(value))).toBe(true);
  });

  it("sends one bounded text input to the OpenAI embeddings endpoint", async () => {
    const fetchImpl = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        void input;
        void init;
        return new Response(
          JSON.stringify({
            object: "list",
            model: "text-embedding-3-small",
            data: [
              { object: "embedding", index: 0, embedding: [0.1, 0.2, 0.3] },
            ],
          }),
          { status: 200 },
        );
      },
    );
    const client = createOpenAiEmbeddingClient({
      apiKey: "test-key",
      model: "text-embedding-3-small",
      dimensions: 3,
      fetchImpl,
    });

    await expect(client.embed("winter lantern")).resolves.toEqual([
      0.1, 0.2, 0.3,
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe("https://api.openai.com/v1/embeddings");
    expect(init).toEqual(
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer test-key",
          "Content-Type": "application/json",
        },
      }),
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      input: "winter lantern",
      model: "text-embedding-3-small",
      dimensions: 3,
      encoding_format: "float",
    });
  });

  it("batches catalog source text in one ordered OpenAI request", async () => {
    const fetchImpl = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        void input;
        void init;
        return new Response(
          JSON.stringify({
            object: "list",
            model: "text-embedding-3-small",
            data: [
              { object: "embedding", index: 0, embedding: [0.1, 0.2] },
              { object: "embedding", index: 1, embedding: [0.3, 0.4] },
            ],
          }),
          { status: 200 },
        );
      },
    );
    const client = createOpenAiEmbeddingClient({
      apiKey: "test-key",
      model: "text-embedding-3-small",
      dimensions: 2,
      fetchImpl,
    });

    await expect(client.embedMany(["snow", "lantern"])).resolves.toEqual([
      [0.1, 0.2],
      [0.3, 0.4],
    ]);
    const [, init] = fetchImpl.mock.calls[0] ?? [];
    expect(JSON.parse(String(init?.body)).input).toEqual(["snow", "lantern"]);
  });

  it("accepts a bounded full-catalog float response", async () => {
    const inputCount = 256;
    const dimensions = 1024;
    const fetchImpl = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        void input;
        void init;
        return new Response(
          JSON.stringify({
            object: "list",
            model: "text-embedding-3-small",
            data: Array.from({ length: inputCount }, (_, index) => ({
              object: "embedding",
              index,
              embedding: Array(dimensions).fill(0.123456),
            })),
          }),
          { status: 200 },
        );
      },
    );
    const client = createOpenAiEmbeddingClient({
      apiKey: "test-key",
      model: "text-embedding-3-small",
      dimensions,
      fetchImpl,
    });

    const vectors = await client.embedMany(
      Array.from(
        { length: inputCount },
        (_, index) => `catalog entry ${index}`,
      ),
    );

    expect(vectors).toHaveLength(inputCount);
    expect(vectors[0]).toHaveLength(dimensions);
  });

  it("stops reading a chunked provider response at the byte limit", async () => {
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("1234567890"));
        controller.enqueue(new TextEncoder().encode("abcdefghij"));
      },
      cancel,
    });
    const client = createOpenAiEmbeddingClient({
      apiKey: "test-key",
      model: "text-embedding-3-small",
      dimensions: 2,
      responseByteLimit: 16,
      fetchImpl: vi.fn(
        async (input: string | URL | Request, init?: RequestInit) => {
          void input;
          void init;
          return new Response(body, { status: 200 });
        },
      ),
    });

    await expect(client.embed("snow")).rejects.toThrowError(
      "OpenAI semantic embedding response is invalid.",
    );
    expect(cancel).toHaveBeenCalled();
  });

  it("rejects oversized slot descriptions before calling the provider", async () => {
    const embed = vi.fn(async () => [0.1, 0.2, 0.3]);

    await expect(
      embedSemanticSlotDescription(
        {
          description: "x".repeat(161),
          synonyms: [],
          visualQualifiers: [],
        },
        {
          model: "fake",
          dimensions: 3,
          embed,
          embedMany: vi.fn(async () => [[0.1, 0.2, 0.3]]),
        },
      ),
    ).rejects.toThrowError("Semantic slot description is invalid.");
    expect(embed).not.toHaveBeenCalled();
  });

  it("accepts a slot description at the validated 160-character boundary", async () => {
    const embed = vi.fn(async () => [0.1, 0.2, 0.3]);

    await expect(
      embedSemanticSlotDescription(
        {
          description: "x".repeat(160),
          synonyms: [],
          visualQualifiers: [],
        },
        {
          model: "fake",
          dimensions: 3,
          embed,
          embedMany: vi.fn(async () => [[0.1, 0.2, 0.3]]),
        },
      ),
    ).resolves.toEqual([0.1, 0.2, 0.3]);
    expect(embed).toHaveBeenCalledTimes(1);
  });
});
