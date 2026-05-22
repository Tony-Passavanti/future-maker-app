import { describe, expect, test } from "vitest";

import { starterProjectStateFromResult } from "./starterActionState";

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
      submissionId: 3,
    });
  });
});
