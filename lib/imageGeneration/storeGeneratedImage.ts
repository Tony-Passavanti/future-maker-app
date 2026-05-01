import "server-only";

import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

const ASSET_BUCKET = "game-assets";

const MIME_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

type ParsedDataUrl = {
  contentType: keyof typeof MIME_EXTENSIONS;
  bytes: Buffer;
};

function parseImageDataUrl(dataUrl: string): ParsedDataUrl | null {
  const match = /^data:([^;,]+);base64,([a-zA-Z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return null;
  }

  const contentType = match[1];
  if (!(contentType in MIME_EXTENSIONS)) {
    return null;
  }

  return {
    contentType,
    bytes: Buffer.from(match[2], "base64"),
  };
}

export async function storeGeneratedImage({
  admin,
  projectId,
  imageDataUrl,
}: {
  admin: SupabaseClient;
  projectId: string;
  imageDataUrl: string;
}): Promise<{ ok: true; publicUrl: string } | { ok: false; error: string }> {
  const parsed = parseImageDataUrl(imageDataUrl);
  if (!parsed) {
    return { ok: false, error: "Generated image data is not supported." };
  }

  const extension = MIME_EXTENSIONS[parsed.contentType];
  const path = `projects/${projectId}/${randomUUID()}.${extension}`;
  const { error } = await admin.storage
    .from(ASSET_BUCKET)
    .upload(path, parsed.bytes, {
      contentType: parsed.contentType,
      upsert: false,
    });
  if (error) {
    return { ok: false, error: `Failed to store image: ${error.message}` };
  }

  const { data } = admin.storage.from(ASSET_BUCKET).getPublicUrl(path);
  return { ok: true, publicUrl: data.publicUrl };
}
