import "server-only";

import type {
  CatchAvoidSemanticIntent,
  DodgeCollectSemanticIntent,
  SemanticDescription,
  SoftShooterSemanticIntent,
  SupportedSemanticHazardIntent,
} from "../../starter-prompts/semanticIntent";
import type {
  SharedAssetCatalogEntry,
  SharedAssetCatalogRole,
  SharedAssetStyleContract,
} from "../assetCatalog";

export const SEMANTIC_ASSET_SLOTS = [
  "environment",
  "player",
  "collectible",
  "hazard",
] as const;

export type SemanticAssetSlotName = (typeof SEMANTIC_ASSET_SLOTS)[number];

export type SemanticAssetSlotResolution = {
  selected: SharedAssetCatalogEntry | null;
  confidence: "confident" | "low_confidence";
  score: number;
  reason:
    | "semantic_match"
    | "below_confidence_threshold"
    | "no_compatible_candidate";
};

export type SemanticAssetSetResolution = {
  preferredPackId: string | null;
  slots: Record<SemanticAssetSlotName, SemanticAssetSlotResolution>;
  diagnostics: {
    consideredCandidateIdsBySlot: Record<SemanticAssetSlotName, string[]>;
    evaluatedCoherencePatterns: number;
    candidatesBySlot: Record<
      SemanticAssetSlotName,
      Array<{
        catalogEntryId: string;
        components: SemanticAssetScoreComponents;
        total: number;
      }>
    >;
  };
};

export type SemanticCatchAvoidAssetSetResolution = Omit<
  SemanticAssetSetResolution,
  "slots" | "diagnostics"
> & {
  slots: Omit<SemanticAssetSetResolution["slots"], "collectible"> & {
    catchObject: SemanticAssetSlotResolution;
  };
  diagnostics: Omit<
    SemanticAssetSetResolution["diagnostics"],
    "consideredCandidateIdsBySlot" | "candidatesBySlot"
  > & {
    consideredCandidateIdsBySlot: Omit<
      SemanticAssetSetResolution["diagnostics"]["consideredCandidateIdsBySlot"],
      "collectible"
    > & { catchObject: string[] };
    candidatesBySlot: Omit<
      SemanticAssetSetResolution["diagnostics"]["candidatesBySlot"],
      "collectible"
    > & {
      catchObject: SemanticAssetSetResolution["diagnostics"]["candidatesBySlot"]["collectible"];
    };
  };
};

export type SemanticHazardAssetResolution = {
  key: string;
  description: string;
  resolution: SemanticAssetSlotResolution;
};

export type SemanticArcadeAssetSetResolution =
  | {
      family: "dodge_collect";
      preferredPackId: string | null;
      environment: SemanticAssetSlotResolution;
      player: SemanticAssetSlotResolution;
      collectible: SemanticAssetSlotResolution;
      hazards: SemanticHazardAssetResolution[];
    }
  | {
      family: "catch_avoid";
      preferredPackId: string | null;
      environment: SemanticAssetSlotResolution;
      player: SemanticAssetSlotResolution;
      catchObject: SemanticAssetSlotResolution;
      hazards: SemanticHazardAssetResolution[];
    };

export type SemanticSoftShooterAssetSetResolution = {
  family: "soft_shooter";
  preferredPackId: string | null;
  environment: SemanticAssetSlotResolution;
  player: SemanticAssetSlotResolution;
  projectile: SemanticAssetSlotResolution;
  target: SemanticAssetSlotResolution;
};

export type SemanticRoleAssetSpec = {
  slot: string;
  role: SharedAssetCatalogRole;
  description: SemanticDescription;
};

export type SemanticRoleAssetSetResolution = {
  preferredPackId: string | null;
  resolutions: Record<string, SemanticAssetSlotResolution>;
};

export type ResolveSemanticAssetSetRequest = {
  intent: DodgeCollectSemanticIntent;
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVectors: Record<SemanticAssetSlotName, readonly number[]>;
  slotRoles?: Partial<Record<SemanticAssetSlotName, SharedAssetCatalogRole>>;
};

export function resolveSemanticHazardAsset({
  description,
  catalog,
  vectorsByCatalogEntryId,
  queryVector,
  excludedCatalogEntryIds,
}: {
  description: SemanticDescription;
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVector: readonly number[];
  excludedCatalogEntryIds: ReadonlySet<string>;
}): SemanticAssetSlotResolution {
  const candidates = catalog
    .filter(
      (entry) =>
        !excludedCatalogEntryIds.has(entry.id) && isCompatible(entry, "hazard"),
    )
    .map((entry) => {
      const components = candidateScoreComponents({
        entry,
        terms: descriptionTerms(description),
        themeTerms: [],
        excludedLexicalTokens: SLOT_PROCEDURAL_TOKENS.hazard,
        queryVector,
        entryVector: vectorsByCatalogEntryId.get(entry.id),
      });
      return { entry, components, score: totalCandidateScore(components) };
    })
    .sort(compareRankedCandidates);
  const best = candidates[0];
  if (!best) {
    return {
      selected: null,
      confidence: "low_confidence",
      score: 0,
      reason: "no_compatible_candidate",
    };
  }
  if (
    !Number.isFinite(best.score) ||
    best.score < CONFIDENCE_THRESHOLDS.hazard
  ) {
    return {
      selected: null,
      confidence: "low_confidence",
      score: Number.isFinite(best.score) ? best.score : 0,
      reason: "below_confidence_threshold",
    };
  }
  return {
    selected: best.entry,
    confidence: "confident",
    score: best.score,
    reason: "semantic_match",
  };
}

