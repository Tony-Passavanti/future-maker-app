import "server-only";

export type GeneratedImagePreview = {
  imageDataUrl: string;
  revisedPrompt?: string;
};

type OpenAiImageResponse = {
  data?: Array<{
    b64_json?: string;
    revised_prompt?: string;
  }>;
};

type OpenAiErrorResponse = {
  error?: {
    message?: string;
    type?: string;
    param?: string | null;
    code?: string | null;
  };
};

export class OpenAiImageGenerationError extends Error {
  constructor(
    message: string,
    readonly userMessage?: string,
    readonly safetyBlocked = false,
  ) {
    super(message);
    this.name = "OpenAiImageGenerationError";
  }
}

function buildImagePrompt(prompt: string) {
  return [
    "Create a bright, friendly, non-violent 2D cartoon character sprite for a children's platform game.",
    "Use a playful, age-appropriate style with clear silhouette and simple game-ready shapes.",
    "Centered character on a fully transparent background — no scenery, ground, sky, or backdrop.",
    "No weapons, gore, horror, real people, copyrighted characters, threatening imagery, or sexual content.",
    `Character idea: ${prompt}`,
  ].join("\n");
}

async function openAiError(response: Response) {
  const requestId = response.headers.get("x-request-id");
  const contentType = response.headers.get("content-type") ?? "";
  const bodyText = await response.text();
  let body = bodyText;
  let parsedBody: OpenAiErrorResponse | null = null;

  if (contentType.includes("application/json")) {
    try {
      parsedBody = JSON.parse(bodyText) as OpenAiErrorResponse;
      body = JSON.stringify(parsedBody, null, 2);
    } catch {
      body = bodyText;
    }
  }

  const message = [
    `OpenAI image request failed: ${response.status}`,
    requestId ? `request_id: ${requestId}` : null,
    body ? `response_body: ${body}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const userMessage =
    parsedBody?.error?.code === "moderation_blocked"
      ? "That image idea was blocked by the image safety system. Try a friendly character with no weapons or scary details."
      : undefined;

  return new OpenAiImageGenerationError(message, userMessage, !!userMessage);
}

function fakePreview(prompt: string): GeneratedImagePreview {
  const label = prompt.toLowerCase().includes("dragon") ? "DRAGON" : "SPRITE";
  const tinyPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
    "base64",
  );
  const padding = Buffer.alloc(1_250_000 - tinyPng.byteLength);
  Buffer.from(`FMS_FAKE_${label}`).copy(padding, 0);
  const bytes = Buffer.concat([tinyPng, padding]);

  return {
    imageDataUrl: `data:image/png;base64,${bytes.toString("base64")}`,
    revisedPrompt: `Kid-safe platformer character preview: ${prompt}`,
  };
}

export async function generateImagePreview(
  prompt: string,
): Promise<GeneratedImagePreview> {
  if (process.env.FMS_FAKE_IMAGE_GENERATION === "1") {
    return fakePreview(prompt);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-image-1",
      prompt: buildImagePrompt(prompt),
      size: "1024x1024",
      quality: "low",
      background: "transparent",
      output_format: "png",
    }),
  });

  if (!response.ok) {
    throw await openAiError(response);
  }

  const body = (await response.json()) as OpenAiImageResponse;
  const firstImage = body.data?.[0];
  if (!firstImage?.b64_json) {
    throw new Error("OpenAI image response did not include image data.");
  }

  return {
    imageDataUrl: `data:image/png;base64,${firstImage.b64_json}`,
    revisedPrompt: firstImage.revised_prompt,
  };
}
