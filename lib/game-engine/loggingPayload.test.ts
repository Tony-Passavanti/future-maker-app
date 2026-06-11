import { describe, expect, it } from "vitest";

import { buildV1PlayEventPayload } from "./logging";

describe("buildV1PlayEventPayload", () => {
  it("includes sanitized arcade outcome metadata for play-ended events", () => {
    const outcomeWithRawPrompt = {
      templateId: "pixi-catch-avoid-arcade",
      completed: true,
      retryCount: 2,
      finalScore: 42,
      livesRemaining: 1,
      elapsedMs: 12345,
      activePrompt: "Do not log this raw prompt",
    };

    const payload = buildV1PlayEventPayload({
      projectId: "project-1",
      eventType: "v1_play_ended",
      outcome: outcomeWithRawPrompt,
    });

    expect(payload).toEqual({
      project_id: "project-1",
      engine: "new-engine-v1",
      play_outcome: {
        template_id: "pixi-catch-avoid-arcade",
        completed: true,
        retry_count: 2,
        final_score: 42,
        lives_remaining: 1,
        elapsed_ms: 12345,
      },
    });
    expect(JSON.stringify(payload)).not.toContain(
      "Do not log this raw prompt",
    );
  });

  it("does not log unknown template ids as child text", () => {
    const payload = buildV1PlayEventPayload({
      projectId: "project-1",
      eventType: "v1_play_ended",
      outcome: {
        templateId: "I want my game to say my private sentence",
        completed: false,
        retryCount: 0,
        finalScore: 0,
        livesRemaining: 3,
        elapsedMs: 500,
      },
    });

    expect(payload).toEqual({
      project_id: "project-1",
      engine: "new-engine-v1",
      play_outcome: {
        template_id: "unknown",
        completed: false,
        retry_count: 0,
        final_score: 0,
        lives_remaining: 3,
        elapsed_ms: 500,
      },
    });
    expect(JSON.stringify(payload)).not.toContain("private sentence");
  });
});
