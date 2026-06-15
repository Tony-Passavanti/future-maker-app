import "server-only";

import type { ImagePreviewAssetKind } from "@/lib/chatty/imageAssetKinds";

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

function buildImagePrompt(prompt: string, assetKind: ImagePreviewAssetKind) {
  if (assetKind === "arcade-player-object") {
    return [
      "Create a bright, friendly, non-violent 2D cartoon player sprite for a children's overhead arcade game.",
      "Use a playful, age-appropriate style with clear silhouette and simple game-ready shapes.",
      "Center one player object on a fully transparent background with no scenery or backdrop.",
      "No weapons, gore, horror, real people, copyrighted characters, threatening imagery, or sexual content.",
      `Arcade player idea: ${prompt}`,
    ].join("\n");
  }

  if (assetKind === "collectible") {
    return [
      "Create a bright, friendly 2D cartoon collectible pickup for a children's overhead arcade game.",
      "Use a clear silhouette, simple shape, and cheerful colors that read at small game size.",
      "Center one collectible on a fully transparent background with no scenery or text.",
      "No weapons, gore, horror, real people, copyrighted characters, threatening imagery, or sexual content.",
      `Collectible idea: ${prompt}`,
    ].join("\n");
  }

  if (assetKind === "hazard") {
    return [
      "Create a bright, friendly 2D cartoon obstacle or hazard for a children's overhead arcade game.",
      "Make it readable as something to avoid without injury, fear, weapons, or punishment.",
      "Center one obstacle on a fully transparent background with no scenery or text.",
      "No weapons, gore, horror, real people, copyrighted characters, threatening imagery, or sexual content.",
      `Arcade hazard idea: ${prompt}`,
    ].join("\n");
  }

  if (assetKind === "projectile") {
    return [
      "Create a harmless 2D cartoon arcade projectile such as a bubble, star, paint drop, or sparkle.",
      "Use a playful, age-appropriate style with a clear silhouette at small game size.",
      "Center one harmless projectile on a fully transparent background with no scenery or text.",
      "No weapons, bullets, missiles, gore, horror, real people, copyrighted characters, threatening imagery, or sexual content.",
      `Harmless projectile idea: ${prompt}`,
    ].join("\n");
  }

  if (assetKind === "effect") {
    return [
      "Create a friendly 2D cartoon arcade effect burst such as sparkles, bubbles, confetti, or stars.",
      "Use a playful, age-appropriate style that reads clearly at small game size.",
      "Center one effect on a fully transparent background with no scenery or text.",
      "No weapons, gore, horror, real people, copyrighted characters, threatening imagery, or sexual content.",
      `Arcade effect idea: ${prompt}`,
    ].join("\n");
  }

  if (assetKind === "background") {
    return [
      "Create a bright, friendly 2D cartoon overhead arcade game background.",
      "Use simple readable shapes, low visual clutter, and a child-safe original scene.",
      "Make a full rectangular background with no text, logos, copyrighted characters, or UI.",
      "No weapons, gore, horror, real people, threatening imagery, or sexual content.",
      `Arcade background idea: ${prompt}`,
    ].join("\n");
  }

  const sharedInstructions = [
    "Create a bright, friendly, non-violent 2D cartoon character sprite for a children's platform game.",
    "Use a playful, age-appropriate style with clear silhouette and simple game-ready shapes.",
    "Centered character on a fully transparent background — no scenery, ground, sky, or backdrop.",
    "No weapons, gore, horror, real people, copyrighted characters, threatening imagery, or sexual content.",
  ];

  if (assetKind === "pixi-prop") {
    return [
      "Create a bright, friendly, non-violent 2D cartoon prop or decoration asset for a children's top-down adventure game.",
      "Use a playful, age-appropriate style with clear silhouette and simple game-ready shapes.",
      "Center one prop on a fully transparent background — no character, scenery, ground, sky, or backdrop.",
      "No weapons, gore, horror, real people, copyrighted characters, threatening imagery, or sexual content.",
      `Prop idea: ${prompt}`,
    ].join("\n");
  }

  return [...sharedInstructions, `Character idea: ${prompt}`].join("\n");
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

function fakePreview(
  prompt: string,
  assetKind: ImagePreviewAssetKind,
): GeneratedImagePreview {
  const label = prompt.toLowerCase().includes("dragon") ? "DRAGON" : "SPRITE";
  const padding = "A".repeat(1_250_000);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">`,
    `<metadata>FMS_FAKE_${label}_${padding}</metadata>`,
    `<rect width="128" height="128" rx="24" fill="#8B6AD9"/>`,
    `<circle cx="64" cy="54" r="26" fill="#F7C948"/>`,
    `<rect x="42" y="82" width="44" height="26" rx="12" fill="#4A8FD9"/>`,
    `</svg>`,
  ].join("");
  const bytes = Buffer.from(svg, "utf8");

  return {
    imageDataUrl: `data:image/svg+xml;base64,${bytes.toString("base64")}`,
    revisedPrompt: revisedFakePrompt(prompt, assetKind),
  };
}

function revisedFakePrompt(prompt: string, assetKind: ImagePreviewAssetKind) {
  if (assetKind === "pixi-prop") {
    return `Kid-safe Pixi prop preview: ${prompt}`;
  }
  if (assetKind === "character") {
    return `Kid-safe platformer character preview: ${prompt}`;
  }
  return `Kid-safe arcade ${assetKind} preview: ${prompt}`;
}

export async function generateImagePreview(
  prompt: string,
  options: { assetKind?: ImagePreviewAssetKind } = {},
): Promise<GeneratedImagePreview> {
  const assetKind = options.assetKind ?? "character";
  if (process.env.FMS_FAKE_IMAGE_GENERATION === "1") {
    return fakePreview(prompt, assetKind);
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
      prompt: buildImagePrompt(prompt, assetKind),
      size: "1024x1024",
      quality: "low",
      background: assetKind === "background" ? "opaque" : "transparent",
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
