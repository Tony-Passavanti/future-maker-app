import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));

describe("signup action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createClient.mockResolvedValue({
      auth: {
        signUp: mocks.signUp,
      },
    });
  });

  test("returns a service error when Supabase Auth signup cannot be reached", async () => {
    mocks.signUp.mockRejectedValueOnce(new TypeError("fetch failed"));

    const { signup } = await import("./actions");
    const formData = new FormData();
    formData.set("email", "parent@example.com");
    formData.set("password", "correct-horse-battery-staple");

    await expect(
      signup({ message: null, submissionId: 0 }, formData),
    ).resolves.toEqual({
      message: "Sign up is temporarily unavailable. Please try again.",
      submissionId: 1,
    });
  });

  test("maps Supabase fetch error responses to the service error", async () => {
    mocks.signUp.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "fetch failed" },
    });

    const { signup } = await import("./actions");
    const formData = new FormData();
    formData.set("email", "parent@example.com");
    formData.set("password", "correct-horse-battery-staple");

    await expect(
      signup({ message: null, submissionId: 0 }, formData),
    ).resolves.toEqual({
      message: "Sign up is temporarily unavailable. Please try again.",
      submissionId: 1,
    });
  });
});
