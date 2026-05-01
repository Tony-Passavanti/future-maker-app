import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { promoteGeneratedImagePreview } from "./storeGeneratedImage";

type StorageStub = {
  download: ReturnType<typeof vi.fn>;
  upload: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  getPublicUrl: ReturnType<typeof vi.fn>;
  createSignedUrl: ReturnType<typeof vi.fn>;
};

function buildAdmin(stub: StorageStub): SupabaseClient {
  return {
    storage: { from: () => stub },
  } as unknown as SupabaseClient;
}

describe("promoteGeneratedImagePreview", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("logs when staging cleanup fails but still returns ok", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const stub: StorageStub = {
      download: vi.fn(async () => ({
        data: new Blob([new Uint8Array([1, 2, 3])]),
        error: null,
      })),
      upload: vi.fn(async () => ({ error: null })),
      remove: vi.fn(async () => ({
        data: null,
        error: { message: "permission denied" },
      })),
      getPublicUrl: vi.fn(() => ({
        data: {
          publicUrl:
            "http://127.0.0.1:54321/storage/v1/object/public/game-assets/projects/p/x.png",
        },
      })),
      createSignedUrl: vi.fn(),
    };

    const result = await promoteGeneratedImagePreview({
      admin: buildAdmin(stub),
      projectId: "project-1",
      storagePath: "previews/project-1/abc.png",
      contentType: "image/png",
    });

    expect(result.ok).toBe(true);
    expect(stub.remove).toHaveBeenCalledWith(["previews/project-1/abc.png"]);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy.mock.calls[0][0]).toMatch(
      /preview cleanup failed.*permission denied/i,
    );
  });
});
