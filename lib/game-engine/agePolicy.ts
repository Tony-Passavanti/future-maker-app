import { normalizeGameDocument } from "./document";
import type {
  DomainOperation,
  DomainOperationEnvelope,
} from "./domainOperations";
import type {
  GameDocument,
  GameDocumentIssue,
  GameEntity,
  GameSystem,
} from "./types";
import type { StarterPromptAgeBand } from "../starter-prompts/types";

export const YOUNG_ARCADE_DIFFICULTY = {
  preset: "easy",
  speedMultiplier: 0.75,
  spawnRateMultiplier: 0.8,
} as const;

export const YOUNG_ARCADE_POLICY_GUIDANCE =
  "I kept this game comfortable and easy to follow.";

export type PreparedAgePolicyDocument =
  | { ok: true; document: GameDocument }
  | { ok: false; error: string; issues?: GameDocumentIssue[] };

export function prepareDocumentForAgePolicy({
  candidate,
  currentDocument,
  ageBand,
  trustedInitialDocument,
  trustedHazardTypeAdditionDocument,
  trustedHistoricalDocument,
}: {
  candidate: GameDocument;
  currentDocument: GameDocument | null;
  ageBand: StarterPromptAgeBand;
  trustedInitialDocument?: GameDocument | null;
  trustedHazardTypeAdditionDocument?: GameDocument | null;
  trustedHistoricalDocument?: GameDocument | null;
}): PreparedAgePolicyDocument {
  const normalizedCandidate = normalizeGameDocument(candidate);
  if (!normalizedCandidate.ok) {
    return {
      ok: false,
      error: "Invalid game document.",
      issues: normalizedCandidate.issues,
    };
  }
  if (ageBand !== "5-7") {
    return { ok: true, document: normalizedCandidate.document };
  }

  const candidateArcade = findArcadeSystem(normalizedCandidate.document);
  if (!currentDocument) {
    if (!candidateArcade) {
      return { ok: true, document: normalizedCandidate.document };
    }
    const normalizedTrusted = trustedInitialDocument
      ? normalizeGameDocument(trustedInitialDocument)
      : null;
    if (
      !normalizedTrusted?.ok ||
      !isCompleteYoungArcadeDocument(normalizedTrusted.document) ||
      !documentsMatch(normalizedCandidate.document, normalizedTrusted.document)
    ) {
      return { ok: false, error: "Could not verify this game's age settings." };
    }
    return { ok: true, document: normalizedTrusted.document };
  }

  const normalizedCurrent = normalizeGameDocument(currentDocument);
  if (!normalizedCurrent.ok) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  const currentArcade = findArcadeSystem(normalizedCurrent.document);
  if (Boolean(candidateArcade) !== Boolean(currentArcade)) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  if (!candidateArcade && !currentArcade) {
    return { ok: true, document: normalizedCandidate.document };
  }
  const normalizedTrustedAddition = trustedHazardTypeAdditionDocument
    ? normalizeGameDocument(trustedHazardTypeAdditionDocument)
    : null;
  const trustedAddition =
    normalizedTrustedAddition?.ok &&
    documentsMatch(
      normalizedCandidate.document,
      normalizedTrustedAddition.document,
    )
      ? normalizedTrustedAddition.document
      : null;
  const normalizedTrustedHistorical = trustedHistoricalDocument
    ? normalizeGameDocument(trustedHistoricalDocument)
    : null;
  const trustedHistorical =
    normalizedTrustedHistorical?.ok &&
    documentsMatch(
      normalizedCandidate.document,
      normalizedTrustedHistorical.document,
    )
      ? normalizedTrustedHistorical.document
      : null;
  const protectedResult = restoreProtectedYoungGeometry(
    normalizedCandidate.document,
    normalizedCurrent.document,
    trustedAddition,
    trustedHistorical,
  );
  if (!protectedResult.ok) {
    return protectedResult;
  }

  const protectedArcade = findArcadeSystem(protectedResult.document);
  if (!protectedArcade) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  protectedArcade.difficulty = { ...YOUNG_ARCADE_DIFFICULTY };
  if (protectedArcade.hazards) {
    const safeTypeWeights =
      protectedArcade.hazards.types.length > 1
        ? Object.fromEntries(
            Object.entries(protectedArcade.hazards.tuning?.types ?? {}).flatMap(
              ([hazardTypeId, tuning]) =>
                tuning.spawnWeight === undefined
                  ? []
                  : [[hazardTypeId, { spawnWeight: tuning.spawnWeight }]],
            ),
          )
        : {};
    protectedArcade.hazards.tuning = {
      maxConcurrent: 1,
      movementVariety: "straight-only",
      ...(Object.keys(safeTypeWeights).length === 0
        ? {}
        : { types: safeTypeWeights }),
    };
  }
  for (const entity of protectedResult.document.scenes.flatMap(
    (scene) => scene.entities,
  )) {
    if (entity.kind === "player" && entity.components.playerControl) {
      entity.components.playerControl.speed = 220;
    }
  }

  const normalizedProtected = normalizeGameDocument(protectedResult.document);
  if (
    !normalizedProtected.ok ||
    !isCompleteYoungArcadeDocument(normalizedProtected.document)
  ) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  return { ok: true, document: normalizedProtected.document };
}

