import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();
const scriptPath = join(
  repositoryRoot,
  "scripts",
  "asset-factory",
  "report-runtime-coverage.mjs",
);
const reportPath = join(
  repositoryRoot,
  "docs",
  "Planning",
  "asset-factory",
  "runtime-coverage-gaps.json",
);

const rootKeys = [
  "schemaVersion",
  "sourceFixtureSet",
  "sourceCatalog",
  "fixtures",
  "summary",
];
const summaryKeys = [
  "evaluatedFixtureCount",
  "fullCoverageCount",
  "fallbackFixtureCount",
];
const fixtureKeys = [
  "fixtureId",
  "ageBand",
  "templateId",
  "styleContract",
  "evaluatedRoles",
  "coveredRoles",
  "sanitizedThemeTags",
  "selectedPackIds",
  "fallbackUsed",
  "fallbackRoles",
  "recommendedFuturePackTarget",
];
const prohibitedKeyFragment =
  /prompt|project|account|profile|session|childname|modelresponse|rawtext/i;

const collectKeys = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap(collectKeys);
  }
  if (!value || typeof value !== "object") {
    return [];
  }

  return Object.entries(value).flatMap(([key, nestedValue]) => [
    key,
    ...collectKeys(nestedValue),
  ]);
};

describe("runtime shared-asset coverage report", () => {
  it("keeps fixture coverage bounded and the checked report current", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--check"], {
      cwd: repositoryRoot,
      encoding: "utf8",
    });

    expect(result.status, result.stderr).toBe(0);
    const reportText = readFileSync(reportPath, "utf8");
    const report = JSON.parse(reportText) as {
      fixtures: Array<Record<string, unknown>>;
      summary: Record<string, unknown>;
    };
    expect(Object.keys(report)).toEqual(rootKeys);
    expect(Object.keys(report.summary)).toEqual(summaryKeys);
    for (const fixture of report.fixtures) {
      expect(Object.keys(fixture)).toEqual(fixtureKeys);
    }
    expect(report.fixtures.length).toBeGreaterThan(0);
    expect(report.fixtures).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fixtureId: "age-8-10-018",
          templateId: "pixi-catch-avoid-arcade",
        }),
      ]),
    );
    expect(collectKeys(report)).not.toEqual(
      expect.arrayContaining([expect.stringMatching(prohibitedKeyFragment)]),
    );
  }, 15_000);

  it("evaluates the key-door template against the warehouse role taxonomy", () => {
    const result = spawnSync(
      process.execPath,
      [scriptPath, "--print-template-coverage"],
      {
        cwd: repositoryRoot,
        encoding: "utf8",
      },
    );

    expect(result.status, result.stderr).toBe(0);
    const coverage = JSON.parse(result.stdout) as Record<
      string,
      { evaluatedRoles: string[] }
    >;
    expect(coverage["pixi-key-door-story-puzzle"].evaluatedRoles).toEqual([
      "player-character",
      "npc",
      "collectible",
      "prop",
    ]);
  }, 15_000);
});
