import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));

describe("login action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createClient.mockResolvedValue({
      auth: {
        signInWithPassword: mocks.signInWithPassword,
      },
    });
  });

  test("returns a service error when Supabase Auth login cannot be reached", async () => {
    mocks.signInWithPassword.mockRejectedValueOnce(new TypeError("fetch failed"));

    const { login } = await import("./actions");
    const formData = new FormData();
    formData.set("email", "parent@example.com");
    formData.set("password", "correct-horse-battery-staple");

    await expect(login({ message: null, submissionId: 0 }, formData)).resolves.toEqual({
      message: "Sign in is temporarily unavailable. Please try again.",
      submissionId: 1,
    });
  });

  test("maps Supabase fetch error responses to the service error", async () => {
    mocks.signInWithPassword.mockResolvedValueOnce({
      error: { message: "fetch failed" },
    });

    const { login } = await import("./actions");
    const formData = new FormData();
    formData.set("email", "parent@example.com");
    formData.set("password", "correct-horse-battery-staple");

    await expect(login({ message: null, submissionId: 0 }, formData)).resolves.toEqual({
      message: "Sign in is temporarily unavailable. Please try again.",
      submissionId: 1,
    });
  });
});
