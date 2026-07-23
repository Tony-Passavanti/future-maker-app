import { describe, expect, test, vi } from "vitest";

import {
  starterProjectStateFromResult,
  starterProjectStateFromUnknownError,
} from "./starterActionState";

describe("starterProjectStateFromResult", () => {
  test("maps server errors to a generic client-safe message", () => {
    const state = starterProjectStateFromResult(
      {
        ok: false,
        reason: "server_error",
        error:
          "duplicate key value violates unique constraint projects_name_key",
      },
      3,
    );

    expect(state).toEqual({
      status: "error",
      message: "Game creation is temporarily unavailable. Please try again.",
      classification: null,
      plan: null,
      submissionId: 3,
    });
  });

  test("maps unexpected exceptions to a generic client-safe message", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const state = starterProjectStateFromUnknownError(
      new Error("FMS_SAFETY_ENCRYPTION_KEY is not configured"),
      4,
    );

    expect(state).toEqual({
      status: "error",
      message: "Game creation is temporarily unavailable. Please try again.",
      classification: null,
      plan: null,
      submissionId: 4,
    });
    expect(errorSpy).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });
});