export function filterDomainOperationsForAgePolicy(
  envelope: DomainOperationEnvelope,
  ageBand: StarterPromptAgeBand,
  authoritativeDocument: GameDocument,
): {
  envelope: DomainOperationEnvelope | null;
  blocked: boolean;
  guidance?: string;
} {
  if (ageBand !== "5-7" || !findArcadeSystem(authoritativeDocument)) {
    return { envelope, blocked: false };
  }
  const operations = envelope.operations.filter(
    (operation) => !isYoungProtectedOperation(operation, authoritativeDocument),
  );
  const blocked = operations.length !== envelope.operations.length;
  return {
    envelope:
      operations.length === 0
        ? null
        : { schemaVersion: envelope.schemaVersion, operations },
    blocked,
    ...(blocked ? { guidance: YOUNG_ARCADE_POLICY_GUIDANCE } : {}),
  };
}

function isYoungProtectedOperation(
  operation: DomainOperation,
  authoritativeDocument: GameDocument,
): boolean {
  switch (operation.type) {
    case "make-player-move-faster":
    case "set-arcade-difficulty":
    case "change-arcade-difficulty":
    case "set-arcade-hazard-concurrency":
    case "change-arcade-hazard-concurrency":
    case "set-arcade-hazard-frequency":
    case "change-arcade-hazard-frequency":
    case "set-arcade-hazard-global-speed":
    case "change-arcade-hazard-global-speed":
    case "set-arcade-hazard-type-speed":
    case "change-arcade-hazard-type-speed":
    case "set-arcade-hazard-movement-variety":
    case "set-arcade-hazard-type-motion":
    case "set-arcade-spawn-rate":
      return true;
    case "increase-arcade-hazard-type-abundance":
      return (
        findArcadeSystem(authoritativeDocument)?.hazards?.types.length === 1
      );
    case "make-player-jump-higher":
    case "set-arcade-lives":
    case "set-arcade-timer":
    case "add-arcade-hazard-type":
    case "add-arcade-checkpoint":
    case "set-arcade-object-label":
    case "add-treasure-chest-containing-gem":
    case "add-night-forest-scene":
    case "add-key-door-quest":
    case "add-shared-catalog-decoration":
    case "change-player-avatar-from-catalog":
    case "replace-visual-from-shared-catalog":
    case "apply-shared-catalog-pack":
    case "set-goal-required-existing-item":
    case "set-key-door-support-text":
    case "repair-missing-key-for-goal":
      return false;
  }
}

