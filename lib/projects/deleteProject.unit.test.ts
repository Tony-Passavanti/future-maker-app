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
    ]);
    expect(warnSpy).toHaveBeenCalledWith(
      "Failed to clean project assets after delete:",
      "Failed to list project assets: storage down",
    );
  });

  test("keeps deletion successful when best-effort storage cleanup throws", async () => {
    const calls: string[] = [];
    const admin = createSequencedAdmin(calls, {
      list: () => Promise.reject(new Error("storage unavailable")),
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
    ]);
    expect(warnSpy).toHaveBeenCalledWith(
      "Failed to clean project assets after delete:",
      "Failed to list project assets: storage unavailable",
    );
  });
});

function createSequencedAdmin(
  calls: string[],
  storageBehavior: {
    list: () => Promise<{ data: null; error: Error }>;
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
            return storageBehavior.list();
          },
          remove() {
            throw new Error("remove should not run when list fails");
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
