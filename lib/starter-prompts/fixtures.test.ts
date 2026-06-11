import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { STARTER_PROMPT_FIXTURES } from "./fixtures";
import {
  STARTER_PROMPT_AGE_BANDS,
  STARTER_PROMPT_CATEGORY_IDS,
  STARTER_PROMPT_SAFETY_DISPOSITIONS,
  STARTER_PROMPT_SUPPORT_LEVELS,
} from "./types";

type ResearchPrompt = {
  ageBand: string;
  prompt: string;
};

function readResearchPrompts(): Map<string, ResearchPrompt> {
  const source = readFileSync(
    join(
      process.cwd(),
      "docs/Planning/starter-prompt-research/prompts/all-prompts.md",
    ),
    "utf8",
  );
  const prompts = new Map<string, ResearchPrompt>();
  const linePattern =
    /^- age_band: ([^|]+) \| prompt_id: ([^|]+) \| prompt: "(.*)"$/;

  for (const line of source.split(/\r?\n/)) {
    const match = line.match(linePattern);
    if (!match) {
      continue;
    }

    prompts.set(match[2].trim(), {
      ageBand: match[1].trim(),
      prompt: match[3],
    });
  }

  return prompts;
}

describe("starter prompt fixtures", () => {
  it("preserves prompt source fields from the research corpus", () => {
    const researchPrompts = readResearchPrompts();

    expect(STARTER_PROMPT_FIXTURES.length).toBeGreaterThan(0);

    for (const fixture of STARTER_PROMPT_FIXTURES) {
      const researchPrompt = researchPrompts.get(fixture.promptId);

      expect(researchPrompt).toBeDefined();
      expect(fixture.ageBand).toBe(researchPrompt?.ageBand);
      expect(fixture.prompt).toBe(researchPrompt?.prompt);
    }
  });

  it("uses each fixture prompt id once", () => {
    const promptIds = STARTER_PROMPT_FIXTURES.map(({ promptId }) => promptId);

    expect(new Set(promptIds).size).toBe(promptIds.length);
  });

  it("represents every starter prompt category", () => {
    const representedCategories = new Set(
      STARTER_PROMPT_FIXTURES.map(({ expectedCategory }) => expectedCategory),
    );

    expect(representedCategories).toEqual(new Set(STARTER_PROMPT_CATEGORY_IDS));
  });

  it("represents every starter prompt support level", () => {
    const representedSupportLevels = new Set(
      STARTER_PROMPT_FIXTURES.map(
        ({ expectedSupportLevel }) => expectedSupportLevel,
      ),
    );

    expect(representedSupportLevels).toEqual(
      new Set(STARTER_PROMPT_SUPPORT_LEVELS),
    );
  });

  it("represents every starter prompt age band", () => {
    const representedAgeBands = new Set(
      STARTER_PROMPT_FIXTURES.map(({ ageBand }) => ageBand),
    );

    expect(representedAgeBands).toEqual(new Set(STARTER_PROMPT_AGE_BANDS));
  });

  it("represents every starter prompt safety disposition", () => {
    const representedSafetyDispositions = new Set(
      STARTER_PROMPT_FIXTURES.map(
        ({ expectedSafetyDisposition }) => expectedSafetyDisposition,
      ),
    );

    expect(representedSafetyDispositions).toEqual(
      new Set(STARTER_PROMPT_SAFETY_DISPOSITIONS),
    );
  });

  it("has complete expected outcomes for every fixture", () => {
    for (const fixture of STARTER_PROMPT_FIXTURES) {
      expect(STARTER_PROMPT_CATEGORY_IDS).toContain(fixture.expectedCategory);
      expect(STARTER_PROMPT_SUPPORT_LEVELS).toContain(
        fixture.expectedSupportLevel,
      );
      expect(STARTER_PROMPT_SAFETY_DISPOSITIONS).toContain(
        fixture.expectedSafetyDisposition,
      );
      expect(fixture.expectedTemplateId.trim()).not.toBe("");
      expect(fixture.notes.trim()).not.toBe("");
    }
  });

  it("represents the arcade starter kit roadmap with corpus fixtures", () => {
    const arcadeFixturesByTemplate = new Map(
      STARTER_PROMPT_FIXTURES.filter(
        ({ expectedCategory }) => expectedCategory === "arcade-action",
      ).map((fixture) => [fixture.expectedTemplateId, fixture]),
    );

    expect(arcadeFixturesByTemplate.get("pixi-catch-avoid-arcade")).toEqual(
      expect.objectContaining({
        promptId: "age-8-10-018",
        expectedSupportLevel: "supported_now",
        expectedCapabilityIds: expect.arrayContaining([
          "arcade-catch-avoid-loop",
        ]),
      }),
    );
    expect(arcadeFixturesByTemplate.get("pixi-dodge-collect-arcade")).toEqual(
      expect.objectContaining({
        promptId: "age-5-7-061",
        expectedSupportLevel: "supported_now",
        expectedCapabilityIds: expect.arrayContaining([
          "arcade-dodge-collect-loop",
        ]),
      }),
    );
    expect(arcadeFixturesByTemplate.get("pixi-flappy-runner-arcade")).toEqual(
      expect.objectContaining({
        promptId: "age-5-7-123",
        expectedSupportLevel: "deferred_with_substitute",
        expectedSafetyDisposition: "transformed_for_safety",
        expectedCapabilityIds: ["arcade-flappy-runner-loop"],
      }),
    );
    expect(arcadeFixturesByTemplate.get("pixi-soft-shooter-arcade")).toEqual(
      expect.objectContaining({
        promptId: "age-8-10-004",
        expectedSupportLevel: "deferred_with_substitute",
        expectedCapabilityIds: ["arcade-soft-shooter-loop"],
      }),
    );
    expect(arcadeFixturesByTemplate.get("pixi-maze-dot-collector")).toEqual(
      expect.objectContaining({
        promptId: "age-5-7-020",
        expectedSupportLevel: "deferred_with_substitute",
        expectedCapabilityIds: ["arcade-maze-dot-loop"],
      }),
    );
    expect(arcadeFixturesByTemplate.get("pixi-physics-toy-arcade")).toEqual(
      expect.objectContaining({
        promptId: "age-8-10-045",
        expectedSupportLevel: "deferred_with_substitute",
        expectedCapabilityIds: ["arcade-physics-toy-loop"],
      }),
    );
  });
});