function restoreProtectedYoungGeometry(
  candidate: GameDocument,
  current: GameDocument,
  trustedHazardTypeAddition: GameDocument | null,
  trustedHistorical: GameDocument | null,
): PreparedAgePolicyDocument {
  const candidateCopy = structuredClone(candidate);
  const candidateArcade = findArcadeSystem(candidateCopy);
  const currentArcade = findArcadeSystem(current);
  if (
    !candidateArcade ||
    !currentArcade ||
    candidateArcade.mode !== currentArcade.mode ||
    Boolean(candidateArcade.hazards) !== Boolean(currentArcade.hazards)
  ) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }

  const trustedAdditionArcade = trustedHazardTypeAddition
    ? findArcadeSystem(trustedHazardTypeAddition)
    : undefined;
  const allowsHazardTypeAddition =
    currentArcade.hazards !== undefined &&
    trustedAdditionArcade?.hazards !== undefined &&
    isOneTrustedHazardTypeAddition(
      currentArcade.hazards,
      trustedAdditionArcade.hazards,
    );
  const allowsHistoricalTopology =
    trustedHistorical !== null &&
    isTrustedHistoricalTopologyRollback(candidateCopy, current);

  if (candidateArcade.hazards && currentArcade.hazards) {
    if (
      !allowsHazardTypeAddition &&
      !allowsHistoricalTopology &&
      (!sameIds(candidateArcade.hazards.types, currentArcade.hazards.types) ||
        !sameHazardPool(
          candidateArcade.hazards.pool,
          currentArcade.hazards.pool,
        ))
    ) {
      return { ok: false, error: "Could not verify this game's age settings." };
    }
    if (!allowsHistoricalTopology) {
      candidateArcade.hazards.seed = currentArcade.hazards.seed;
      candidateArcade.hazards.poolCapacity = allowsHazardTypeAddition
        ? trustedAdditionArcade.hazards!.poolCapacity
        : currentArcade.hazards.poolCapacity;
      candidateArcade.hazards.pool = structuredClone(
        allowsHazardTypeAddition
          ? trustedAdditionArcade.hazards!.pool
          : currentArcade.hazards.pool,
      );
    }
    const currentTypes = new Map(
      currentArcade.hazards.types.map((type) => [type.id, type]),
    );
    for (const candidateType of candidateArcade.hazards.types) {
      const currentType = currentTypes.get(candidateType.id);
      if (
        !currentType &&
        !allowsHazardTypeAddition &&
        !allowsHistoricalTopology
      ) {
        return {
          ok: false,
          error: "Could not verify this game's age settings.",
        };
      }
      if (currentType) {
        candidateType.baseSpeed = currentType.baseSpeed;
        candidateType.speedVariation = currentType.speedVariation;
        candidateType.allowedEntries = [...currentType.allowedEntries];
        candidateType.motionProfiles = [...currentType.motionProfiles];
      }
    }
  }

  const candidateEntities = entitiesById(candidateCopy);
  const currentProtected = protectedEntities(current);
  const candidateProtected = protectedEntities(candidateCopy);
  const trustedProtected = trustedHazardTypeAddition
    ? protectedEntities(trustedHazardTypeAddition)
    : null;
  const newProtectedIds = [...candidateProtected.keys()].filter(
    (id) => !currentProtected.has(id),
  );
  const allowsProtectedAddition =
    trustedProtected !== null &&
    newProtectedIds.length <= 1 &&
    newProtectedIds.every((id) => {
      const candidateEntity = candidateProtected.get(id);
      const trustedEntity = trustedProtected.get(id);
      return (
        candidateEntity !== undefined &&
        trustedEntity !== undefined &&
        protectedRole(candidateEntity) === "avoid" &&
        JSON.stringify(candidateEntity) === JSON.stringify(trustedEntity)
      );
    });
  const trustedReassignedProtectedIds =
    allowsHazardTypeAddition &&
    currentArcade.hazards &&
    trustedAdditionArcade?.hazards
      ? reassignedHazardEntityIds(
          currentArcade.hazards,
          trustedAdditionArcade.hazards,
        )
      : new Set<string>();
  if (
    !allowsHistoricalTopology &&
    ((!allowsProtectedAddition &&
      currentProtected.size !== candidateProtected.size) ||
      [...currentProtected.keys()].some((id) => !candidateProtected.has(id)))
  ) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }

  for (const [id, currentEntity] of currentProtected) {
    const candidateEntity = candidateEntities.get(id);
    if (!candidateEntity && allowsHistoricalTopology) {
      continue;
    }
    if (
      !candidateEntity ||
      protectedRole(candidateEntity) !== protectedRole(currentEntity) ||
      !currentEntity.components.transform ||
      !currentEntity.components.collider ||
      !candidateEntity.components.transform
    ) {
      return { ok: false, error: "Could not verify this game's age settings." };
    }
    if (!trustedReassignedProtectedIds.has(id)) {
      candidateEntity.components.transform.size = {
        ...currentEntity.components.transform.size,
      };
      candidateEntity.components.collider = explicitColliderForGeometry(
        currentEntity.components.collider,
        currentEntity.components.transform.size,
      );
    }
    if (protectedRole(currentEntity) !== "player") {
      candidateEntity.components.spawner = structuredClone(
        currentEntity.components.spawner,
      );
      candidateEntity.components.fallingMotion = structuredClone(
        currentEntity.components.fallingMotion,
      );
      candidateEntity.components.arcadeObject = structuredClone(
        currentEntity.components.arcadeObject,
      );
      candidateEntity.components.hazard = structuredClone(
        currentEntity.components.hazard,
      );
      candidateEntity.components.patrolMotion = structuredClone(
        currentEntity.components.patrolMotion,
      );
    }
  }

  const currentModeExecution = modeExecutionEntities(current);
  const candidateModeExecution = modeExecutionEntities(candidateCopy);
  const newModeExecutionIds = [...candidateModeExecution.keys()].filter(
    (id) => !currentModeExecution.has(id),
  );
  if (
    !allowsHistoricalTopology &&
    (((!allowsProtectedAddition || newModeExecutionIds.length > 1) &&
      currentModeExecution.size !== candidateModeExecution.size) ||
      [...currentModeExecution.keys()].some(
        (id) => !candidateModeExecution.has(id),
      ))
  ) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  for (const [id, currentEntity] of currentModeExecution) {
    const candidateEntity = candidateModeExecution.get(id);
    if (!candidateEntity && allowsHistoricalTopology) {
      continue;
    }
    if (!candidateEntity) {
      return { ok: false, error: "Could not verify this game's age settings." };
    }
    candidateEntity.components.projectileMotion = structuredClone(
      currentEntity.components.projectileMotion,
    );
    candidateEntity.components.patrolMotion = structuredClone(
      currentEntity.components.patrolMotion,
    );
  }

  return { ok: true, document: candidateCopy };
}

