import type {
  SharedAssetAnimationContract,
  SharedAssetCatalogEntry,
  SharedAssetCatalogRole,
  SharedAssetStyleContract,
  SharedAssetUsageEligibility,
} from "./assetCatalog";
import { findSharedAssetCatalogEntries } from "./assets";

export type SharedAssetSelectionSlot = {
  id: string;
  role: SharedAssetCatalogRole;
  required: boolean;
  requiredTags?: string[];
  requiredAnyTags?: string[];
  explicitIntentTerms?: string[];
  compatibleAnimation?: {
    kind: SharedAssetAnimationContract["kind"];
    requiredState: string;
    requiredDirection?: string;
  };
};

export type SharedAssetSelectionRequest = {
  styleContract: SharedAssetStyleContract;
  templateId: string;
  ageBand: "5-7" | "8-10" | "11-13" | "14-17";
  stableSeed: string;
  usageScope: SharedAssetUsageEligibility;
  intentTerms: string[];
  slots: SharedAssetSelectionSlot[];
};

export type SharedAssetSelectionResult = {
  preferredPackId: string | null;
  selectedBySlot: Record<string, SharedAssetCatalogEntry>;
  unmatchedRequiredSlots: string[];
};

type SlotCandidates = {
  slot: SharedAssetSelectionSlot;
  candidates: SharedAssetCatalogEntry[];
};

type RankedValue<T> = {
  value: T;
  score: readonly number[];
  stableRank: number;
};

const supplementalPackIntentTerms: Record<string, string[]> = {
  "star-catcher-arcade-pack": ["space"],
};

export const selectSharedAssetSet = (
  request: SharedAssetSelectionRequest,
): SharedAssetSelectionResult => {
  const slotsWithCandidates = request.slots.map((slot) => ({
    slot,
    candidates: findCompatibleCandidates(request, slot),
  }));
  const preferredPackId = selectPreferredPack(request, slotsWithCandidates);
  const selectedBySlot: Record<string, SharedAssetCatalogEntry> = {};
  const unmatchedRequiredSlots: string[] = [];

  for (const { slot, candidates } of slotsWithCandidates) {
    const selected = selectSlotCandidate(
      request,
      slot,
      candidates,
      preferredPackId,
    );
    if (selected) {
      selectedBySlot[slot.id] = selected;
    } else if (slot.required) {
      unmatchedRequiredSlots.push(slot.id);
    }
  }

  return {
    preferredPackId,
    selectedBySlot,
    unmatchedRequiredSlots,
  };
};

const findCompatibleCandidates = (
  request: SharedAssetSelectionRequest,
  slot: SharedAssetSelectionSlot,
): SharedAssetCatalogEntry[] =>
  findSharedAssetCatalogEntries({
    role: slot.role,
    styleContract: request.styleContract,
  })
    .filter((entry) => entry.usageEligibility === request.usageScope)
    .filter((entry) => hasRequiredTags(entry, slot.requiredTags))
    .filter((entry) => hasAnyRequiredTag(entry, slot.requiredAnyTags))
    .filter((entry) =>
      hasCompatibleAnimation(entry.animationContract, slot.compatibleAnimation),
    );

const hasRequiredTags = (
  entry: SharedAssetCatalogEntry,
  requiredTags: string[] | undefined,
): boolean => {
  if (!requiredTags?.length) {
    return true;
  }

  const candidateTags = normalizedTagTerms(entry.tags);
  return requiredTags
    .map(normalizePhrase)
    .filter(Boolean)
    .every((tag) => candidateTags.has(tag));
};

const hasAnyRequiredTag = (
  entry: SharedAssetCatalogEntry,
  requiredAnyTags: string[] | undefined,
): boolean => {
  if (!requiredAnyTags?.length) {
    return true;
  }

  const candidateTags = normalizedTagTerms(entry.tags);
  return requiredAnyTags
    .map(normalizePhrase)
    .filter(Boolean)
    .some((tag) => candidateTags.has(tag));
};

const hasCompatibleAnimation = (
  contract: SharedAssetAnimationContract | undefined,
  required: SharedAssetSelectionSlot["compatibleAnimation"],
): boolean => {
  if (!required) {
    return true;
  }
  if (!contract || contract.kind !== required.kind) {
    return false;
  }
  if (!contract.states.includes(required.requiredState)) {
    return false;
  }

  return (
    !required.requiredDirection ||
    contract.directions.includes(required.requiredDirection)
  );
};

