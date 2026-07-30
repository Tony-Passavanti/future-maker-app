import { describe, expect, it, vi } from "vitest";

import { verifySemanticStarterCompleteness } from "./semanticCompleteness";
import type { CatchAvoidSemanticIntent } from "./semanticIntent";

const intent: CatchAvoidSemanticIntent = {
  schemaVersion: 1,
  supportDisposition: "supported",
  family: "catch_avoid",
  suggestedGameName: "Berry Tart Catch",
  childFacingSummary:
    "Catch berry tarts while avoiding burnt toast and flour puffs.",
  theme: description("bakery"),
  environment: description("bakery lane"),
  player: description("mixing bowl"),
  catchObject: description("berry tart"),
  requestedHazardCount: 2,
  hazards: [
    { ...description("burnt toast"), key: "burnt-toast" },
    { ...description("flour puff"), key: "flour-puff" },
  ],
};

describe("semantic starter completeness", () => {
  it("accepts only the closed complete result", async () => {
    const provider = vi.fn(async () =>
      JSON.stringify({ disposition: "complete" }),
    );

    await expect(
      verifySemanticStarterCompleteness(
        { prompt: "avoid burnt toast and flour puffs", intent },
        provider,
      ),
    ).resolves.toEqual({ kind: "complete" });
    expect(provider).toHaveBeenCalledOnce();
  });

  it("accepts a valid result wrapped in a whole-response json fence", async () => {
    await expect(
      verifySemanticStarterCompleteness(
        { prompt: "avoid burnt toast and flour puffs", intent },
        async () => '```json\n{"disposition":"complete"}\n```',
      ),
    ).resolves.toEqual({ kind: "complete" });
  });

  it("preserves the closed incomplete reason without rewriting the intent", async () => {
    await expect(
      verifySemanticStarterCompleteness(
        { prompt: "avoid four hazards", intent },
        async () =>
          JSON.stringify({
            disposition: "incomplete",
            reason: "too_many_hazard_types",
          }),
      ),
    ).resolves.toEqual({
      kind: "incomplete",
      reason: "too_many_hazard_types",
    });
  });

  it.each([
    "not json",
    'Here is the result:\n```json\n{"disposition":"complete"}\n```',
    JSON.stringify({ disposition: "complete", reason: null }),
    JSON.stringify({ disposition: "incomplete", reason: "invented" }),
    JSON.stringify({ disposition: "complete", catalogId: "secret" }),
  ])("fails closed for invalid verifier output %#", async (providerText) => {
    await expect(
      verifySemanticStarterCompleteness(
        { prompt: "avoid burnt toast and flour puffs", intent },
        async () => providerText,
      ),
    ).resolves.toEqual({ kind: "invalid_output" });
  });

  it("returns unavailable for provider failure", async () => {
    await expect(
      verifySemanticStarterCompleteness(
        { prompt: "avoid burnt toast and flour puffs", intent },
        async () => {
          throw new Error("offline");
        },
      ),
    ).resolves.toEqual({ kind: "unavailable" });
  });
});

function description(value: string) {
  return { description: value, synonyms: [], visualQualifiers: [] };
}