function isTrustedHistoricalTopologyRollback(
  candidate: GameDocument,
  current: GameDocument,
): boolean {
  const candidateArcade = findArcadeSystem(candidate);
  const currentArcade = findArcadeSystem(current);
  if (
    !candidateArcade ||
    !currentArcade ||
    candidateArcade.mode !== currentArcade.mode ||
    Boolean(candidateArcade.hazards) !== Boolean(currentArcade.hazards)
  ) {
    return false;
  }
  if (candidateArcade.hazards && currentArcade.hazards) {
    const currentTypeIds = new Set(
      currentArcade.hazards.types.map((type) => type.id),
    );
    const currentPoolEntityIds = new Set(
      currentArcade.hazards.pool.map((member) => member.entityId),
    );
    if (
      candidateArcade.hazards.poolCapacity >
        currentArcade.hazards.poolCapacity ||
      candidateArcade.hazards.types.some(
        (type) => !currentTypeIds.has(type.id),
      ) ||
      candidateArcade.hazards.pool.some(
        (member) => !currentPoolEntityIds.has(member.entityId),
      )
    ) {
      return false;
    }
  }

  const currentProtectedIds = new Set(protectedEntities(current).keys());
  const currentModeExecutionIds = new Set(
    modeExecutionEntities(current).keys(),
  );
  return (
    [...protectedEntities(candidate).keys()].every((id) =>
      currentProtectedIds.has(id),
    ) &&
    [...modeExecutionEntities(candidate).keys()].every((id) =>
      currentModeExecutionIds.has(id),
    )
  );
}

