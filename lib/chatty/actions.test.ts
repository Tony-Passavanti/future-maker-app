import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  sendChattyMessageForUser: vi.fn(),
  logEvent: vi.fn(),
  getUser: vi.fn(),
  resolveActivePseudonym: vi.fn(),
  validateActiveSessionForPseudonym: vi.fn(),
  projectQuery: {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn(),
  },
  adminClient: {
    from: vi.fn(),
  },
  createAdminClient: vi.fn(),
  createClient: vi.fn(),
}));

mocks.projectQuery.select.mockReturnValue(mocks.projectQuery);
mocks.projectQuery.eq.mockReturnValue(mocks.projectQuery);
mocks.adminClient.from.mockReturnValue(mocks.projectQuery);
mocks.createAdminClient.mockReturnValue(mocks.adminClient);
mocks.createClient.mockResolvedValue({ auth: { getUser: mocks.getUser } });

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock("@/lib/chatty/sendMessage", () => ({
  sendChattyMessageForUser: mocks.sendChattyMessageForUser,
}));

vi.mock("@/lib/logEvent", () => ({
  logEvent: mocks.logEvent,
}));

vi.mock("@/lib/projects/resolveActivePseudonym", () => ({
  resolveActivePseudonym: mocks.resolveActivePseudonym,
}));

vi.mock("@/lib/sessions/validateActiveSession", () => ({
  validateActiveSessionForPseudonym: mocks.validateActiveSessionForPseudonym,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

describe("active V1 editor action boundary", () => {
  test("does not export legacy Platformer or Chatty actions", async () => {
    const actions = await import("@/app/(app)/games/[id]/actions");

    expect(actions).not.toHaveProperty("savePlatformerConfig");
    expect(actions).not.toHaveProperty("logPlatformerPlayModeEvent");
    expect(actions).not.toHaveProperty("sendChattyMessage");
    expect(actions).not.toHaveProperty("generateChattyImagePreview");
    expect(actions).not.toHaveProperty("acceptChattyImagePreview");
    expect(actions).not.toHaveProperty("rejectChattyImagePreview");
  });
});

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
      await import("@/app/(app)/games/[id]/legacyPlatformerActions");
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
      await import("@/app/(app)/games/[id]/legacyPlatformerActions");

    const result = await logPlatformerPlayModeEvent(
      "project-1",
      "project_deleted",
      null,
    );

    expect(result).toEqual({ ok: false, error: "Invalid play event type." });
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.logEvent).not.toHaveBeenCalled();
  });

  test("requires an active editor session before logging play events", async () => {
    mocks.getUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "user-1",
          app_metadata: { active_child_profile_id: "child-1" },
        },
      },
      error: null,
    });
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.projectQuery.maybeSingle.mockResolvedValueOnce({
      data: { id: "project-1" },
      error: null,
    });
    mocks.validateActiveSessionForPseudonym.mockResolvedValueOnce({
      ok: false,
      error: "Active session not found.",
    });

    const { logPlatformerPlayModeEvent } =
      await import("@/app/(app)/games/[id]/legacyPlatformerActions");

    const result = await logPlatformerPlayModeEvent(
      "project-1",
      "play_started",
      null,
    );

    expect(result).toEqual({ ok: false, error: "Active session not found." });
    expect(mocks.validateActiveSessionForPseudonym).toHaveBeenCalledWith(
      mocks.adminClient,
      {
        sessionId: null,
        pseudonymId: "pseudonym-1",
        projectId: "project-1",
        requireSession: true,
      },
    );
    expect(mocks.logEvent).not.toHaveBeenCalled();
  });
});
