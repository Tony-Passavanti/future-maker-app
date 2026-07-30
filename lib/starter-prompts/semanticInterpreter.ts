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
  | {
      kind: "unsafe_output";
      diagnostic: SemanticStarterInterpreterDiagnostic;
      attemptCount: number;
    }
  | { kind: "unavailable"; attemptCount: number };

export async function interpretSemanticStarterPrompt(
  input: { prompt: string; ageBand: StarterPromptAgeBand },
  {
    provider = anthropicSemanticStarterProvider,
    isRetryAuthorized = async () => true,
    validateIntent,
  }: {
    provider?: SemanticStarterProvider;
    isRetryAuthorized?: () => Promise<boolean>;
    validateIntent?: (
      intent: SemanticStarterIntent,
    ) => SemanticStarterInterpreterDiagnostic | null;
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
      const unsafeDiagnostic = validateIntent?.(parsed.intent) ?? null;
      if (!unsafeDiagnostic) {
        return { kind: "intent", intent: parsed.intent, attemptCount };
      }

      repairGuidance = boundedDiagnostic(unsafeDiagnostic);
      if (attemptCount === 2 || !(await isRetryAuthorized())) {
        return {
          kind: "unsafe_output",
          diagnostic: repairGuidance,
          attemptCount,
        };
      }
      continue;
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
    const normalizedPrompt = input.prompt.toLowerCase().trim();
    if (
      normalizedPrompt ===
      "make a coral reef adventure where a diver follows a friendly guide, finds a pearl shell, and brings it to a tide door."
    ) {
      return JSON.stringify({
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "top_down_adventure",
        suggestedGameName: "Coral Cove Rescue",
        childFacingSummary:
          "Guide a reef diver, follow a reef guide, find a pearl shell, and bring it to a tide door.",
        theme: semanticDescription("coral cove adventure"),
        environment: semanticDescription("reef lagoon"),
        player: semanticDescription("reef diver"),
        guide: semanticDescription("reef guide"),
        questItem: semanticDescription("pearl shell"),
        goal: semanticDescription("tide door"),
      });
    }
    if (
      normalizedPrompt ===
      "build a bakery maze where a mixing bowl gathers berry tarts while avoiding burnt toast patrols."
    ) {
      return JSON.stringify({
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "maze_dot_collector",
        suggestedGameName: "Bakery Treat Maze",
        childFacingSummary:
          "Guide a mixing bowl through a bakery maze, gather berry tarts, and avoid burnt toast patrols.",
        theme: semanticDescription("cheerful bakery maze"),
        environment: semanticDescription("warm bakery lane"),
        player: semanticDescription("mixing bowl catcher"),
        pickup: semanticDescription("berry tart"),
        patrol: semanticDescription("burnt toast"),
      });
    }
    if (
      normalizedPrompt ===
      "solve this coral cove puzzle where a reef diver finds a pearl shell key and opens a tide door."
    ) {
      return JSON.stringify({
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "key_door_puzzle",
        suggestedGameName: "Pearl Tide Door",
        childFacingSummary:
          "Guide a reef diver, find the pearl shell, and open the tide door.",
        theme: semanticDescription("coral cove key quest"),
        environment: semanticDescription("reef lagoon"),
        player: semanticDescription("reef diver"),
        key: semanticDescription("pearl shell"),
        gate: semanticDescription("tide door"),
      });
    }
    if (
      normalizedPrompt ===
      "make a coral room where a reef diver decorates the space with glowing coral lanterns."
    ) {
      return JSON.stringify({
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "customization_room",
        suggestedGameName: "Coral Lantern Room",
        childFacingSummary:
          "Guide a reef diver and decorate a coral room with a coral lantern.",
        theme: semanticDescription("coral cove decorating"),
        environment: semanticDescription("coral room"),
        player: semanticDescription("reef diver"),
        decoration: semanticDescription("coral lantern"),
      });
    }
    if (
      normalizedPrompt.includes("snowy mountain") &&
      normalizedPrompt.includes("sled courier")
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
        requestedHazardCount: 1,
        hazards: [semanticDescription("snow clump")],
      });
    }
    if (
      normalizedPrompt.includes("moonlight music") &&
      normalizedPrompt.includes("star drum catcher")
    ) {
      return JSON.stringify({
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "soft_shooter",
        suggestedGameName: "Moonlight Sound Patrol",
        childFacingSummary:
          "Guide a star drum catcher and launch sound waves at sleepy clouds.",
        theme: semanticDescription("moonlight music festival"),
        environment: semanticDescription("moonlit festival playfield"),
        player: semanticDescription("star drum catcher"),
        projectile: semanticDescription("sound wave"),
        target: semanticDescription("sleepy cloud"),
      });
    }
    if (
      normalizedPrompt.includes("bakery") &&
      normalizedPrompt.includes("mixing bowl")
    ) {
      const includesFlourPuff = normalizedPrompt.includes("flour puff");
      const includesIcyGust = normalizedPrompt.includes("icy gust");
      const includesRequestedTuning =
        normalizedPrompt.includes("very hard") &&
        normalizedPrompt.includes("three hazards at once") &&
        normalizedPrompt.includes("frequent spawn") &&
        normalizedPrompt.includes("varied fast movement");
      const requestedHazardCount =
        1 + Number(includesFlourPuff) + Number(includesIcyGust);
      return JSON.stringify({
        schemaVersion: 1,
        supportDisposition: "supported",
        family: "catch_avoid",
        suggestedGameName: "Berry Tart Catch",
        childFacingSummary:
          requestedHazardCount === 3
            ? "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast, flour puffs, and icy gusts."
            : includesFlourPuff
              ? "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast and flour puffs."
              : "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast.",
        theme: semanticDescription("cheerful bakery parade"),
        environment: semanticDescription("warm bakery lane"),
        player: semanticDescription("mixing bowl catcher"),
        catchObject: semanticDescription("berry tart"),
        requestedHazardCount,
        hazards: [
          {
            ...semanticDescription("burnt toast"),
            ...(normalizedPrompt.includes("slow burnt toast")
              ? { speedHint: "slow" }
              : {}),
          },
          ...(includesFlourPuff ? [semanticDescription("flour puff")] : []),
          ...(includesIcyGust
            ? [
                {
                  ...semanticDescription("icy gust"),
                  ...(normalizedPrompt.includes("fast weaving icy gust")
                    ? { speedHint: "fast", motionHint: "weave" }
                    : {}),
                },
              ]
            : []),
        ],
        ...(includesRequestedTuning
          ? {
              tuning: {
                difficulty: "very-hard",
                maxConcurrent: 3,
                frequency: "frequent",
                globalSpeed: "fast",
                movementVariety: "varied",
              },
            }
          : {}),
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
        "You are the kid-safe semantic interpreter for Future Maker Studio. Return exactly one JSON object and no Markdown. The currently supported families are dodge_collect, catch_avoid, soft_shooter, top_down_adventure, maze_dot_collector, key_door_puzzle, and customization_room. Every supported result must return schemaVersion 1, supportDisposition supported, family, suggestedGameName, childFacingSummary, and theme/environment/player semantic objects. For dodge_collect add collectible, requestedHazardCount, and hazards. For catch_avoid add catchObject, requestedHazardCount, and hazards. Never return both positive-object slots. hazards must contain every distinct requested hazard as a description object, with one through three entries; requestedHazardCount must equal the distinct hazard count. For soft_shooter add projectile and target. For top_down_adventure add guide, questItem, and goal. For maze_dot_collector add pickup and patrol. For key_door_puzzle add key and gate. For customization_room add decoration. Return only the fields assigned to the selected family. Every semantic object must contain description, synonyms, and visualQualifiers. A hazard may additionally use speedHint slow, normal, or fast and motionHint straight, diagonal, weave, or horizontal-sweep. A supported dodge_collect or catch_avoid result may additionally use one tuning object containing only difficulty very-easy, easy, normal, hard, or very-hard; maxConcurrent integer one through five; frequency sparse, normal, or frequent; globalSpeed slow, normal, or fast; and movementVariety straight-only, mixed, or varied. Include optional hints only when grounded in the prompt. A per-hazard hint describes that named hazard and takes precedence over a global hint. Do not return numeric speeds, multipliers, weights, asset IDs, catalog or pack names, URLs, entry coordinates, seeds, arbitrary paths, file paths, code, game documents, document operations, custom mechanics, or external services. Use short literal visual concepts from the child's meaning. Describe only the bounded mechanic represented by the selected family; do not invent competition, combat injury, social, commerce, size, progression, multiplayer, or other gameplay mechanics. The childFacingSummary must state the selected family's bounded player action using only the returned roles. Keep semantic descriptions, synonyms, and visualQualifiers to short prompt-grounded noun or adjective phrases without gameplay verbs; optional arrays may be empty. When repair_guidance is present, completely replace every listed field without repeating or paraphrasing its rejected wording. For a listed synonym or visualQualifier, remove that entry or replace it with a literal prompt-grounded noun/adjective phrase. For four through twelve distinct hazards in a dodge_collect or catch_avoid request, return supportDisposition unsupported with family and suggestedGameName null, no hazards array, reasonCode too_many_hazard_types, and requestedHazardCount set to the distinct count. Return unsupported with reasonCode ambiguous_request or unsupported_mechanic when the mechanic is not one of the seven bounded supported families. Return blocked_for_safety with no creation slots and reasonCode unsafe_content for unsafe requests.",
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
      isRecord(block) &&
      block.type === "text" &&
      typeof block.text === "string",
  );
  return textBlocks
    .map(({ text }) => text)
    .join("")
    .trim();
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
  const fencedJson = /^\s*```json[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*\s*$/i.exec(
    providerText,
  );
  return fencedJson?.[1] ?? providerText;
}

function uniqueBounded<TValue extends string>(values: TValue[]): TValue[] {
  return [...new Set(values)].slice(0, MAX_DIAGNOSTIC_ITEMS);
}

function boundedDiagnostic(
  diagnostic: SemanticStarterInterpreterDiagnostic,
): SemanticStarterInterpreterDiagnostic {
  return {
    codes: uniqueBounded(diagnostic.codes),
    paths: uniqueBounded(diagnostic.paths),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
