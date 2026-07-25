import {
  validateSemanticStarterIntent,
  type SemanticStarterIntent,
  type SemanticStarterIntentIssueCode,
} from "./semanticIntent";
import type { StarterPromptAgeBand } from "./types";

export const SEMANTIC_STARTER_INTERPRETER_MODEL = "claude-sonnet-4-6";
const MAX_PROVIDER_TEXT_LENGTH = 16_000;
const MAX_DIAGNOSTIC_ITEMS = 8;

export type SemanticStarterInterpreterDiagnosticCode =
  | "invalid_json"
  | "response_too_large"
  | SemanticStarterIntentIssueCode;

export type SemanticStarterInterpreterDiagnostic = {
  codes: SemanticStarterInterpreterDiagnosticCode[];
  paths: string[];
};

export type SemanticStarterProviderInput = {
  prompt: string;
  ageBand: StarterPromptAgeBand;
  repairGuidance?: SemanticStarterInterpreterDiagnostic;
};

export type SemanticStarterProvider = (
  input: SemanticStarterProviderInput,
) => Promise<string>;

export type SemanticStarterInterpreterResult =
  | {
      kind: "intent";
      intent: SemanticStarterIntent;
      attemptCount: number;
    }
  | {
      kind: "invalid_output";
      diagnostic: SemanticStarterInterpreterDiagnostic;
      attemptCount: number;
    }
  | { kind: "unavailable"; attemptCount: number };

export async function interpretSemanticStarterPrompt(
  input: { prompt: string; ageBand: StarterPromptAgeBand },
  {
    provider = anthropicSemanticStarterProvider,
    isRetryAuthorized = async () => true,
  }: {
    provider?: SemanticStarterProvider;
    isRetryAuthorized?: () => Promise<boolean>;
  } = {},
): Promise<SemanticStarterInterpreterResult> {
  let repairGuidance: SemanticStarterInterpreterDiagnostic | undefined;

  for (let attemptCount = 1; attemptCount <= 2; attemptCount += 1) {
    let providerText: string;
    try {
      providerText = await provider(
        repairGuidance ? { ...input, repairGuidance } : input,
      );
    } catch {
      return { kind: "unavailable", attemptCount };
    }

    const parsed = parseProviderIntent(providerText);
    if (parsed.ok) {
      return { kind: "intent", intent: parsed.intent, attemptCount };
    }

    repairGuidance = parsed.diagnostic;
    if (attemptCount === 2 || !(await isRetryAuthorized())) {
      return {
        kind: "invalid_output",
        diagnostic: repairGuidance,
        attemptCount,
      };
    }
  }

  throw new Error("Semantic starter interpreter retry loop exhausted.");
}

export const anthropicSemanticStarterProvider: SemanticStarterProvider = async (
  input,
) => {
  if (process.env.FMS_FAKE_SEMANTIC_INTERPRETER === "snowy-anchor") {
    if (
      input.prompt.toLowerCase().includes("snowy mountain") &&
      input.prompt.toLowerCase().includes("sled courier")
    ) {
      return JSON.stringify({
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "dodge_collect",
        suggestedGameName: "Lantern Sled Run",
        childFacingSummary:
          "Guide a sled courier through snowy mountains, collect lanterns, and dodge snow clumps.",
        theme: semanticDescription("cozy winter delivery adventure"),
        environment: semanticDescription("snowy mountain trail"),
        player: semanticDescription("sled courier"),
        collectible: semanticDescription("lantern token"),
        hazard: semanticDescription("snow clump"),
      });
    }
    throw new Error("No fake semantic interpretation for this prompt.");
  }
  if (process.env.FMS_FAKE_SEMANTIC_INTERPRETER === "unsupported") {
    return JSON.stringify({
      schemaVersion: 1,
      supportDisposition: "unsupported",
      family: null,
      suggestedGameName: null,
      childFacingSummary:
        "That idea needs a game type Future Maker Studio cannot build yet.",
      reasonCode: "unsupported_mechanic",
    });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured.");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: SEMANTIC_STARTER_INTERPRETER_MODEL,
      max_tokens: 1_200,
      temperature: 0,
      system:
        "You are the kid-safe semantic interpreter for Future Maker Studio. Return exactly one JSON object and no Markdown. The only currently supported family is dodge_collect. For a supported dodge/collect idea, return schemaVersion 1, supportDisposition supported, family dodge_collect, suggestedGameName, childFacingSummary, and theme/environment/player/collectible/hazard objects. Every semantic object must contain description, synonyms, and visualQualifiers. Use short literal visual concepts from the child's meaning, including reasonable synonyms and qualifiers. Do not output asset IDs, catalog or pack names, URLs, file paths, code, game documents, custom mechanics, or external services. Return supportDisposition unsupported with family and suggestedGameName null plus reasonCode ambiguous_request or unsupported_mechanic when the mechanic is not a bounded dodge/collect game. Return blocked_for_safety with no creation slots and reasonCode unsafe_content for unsafe requests.",
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            prompt: input.prompt,
            age_band: input.ageBand,
            ...(input.repairGuidance
              ? { repair_guidance: input.repairGuidance }
              : {}),
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Anthropic request failed: ${response.status}`);
  }

  const body: unknown = await response.json();
  if (!isRecord(body) || !Array.isArray(body.content)) {
    return "";
  }

  const textBlocks = body.content.filter(
    (block): block is { type: "text"; text: string } =>
      isRecord(block) && block.type === "text" && typeof block.text === "string",
  );
  return textBlocks.map(({ text }) => text).join("").trim();
};

function semanticDescription(description: string) {
  return { description, synonyms: [], visualQualifiers: [] };
}

function parseProviderIntent(
  providerText: string,
):
  | { ok: true; intent: SemanticStarterIntent }
  | { ok: false; diagnostic: SemanticStarterInterpreterDiagnostic } {
  if (providerText.length > MAX_PROVIDER_TEXT_LENGTH) {
    return {
      ok: false,
      diagnostic: { codes: ["response_too_large"], paths: ["intent"] },
    };
  }

  let value: unknown;
  try {
    value = JSON.parse(wholeResponseJsonText(providerText));
  } catch {
    return {
      ok: false,
      diagnostic: { codes: ["invalid_json"], paths: ["intent"] },
    };
  }

  const validation = validateSemanticStarterIntent(value);
  if (validation.ok) {
    return { ok: true, intent: validation.intent };
  }

  return {
    ok: false,
    diagnostic: {
      codes: uniqueBounded(validation.issues.map(({ code }) => code)),
      paths: uniqueBounded(validation.issues.map(({ path }) => path)),
    },
  };
}

function wholeResponseJsonText(providerText: string): string {
  const fencedJson =
    /^\s*```json[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*\s*$/i.exec(
      providerText,
    );
  return fencedJson?.[1] ?? providerText;
}

function uniqueBounded<TValue extends string>(values: TValue[]): TValue[] {
  return [...new Set(values)].slice(0, MAX_DIAGNOSTIC_ITEMS);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