type RankedCandidate = {
  entry: SharedAssetCatalogEntry;
  score: number;
  components: SemanticAssetScoreComponents;
};

export function resolveSemanticRoleAssetSet({
  theme,
  styleContract,
  slots,
  catalog,
  vectorsByCatalogEntryId,
  queryVectors,
}: {
  theme: SemanticDescription;
  styleContract: SharedAssetStyleContract;
  slots: readonly SemanticRoleAssetSpec[];
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVectors: Readonly<Record<string, readonly number[]>>;
}): SemanticRoleAssetSetResolution {
  const themeTerms = descriptionTerms(theme);
  const rankedBySlot = new Map<string, RankedCandidate[]>();
  for (const spec of slots) {
    const semanticSlot = semanticSlotForRole(spec.role);
    const candidates = catalog
      .filter((entry) => isCompatibleRole(entry, styleContract, spec.role))
      .map((entry) => {
        const components = candidateScoreComponents({
          entry,
          terms: descriptionTerms(spec.description),
          themeTerms,
          excludedLexicalTokens: SLOT_PROCEDURAL_TOKENS[semanticSlot],
          queryVector: queryVectors[spec.slot] ?? [],
          entryVector: vectorsByCatalogEntryId.get(entry.id),
        });
        return { entry, components, score: totalCandidateScore(components) };
      })
      .sort(compareRankedCandidates);
    rankedBySlot.set(spec.slot, candidates);
  }

  const completePack = [...new Set(catalog.map((entry) => entry.packId))]
    .flatMap((packId) => {
      const candidates = slots.map((spec) =>
        rankedBySlot
          .get(spec.slot)
          ?.find(
            (candidate) =>
              candidate.entry.packId === packId &&
              candidate.score >=
                CONFIDENCE_THRESHOLDS[semanticSlotForRole(spec.role)],
          ),
      );
      if (candidates.some((candidate) => candidate === undefined)) return [];
      return [
        {
          packId,
          candidates: candidates as RankedCandidate[],
          score: candidates.reduce(
            (total, candidate) => total + (candidate?.score ?? 0),
            0,
          ),
        },
      ];
    })
    .sort(
      (left, right) =>
        right.score - left.score || left.packId.localeCompare(right.packId),
    )[0];

  const resolutions = Object.fromEntries(
    slots.map((spec, index) => {
      const selected = completePack?.candidates[index];
      if (selected) {
        return [
          spec.slot,
          {
            selected: selected.entry,
            confidence: "confident",
            score: selected.score,
            reason: "semantic_match",
          } satisfies SemanticAssetSlotResolution,
        ];
      }
      const best = rankedBySlot.get(spec.slot)?.[0];
      return [
        spec.slot,
        {
          selected: null,
          confidence: "low_confidence",
          score: Number.isFinite(best?.score) ? best!.score : 0,
          reason: best
            ? "below_confidence_threshold"
            : "no_compatible_candidate",
        } satisfies SemanticAssetSlotResolution,
      ];
    }),
  );
  return {
    preferredPackId: completePack?.packId ?? null,
    resolutions,
  };
}

function semanticSlotForRole(
  role: SharedAssetCatalogRole,
): SemanticAssetSlotName {
  if (role === "background" || role === "tileset") return "environment";
  if (role === "player-character" || role === "arcade-player-object") {
    return "player";
  }
  if (role === "hazard" || role === "npc" || role === "prop") {
    return "hazard";
  }
  return "collectible";
}

function isCompatibleRole(
  entry: SharedAssetCatalogEntry,
  styleContract: SharedAssetStyleContract,
  role: SharedAssetCatalogRole,
): boolean {
  if (
    entry.usageEligibility !== "internal-prototype" ||
    !entry.batchId?.trim() ||
    !entry.licenseType?.trim() ||
    entry.styleContract !== styleContract ||
    !entry.roles.includes(role)
  ) {
    return false;
  }
  if (role === "arcade-player-object") {
    return (
      entry.animationContract?.kind === "arcade-profile" &&
      entry.animationContract.states.includes("idle")
    );
  }
  if (role === "player-character") {
    return (
      entry.animationContract?.kind === "adventure-character" &&
      ["idle", "walk"].every((state) =>
        entry.animationContract?.states.includes(state),
      ) &&
      ["up", "down", "left", "right"].every((direction) =>
        entry.animationContract?.directions?.includes(direction),
      )
    );
  }
  return true;
}

type DiagnosticCandidate =
  SemanticAssetSetResolution["diagnostics"]["candidatesBySlot"][SemanticAssetSlotName][number];

