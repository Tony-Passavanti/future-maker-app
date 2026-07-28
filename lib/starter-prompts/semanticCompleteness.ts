import type { SupportedSemanticArcadeIntent } from "./semanticIntent";

export const SEMANTIC_STARTER_COMPLETENESS_MODEL = "claude-sonnet-4-6";

export const SEMANTIC_COMPLETENESS_INCOMPLETE_REASONS = [
  "merged_distinct_hazard_types",
  "omitted_hazard_type",
  "too_many_hazard_types",
] as const;

export type SemanticCompletenessIncompleteReason =
  (typeof SEMANTIC_COMPLETENESS_INCOMPLETE_REASONS)[number];

export type SemanticCompletenessProvider = (input: {
  prompt: string;
  intent: SupportedSemanticArcadeIntent;
}) => Promise<string>;

export type SemanticCompletenessResult =
  | { kind: "complete" }
  | { kind: "incomplete"; reason: SemanticCompletenessIncompleteReason }
  | { kind: "invalid_output" | "unavailable" };

export async function verifySemanticStarterCompleteness(
  input: { prompt: string; intent: SupportedSemanticArcadeIntent },
  provider: SemanticCompletenessProvider = anthropicSemanticCompletenessProvider,
): Promise<SemanticCompletenessResult> {
  let providerText: string;
  try {
    providerText = await provider(input);
  } catch {
    return { kind: "unavailable" };
  }
  let value: unknown;
  try {
    value = JSON.parse(wholeResponseJsonText(providerText));
  } catch {
    return { kind: "invalid_output" };
  }
  if (
    !isRecord(value) ||
    Object.keys(value).some((key) => !["disposition", "reason"].includes(key))
  ) {
    return { kind: "invalid_output" };
  }
  if (value.disposition === "complete" && !Object.hasOwn(value, "reason")) {
    return { kind: "complete" };
  }
  if (
    value.disposition === "incomplete" &&
    typeof value.reason === "string" &&
    SEMANTIC_COMPLETENESS_INCOMPLETE_REASONS.includes(
      value.reason as SemanticCompletenessIncompleteReason,
    )
  ) {
    return {
      kind: "incomplete",
      reason: value.reason as SemanticCompletenessIncompleteReason,
    };
  }
  return { kind: "invalid_output" };
}

function wholeResponseJsonText(providerText: string): string {
  const fencedJson = /^\s*```json[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*\s*$/i.exec(
    providerText,
  );
  return fencedJson?.[1] ?? providerText;
}

export const anthropicSemanticCompletenessProvider: SemanticCompletenessProvider =
  async ({ prompt, intent }) => {
    if (process.env.FMS_FAKE_SEMANTIC_COMPLETENESS === "complete") {
      return JSON.stringify(
        prompt.toLowerCase().includes("hot pans")
          ? {
              disposition: "incomplete",
              reason: "too_many_hazard_types",
            }
          : { disposition: "complete" },
      );
    }
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) throw new Error("Semantic completeness provider unavailable.");
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        model: SEMANTIC_STARTER_COMPLETENESS_MODEL,
        max_tokens: 160,
        temperature: 0,
        system:
          'Check only whether the validated arcade intent preserves every distinct hazard explicitly requested by the prompt. Return exactly one JSON object: {"disposition":"complete"} or {"disposition":"incomplete","reason":"omitted_hazard_type"|"merged_distinct_hazard_types"|"too_many_hazard_types"}. Do not add, rewrite, or reinterpret the intent. Four or more distinct hazards are too_many_hazard_types.',
        messages: [
          {
            role: "user",
            content: JSON.stringify({ prompt, intent }),
          },
        ],
      }),
    });
    if (!response.ok) throw new Error("Semantic completeness provider failed.");
    const body: unknown = await response.json();
    if (!isRecord(body) || !Array.isArray(body.content)) {
      throw new Error("Semantic completeness provider returned no content.");
    }
    const text = body.content
      .filter(
        (block): block is { type: "text"; text: string } =>
          isRecord(block) &&
          block.type === "text" &&
          typeof block.text === "string",
      )
      .map((block) => block.text)
      .join("")
      .trim();
    if (!text)
      throw new Error("Semantic completeness provider returned no text.");
    return text;
  };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
