import "server-only";

import type { EmbeddingClient } from "./types";

type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

const OPENAI_EMBEDDING_RESPONSE_LIMIT = 16_000_000;

export const createOpenAiEmbeddingClient = ({
  apiKey,
  model,
  dimensions,
  fetchImpl = fetch,
  responseByteLimit = OPENAI_EMBEDDING_RESPONSE_LIMIT,
}: {
  apiKey: string;
  model: string;
  dimensions: number;
  fetchImpl?: FetchLike;
  responseByteLimit?: number;
}): EmbeddingClient => {
  if (!apiKey.trim()) {
    throw new Error(
      "OPENAI_API_KEY is required for semantic asset embeddings.",
    );
  }
  assertEmbeddingMetadata({ model, dimensions });
  if (
    !Number.isSafeInteger(responseByteLimit) ||
    responseByteLimit <= 0 ||
    responseByteLimit > OPENAI_EMBEDDING_RESPONSE_LIMIT
  ) {
    throw new Error("OpenAI semantic embedding response limit is invalid.");
  }

  return {
    model,
    dimensions,
    async embed(input) {
      assertEmbeddingInput(input);
      return (
        await requestOpenAiEmbeddings({
          input,
          expectedCount: 1,
          apiKey,
          model,
          dimensions,
          fetchImpl,
          responseByteLimit,
        })
      )[0]!;
    },
    async embedMany(inputs) {
      assertEmbeddingInputs(inputs);
      return requestOpenAiEmbeddings({
        input: [...inputs],
        expectedCount: inputs.length,
        apiKey,
        model,
        dimensions,
        fetchImpl,
        responseByteLimit,
      });
    },
  };
};

const requestOpenAiEmbeddings = async ({
  input,
  expectedCount,
  apiKey,
  model,
  dimensions,
  fetchImpl,
  responseByteLimit,
}: {
  input: string | string[];
  expectedCount: number;
  apiKey: string;
  model: string;
  dimensions: number;
  fetchImpl: FetchLike;
  responseByteLimit: number;
}): Promise<number[][]> => {
  const response = await fetchImpl("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input,
      model,
      dimensions,
      encoding_format: "float",
    }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("OpenAI semantic embedding request failed.");
  }
  const responseText = await readBoundedResponseText(
    response,
    responseByteLimit,
  );

  let payload: unknown;
  try {
    payload = JSON.parse(responseText);
  } catch {
    throw new Error("OpenAI semantic embedding response is invalid.");
  }
  return readOpenAiEmbeddingVectors(payload, model, dimensions, expectedCount);
};

const readBoundedResponseText = async (
  response: Response,
  byteLimit: number,
): Promise<string> => {
  const contentLength = response.headers.get("content-length");
  if (
    contentLength !== null &&
    /^\d+$/.test(contentLength) &&
    Number(contentLength) > byteLimit
  ) {
    await response.body?.cancel();
    throw new Error("OpenAI semantic embedding response is invalid.");
  }
  if (!response.body) {
    return "";
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) {
        break;
      }
      totalBytes += result.value.byteLength;
      if (totalBytes > byteLimit) {
        await reader.cancel();
        throw new Error("OpenAI semantic embedding response is invalid.");
      }
      chunks.push(result.value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
};

const readOpenAiEmbeddingVectors = (
  value: unknown,
  model: string,
  dimensions: number,
  expectedCount: number,
): number[][] => {
  if (
    !isRecord(value) ||
    value.model !== model ||
    !Array.isArray(value.data) ||
    value.data.length !== expectedCount
  ) {
    throw new Error("OpenAI semantic embedding response is invalid.");
  }

  const vectors: Array<number[] | undefined> = Array(expectedCount);
  for (const item of value.data) {
    if (
      !isRecord(item) ||
      !Number.isSafeInteger(item.index) ||
      (item.index as number) < 0 ||
      (item.index as number) >= expectedCount ||
      vectors[item.index as number] !== undefined ||
      !isEmbeddingVector(item.embedding, dimensions)
    ) {
      throw new Error("OpenAI semantic embedding response is invalid.");
    }
    vectors[item.index as number] = [...item.embedding];
  }
  if (vectors.some((vector) => vector === undefined)) {
    throw new Error("OpenAI semantic embedding response is invalid.");
  }
  return vectors as number[][];
};

const isEmbeddingVector = (
  value: unknown,
  dimensions: number,
): value is number[] =>
  Array.isArray(value) &&
  value.length === dimensions &&
  value.every(
    (component) => typeof component === "number" && Number.isFinite(component),
  );

const assertEmbeddingMetadata = (metadata: {
  model: string;
  dimensions: number;
}): void => {
  if (
    !metadata.model.trim() ||
    !Number.isSafeInteger(metadata.dimensions) ||
    metadata.dimensions <= 0
  ) {
    throw new Error("Semantic embedding metadata is invalid.");
  }
};

const assertEmbeddingInput = (input: string): void => {
  if (!input.trim() || input.length > 2_000) {
    throw new Error("Semantic embedding input is invalid.");
  }
};

const assertEmbeddingInputs = (inputs: readonly string[]): void => {
  if (inputs.length === 0 || inputs.length > 2048) {
    throw new Error("Semantic embedding input batch is invalid.");
  }
  inputs.forEach(assertEmbeddingInput);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