type SemanticAssetScoreComponents = {
  lexical: number;
  vector: number;
  themePackAffinity: number;
};

const SLOT_ROLES: Record<SemanticAssetSlotName, SharedAssetCatalogRole> = {
  environment: "background",
  player: "arcade-player-object",
  collectible: "collectible",
  hazard: "hazard",
};

const CONFIDENCE_THRESHOLDS: Record<SemanticAssetSlotName, number> = {
  environment: 0.3,
  player: 0.31,
  collectible: 0.31,
  hazard: 0.31,
};

const PACK_COHERENCE_BONUS = 0.02;
const WEAK_MORPHOLOGY_WEIGHT = 0.58;
const NON_PLURAL_S_TOKENS = new Set(["news"]);
const IRREGULAR_NOUN_FORMS = new Map<string, readonly string[]>([
  ["leaves", ["leaf"]],
]);
const NEGATION_TOKENS = new Set(["never", "no", "not", "without"]);
const CONNECTIVE_TOKENS = new Set([
  "a",
  "about",
  "above",
  "across",
  "after",
  "against",
  "along",
  "among",
  "an",
  "and",
  "around",
  "as",
  "at",
  "before",
  "behind",
  "below",
  "beneath",
  "beside",
  "between",
  "beyond",
  "but",
  "by",
  "despite",
  "down",
  "during",
  "except",
  "for",
  "from",
  "in",
  "inside",
  "into",
  "is",
  "like",
  "near",
  "nor",
  "of",
  "off",
  "on",
  "onto",
  "or",
  "out",
  "outside",
  "over",
  "past",
  "since",
  "so",
  "the",
  "through",
  "throughout",
  "to",
  "toward",
  "under",
  "underneath",
  "until",
  "up",
  "upon",
  "via",
  "with",
  "within",
  "yet",
]);
const ROLE_BOILERPLATE_TOKENS = new Set([
  "arcade",
  "asset",
  "background",
  "character",
  "child",
  "collectible",
  "environment",
  "hazard",
  "item",
  "object",
  "obstacle",
  "overhead",
  "player",
  "prize",
  "prop",
  "scene",
  "safe",
  "token",
]);
const SLOT_PROCEDURAL_TOKENS: Record<
  SemanticAssetSlotName,
  ReadonlySet<string>
> = {
  environment: new Set(),
  player: new Set(["catcher", "main"]),
  collectible: new Set(["collect", "positive", "reward", "score", "target"]),
  hazard: new Set(["avoid"]),
};

export function resolveSemanticAssetSet({
  intent,
  catalog,
  vectorsByCatalogEntryId,
  queryVectors,
  slotRoles,
}: ResolveSemanticAssetSetRequest): SemanticAssetSetResolution {
  const themeTerms = descriptionTerms(intent.theme);
  const rankedBySlot = Object.fromEntries(
    SEMANTIC_ASSET_SLOTS.map((slot) => {
      const terms = descriptionTerms(
        slot === "hazard" ? intent.hazards[0]! : intent[slot],
      );
      const compatibleEntries = catalog.filter((entry) =>
        isCompatible(entry, slot, slotRoles?.[slot]),
      );
      const candidates = compatibleEntries
        .map((entry) => {
          const components = candidateScoreComponents({
            entry,
            terms,
            themeTerms,
            excludedLexicalTokens: SLOT_PROCEDURAL_TOKENS[slot],
            queryVector: queryVectors[slot],
            entryVector: vectorsByCatalogEntryId.get(entry.id),
          });
          return {
            entry,
            components,
            score: totalCandidateScore(components),
          };
        })
        .sort(compareRankedCandidates);
      return [slot, candidates];
    }),
  ) as Record<SemanticAssetSlotName, RankedCandidate[]>;

  const allConfidentCandidatesBySlot = Object.fromEntries(
    SEMANTIC_ASSET_SLOTS.map((slot) => [
      slot,
      rankedBySlot[slot].filter(
        (candidate) =>
          Number.isFinite(candidate.score) &&
          candidate.score >= CONFIDENCE_THRESHOLDS[slot],
      ),
    ]),
  ) as Record<SemanticAssetSlotName, RankedCandidate[]>;
  const coherentChoice = chooseCoherentSet(allConfidentCandidatesBySlot);
  const chosen = coherentChoice.selected;
  const slots = Object.fromEntries(
    SEMANTIC_ASSET_SLOTS.map((slot) => {
      const candidate = chosen[slot] ?? null;
      const bestRejectedCandidate = rankedBySlot[slot][0] ?? null;
      const resolution: SemanticAssetSlotResolution = candidate
        ? {
            selected: candidate.entry,
            confidence: "confident",
            score: candidate.score,
            reason: "semantic_match",
          }
        : bestRejectedCandidate
          ? {
              selected: null,
              confidence: "low_confidence",
              score: Number.isFinite(bestRejectedCandidate.score)
                ? bestRejectedCandidate.score
                : 0,
              reason: "below_confidence_threshold",
            }
          : {
              selected: null,
              confidence: "low_confidence",
              score: 0,
              reason: "no_compatible_candidate",
            };
      return [slot, resolution];
    }),
  ) as Record<SemanticAssetSlotName, SemanticAssetSlotResolution>;

  const selectedEntries = SEMANTIC_ASSET_SLOTS.map(
    (slot) => slots[slot].selected,
  ).filter((entry): entry is SharedAssetCatalogEntry => entry !== null);

  return {
    preferredPackId: mostCommonPack(selectedEntries),
    slots,
    diagnostics: {
      consideredCandidateIdsBySlot: Object.fromEntries(
        SEMANTIC_ASSET_SLOTS.map((slot) => [
          slot,
          rankedBySlot[slot].map(({ entry }) => entry.id),
        ]),
      ) as Record<SemanticAssetSlotName, string[]>,
      evaluatedCoherencePatterns: coherentChoice.evaluatedPatterns,
      candidatesBySlot: Object.fromEntries(
        SEMANTIC_ASSET_SLOTS.map((slot) => [
          slot,
          rankedBySlot[slot].map(({ entry, components, score }) => ({
            catalogEntryId: entry.id,
            components,
            total: score,
          })),
        ]),
      ) as SemanticAssetSetResolution["diagnostics"]["candidatesBySlot"],
    },
  };
}