const selectPreferredPack = (
  request: SharedAssetSelectionRequest,
  slotsWithCandidates: SlotCandidates[],
): string | null => {
  const supportingSlots = slotsWithCandidates.filter(
    ({ slot }) => normalizeTerms(slot.explicitIntentTerms ?? []).length === 0,
  );
  const packIds = [
    ...new Set(
      supportingSlots.flatMap(({ candidates }) =>
        candidates.map((entry) => entry.packId),
      ),
    ),
  ];
  if (packIds.length === 0) {
    return null;
  }

  const rankedPacks = packIds.map((packId) => {
    const requiredCoverage = supportingSlots.filter(
      ({ slot, candidates }) =>
        slot.required && candidates.some((entry) => entry.packId === packId),
    ).length;
    const optionalCoverage = supportingSlots.filter(
      ({ slot, candidates }) =>
        !slot.required && candidates.some((entry) => entry.packId === packId),
    ).length;
    const explicitCoreCoverage = slotsWithCandidates.filter(
      ({ slot, candidates }) =>
        slot.role !== "arcade-player-object" &&
        slot.role !== "player-character" &&
        normalizeTerms(slot.explicitIntentTerms ?? []).length > 0 &&
        candidates.some(
          (entry) =>
            entry.packId === packId &&
            scoreExplicitIntent(entry, slot.explicitIntentTerms).some(
              (score) => score > 0,
            ),
        ),
    ).length;
    const entries = supportingSlots.flatMap(({ candidates }) =>
      candidates.filter((entry) => entry.packId === packId),
    );
    const themeScore = scorePackTheme(entries, request.intentTerms);

    return {
      value: packId,
      score: [
        requiredCoverage,
        explicitCoreCoverage,
        themeScore,
        optionalCoverage,
      ],
      stableRank: stableRank(request, "preferred-pack", packIds, packId),
    };
  });

  return selectHighestRanked(rankedPacks)?.value ?? null;
};

const scorePackTheme = (
  entries: SharedAssetCatalogEntry[],
  intentTerms: string[],
): number => {
  const intentTokens = new Set(tokenizeTerms(intentTerms));
  const packTokens = new Set(
    entries.flatMap((entry) =>
      tokenizeTerms([
        entry.packId,
        ...(supplementalPackIntentTerms[entry.packId] ?? []),
        ...entry.tags,
        ...entry.aliases,
      ]),
    ),
  );

  return (
    [...intentTokens].filter((token) => packTokens.has(token)).length * 100
  );
};

const selectSlotCandidate = (
  request: SharedAssetSelectionRequest,
  slot: SharedAssetSelectionSlot,
  candidates: SharedAssetCatalogEntry[],
  preferredPackId: string | null,
): SharedAssetCatalogEntry | undefined => {
  if (candidates.length === 0) {
    return undefined;
  }

  const explicitRanked = candidates.map((entry) => ({
    value: entry,
    score: scoreExplicitIntentForRanking(entry, slot.explicitIntentTerms),
    stableRank: stableRank(
      request,
      stableSlotScope(slot),
      candidates.map((candidate) => candidate.id),
      entry.id,
    ),
  }));
  const explicitMatch = selectHighestRanked(explicitRanked);
  if (
    normalizeTerms(slot.explicitIntentTerms ?? []).length > 0 &&
    !hasKnownExplicitIntentCandidate(request, slot)
  ) {
    return undefined;
  }
  if (explicitMatch?.score.some((score) => score > 0)) {
    return explicitMatch.value;
  }

  const preferredCandidates = preferredPackId
    ? candidates.filter((entry) => entry.packId === preferredPackId)
    : [];
  if (
    !slot.required &&
    !slot.explicitIntentTerms?.length &&
    preferredPackId &&
    preferredCandidates.length === 0
  ) {
    return undefined;
  }
  const fallbackCandidates =
    preferredCandidates.length > 0 ? preferredCandidates : candidates;
  const rankedFallbacks = fallbackCandidates.map((entry) => ({
    value: entry,
    score: scoreGeneralIntent(entry, request.intentTerms),
    stableRank: stableRank(
      request,
      stableSlotScope(slot),
      fallbackCandidates.map((candidate) => candidate.id),
      entry.id,
    ),
  }));

  return selectHighestRanked(rankedFallbacks)?.value;
};

const hasKnownExplicitIntentCandidate = (
  request: SharedAssetSelectionRequest,
  slot: SharedAssetSelectionSlot,
): boolean =>
  findSharedAssetCatalogEntries({
    role: slot.role,
    styleContract: request.styleContract,
  })
    .filter((entry) => entry.usageEligibility === request.usageScope)
    .some((entry) =>
      scoreExplicitIntent(entry, slot.explicitIntentTerms).some(
        (score) => score > 0,
      ),
    );

