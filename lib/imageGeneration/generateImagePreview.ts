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

function fakePreview(prompt: string): GeneratedImagePreview {
  const label = prompt.toLowerCase().includes("dragon") ? "DRAGON" : "SPRITE";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="48" fill="#dff7ff"/><circle cx="256" cy="220" r="110" fill="#22c55e"/><path d="M160 210 92 152l22 86zM352 210l68-58-22 86z" fill="#7c3aed"/><circle cx="214" cy="206" r="14" fill="#0f172a"/><circle cx="298" cy="206" r="14" fill="#0f172a"/><path d="M214 278c28 22 56 22 84 0" fill="none" stroke="#0f172a" stroke-width="18" stroke-linecap="round"/><text x="256" y="430" text-anchor="middle" font-family="Arial, sans-serif" font-size="52" font-weight="700" fill="#0f172a">${label}</text></svg>`;

  return {
    imageDataUrl: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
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
      prompt: `Create a kid-friendly 2D platformer character sprite preview. ${prompt}`,
      size: "1024x1024",
      quality: "low",
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI image request failed: ${response.status}`);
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
