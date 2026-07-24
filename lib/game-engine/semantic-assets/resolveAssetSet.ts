import "server-only";

import type {
  DodgeCollectSemanticIntent,
  SemanticDescription,
} from "../../starter-prompts/semanticIntent";
import type {
  SharedAssetCatalogEntry,
  SharedAssetCatalogRole,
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
    jointCandidateCountBySlot: Record<SemanticAssetSlotName, number>;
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

export type ResolveSemanticAssetSetRequest = {
  intent: DodgeCollectSemanticIntent;
  catalog: readonly SharedAssetCatalogEntry[];
  vectorsByCatalogEntryId: ReadonlyMap<string, readonly number[]>;
  queryVectors: Record<SemanticAssetSlotName, readonly number[]>;
};

type RankedCandidate = {
  entry: SharedAssetCatalogEntry;
  score: number;
  components: SemanticAssetScoreComponents;
};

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
  environment: 0.32,
  player: 0.34,
  collectible: 0.34,
  hazard: 0.34,
};

const MAX_GLOBAL_CANDIDATES_PER_SLOT = 6;
const MAX_COHERENT_PACKS = 10;
const PACK_COHERENCE_BONUS = 0.02;

export function resolveSemanticAssetSet({
  intent,
  catalog,
  vectorsByCatalogEntryId,
  queryVectors,
}: ResolveSemanticAssetSetRequest): SemanticAssetSetResolution {
  const themeTerms = descriptionTerms(intent.theme);
  const rankedBySlot = Object.fromEntries(
    SEMANTIC_ASSET_SLOTS.map((slot) => {
      const terms = descriptionTerms(intent[slot]);
      const candidates = catalog
        .filter((entry) => isCompatible(entry, slot))
        .map((entry) => {
          const components = candidateScoreComponents({
            entry,
            terms,
            themeTerms,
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
  const coherentPackIds = selectCoherentPackIds(
    allConfidentCandidatesBySlot,
  );
  const confidentCandidatesBySlot = Object.fromEntries(
    SEMANTIC_ASSET_SLOTS.map((slot) => [
      slot,
      retainJointCandidates(
        allConfidentCandidatesBySlot[slot],
        coherentPackIds,
      ),
    ]),
  ) as Record<SemanticAssetSlotName, RankedCandidate[]>;
  const chosen = chooseCoherentSet(confidentCandidatesBySlot);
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
      jointCandidateCountBySlot: Object.fromEntries(
        SEMANTIC_ASSET_SLOTS.map((slot) => [
          slot,
          confidentCandidatesBySlot[slot].length,
        ]),
      ) as Record<SemanticAssetSlotName, number>,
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

function retainJointCandidates(
  rankedCandidates: readonly RankedCandidate[],
  coherentPackIds: ReadonlySet<string>,
): RankedCandidate[] {
  const retainedById = new Map(
    rankedCandidates
      .slice(0, MAX_GLOBAL_CANDIDATES_PER_SLOT)
      .map((candidate) => [candidate.entry.id, candidate]),
  );
  const representedPacks = new Set(
    [...retainedById.values()].map((candidate) => candidate.entry.packId),
  );
  for (const candidate of rankedCandidates) {
    if (
      !coherentPackIds.has(candidate.entry.packId) ||
      representedPacks.has(candidate.entry.packId)
    ) {
      continue;
    }
    representedPacks.add(candidate.entry.packId);
    retainedById.set(candidate.entry.id, candidate);
  }
  return [...retainedById.values()].sort(compareRankedCandidates);
}

function selectCoherentPackIds(
  rankedBySlot: Record<SemanticAssetSlotName, RankedCandidate[]>,
): Set<string> {
  const bestByPackAndSlot = new Map<
    string,
    Partial<Record<SemanticAssetSlotName, RankedCandidate>>
  >();
  for (const slot of SEMANTIC_ASSET_SLOTS) {
    for (const candidate of rankedBySlot[slot]) {
      const bySlot = bestByPackAndSlot.get(candidate.entry.packId) ?? {};
      if (!bySlot[slot]) bySlot[slot] = candidate;
      bestByPackAndSlot.set(candidate.entry.packId, bySlot);
    }
  }

  return new Set(
    [...bestByPackAndSlot.entries()]
      .map(([packId, bySlot]) => {
        const candidates = SEMANTIC_ASSET_SLOTS.flatMap((slot) =>
          bySlot[slot] ? [bySlot[slot]] : [],
        );
        return {
          packId,
          potential:
            candidates.reduce((sum, candidate) => sum + candidate.score, 0) +
            coherenceBonus(candidates),
        };
      })
      .sort(
        (left, right) =>
          right.potential - left.potential ||
          left.packId.localeCompare(right.packId),
      )
      .slice(0, MAX_COHERENT_PACKS)
      .map(({ packId }) => packId),
  );
}

function isCompatible(
  entry: SharedAssetCatalogEntry,
  slot: SemanticAssetSlotName,
): boolean {
  if (
    entry.usageEligibility !== "internal-prototype" ||
    entry.styleContract !== "pixi-overhead-arcade-v1" ||
    !entry.roles.includes(SLOT_ROLES[slot])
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
  queryVector,
  entryVector,
}: {
  entry: SharedAssetCatalogEntry;
  terms: string[];
  themeTerms: string[];
  queryVector: readonly number[];
  entryVector: readonly number[] | undefined;
}): SemanticAssetScoreComponents {
  const aliases = [...entry.aliases, ...entry.tags, entry.id].map(normalize);
  const lexical = Math.max(
    ...terms.map((term) => lexicalSimilarity(term, aliases)),
    0,
  );
  const vector = entryVector ? normalizedCosine(queryVector, entryVector) : 0;
  const packTheme = lexicalSimilarity(themeTerms.join(" "), [
    normalize(entry.packId),
    ...aliases,
  ]);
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
): number {
  const normalizedTerm = normalize(term);
  if (!normalizedTerm) return 0;
  if (candidateTerms.some((candidate) => candidate === normalizedTerm))
    return 1;
  const requestedTokens = tokens(normalizedTerm);
  return Math.max(
    ...candidateTerms.map((candidate) => {
      const candidateTokens = tokens(candidate);
      const overlap = requestedTokens.filter((token) =>
        candidateTokens.some((candidateToken) =>
          sameWord(token, candidateToken),
        ),
      ).length;
      return (
        overlap / Math.max(requestedTokens.length, candidateTokens.length, 1)
      );
    }),
    0,
  );
}

function chooseCoherentSet(
  rankedBySlot: Record<SemanticAssetSlotName, RankedCandidate[]>,
): Partial<Record<SemanticAssetSlotName, RankedCandidate>> {
  let best: Partial<Record<SemanticAssetSlotName, RankedCandidate>> | null =
    null;
  let bestScore = Number.NEGATIVE_INFINITY;
  let bestKey = "";

  const visit = (
    index: number,
    selected: Partial<Record<SemanticAssetSlotName, RankedCandidate>>,
  ) => {
    if (index === SEMANTIC_ASSET_SLOTS.length) {
      const selectedCandidates = SEMANTIC_ASSET_SLOTS.flatMap((slot) =>
        selected[slot] ? [selected[slot]] : [],
      );
      const score =
        selectedCandidates.reduce(
          (sum, candidate) => sum + candidate.score,
          0,
        ) + coherenceBonus(selectedCandidates);
      const key = SEMANTIC_ASSET_SLOTS.map(
        (slot) => selected[slot]?.entry.id ?? "",
      ).join("|");
      if (score > bestScore || (score === bestScore && key < bestKey)) {
        best = { ...selected };
        bestScore = score;
        bestKey = key;
      }
      return;
    }
    const slot = SEMANTIC_ASSET_SLOTS[index];
    const candidates = rankedBySlot[slot];
    if (candidates.length === 0) {
      visit(index + 1, selected);
      return;
    }
    for (const candidate of candidates) {
      selected[slot] = candidate;
      visit(index + 1, selected);
      delete selected[slot];
    }
  };
  visit(0, {});

  return best ?? {};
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
  return (Math.max(-1, Math.min(1, cosine)) + 1) / 2;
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

function sameWord(left: string, right: string): boolean {
  if (left === right) return true;
  return morphologicalForms(left).has(right);
}

function morphologicalForms(value: string): Set<string> {
  const forms = new Set([value]);
  if (value.length > 3 && value.endsWith("ies")) {
    forms.add(`${value.slice(0, -3)}y`);
  }
  if (value.length > 2 && value.endsWith("s")) {
    forms.add(value.slice(0, -1));
  }
  if (value.length > 3 && value.endsWith("es")) {
    forms.add(value.slice(0, -2));
  }
  if (value.length > 4 && value.endsWith("ed")) {
    forms.add(value.slice(0, -1));
    forms.add(value.slice(0, -2));
  }
  if (value.length > 4 && value.endsWith("ing")) {
    const base = value.slice(0, -3);
    forms.add(base);
    forms.add(`${base}e`);
    if (base.at(-1) === base.at(-2)) forms.add(base.slice(0, -1));
  }
  return forms;
}

function roundScore(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}