const scoreExplicitIntent = (
  entry: SharedAssetCatalogEntry,
  intentTerms: string[] | undefined,
): readonly number[] => {
  if (!intentTerms?.length) {
    return [0, 0, 0];
  }

  return scoreExplicitIntentPhrases(entry, normalizeTerms(intentTerms));
};

const scoreExplicitIntentForRanking = (
  entry: SharedAssetCatalogEntry,
  intentTerms: string[] | undefined,
): readonly number[] => {
  if (!intentTerms?.length) {
    return [0, 0, 0];
  }

  return scoreExplicitIntentPhrases(
    entry,
    normalizeExplicitIntentTerms(intentTerms),
  );
};

const scoreExplicitIntentPhrases = (
  entry: SharedAssetCatalogEntry,
  phrases: string[],
): readonly number[] => {
  const aliases = new Set(entry.aliases.map(normalizePhrase));
  const tags = new Set(entry.tags.map(normalizePhrase));
  const exactAliasMatches = phrases.filter((phrase) =>
    aliases.has(phrase),
  ).length;
  const exactTagMatches = phrases.filter((phrase) => tags.has(phrase)).length;
  const candidateTokens = new Set(
    tokenizeTerms([entry.id, ...entry.tags, ...entry.aliases]),
  );
  const intentTokens = new Set(
    phrases.flatMap((phrase) => phrase.split(" ").filter(Boolean)),
  );
  const tokenOverlap = [...intentTokens].filter((token) =>
    candidateTokens.has(token),
  ).length;

  return [exactAliasMatches, exactTagMatches, tokenOverlap];
};

const scoreGeneralIntent = (
  entry: SharedAssetCatalogEntry,
  intentTerms: string[],
): readonly number[] => {
  const candidateTokens = new Set(
    tokenizeTerms([entry.packId, ...entry.tags, ...entry.aliases]),
  );
  return [
    tokenizeTerms(intentTerms).filter((token) => candidateTokens.has(token))
      .length,
  ];
};

const selectHighestRanked = <T>(
  rankedValues: RankedValue<T>[],
): RankedValue<T> | undefined =>
  [...rankedValues].sort(
    (left, right) =>
      compareScores(right.score, left.score) ||
      left.stableRank - right.stableRank,
  )[0];

const compareScores = (
  left: readonly number[],
  right: readonly number[],
): number => {
  const dimensions = Math.max(left.length, right.length);
  for (let index = 0; index < dimensions; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
};

const stableSlotScope = (slot: SharedAssetSelectionSlot): string =>
  [
    slot.id,
    normalizeTerms(slot.explicitIntentTerms ?? [])
      .sort()
      .join("|"),
  ].join("|");

const stableRank = (
  request: SharedAssetSelectionRequest,
  scope: string,
  candidateIds: string[],
  candidateId: string,
): number =>
  hashString(
    [
      request.templateId,
      request.ageBand,
      request.stableSeed,
      normalizeTerms(request.intentTerms).sort().join("|"),
      scope,
      [...candidateIds].sort().join("|"),
      candidateId,
    ].join("\u0000"),
  );

const normalizeTerms = (terms: string[]): string[] => [
  ...new Set(terms.map(normalizePhrase).filter(Boolean)),
];

const normalizeExplicitIntentTerms = (terms: string[]): string[] => [
  ...new Set(
    normalizeTerms(terms).flatMap((phrase) => [
      phrase,
      singularizeLastPhraseToken(phrase),
    ]),
  ),
];

const singularizeLastPhraseToken = (phrase: string): string => {
  const tokens = phrase.split(" ");
  const lastToken = tokens.at(-1);
  if (!lastToken) {
    return phrase;
  }

  const singular = lastToken.endsWith("ies")
    ? `${lastToken.slice(0, -3)}y`
    : lastToken.endsWith("s") && !lastToken.endsWith("ss")
      ? lastToken.slice(0, -1)
      : lastToken;
  return [...tokens.slice(0, -1), singular].join(" ");
};

const tokenizeTerms = (terms: string[]): string[] =>
  normalizeTerms(terms).flatMap((term) => term.split(" ").filter(Boolean));

const normalizedTagTerms = (tags: string[]): Set<string> => {
  const phrases = tags.map(normalizePhrase).filter(Boolean);
  return new Set([
    ...phrases,
    ...phrases.flatMap((phrase) => phrase.split(" ").filter(Boolean)),
  ]);
};

const normalizePhrase = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

const hashString = (value: string): number => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};