export function resolveSemanticSoftShooterAssetSet({
  intent,
  catalog,
  vectorsByCatalogEntryId,
  queryVectors,
}: {
  intent: SoftShooterSemanticIntent;
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVectors: Record<
    "environment" | "player" | "projectile" | "target",
    readonly number[]
  >;
}): SemanticSoftShooterAssetSetResolution {
  const resolved = resolveSemanticAssetSet({
    intent: {
      schemaVersion: intent.schemaVersion,
      supportDisposition: "supported",
      family: "dodge_collect",
      suggestedGameName: intent.suggestedGameName,
      childFacingSummary: intent.childFacingSummary,
      theme: intent.theme,
      environment: intent.environment,
      player: intent.player,
      collectible: intent.projectile,
      requestedHazardCount: 1,
      hazards: [{ ...intent.target, key: "target" }],
    },
    catalog,
    vectorsByCatalogEntryId,
    queryVectors: {
      environment: queryVectors.environment,
      player: queryVectors.player,
      collectible: queryVectors.projectile,
      hazard: queryVectors.target,
    },
    slotRoles: { collectible: "projectile" },
  });
  return {
    family: "soft_shooter",
    preferredPackId: resolved.preferredPackId,
    environment: resolved.slots.environment,
    player: resolved.slots.player,
    projectile: resolved.slots.collectible,
    target: resolved.slots.hazard,
  };
}

export function resolveSemanticCatchAvoidAssetSet({
  intent,
  catalog,
  vectorsByCatalogEntryId,
  queryVectors,
}: {
  intent: CatchAvoidSemanticIntent;
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVectors: Record<
    "environment" | "player" | "catchObject" | "hazard",
    readonly number[]
  >;
}): SemanticCatchAvoidAssetSetResolution {
  const resolved = resolveSemanticAssetSet({
    intent: {
      ...intent,
      family: "dodge_collect",
      collectible: intent.catchObject,
    },
    catalog,
    vectorsByCatalogEntryId,
    queryVectors: {
      environment: queryVectors.environment,
      player: queryVectors.player,
      collectible: queryVectors.catchObject,
      hazard: queryVectors.hazard,
    },
  });
  const { collectible, ...sharedSlots } = resolved.slots;
  const { collectible: collectibleConsidered, ...sharedConsidered } =
    resolved.diagnostics.consideredCandidateIdsBySlot;
  const { collectible: collectibleCandidates, ...sharedCandidates } =
    resolved.diagnostics.candidatesBySlot;
  return {
    preferredPackId: resolved.preferredPackId,
    slots: { ...sharedSlots, catchObject: collectible },
    diagnostics: {
      evaluatedCoherencePatterns:
        resolved.diagnostics.evaluatedCoherencePatterns,
      consideredCandidateIdsBySlot: {
        ...sharedConsidered,
        catchObject: collectibleConsidered,
      },
      candidatesBySlot: {
        ...sharedCandidates,
        catchObject: collectibleCandidates,
      },
    },
  };
}

