import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveActivePseudonym: vi.fn(),
}));

vi.mock("./resolveActivePseudonym", () => ({
  ChildOwnershipError: class ChildOwnershipError extends Error {},
  resolveActivePseudonym: mocks.resolveActivePseudonym,
}));

import { deleteProjectForUser } from "./deleteProject";

describe("deleteProjectForUser storage cleanup sequencing", () => {
  beforeEach(() => {
    mocks.resolveActivePseudonym.mockResolvedValue("pseudonym-1");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  test("deletes the database row before best-effort storage cleanup", async () => {
    const calls: string[] = [];
    const admin = createSequencedAdmin(calls, {
      list: () =>
        Promise.resolve({
          data: null,
          error: new Error("storage down"),
        }),
      remove: () => {
        throw new Error("remove should not run when list fails");
      },
    });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await deleteProjectForUser(admin, {
      authUserId: "auth-user-1",
      activeChildId: "child-1",
      projectId: " project-1 ",
    });

    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([
      "select-project",
      "delete-project",
      "storage-list:game-assets:projects/project-1",
      "storage-list:image-previews:previews/project-1",
    ]);
    expect(warnSpy).toHaveBeenCalledWith(
      "Failed to clean project assets after delete:",
      [
        "game-assets: Failed to list project assets: storage down",
        "image-previews: Failed to list project assets: storage down",
      ],
    );
  });

  test("keeps deletion successful when best-effort storage cleanup throws", async () => {
    const calls: string[] = [];
    const admin = createSequencedAdmin(calls, {
      list: () => Promise.reject(new Error("storage unavailable")),
      remove: () => {
        throw new Error("remove should not run when list fails");
      },
    });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await deleteProjectForUser(admin, {
      authUserId: "auth-user-1",
      activeChildId: "child-1",
      projectId: "project-1",
    });

    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([
      "select-project",
      "delete-project",
      "storage-list:game-assets:projects/project-1",
      "storage-list:image-previews:previews/project-1",
    ]);
    expect(warnSpy).toHaveBeenCalledWith(
      "Failed to clean project assets after delete:",
      [
        "game-assets: Failed to list project assets: storage unavailable",
        "image-previews: Failed to list project assets: storage unavailable",
      ],
    );
  });

  test("continues storage cleanup after one bucket fails", async () => {
    const calls: string[] = [];
    let previewListed = false;
    const admin = createSequencedAdmin(calls, {
      list: (bucket) => {
        if (bucket === "game-assets") {
          return Promise.resolve({
            data: null,
            error: new Error("asset bucket down"),
          });
        }
        if (previewListed) {
          return Promise.resolve({ data: [], error: null });
        }
        previewListed = true;
        return Promise.resolve({
          data: [{ name: "preview.png" }],
          error: null,
        });
      },
      remove: () => Promise.resolve({ error: null }),
    });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await deleteProjectForUser(admin, {
      authUserId: "auth-user-1",
      activeChildId: "child-1",
      projectId: "project-1",
    });

    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([
      "select-project",
      "delete-project",
      "storage-list:game-assets:projects/project-1",
      "storage-list:image-previews:previews/project-1",
      "storage-remove:image-previews:previews/project-1/preview.png",
      "storage-list:image-previews:previews/project-1",
    ]);
    expect(warnSpy).toHaveBeenCalledWith(
      "Failed to clean project assets after delete:",
      ["game-assets: Failed to list project assets: asset bucket down"],
    );
  });
});

function createSequencedAdmin(
  calls: string[],
  storageBehavior: {
    list: (
      bucket: string,
      prefix: string,
    ) => Promise<{ data: Array<{ name: string }> | null; error: Error | null }>;
    remove: (
      bucket: string,
      paths: string[],
    ) => Promise<{ error: Error | null }> | { error: Error | null };
  },
): SupabaseClient {
  const projectSelect = createQueryBuilder(() => {
    calls.push("select-project");
    return Promise.resolve({ data: { id: "project-1" }, error: null });
  });
  const projectDelete = createQueryBuilder(() => {
    calls.push("delete-project");
    return Promise.resolve({ data: { id: "project-1" }, error: null });
  });

  return {
    from(table: string) {
      if (table !== "projects") {
        throw new Error(`Unexpected table ${table}`);
      }

      return {
        select: () => projectSelect,
        delete: () => projectDelete,
      };
    },
    storage: {
      from(bucket: string) {
        return {
          list(prefix: string) {
            calls.push(`storage-list:${bucket}:${prefix}`);
            return storageBehavior.list(bucket, prefix);
          },
          remove(paths: string[]) {
            calls.push(`storage-remove:${bucket}:${paths.join(",")}`);
            return storageBehavior.remove(bucket, paths);
          },
        };
      },
    },
  } as unknown as SupabaseClient;
}

function createQueryBuilder(
  maybeSingle: () => Promise<{ data: { id: string } | null; error: Error | null }>,
) {
  const builder = {
    eq: () => builder,
    select: () => builder,
    maybeSingle,
  };
  return builder;
}