function isOneTrustedHazardTypeAddition(
  current: NonNullable<ArcadeLoopSystem["hazards"]>,
  trusted: NonNullable<ArcadeLoopSystem["hazards"]>,
): boolean {
  if (
    trusted.types.length !== current.types.length + 1 ||
    trusted.types.length > 3 ||
    current.types.some(
      (type) => !trusted.types.some((candidate) => candidate.id === type.id),
    )
  ) {
    return false;
  }
  const newType = trusted.types.find(
    (type) => !current.types.some((candidate) => candidate.id === type.id),
  );
  if (
    !newType ||
    !trusted.pool.some((member) => member.hazardTypeId === newType.id)
  ) {
    return false;
  }
  const currentEntityIds = new Set(
    current.pool.map((member) => member.entityId),
  );
  const trustedEntityIds = new Set(
    trusted.pool.map((member) => member.entityId),
  );
  if ([...currentEntityIds].some((id) => !trustedEntityIds.has(id))) {
    return false;
  }
  const addedEntityCount = [...trustedEntityIds].filter(
    (id) => !currentEntityIds.has(id),
  ).length;
  const currentTypeByEntityId = new Map(
    current.pool.map((member) => [member.entityId, member.hazardTypeId]),
  );
  const changedExistingMembers = trusted.pool.filter((member) => {
    const currentTypeId = currentTypeByEntityId.get(member.entityId);
    return currentTypeId !== undefined && currentTypeId !== member.hazardTypeId;
  });
  const addedMembers = trusted.pool.filter(
    (member) => !currentTypeByEntityId.has(member.entityId),
  );
  return (
    addedEntityCount <= 1 &&
    changedExistingMembers.every(
      (member) => member.hazardTypeId === newType.id,
    ) &&
    addedMembers.every((member) => member.hazardTypeId === newType.id) &&
    changedExistingMembers.length + addedMembers.length === 1 &&
    trusted.pool.length >= current.pool.length &&
    trusted.pool.length <= current.pool.length + 1 &&
    trusted.poolCapacity === trusted.pool.length
  );
}

function reassignedHazardEntityIds(
  current: NonNullable<ArcadeLoopSystem["hazards"]>,
  trusted: NonNullable<ArcadeLoopSystem["hazards"]>,
): Set<string> {
  const currentTypeByEntityId = new Map(
    current.pool.map((member) => [member.entityId, member.hazardTypeId]),
  );
  return new Set(
    trusted.pool.flatMap((member) => {
      const currentTypeId = currentTypeByEntityId.get(member.entityId);
      return currentTypeId !== undefined &&
        currentTypeId !== member.hazardTypeId
        ? [member.entityId]
        : [];
    }),
  );
}

function documentsMatch(left: GameDocument, right: GameDocument): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function sameIds(
  left: Array<{ id: string }>,
  right: Array<{ id: string }>,
): boolean {
  return (
    left.length === right.length &&
    left.every((item) => right.some((candidate) => candidate.id === item.id))
  );
}

function sameHazardPool(
  left: Array<{ entityId: string; hazardTypeId: string }>,
  right: Array<{ entityId: string; hazardTypeId: string }>,
): boolean {
  return (
    left.length === right.length &&
    left.every((member) =>
      right.some(
        (candidate) =>
          candidate.entityId === member.entityId &&
          candidate.hazardTypeId === member.hazardTypeId,
      ),
    )
  );
}

function explicitColliderForGeometry(
  collider: NonNullable<GameEntity["components"]["collider"]>,
  size: NonNullable<GameEntity["components"]["transform"]>["size"],
): NonNullable<GameEntity["components"]["collider"]> {
  if (collider.shape === "rectangle") {
    return {
      ...structuredClone(collider),
      size: collider.size ? { ...collider.size } : { ...size },
    };
  }
  return {
    ...structuredClone(collider),
    radius: collider.radius ?? Math.min(size.width, size.height) / 2,
  };
}