export function resolveSemanticArcadeAssetSet({
  intent,
  catalog,
  vectorsByCatalogEntryId,
  queryVectors,
}: {
  intent: SupportedSemanticHazardIntent;
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVectors: {
    environment: readonly number[];
    player: readonly number[];
    positive: readonly number[];
    hazards: Readonly<Record<string, readonly number[]>>;
  };
}): SemanticArcadeAssetSetResolution {
  const perHazard = intent.hazards.map((hazard) => {
    const singleHazardIntent = {
      ...intent,
      requestedHazardCount: 1,
      hazards: [hazard],
    };
    const resolution =
      singleHazardIntent.family === "dodge_collect"
        ? resolveSemanticAssetSet({
            intent: singleHazardIntent,
            catalog,
            vectorsByCatalogEntryId,
            queryVectors: {
              environment: queryVectors.environment,
              player: queryVectors.player,
              collectible: queryVectors.positive,
              hazard: queryVectors.hazards[hazard.key]!,
            },
          })
        : resolveSemanticCatchAvoidAssetSet({
            intent: singleHazardIntent,
            catalog,
            vectorsByCatalogEntryId,
            queryVectors: {
              environment: queryVectors.environment,
              player: queryVectors.player,
              catchObject: queryVectors.positive,
              hazard: queryVectors.hazards[hazard.key]!,
            },
          });
    return { hazard, resolution };
  });
  const first = perHazard[0]!;
  const catalogById = new Map(catalog.map((entry) => [entry.id, entry]));
  const sharedCandidates =
    intent.family === "dodge_collect"
      ? {
          environment:
            first.resolution.diagnostics.candidatesBySlot.environment,
          player: first.resolution.diagnostics.candidatesBySlot.player,
          positive: (first.resolution as SemanticAssetSetResolution).diagnostics
            .candidatesBySlot.collectible,
        }
      : {
          environment:
            first.resolution.diagnostics.candidatesBySlot.environment,
          player: first.resolution.diagnostics.candidatesBySlot.player,
          positive: (first.resolution as SemanticCatchAvoidAssetSetResolution)
            .diagnostics.candidatesBySlot.catchObject,
        };
  const completePackChoice = [...new Set(catalog.map((entry) => entry.packId))]
    .flatMap((packId) => {
      const environment = confidentCandidateInPack(
        sharedCandidates.environment,
        packId,
        CONFIDENCE_THRESHOLDS.environment,
        catalogById,
      );
      const player = confidentCandidateInPack(
        sharedCandidates.player,
        packId,
        CONFIDENCE_THRESHOLDS.player,
        catalogById,
      );
      const positive = confidentCandidateInPack(
        sharedCandidates.positive,
        packId,
        CONFIDENCE_THRESHOLDS.collectible,
        catalogById,
      );
      const hazardCandidates = chooseDistinctDiagnosticCandidates(
        perHazard.map(({ resolution }) =>
          resolution.diagnostics.candidatesBySlot.hazard.filter(
            (candidate) =>
              candidate.total >= CONFIDENCE_THRESHOLDS.hazard &&
              catalogById.get(candidate.catalogEntryId)?.packId === packId,
          ),
        ),
      );
      if (!environment || !player || !positive || !hazardCandidates) return [];
      return [
        {
          packId,
          environment,
          player,
          positive,
          hazardCandidates,
          score:
            environment.total +
            player.total +
            positive.total +
            hazardCandidates.reduce(
              (total, candidate) => total + candidate.total,
              0,
            ),
        },
      ];
    })
    .sort(
      (left, right) =>
        right.score - left.score || left.packId.localeCompare(right.packId),
    )[0];
  if (completePackChoice) {
    const hazards = perHazard.map(({ hazard }, index) => ({
      key: hazard.key,
      description: hazard.description,
      resolution: diagnosticCandidateResolution(
        completePackChoice.hazardCandidates[index]!,
        catalogById,
      ),
    }));
    return intent.family === "dodge_collect"
      ? {
          family: "dodge_collect",
          preferredPackId: completePackChoice.packId,
          environment: diagnosticCandidateResolution(
            completePackChoice.environment,
            catalogById,
          ),
          player: diagnosticCandidateResolution(
            completePackChoice.player,
            catalogById,
          ),
          collectible: diagnosticCandidateResolution(
            completePackChoice.positive,
            catalogById,
          ),
          hazards,
        }
      : {
          family: "catch_avoid",
          preferredPackId: completePackChoice.packId,
          environment: diagnosticCandidateResolution(
            completePackChoice.environment,
            catalogById,
          ),
          player: diagnosticCandidateResolution(
            completePackChoice.player,
            catalogById,
          ),
          catchObject: diagnosticCandidateResolution(
            completePackChoice.positive,
            catalogById,
          ),
          hazards,
        };
  }
  const fallbackHazardCandidates = chooseDistinctDiagnosticCandidates(
    perHazard.map(({ resolution }) =>
      resolution.diagnostics.candidatesBySlot.hazard.filter(
        (candidate) => candidate.total >= CONFIDENCE_THRESHOLDS.hazard,
      ),
    ),
  );
  const hazards = perHazard.map(({ hazard, resolution }, index) => {
    const candidates = resolution.diagnostics.candidatesBySlot.hazard;
    const selectedCandidate = fallbackHazardCandidates?.[index];
    const hazardResolution: SemanticAssetSlotResolution = selectedCandidate
      ? diagnosticCandidateResolution(selectedCandidate, catalogById)
      : {
          selected: null,
          confidence: "low_confidence",
          score: candidates[0]?.total ?? 0,
          reason: candidates.length
            ? "below_confidence_threshold"
            : "no_compatible_candidate",
        };
    return {
      key: hazard.key,
      description: hazard.description,
      resolution: hazardResolution,
    };
  });
  return intent.family === "dodge_collect"
    ? {
        family: "dodge_collect",
        preferredPackId: first.resolution.preferredPackId,
        environment: first.resolution.slots.environment,
        player: first.resolution.slots.player,
        collectible: (first.resolution as SemanticAssetSetResolution).slots
          .collectible,
        hazards,
      }
    : {
        family: "catch_avoid",
        preferredPackId: first.resolution.preferredPackId,
        environment: first.resolution.slots.environment,
        player: first.resolution.slots.player,
        catchObject: (first.resolution as SemanticCatchAvoidAssetSetResolution)
          .slots.catchObject,
        hazards,
      };
}

