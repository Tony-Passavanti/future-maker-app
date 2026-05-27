import { describe, expect, it, vi } from "vitest";

import { normalizeGameDocument } from "@/lib/game-engine/document";

import { buildStarterPromptCreationOutcome } from "./starterGeneration";

describe("starter prompt deterministic generation", () => {
  it("creates a Pixi starter document for a supported story-adventure prompt", () => {
    const prompt = "a fairy adventure where i save a lost teddy";

    const outcome = buildStarterPromptCreationOutcome({
      gameName: "  Teddy Rescue  ",
      prompt,
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected a supported prompt to create a document.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "story-adventure-rpg",
        safetyDisposition: "allowed",
        templateId: "pixi-top-down-adventure",
      }),
    );
    expect(outcome.document.title).toBe("Teddy Rescue");
    expect(outcome.document.metadata.template).toBe("pixi-top-down-adventure");
    expect(JSON.stringify(outcome.document)).not.toContain(prompt);

    const normalized = normalizeGameDocument(outcome.document);
    expect(normalized.ok).toBe(true);
  });

  it("creates a Pixi starter document for teddy bear wording variants", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Teddy Bear Rescue",
      prompt: "a fairy adventure where I save a lost teddy bear",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected teddy bear wording to create a document.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_now",
        primaryCategory: "story-adventure-rpg",
        safetyDisposition: "allowed",
        templateId: "pixi-top-down-adventure",
      }),
    );
    expect(outcome.document.title).toBe("Teddy Bear Rescue");
  });

  it("returns a retryable classification for deferred prompts", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Bunny Puddles",
      prompt: "make a bunny jump over puddles and get stars",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error("Expected deferred prompt to avoid document creation.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "deferred_with_substitute",
        primaryCategory: "platformer-obstacle",
        templateId: "pixi-top-down-adventure",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("returns a retryable classification for constrained prompts", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Robot Buttons",
      prompt: "make a robot who finds buttons and opens doors",
      ageBand: "5-7",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error(
        "Expected constrained prompt to avoid document creation.",
      );
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "supported_with_constraints",
        primaryCategory: "puzzle-logic",
        templateId: "planned-puzzle-room",
      }),
    );
    expect("document" in outcome).toBe(false);
  });

  it("matches fixtures without depending on the host locale", () => {
    const originalToLocaleLowerCase = String.prototype.toLocaleLowerCase;
    const localeSpy = vi
      .spyOn(String.prototype, "toLocaleLowerCase")
      .mockImplementation(function toTurkishLowerCase(this: string) {
        return originalToLocaleLowerCase.call(this, "tr");
      });

    try {
      const outcome = buildStarterPromptCreationOutcome({
        gameName: "Balloons",
        prompt: "I want a game where I pop balloons and get points",
        ageBand: "5-7",
      });

      expect(outcome.kind).toBe("needs_new_prompt");
      expect(outcome.classification).toEqual(
        expect.objectContaining({
          primaryCategory: "arcade-action",
          templateId: "planned-arcade-loop",
        }),
      );
    } finally {
      localeSpy.mockRestore();
    }
  });

  it("blocks unsafe starter prompts without creating a document", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Unsafe Arena",
      prompt: "make a game with guns and blood",
      ageBand: "8-10",
    });

    expect(outcome.kind).toBe("needs_new_prompt");
    if (outcome.kind !== "needs_new_prompt") {
      throw new Error("Expected unsafe prompt to avoid document creation.");
    }

    expect(outcome.classification).toEqual(
      expect.objectContaining({
        supportLevel: "blocked_for_safety",
        safetyDisposition: "blocked_for_safety",
        templateId: "no-template",
      }),
    );
    expect(outcome.classification.blockedReasons.length).toBeGreaterThan(0);
    expect("document" in outcome).toBe(false);
  });

  it("keeps retry copy child-facing for non-created prompts", () => {
    const outcomes = [
      buildStarterPromptCreationOutcome({
        gameName: "Robot Buttons",
        prompt: "make a robot who finds buttons and opens doors",
        ageBand: "5-7",
      }),
      buildStarterPromptCreationOutcome({
        gameName: "Bunny Puddles",
        prompt: "make a bunny jump over puddles and get stars",
        ageBand: "5-7",
      }),
      buildStarterPromptCreationOutcome({
        gameName: "Unsafe Arena",
        prompt: "make a game with guns and blood",
        ageBand: "8-10",
      }),
    ];
    const internalLanguage =
      /Pixi|policy|manual game-content|monetization|contract|deferred/i;

    for (const outcome of outcomes) {
      expect(outcome.kind).toBe("needs_new_prompt");
      if (outcome.kind !== "needs_new_prompt") {
        throw new Error("Expected retryable classification response.");
      }

      expect(outcome.classification.childFacingSummary).not.toMatch(
        internalLanguage,
      );
      for (const retryLine of [
        ...outcome.classification.deferredRequests,
        ...outcome.classification.blockedReasons,
      ]) {
        expect(retryLine).not.toMatch(internalLanguage);
      }
    }
  });
});