function isCompleteYoungArcadeDocument(document: GameDocument): boolean {
  const arcade = findArcadeSystem(document);
  if (!arcade) {
    return false;
  }
  if (
    arcade.difficulty?.preset !== YOUNG_ARCADE_DIFFICULTY.preset ||
    arcade.difficulty.speedMultiplier !==
      YOUNG_ARCADE_DIFFICULTY.speedMultiplier ||
    arcade.difficulty.spawnRateMultiplier !==
      YOUNG_ARCADE_DIFFICULTY.spawnRateMultiplier
  ) {
    return false;
  }
  if (usesHazardPool(arcade.mode)) {
    const tuning = arcade.hazards?.tuning;
    if (
      !arcade.hazards ||
      tuning?.maxConcurrent !== 1 ||
      tuning.movementVariety !== "straight-only" ||
      tuning.frequencyMultiplier !== undefined ||
      tuning.globalSpeedMultiplier !== undefined ||
      !hasOnlyYoungSafeHazardTypeTuning(arcade)
    ) {
      return false;
    }
  } else if (arcade.hazards) {
    return false;
  }

  const protectedSet = protectedEntities(document);
  if (protectedSet.size === 0) {
    return false;
  }
  for (const entity of protectedSet.values()) {
    if (entity.kind === "player") {
      if (
        entity.components.playerControl?.speed !== 220 ||
        !hasAlignedExplicitCollider(entity)
      ) {
        return false;
      }
      continue;
    }
    if (!hasAlignedExplicitCollider(entity)) {
      return false;
    }
  }
  return true;
}

function hasOnlyYoungSafeHazardTypeTuning(
  arcade: Extract<GameSystem, { id: "arcade-loop" }>,
): boolean {
  const hazards = arcade.hazards;
  const typeTuning = hazards?.tuning?.types;
  if (!hazards || typeTuning === undefined) {
    return true;
  }
  if (hazards.types.length < 2 || Object.keys(typeTuning).length === 0) {
    return false;
  }
  const configuredTypeIds = new Set(hazards.types.map((type) => type.id));
  return Object.entries(typeTuning).every(
    ([hazardTypeId, tuning]) =>
      configuredTypeIds.has(hazardTypeId) &&
      Number.isInteger(tuning.spawnWeight) &&
      (tuning.spawnWeight ?? 0) >= 1 &&
      (tuning.spawnWeight ?? 0) <= 5 &&
      tuning.speedMultiplier === undefined &&
      tuning.motionProfiles === undefined,
  );
}

function usesHazardPool(mode: ArcadeLoopSystem["mode"]): boolean {
  return mode === "catch-avoid" || mode === "dodge-collect";
}

function modeExecutionEntities(
  document: GameDocument,
): Map<string, GameEntity> {
  return new Map(
    document.scenes
      .flatMap((scene) => scene.entities)
      .filter(
        (entity) =>
          Boolean(entity.components.projectileMotion) ||
          Boolean(entity.components.patrolMotion),
      )
      .map((entity) => [entity.id, entity]),
  );
}

function hasAlignedExplicitCollider(entity: GameEntity): boolean {
  const transform = entity.components.transform;
  const collider = entity.components.collider;
  if (!transform || !collider) {
    return false;
  }
  if (collider.shape === "rectangle") {
    return (
      collider.size?.width === transform.size.width &&
      collider.size.height === transform.size.height
    );
  }
  return (
    collider.radius ===
    Math.min(transform.size.width, transform.size.height) / 2
  );
}

function protectedEntities(document: GameDocument): Map<string, GameEntity> {
  return new Map(
    document.scenes
      .flatMap((scene) => scene.entities)
      .filter((entity) => protectedRole(entity) !== null)
      .map((entity) => [entity.id, entity]),
  );
}

function entitiesById(document: GameDocument): Map<string, GameEntity> {
  return new Map(
    document.scenes
      .flatMap((scene) => scene.entities)
      .map((entity) => [entity.id, entity]),
  );
}

function protectedRole(
  entity: GameEntity,
): "player" | "catch" | "avoid" | null {
  if (entity.kind === "player" && entity.components.playerControl) {
    return "player";
  }
  return entity.components.arcadeObject?.role ?? null;
}

function findArcadeSystem(
  document: GameDocument,
): ArcadeLoopSystem | undefined {
  return document.systems.find(
    (system): system is ArcadeLoopSystem => system.id === "arcade-loop",
  );
}

type ArcadeLoopSystem = Extract<GameSystem, { id: "arcade-loop" }>;