function confidentCandidateInPack(
  candidates: readonly DiagnosticCandidate[],
  packId: string,
  threshold: number,
  catalogById: ReadonlyMap<string, SharedAssetCatalogEntry>,
): DiagnosticCandidate | undefined {
  return candidates.find(
    (candidate) =>
      candidate.total >= threshold &&
      catalogById.get(candidate.catalogEntryId)?.packId === packId,
  );
}

function chooseDistinctDiagnosticCandidates(
  candidateSets: readonly (readonly DiagnosticCandidate[])[],
): DiagnosticCandidate[] | null {
  const state: {
    best: {
      candidates: DiagnosticCandidate[];
      score: number;
      key: string;
    } | null;
  } = { best: null };
  const search = (
    index: number,
    usedIds: Set<string>,
    selected: DiagnosticCandidate[],
    score: number,
  ) => {
    if (index === candidateSets.length) {
      const key = selected
        .map((candidate) => candidate.catalogEntryId)
        .join("\0");
      if (
        !state.best ||
        score > state.best.score ||
        (score === state.best.score && key.localeCompare(state.best.key) < 0)
      ) {
        state.best = { candidates: [...selected], score, key };
      }
      return;
    }
    for (const candidate of candidateSets[index] ?? []) {
      if (usedIds.has(candidate.catalogEntryId)) continue;
      usedIds.add(candidate.catalogEntryId);
      selected.push(candidate);
      search(index + 1, usedIds, selected, score + candidate.total);
      selected.pop();
      usedIds.delete(candidate.catalogEntryId);
    }
  };
  search(0, new Set(), [], 0);
  return state.best?.candidates ?? null;
}

function diagnosticCandidateResolution(
  candidate: DiagnosticCandidate,
  catalogById: ReadonlyMap<string, SharedAssetCatalogEntry>,
): SemanticAssetSlotResolution {
  return {
    selected: catalogById.get(candidate.catalogEntryId) ?? null,
    confidence: "confident",
    score: candidate.total,
    reason: "semantic_match",
  };
}

function isCompatible(
  entry: SharedAssetCatalogEntry,
  slot: SemanticAssetSlotName,
  role: SharedAssetCatalogRole = SLOT_ROLES[slot],
): boolean {
  if (
    entry.usageEligibility !== "internal-prototype" ||
    !entry.batchId?.trim() ||
    !entry.licenseType?.trim() ||
    entry.styleContract !== "pixi-overhead-arcade-v1" ||
    !entry.roles.includes(role)
  ) {
    return false;
  }
  if (slot !== "player") {
    return true;
  }
  return (
    entry.animationContract?.kind === "arcade-profile" &&
    entry.animationContract.states.includes("idle")
  );
}

function candidateScoreComponents({
  entry,
  terms,
  themeTerms,
  excludedLexicalTokens,
  queryVector,
  entryVector,
}: {
  entry: SharedAssetCatalogEntry;
  terms: string[];
  themeTerms: string[];
  excludedLexicalTokens: ReadonlySet<string>;
  queryVector: readonly number[];
  entryVector: readonly number[] | undefined;
}): SemanticAssetScoreComponents {
  const aliases = candidateLexicalTerms(entry);
  const lexical = Math.max(
    ...terms.map((term) =>
      lexicalSimilarity(term, aliases, excludedLexicalTokens),
    ),
    0,
  );
  const vector = entryVector ? normalizedCosine(queryVector, entryVector) : 0;
  const packThemeCandidates = [normalize(entry.packId), ...aliases];
  const packTheme = Math.max(
    ...themeTerms.map((term) =>
      lexicalSimilarity(term, packThemeCandidates, excludedLexicalTokens),
    ),
    0,
  );
  return {
    lexical: roundScore(lexical),
    vector: roundScore(vector),
    themePackAffinity: roundScore(packTheme),
  };
}

function totalCandidateScore(components: SemanticAssetScoreComponents): number {
  return roundScore(
    components.lexical * 0.5 +
      components.vector * 0.4 +
      components.themePackAffinity * 0.1,
  );
}

