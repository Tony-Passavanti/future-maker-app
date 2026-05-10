import "server-only";

import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

const ASSET_BUCKET = "game-assets";
const PREVIEW_BUCKET = "image-previews";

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

export async function storeGeneratedImagePreview({
  admin,
  projectId,
  imageDataUrl,
}: {
  admin: SupabaseClient;
  projectId: string;
  imageDataUrl: string;
}): Promise<
  | {
      ok: true;
      previewUrl: string;
      storagePath: string;
      contentType: keyof typeof MIME_EXTENSIONS;
    }
  | { ok: false; error: string }
> {
  const parsed = parseImageDataUrl(imageDataUrl);
  if (!parsed) {
    return { ok: false, error: "Generated image data is not supported." };
  }

  const extension = MIME_EXTENSIONS[parsed.contentType];
  const path = `previews/${projectId}/${randomUUID()}.${extension}`;
  const { error } = await admin.storage
    .from(PREVIEW_BUCKET)
    .upload(path, parsed.bytes, {
      contentType: parsed.contentType,
      upsert: false,
    });
  if (error) {
    return {
      ok: false,
      error: `Failed to store image preview: ${error.message}`,
    };
  }

  const { data, error: signedUrlError } = await admin.storage
    .from(PREVIEW_BUCKET)
    .createSignedUrl(path, 600);
  if (signedUrlError) {
    return {
      ok: false,
      error: `Failed to create image preview URL: ${signedUrlError.message}`,
    };
  }

  return {
    ok: true,
    previewUrl: data.signedUrl,
    storagePath: path,
    contentType: parsed.contentType,
  };
}

export async function promoteGeneratedImagePreview({
  admin,
  projectId,
  storagePath,
  contentType,
}: {
  admin: SupabaseClient;
  projectId: string;
  storagePath: string;
  contentType: keyof typeof MIME_EXTENSIONS;
}): Promise<
  | { ok: true; publicUrl: string; storagePath: string }
  | { ok: false; error: string }
> {
  const { data, error: downloadError } = await admin.storage
    .from(PREVIEW_BUCKET)
    .download(storagePath);
  if (downloadError) {
    return {
      ok: false,
      error: `Failed to load image preview: ${downloadError.message}`,
    };
  }

  const extension = MIME_EXTENSIONS[contentType];
  const publicPath = `projects/${projectId}/${randomUUID()}.${extension}`;
  const { error: uploadError } = await admin.storage
    .from(ASSET_BUCKET)
    .upload(publicPath, Buffer.from(await data.arrayBuffer()), {
      contentType,
      upsert: false,
    });
  if (uploadError) {
    return {
      ok: false,
      error: `Failed to store image: ${uploadError.message}`,
    };
  }

  const { error: removeError } = await admin.storage
    .from(PREVIEW_BUCKET)
    .remove([storagePath]);
  if (removeError) {
    // Why: promotion already succeeded; surface the leak in logs without failing the user-facing accept.
    console.error(
      `Preview cleanup failed for ${storagePath}: ${removeError.message}`,
    );
  }

  const { data: publicData } = admin.storage
    .from(ASSET_BUCKET)
    .getPublicUrl(publicPath);
  return { ok: true, publicUrl: publicData.publicUrl, storagePath: publicPath };
}

export async function removeGeneratedImagePreview({
  admin,
  storagePath,
}: {
  admin: SupabaseClient;
  storagePath: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await admin.storage
    .from(PREVIEW_BUCKET)
    .remove([storagePath]);
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function removeGeneratedGameAsset({
  admin,
  storagePath,
}: {
  admin: SupabaseClient;
  storagePath: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await admin.storage
    .from(ASSET_BUCKET)
    .remove([storagePath]);
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
