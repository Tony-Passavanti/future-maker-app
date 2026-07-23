import { describe, expect, it } from "vitest";

import { STARTER_PROMPT_FIXTURES } from "./fixtures";
import {
  buildFixtureStarterPromptPlan,
  validateStarterPromptPlan,
} from "./plannerContract";
import type { StarterPromptPlan } from "./types";

function expectIssueCodes(
  plan: StarterPromptPlan,
  expectedCodes: string[],
): void {
  const result = validateStarterPromptPlan(plan);

  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.issues.map(({ code }) => code)).toEqual(
      expect.arrayContaining(expectedCodes),
    );
  }
}

describe("starter prompt planner contract", () => {
  it("accepts deterministic fixture planner outputs", () => {
    for (const fixture of STARTER_PROMPT_FIXTURES) {
      const plan = buildFixtureStarterPromptPlan(fixture);

      const result = validateStarterPromptPlan(plan);

      expect(result, fixture.promptId).toMatchObject({ ok: true, issues: [] });
    }
  });

  it("rejects non-blocked plans that reference missing templates", () => {
    const fixture = STARTER_PROMPT_FIXTURES.find(
      ({ expectedSupportLevel }) =>
        expectedSupportLevel !== "blocked_for_safety",
    );
    expect(fixture).toBeDefined();

    const plan = {
      ...buildFixtureStarterPromptPlan(fixture!),
      templateId: "missing-template",
    };

    expectIssueCodes(plan, ["missing-template"]);
  });

  it("rejects blocked plans that select a generation template", () => {
    const fixture = STARTER_PROMPT_FIXTURES.find(
      ({ expectedSupportLevel }) =>
        expectedSupportLevel === "blocked_for_safety",
    );
    expect(fixture).toBeDefined();

    const plan = {
      ...buildFixtureStarterPromptPlan(fixture!),
      templateId: "pixi-top-down-adventure",
    };

    expectIssueCodes(plan, ["blocked-plan-has-template"]);
  });

  it("rejects blocked plans marked as allowed", () => {
    const fixture = STARTER_PROMPT_FIXTURES.find(
      ({ expectedSupportLevel }) =>
        expectedSupportLevel === "blocked_for_safety",
    );
    expect(fixture).toBeDefined();

    const plan = {
      ...buildFixtureStarterPromptPlan(fixture!),
      safetyDisposition: "allowed",
    } satisfies StarterPromptPlan;

    expectIssueCodes(plan, ["unsafe-unblocked-content"]);
  });

  it("rejects plans that reference missing capabilities", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[0]),
      capabilityIds: [
        ...STARTER_PROMPT_FIXTURES[0].expectedCapabilityIds,
        "missing-capability",
      ],
    };

    expectIssueCodes(plan, ["missing-capability"]);
  });

  it("rejects unsafe content when blocked capabilities are marked unblocked", () => {
    const fixture = STARTER_PROMPT_FIXTURES.find(({ expectedCapabilityIds }) =>
      (expectedCapabilityIds as readonly string[]).includes(
        "direct-online-chat",
      ),
    );
    expect(fixture).toBeDefined();

    const plan = {
      ...buildFixtureStarterPromptPlan(fixture!),
      supportLevel: "supported_now",
      safetyDisposition: "allowed",
      templateId: "pixi-top-down-adventure",
    } satisfies StarterPromptPlan;

    expectIssueCodes(plan, ["unsafe-unblocked-content"]);
  });

  it("rejects blocked capabilities marked as policy-constrained", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      capabilityIds: ["direct-online-chat"],
      supportLevel: "supported_with_constraints",
      safetyDisposition: "requires_parent_or_policy_design",
      templateId: "pixi-top-down-adventure",
    } satisfies StarterPromptPlan;

    expectIssueCodes(plan, ["unsafe-unblocked-content"]);
  });

  it("rejects private preview asset references", () => {
    const validPlan = buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]);
    const plan = {
      ...validPlan,
      intentFrame: {
        ...validPlan.intentFrame,
        requestedAssets: ["/api/chatty-image-preview/private/asset-123"],
      },
    };

    expectIssueCodes(plan, ["private-preview-asset"]);
  });

  it("rejects signed Supabase private preview asset references", () => {
    const validPlan = buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]);
    const plan = {
      ...validPlan,
      intentFrame: {
        ...validPlan.intentFrame,
        requestedAssets: [
          "https://example.supabase.co/storage/v1/object/sign/image-previews/previews/asset-123.png?token=secret",
        ],
      },
    };

    expectIssueCodes(plan, ["private-preview-asset"]);
  });

  it("rejects arbitrary code operations", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      codeOperations: [{ op: "writeFile", path: "app/page.tsx" }],
    } as unknown as StarterPromptPlan;

    expectIssueCodes(plan, ["arbitrary-code-operation"]);
  });

  it("rejects undeclared operation fields outside the starter plan schema", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      shellCommands: ["npm run build"],
    } as unknown as StarterPromptPlan;

    expectIssueCodes(plan, ["arbitrary-code-operation"]);
  });

  it("rejects undeclared operation fields inside the intent frame schema", () => {
    const validPlan = buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]);
    const plan = {
      ...validPlan,
      intentFrame: {
        ...validPlan.intentFrame,
        shellCommands: ["npm run build"],
      },
    } as unknown as StarterPromptPlan;

    expectIssueCodes(plan, ["arbitrary-code-operation"]);
  });

  it("rejects missing intent frames without throwing", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      intentFrame: null,
    } as unknown as StarterPromptPlan;

    expectIssueCodes(plan, ["invalid-plan-shape"]);
  });

  it("rejects malformed array fields without throwing", () => {
    const validPlan = buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]);
    const plan = {
      ...validPlan,
      capabilityIds: "pixi-basic-collection",
      intentFrame: {
        ...validPlan.intentFrame,
        requestedAssets:
          "https://example.supabase.co/storage/v1/object/sign/image-previews/previews/asset-123.png?token=secret",
        secondaryFacets: "arcade-action",
      },
    } as unknown as StarterPromptPlan;

    expectIssueCodes(plan, ["invalid-plan-shape"]);
  });

  it("rejects non-string values inside string array fields", () => {
    const validPlan = buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]);
    const plan = {
      ...validPlan,
      deferredRequests: [{ operation: "writeFile", path: "app/page.tsx" }],
      intentFrame: {
        ...validPlan.intentFrame,
        mechanics: [{ operation: "writeFile", path: "app/page.tsx" }],
      },
    } as unknown as StarterPromptPlan;

    expectIssueCodes(plan, ["invalid-plan-shape"]);
  });

  it("rejects operation objects inside scalar string fields", () => {
    const validPlan = buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]);
    const plan = {
      ...validPlan,
      childFacingSummary: { operation: "writeFile", path: "app/page.tsx" },
      intentFrame: {
        ...validPlan.intentFrame,
        objective: { operation: "writeFile", path: "app/page.tsx" },
      },
    } as unknown as StarterPromptPlan;

    expectIssueCodes(plan, ["invalid-plan-shape"]);
  });

  it("rejects unsupported support levels", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      supportLevel: "enabled_now",
    } as unknown as StarterPromptPlan;

    expectIssueCodes(plan, ["unsupported-support-level"]);
  });

  it("rejects unsupported or mismatched intent-frame age bands", () => {
    const validPlan = buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]);
    const mismatchedAgeBand = validPlan.ageBand === "5-7" ? "8-10" : "5-7";
    const unsupportedIntentAgeBandPlan = {
      ...validPlan,
      intentFrame: {
        ...validPlan.intentFrame,
        ageBand: "18-99",
      },
    } as unknown as StarterPromptPlan;
    const mismatchedIntentAgeBandPlan = {
      ...validPlan,
      intentFrame: {
        ...validPlan.intentFrame,
        ageBand: mismatchedAgeBand,
      },
    } satisfies StarterPromptPlan;

    expectIssueCodes(unsupportedIntentAgeBandPlan, ["invalid-age-band"]);
    expectIssueCodes(mismatchedIntentAgeBandPlan, ["invalid-age-band"]);
  });

  it("rejects supported-now plans that depend on unavailable capabilities", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      capabilityIds: [
        ...STARTER_PROMPT_FIXTURES[6].expectedCapabilityIds,
        "racing-driving-systems",
      ],
    };

    expectIssueCodes(plan, ["unsupported-supported-now-capability"]);
  });

  it("rejects supported-now plans with capabilities outside the selected template", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      templateId: "pixi-top-down-adventure",
      capabilityIds: [
        ...STARTER_PROMPT_FIXTURES[6].expectedCapabilityIds,
        "arcade-catch-avoid-loop",
      ],
    };

    expectIssueCodes(plan, ["template-capability-mismatch"]);
  });

  it("rejects supported-now plans that require parent or policy design", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      safetyDisposition: "requires_parent_or_policy_design",
    } satisfies StarterPromptPlan;

    expectIssueCodes(plan, ["unsafe-unblocked-content"]);
  });

  it("rejects supported-now plans that select a planned template", () => {
    const plan = {
      ...buildFixtureStarterPromptPlan(STARTER_PROMPT_FIXTURES[6]),
      templateId: "planned-pet-room",
    };

    expectIssueCodes(plan, ["unavailable-template-for-supported-now"]);
  });
});