function lexicalSimilarity(
  term: string,
  candidateTerms: readonly string[],
  excludedTokens: ReadonlySet<string>,
): number {
  const requestedTokens = semanticTokens(term, excludedTokens);
  if (requestedTokens.length === 0) return 0;
  if (
    candidateTerms.some(
      (candidate) =>
        semanticTokens(candidate, excludedTokens).join(" ") ===
        requestedTokens.join(" "),
    )
  ) {
    return 1;
  }
  return Math.max(
    ...candidateTerms.map((candidate) => {
      const candidateTokens = semanticTokens(candidate, excludedTokens);
      const overlap = requestedTokens.reduce(
        (sum, token) =>
          sum +
          Math.max(
            ...candidateTokens.map((candidateToken) =>
              wordSimilarity(token, candidateToken),
            ),
            0,
          ),
        0,
      );
      return Math.min(1, overlap / Math.max(requestedTokens.length, 1));
    }),
    0,
  );
}

function chooseCoherentSet(
  rankedBySlot: Record<SemanticAssetSlotName, RankedCandidate[]>,
): {
  selected: Partial<Record<SemanticAssetSlotName, RankedCandidate>>;
  evaluatedPatterns: number;
} {
  const availableSlots = SEMANTIC_ASSET_SLOTS.filter(
    (slot) => rankedBySlot[slot].length > 0,
  );
  const patterns = buildSlotPartitions(availableSlots);
  const bestBySlotAndPack = Object.fromEntries(
    availableSlots.map((slot) => {
      const byPack = new Map<string, RankedCandidate>();
      for (const candidate of rankedBySlot[slot]) {
        if (!byPack.has(candidate.entry.packId)) {
          byPack.set(candidate.entry.packId, candidate);
        }
      }
      return [slot, byPack];
    }),
  ) as Partial<Record<SemanticAssetSlotName, Map<string, RankedCandidate>>>;
  let best: Partial<Record<SemanticAssetSlotName, RankedCandidate>> | null =
    null;
  let bestScore = Number.NEGATIVE_INFINITY;
  let bestKey = "";

  for (const pattern of patterns) {
    const selected: Partial<Record<SemanticAssetSlotName, RankedCandidate>> =
      {};
    let valid = true;
    for (const block of pattern) {
      const blockChoice = bestPackForSlotBlock(block, bestBySlotAndPack);
      if (!blockChoice) {
        valid = false;
        break;
      }
      for (const [slot, candidate] of blockChoice) {
        selected[slot] = candidate;
      }
    }
    if (!valid) continue;
    const score = coherentSelectionScore(selected);
    const key = coherentSelectionKey(selected);
    if (score > bestScore || (score === bestScore && key < bestKey)) {
      best = selected;
      bestScore = score;
      bestKey = key;
    }
  }

  return { selected: best ?? {}, evaluatedPatterns: patterns.length };
}

function buildSlotPartitions(
  slots: readonly SemanticAssetSlotName[],
): SemanticAssetSlotName[][][] {
  let partitions: SemanticAssetSlotName[][][] = [[]];
  for (const slot of slots) {
    const next: SemanticAssetSlotName[][][] = [];
    for (const partition of partitions) {
      for (let blockIndex = 0; blockIndex < partition.length; blockIndex += 1) {
        next.push(
          partition.map((block, index) =>
            index === blockIndex ? [...block, slot] : [...block],
          ),
        );
      }
      next.push([...partition.map((block) => [...block]), [slot]]);
    }
    partitions = next;
  }
  return partitions;
}

function bestPackForSlotBlock(
  slots: readonly SemanticAssetSlotName[],
  bestBySlotAndPack: Partial<
    Record<SemanticAssetSlotName, Map<string, RankedCandidate>>
  >,
): Array<[SemanticAssetSlotName, RankedCandidate]> | null {
  const firstSlotCandidates = bestBySlotAndPack[slots[0]];
  if (!firstSlotCandidates) return null;
  let best: Array<[SemanticAssetSlotName, RankedCandidate]> | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  let bestKey = "";

  for (const packId of [...firstSlotCandidates.keys()].sort()) {
    const candidates = slots.map((slot) =>
      bestBySlotAndPack[slot]?.get(packId),
    );
    if (candidates.some((candidate) => !candidate)) continue;
    const entries = slots.map(
      (slot, index) => [slot, candidates[index] as RankedCandidate] as const,
    );
    const score =
      entries.reduce((sum, [, candidate]) => sum + candidate.score, 0) +
      coherenceBonus(entries.map(([, candidate]) => candidate));
    const key = entries.map(([, candidate]) => candidate.entry.id).join("|");
    if (score > bestScore || (score === bestScore && key < bestKey)) {
      best = entries.map(([slot, candidate]) => [slot, candidate]);
      bestScore = score;
      bestKey = key;
    }
  }
  return best;
}

function coherentSelectionScore(
  selected: Partial<Record<SemanticAssetSlotName, RankedCandidate>>,
): number {
  const candidates = SEMANTIC_ASSET_SLOTS.flatMap((slot) =>
    selected[slot] ? [selected[slot]] : [],
  );
  return (
    candidates.reduce((sum, candidate) => sum + candidate.score, 0) +
    coherenceBonus(candidates)
  );
}

function coherentSelectionKey(
  selected: Partial<Record<SemanticAssetSlotName, RankedCandidate>>,
): string {
  return SEMANTIC_ASSET_SLOTS.map(
    (slot) => selected[slot]?.entry.id ?? "",
  ).join("|");
}

