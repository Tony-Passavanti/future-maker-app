import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  sendChattyMessageForUser: vi.fn(),
  logEvent: vi.fn(),
  createAdminClient: vi.fn(() => ({ kind: "admin" })),
  createClient: vi.fn(() => Promise.resolve({ kind: "authed" })),
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock("@/lib/chatty/sendMessage", () => ({
  sendChattyMessageForUser: mocks.sendChattyMessageForUser,
}));

vi.mock("@/lib/logEvent", () => ({
  logEvent: mocks.logEvent,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

describe("sendChattyMessage action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("revalidates editor and games routes after a successful Chatty save", async () => {
    mocks.sendChattyMessageForUser.mockResolvedValueOnce({
      ok: true,
      reply: "I changed the character color to blue.",
      config: {
        character: { color: "#2563eb" },
      },
    });

    const { sendChattyMessage } =
      await import("@/app/(app)/games/[id]/actions");
    const result = await sendChattyMessage("project-1", "make it blue");

    expect(result).toMatchObject({ ok: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/games/project-1");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/my-games");
  });
});

describe("logPlatformerPlayModeEvent action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("rejects unknown event types before auth or logging", async () => {
    const { logPlatformerPlayModeEvent } =
      await import("@/app/(app)/games/[id]/actions");

    const result = await logPlatformerPlayModeEvent(
      "project-1",
      "project_deleted",
      null,
    );

    expect(result).toEqual({ ok: false, error: "Invalid play event type." });
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.logEvent).not.toHaveBeenCalled();
  });
});
