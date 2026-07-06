import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  activeScopesForChild: vi.fn(),
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  getUser: vi.fn(),
  resolveActivePseudonym: vi.fn(),
}));

vi.mock("@/lib/consent/activeScopes", () => ({
  activeScopesForChild: mocks.activeScopesForChild,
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
    vi.resetAllMocks();
    mocks.activeScopesForChild.mockResolvedValue(new Set<string>());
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

  afterEach(() => {
    vi.unstubAllEnvs();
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

  test("returns an AI-origin plan card for fake-planner prompts when ai_logging consent is active", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce({
      from: vi.fn((table: string) => {
        if (table !== "child_profiles") {
          throw new Error(`Unexpected table: ${table}`);
        }

        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data: { age_bracket: "10-12", birth_year: 2014 },
                error: null,
              })),
            })),
          })),
        };
      }),
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "plan_ready",
      message: null,
      classification: null,
      plan: expect.objectContaining({
        childFacingSummary:
          "I can make this as a small top-down rescue adventure in a laundry castle.",
        classification: expect.objectContaining({
          supportLevel: "supported_now",
          templateId: "pixi-top-down-adventure",
        }),
        origin: "ai",
        recommendedGameName: "Laundry Castle Rescue",
        starterPrompt:
          "a game where a robot dog rescues lost socks in a laundry castle",
        token: expect.any(String),
      }),
      submissionId: 1,
    });
  });

  test("does not call the planner for unsupported prompts when ai_logging consent is absent", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "should-not-be-used");
    const fetchSpy = vi.fn(async () => {
      throw new Error("Planner should not be called without ai_logging.");
    });
    vi.stubGlobal("fetch", fetchSpy);
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set<string>());
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce({
      from: vi.fn((table: string) => {
        if (table !== "child_profiles") {
          throw new Error(`Unexpected table: ${table}`);
        }

        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data: { age_bracket: "10-12", birth_year: 2014 },
                error: null,
              })),
            })),
          })),
        };
      }),
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "supported_with_constraints",
        safetyDisposition: "allowed",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("does not call the planner for blocked starter prompts", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "should-not-be-used");
    const fetchSpy = vi.fn(async () => {
      throw new Error("Planner should not be called for blocked prompts.");
    });
    vi.stubGlobal("fetch", fetchSpy);
    mocks.activeScopesForChild.mockResolvedValueOnce(new Set(["ai_logging"]));
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValueOnce({
      from: vi.fn((table: string) => {
        if (table === "child_profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: { age_bracket: "10-12", birth_year: 2014 },
                  error: null,
                })),
              })),
            })),
          };
        }

        if (table === "consent_records") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                order: vi.fn(async () => ({
                  data: [
                    {
                      scopes: ["ai_logging"],
                      revoked_at: null,
                      created_at: "2026-07-06T00:00:00.000Z",
                    },
                  ],
                  error: null,
                })),
              })),
            })),
          };
        }

        throw new Error(`Unexpected table: ${table}`);
      }),
      rpc: vi.fn(async () => ({ error: null })),
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const formData = new FormData();
    formData.set("starterAction", "classify");
    formData.set("starterPrompt", "make a game with guns and blood");

    await expect(
      createV1ProjectFromStarter(initialState, formData),
    ).resolves.toEqual({
      status: "needs_new_prompt",
      message: null,
      classification: expect.objectContaining({
        supportLevel: "blocked_for_safety",
        safetyDisposition: "blocked_for_safety",
      }),
      plan: null,
      submissionId: 1,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("rejects an AI-origin confirmation when ai_logging consent was revoked", async () => {
    vi.stubEnv("FMS_FAKE_STARTER_PLANNER", "1");
    vi.stubEnv("FMS_SAFETY_ENCRYPTION_KEY", "test-starter-plan-token-secret");
    let activeScopeCallCount = 0;
    mocks.activeScopesForChild.mockImplementation(async () => {
      activeScopeCallCount += 1;
      return activeScopeCallCount === 1
        ? new Set(["ai_logging"])
        : new Set<string>();
    });
    mocks.resolveActivePseudonym.mockResolvedValueOnce("pseudonym-1");
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table !== "child_profiles") {
          throw new Error(`Unexpected table: ${table}`);
        }

        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data: { age_bracket: "10-12", birth_year: 2014 },
                error: null,
              })),
            })),
          })),
        };
      }),
    });

    const { createV1ProjectFromStarter } = await import("./actions");
    const classifyFormData = new FormData();
    classifyFormData.set("starterAction", "classify");
    classifyFormData.set(
      "starterPrompt",
      "a game where a robot dog rescues lost socks in a laundry castle",
    );

    const planState = await createV1ProjectFromStarter(
      initialState,
      classifyFormData,
    );
    if (planState.status !== "plan_ready" || !planState.plan) {
      throw new Error("Expected AI planner to return a plan token.");
    }

    const confirmFormData = new FormData();
    confirmFormData.set("starterAction", "confirm");
    confirmFormData.set("starterPlanToken", planState.plan.token);
    confirmFormData.set("gameName", "Sock Rescue");

    await expect(
      createV1ProjectFromStarter(planState, confirmFormData),
    ).resolves.toEqual({
      status: "error",
      message: "AI planning consent changed. Try your idea again.",
      classification: null,
      plan: null,
      submissionId: 2,
    });
  });
});