function coherenceBonus(candidates: readonly RankedCandidate[]): number {
  let matchingPairs = 0;
  for (let left = 0; left < candidates.length; left += 1) {
    for (let right = left + 1; right < candidates.length; right += 1) {
      if (candidates[left].entry.packId === candidates[right].entry.packId) {
        matchingPairs += 1;
      }
    }
  }
  return matchingPairs * PACK_COHERENCE_BONUS;
}

function mostCommonPack(
  entries: readonly SharedAssetCatalogEntry[],
): string | null {
  const counts = new Map<string, number>();
  for (const entry of entries)
    counts.set(entry.packId, (counts.get(entry.packId) ?? 0) + 1);
  return (
    [...counts.entries()].sort(
      ([leftPack, leftCount], [rightPack, rightCount]) =>
        rightCount - leftCount || leftPack.localeCompare(rightPack),
    )[0]?.[0] ?? null
  );
}

function compareRankedCandidates(
  left: RankedCandidate,
  right: RankedCandidate,
): number {
  return (
    right.score - left.score || left.entry.id.localeCompare(right.entry.id)
  );
}

function descriptionTerms(description: SemanticDescription): string[] {
  return [
    description.description,
    ...description.synonyms,
    ...description.visualQualifiers,
  ]
    .map(normalize)
    .filter(Boolean);
}

function normalizedCosine(
  left: readonly number[],
  right: readonly number[],
): number {
  if (left.length === 0 || left.length !== right.length) return 0;
  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftMagnitude += left[index] ** 2;
    rightMagnitude += right[index] ** 2;
  }
  if (
    leftMagnitude === 0 ||
    rightMagnitude === 0 ||
    !Number.isFinite(dot) ||
    !Number.isFinite(leftMagnitude) ||
    !Number.isFinite(rightMagnitude)
  ) {
    return 0;
  }
  const cosine = dot / Math.sqrt(leftMagnitude * rightMagnitude);
  if (!Number.isFinite(cosine)) return 0;
  return Math.max(0, Math.min(1, cosine));
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokens(value: string): string[] {
  return normalize(value).split(/\s+/).filter(Boolean);
}

function candidateLexicalTerms(entry: SharedAssetCatalogEntry): string[] {
  return [...entry.aliases, ...entry.tags, entry.id].map(normalize);
}

function semanticTokens(
  value: string,
  excludedTokens: ReadonlySet<string> = new Set(),
): string[] {
  const valueTokens = tokens(value);
  const negationIndex = valueTokens.findIndex((token) =>
    NEGATION_TOKENS.has(token),
  );
  const affirmativeTokens =
    negationIndex === -1 ? valueTokens : valueTokens.slice(0, negationIndex);
  return affirmativeTokens.filter(
    (token) =>
      !CONNECTIVE_TOKENS.has(token) &&
      !isRoleBoilerplateToken(token) &&
      !excludedTokens.has(token),
  );
}

function isRoleBoilerplateToken(token: string): boolean {
  for (const form of catalogNounForms(token)) {
    if (ROLE_BOILERPLATE_TOKENS.has(form)) return true;
  }
  return false;
}

function wordSimilarity(requested: string, catalog: string): number {
  if (requested === catalog) return 1;
  if (morphologicalForms(requested).has(catalog)) return 1;
  if (droppedETerminalForm(requested) === catalog) {
    return WEAK_MORPHOLOGY_WEIGHT;
  }
  if (catalogNounForms(catalog).has(requested)) {
    return WEAK_MORPHOLOGY_WEIGHT;
  }
  return 0;
}

function droppedETerminalForm(value: string): string | null {
  if (value.length <= 4 || !value.endsWith("ing")) return null;
  return `${value.slice(0, -3)}e`;
}

function morphologicalForms(value: string): Set<string> {
  const forms = catalogNounForms(value);
  if (value.length > 4 && value.endsWith("ed")) {
    forms.add(value.slice(0, -1));
    const base = value.slice(0, -2);
    forms.add(base);
    if (base.at(-1) === base.at(-2)) forms.add(base.slice(0, -1));
  }
  if (value.length > 4 && value.endsWith("ing")) {
    const base = value.slice(0, -3);
    forms.add(base);
    if (base.at(-1) === base.at(-2)) forms.add(base.slice(0, -1));
  }
  return forms;
}

function catalogNounForms(value: string): Set<string> {
  const forms = new Set([value]);
  if (NON_PLURAL_S_TOKENS.has(value)) return forms;
  for (const form of IRREGULAR_NOUN_FORMS.get(value) ?? []) forms.add(form);
  if (value.length > 3 && value.endsWith("ies")) {
    forms.add(`${value.slice(0, -3)}y`);
  }
  if (value.length > 2 && value.endsWith("s")) {
    forms.add(value.slice(0, -1));
  }
  if (value.length > 3 && value.endsWith("es")) {
    forms.add(value.slice(0, -2));
  }
  return forms;
}

function roundScore(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}
