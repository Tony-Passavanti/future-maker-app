import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  getUser: vi.fn(),
  resolveActivePseudonym: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock("@/lib/projects/resolveActivePseudonym", () => ({
  resolveActivePseudonym: mocks.resolveActivePseudonym,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));

describe("createV1ProjectFromStarter action", () => {
  const initialState = {
    status: "idle" as const,
    message: null,
    classification: null,
    plan: null,
    submissionId: 0,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: mocks.getUser,
      },
    });
    mocks.createAdminClient.mockReturnValue({});
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: "auth-user-1",
          app_metadata: { active_child_profile_id: "child-profile-1" },
        },
      },
      error: null,
    });
  });

  test("returns a recoverable generic error when admin client creation throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.createAdminClient.mockImplementationOnce(() => {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY is required.");
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set(
      "starterPrompt",
      "a fairy adventure where i save a lost teddy",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "error",
      message: "Game creation is temporarily unavailable. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(errorSpy).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });

  test("returns a recoverable generic error when starter project creation throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.resolveActivePseudonym.mockRejectedValueOnce(
      new Error("Failed to resolve active pseudonym: connection dropped"),
    );

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("gameName", "Teddy Rescue");
    formData.set(
      "starterPrompt",
      "a fairy adventure where i save a lost teddy",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "error",
      message: "Game creation is temporarily unavailable. Please try again.",
      classification: null,
      plan: null,
      submissionId: 1,
    });
    expect(errorSpy).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });
});
