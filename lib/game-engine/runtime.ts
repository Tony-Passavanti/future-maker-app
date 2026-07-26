import { boundsOverlap, getEntityBounds, type Bounds } from "./collision";
import type {
  GameDocument,
  GameEntity,
  GameRuntimeState,
  GameScene,
  GameSystem,
  HazardEntryEdge,
  HazardMotionProfile,
  Direction,
  RuntimeArcadeHazardMotion,
  RuntimeArcadeSpawnWarning,
  RuntimeStepOptions,
  RuntimeEntityState,
  Size2,
  Vector2,
} from "./types";

export const PLAYER_JUMP_DURATION_MS = 400;
export const ARCADE_SPAWN_WARNING_DURATION_MS = 300;
export const ARCADE_HAZARD_REACTION_MARGIN_MS = 750;
export const ARCADE_HAZARD_HIT_PROTECTION_MS = 750;
export const ARCADE_HAZARD_MIN_SPEED = 30;
export const ARCADE_HAZARD_MAX_SPEED = 500;
const ARCADE_WARNING_RESERVATION_GAP = 16;
const RUNTIME_MAX_STEP_MS = 100;
const ARCADE_HAZARD_CONCURRENCY_BY_DIFFICULTY = {
  "very-easy": 1,
  easy: 1,
  normal: 2,
  hard: 3,
  "very-hard": 5,
} as const;

export const calculateArcadeHazardSpeedBounds = (
  profile: HazardMotionProfile,
  weaveAmplitude = 32,
  weaveFrequency = 0.5,
): { effectiveWeaveAmplitude: number; maximumLinearSpeed: number } => {
  const oscillates = profile === "weave" || profile === "horizontal-sweep";
  if (!oscillates) {
    return {
      effectiveWeaveAmplitude: weaveAmplitude,
      maximumLinearSpeed: ARCADE_HAZARD_MAX_SPEED,
    };
  }

  const angularFrequency = weaveFrequency * Math.PI * 2;
  const maximumOscillationSpeed = Math.sqrt(
    ARCADE_HAZARD_MAX_SPEED ** 2 - ARCADE_HAZARD_MIN_SPEED ** 2,
  );
  const effectiveWeaveAmplitude = Math.min(
    weaveAmplitude,
    maximumOscillationSpeed / angularFrequency,
  );
  const peakOscillationSpeed = effectiveWeaveAmplitude * angularFrequency;

  return {
    effectiveWeaveAmplitude,
    maximumLinearSpeed: Math.max(
      ARCADE_HAZARD_MIN_SPEED,
      Math.sqrt(ARCADE_HAZARD_MAX_SPEED ** 2 - peakOscillationSpeed ** 2),
    ),
  };
};

export const createRuntimeState = (
  document: GameDocument,
): GameRuntimeState => {
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );

  if (!startScene) {
    throw new Error("Cannot create runtime state without a valid start scene.");
  }

  const player = startScene.entities.find((entity) => entity.kind === "player");
  if (!player) {
    throw new Error("Cannot create runtime state without a player entity.");
  }

  const spawn = startScene.spawns[0];
  if (!spawn) {
    throw new Error("Cannot create runtime state without a spawn point.");
  }

  const arcadeSystem = getArcadeLoopSystem(document);

  return {
    status: "ready",
    sceneId: startScene.id,
    playerEntityId: player.id,
    player: {
      position: { ...spawn.position },
      facing: spawn.facing,
      animationState: "idle",
      animationElapsedMs: 0,
      jumpElapsedMs: 0,
    },
    entitiesById: Object.fromEntries(
      document.scenes.flatMap((scene) =>
        scene.entities.map((entity) => [
          entity.id,
          createRuntimeEntityState(
            scene.id,
            entity,
            scene.id === startScene.id && entity.id === player.id
              ? spawn.position
              : undefined,
          ),
        ]),
      ),
    ),
    collectedEntityIds: new Set<string>(),
    collectedItemIds: new Set<string>(),
    openedInteractionIds: new Set<string>(),
    interactionTargetId: null,
    activeDialogueTargetId: null,
    activePrompt: null,
    completed: false,
    ...(arcadeSystem
      ? {
          arcade: {
            score: arcadeSystem.score.start,
            lives: arcadeSystem.lives.start,
            retryCount: 0,
            ...(arcadeSystem.hazards
              ? {
                  hazardScheduleSequence: 0,
                  hazardSpawnRateMultiplier:
                    effectiveArcadeHazardSpawnRateMultiplier(arcadeSystem),
                }
              : {}),
            ...(arcadeSystem.timer
              ? { timerMsRemaining: arcadeSystem.timer.durationMs }
              : {}),
            ...createRuntimeSpawnerState(document),
            ...createRuntimeProjectileState(document),
            ...createRuntimePatrolState(document),
          },
        }
      : {}),
  };
};

const createRuntimeEntityState = (
  sceneId: string,
  entity: GameEntity,
  initialPosition?: Vector2,
): RuntimeEntityState => {
  const transform = entity.components.transform;
  if (!transform) {
    throw new Error(`Cannot initialize entity ${entity.id} without transform.`);
  }
  const spawnerMotion = entity.components.spawner
    ? entity.components.fallingMotion
    : undefined;
  const position =
    initialPosition ??
    (spawnerMotion
      ? { x: spawnerMotion.laneX, y: spawnerMotion.resetY }
      : transform.position);

  return {
    id: entity.id,
    sceneId,
    kind: entity.kind,
    position: { ...position },
    size: { ...transform.size },
    layer: transform.layer,
    active:
      entity.components.spawner || entity.components.projectileMotion
        ? false
        : true,
  };
};

const createRuntimeSpawnerState = (
  document: GameDocument,
): Pick<NonNullable<GameRuntimeState["arcade"]>, "spawners"> => {
  const spawners = Object.fromEntries(
    document.scenes.flatMap((scene) =>
      scene.entities
        .filter((entity) => entity.components.spawner)
        .map((entity) => [
          entity.id,
          {
            elapsedMs: 0,
            sequence: 0,
          },
        ]),
    ),
  );

  return Object.keys(spawners).length > 0 ? { spawners } : {};
};

const createRuntimeProjectileState = (
  document: GameDocument,
): Pick<NonNullable<GameRuntimeState["arcade"]>, "projectiles"> => {
  const projectiles = Object.fromEntries(
    document.scenes.flatMap((scene) =>
      scene.entities
        .filter((entity) => entity.components.projectileMotion)
        .map((entity) => [
          entity.id,
          {
            cooldownMsRemaining: 0,
          },
        ]),
    ),
  );

  return Object.keys(projectiles).length > 0 ? { projectiles } : {};
};

const createRuntimePatrolState = (
  document: GameDocument,
): Pick<NonNullable<GameRuntimeState["arcade"]>, "patrols"> => {
  const patrols = Object.fromEntries(
    document.scenes.flatMap((scene) =>
      scene.entities
        .filter((entity) => entity.components.patrolMotion)
        .map((entity) => [
          entity.id,
          {
            direction: 1 as const,
          },
        ]),
    ),
  );

  return Object.keys(patrols).length > 0 ? { patrols } : {};
};

export const stepRuntime = (
  document: GameDocument,
  runtime: GameRuntimeState,
  options: RuntimeStepOptions,
): GameRuntimeState => {
  const nextRuntime = cloneRuntimeState(runtime);
  const scene = document.scenes.find(
    (candidate) => candidate.id === runtime.sceneId,
  );
  const playerDocumentEntity = scene?.entities.find(
    (entity) => entity.id === runtime.playerEntityId,
  );

  if (!scene || !playerDocumentEntity?.components.playerControl) {
    return nextRuntime;
  }

  const deltaMs = Math.max(0, Math.min(options.deltaMs, RUNTIME_MAX_STEP_MS));

  if (runtime.status === "game-over") {
    if (options.input.retry === true) {
      return createRetriedRuntimeState(document, runtime);
    }
    updateArcadePresentation(nextRuntime, deltaMs);
    clearArcadeHitProtection(nextRuntime);
    clearArcadeWarnings(nextRuntime);
    return nextRuntime;
  }

  if (runtime.completed || runtime.status === "completed") {
    updateArcadePresentation(nextRuntime, deltaMs);
    clearArcadeHitProtection(nextRuntime);
    clearArcadeWarnings(nextRuntime);
    return nextRuntime;
  }

  const playerRuntimeEntity = nextRuntime.entitiesById[runtime.playerEntityId];
  if (!playerRuntimeEntity) {
    return nextRuntime;
  }

  const hitProtectionMsAtStepStart =
    runtime.arcade?.hitProtectionMsRemaining ?? 0;

  nextRuntime.status = "playing";

  updateArcadePresentation(nextRuntime, deltaMs);
  updateArcadeHitProtection(nextRuntime, deltaMs);
  const deltaSeconds = deltaMs / 1000;
  updateArcadeProjectileCooldowns(nextRuntime, deltaMs);
  const movement = normalizeMovement(options.input.moveX, options.input.moveY);
  const distance =
    playerDocumentEntity.components.playerControl.speed * deltaSeconds;
  const maxStepDistance =
    Math.min(playerRuntimeEntity.size.width, playerRuntimeEntity.size.height) /
    2;
  const stepCount = Math.max(1, Math.ceil(distance / maxStepDistance));
  const stepDelta = {
    x: (movement.x * distance) / stepCount,
    y: (movement.y * distance) / stepCount,
  };

  for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) {
    const targetXPosition = {
      x: playerRuntimeEntity.position.x + stepDelta.x,
      y: playerRuntimeEntity.position.y,
    };
    if (
      !collidesWithSolid(scene, nextRuntime, {
        ...playerRuntimeEntity,
        position: targetXPosition,
      })
    ) {
      playerRuntimeEntity.position = targetXPosition;
    }

    const targetYPosition = {
      x: playerRuntimeEntity.position.x,
      y: playerRuntimeEntity.position.y + stepDelta.y,
    };
    if (
      !collidesWithSolid(scene, nextRuntime, {
        ...playerRuntimeEntity,
        position: targetYPosition,
      })
    ) {
      playerRuntimeEntity.position = targetYPosition;
    }
  }

  const activatedSpawnerIds = updateArcadeSpawners(
    document,
    scene,
    nextRuntime,
    deltaMs,
  );
  launchArcadeProjectiles(
    scene,
    nextRuntime,
    playerRuntimeEntity,
    options.input.fire === true,
  );
  const hazardMovementSweeps = updateFallingMotion(
    document,
    scene,
    nextRuntime,
    deltaSeconds,
    activatedSpawnerIds,
  );
  updateProjectileMotion(scene, nextRuntime, deltaSeconds);
  updatePatrolMotion(document, scene, nextRuntime, deltaSeconds);
  const interceptedHazardIds = processArcadeProjectileHits(
    document,
    scene,
    nextRuntime,
  );
  for (const entityId of interceptedHazardIds) {
    hazardMovementSweeps.delete(entityId);
  }
  if (nextRuntime.completed) {
    nextRuntime.player = {
      ...nextRuntime.player,
      position: { ...playerRuntimeEntity.position },
      animationState: "idle",
      animationElapsedMs: 0,
      jumpElapsedMs: 0,
    };
    return nextRuntime;
  }

  processTriggers(
    document,
    scene,
    nextRuntime,
    playerRuntimeEntity,
    options.input.interact,
    hazardMovementSweeps,
    deltaMs,
    hitProtectionMsAtStepStart,
  );
  if (
    nextRuntime.sceneId !== scene.id ||
    nextRuntime.playerEntityId !== playerRuntimeEntity.id
  ) {
    return nextRuntime;
  }

  if (nextRuntime.completed) {
    nextRuntime.player = {
      ...nextRuntime.player,
      position: { ...playerRuntimeEntity.position },
      animationState: "idle",
      animationElapsedMs: 0,
      jumpElapsedMs: 0,
    };
    return nextRuntime;
  }

  applyArcadeTimer(document, nextRuntime, deltaMs);

  if (nextRuntime.completed) {
    nextRuntime.player = {
      ...nextRuntime.player,
      position: { ...playerRuntimeEntity.position },
      animationState: "idle",
      animationElapsedMs: 0,
      jumpElapsedMs: 0,
    };
    return nextRuntime;
  }

  if ((nextRuntime.status as GameRuntimeState["status"]) === "game-over") {
    nextRuntime.player = {
      ...nextRuntime.player,
      position: { ...playerRuntimeEntity.position },
      animationState: "idle",
      animationElapsedMs: 0,
      jumpElapsedMs: 0,
    };
    return nextRuntime;
  }

  syncPlayerState(
    nextRuntime,
    playerRuntimeEntity,
    movement,
    options.input.jump === true,
    deltaMs,
  );

  return nextRuntime;
};

const createRetriedRuntimeState = (
  document: GameDocument,
  runtime: GameRuntimeState,
): GameRuntimeState => {
  const retried = createRuntimeState(document);
  if (retried.arcade && runtime.arcade) {
    retried.arcade.retryCount = runtime.arcade.retryCount + 1;
    if (runtime.arcade.activeCheckpoint) {
      applyCheckpointSpawn(document, retried, runtime.arcade.activeCheckpoint);
      retried.arcade.activeCheckpoint = {
        ...runtime.arcade.activeCheckpoint,
      };
    }
  }

  return retried;
};

const collidesWithSolid = (
  scene: GameScene,
  runtime: GameRuntimeState,
  candidatePlayer: RuntimeEntityState,
): boolean => {
  const entities = scene.entities;
  const playerDocumentEntity = entities.find(
    (entity) => entity.id === candidatePlayer.id,
  );

  if (!playerDocumentEntity) {
    return false;
  }

  const playerBounds = getEntityBounds(candidatePlayer, playerDocumentEntity);
  if (collidesWithBlockedTerrain(scene, playerBounds)) {
    return true;
  }

  return entities.some((entity) => {
    const runtimeEntity = runtime.entitiesById[entity.id];

    if (
      !runtimeEntity ||
      !runtimeEntity.active ||
      entity.id === candidatePlayer.id ||
      !entity.components.solid ||
      entity.components.collider?.isTrigger
    ) {
      return false;
    }

    return boundsOverlap(playerBounds, getEntityBounds(runtimeEntity, entity));
  });
};

const collidesWithBlockedTerrain = (
  scene: GameScene,
  playerBounds: Bounds,
): boolean => {
  const terrain = scene.terrain;
  if (!terrain || terrain.rows.length === 0) {
    return false;
  }

  const minTileX = Math.floor(playerBounds.left / terrain.tileSize);
  const maxTileX = Math.floor((playerBounds.right - 0.001) / terrain.tileSize);
  const minTileY = Math.floor(playerBounds.top / terrain.tileSize);
  const maxTileY = Math.floor((playerBounds.bottom - 0.001) / terrain.tileSize);

  for (let tileY = minTileY; tileY <= maxTileY; tileY += 1) {
    for (let tileX = minTileX; tileX <= maxTileX; tileX += 1) {
      const symbol = terrain.rows[tileY]?.[tileX];
      const paletteEntry = symbol ? terrain.palette[symbol] : undefined;
      if (!paletteEntry?.walkable) {
        return true;
      }
    }
  }

  return false;
};

const normalizeMovement = (x: number, y: number): Vector2 => {
  const length = Math.hypot(x, y);
  if (length === 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: x / length,
    y: y / length,
  };
};

const syncPlayerState = (
  runtime: GameRuntimeState,
  playerRuntimeEntity: RuntimeEntityState,
  movement: Vector2,
  jump: boolean,
  deltaMs: number,
) => {
  const isReadyReset = runtime.status === "ready";
  const wasJumping =
    runtime.player.animationState === "jump" &&
    runtime.player.jumpElapsedMs < PLAYER_JUMP_DURATION_MS;
  const nextJumpElapsedMs =
    wasJumping || jump
      ? Math.min(
          PLAYER_JUMP_DURATION_MS,
          runtime.player.jumpElapsedMs + deltaMs,
        )
      : 0;
  const isJumping =
    !isReadyReset &&
    (wasJumping || jump) &&
    nextJumpElapsedMs < PLAYER_JUMP_DURATION_MS;

  const nextFacing = isReadyReset
    ? runtime.player.facing
    : (directionFromMovement(movement) ?? runtime.player.facing);
  const nextAnimationState = isJumping
    ? "jump"
    : isReadyReset || (movement.x === 0 && movement.y === 0)
      ? "idle"
      : "walk";
  const animationContinues =
    runtime.player.facing === nextFacing &&
    runtime.player.animationState === nextAnimationState;

  runtime.player = {
    ...runtime.player,
    position: { ...playerRuntimeEntity.position },
    facing: nextFacing,
    animationState: nextAnimationState,
    animationElapsedMs: animationContinues
      ? runtime.player.animationElapsedMs + deltaMs
      : 0,
    jumpElapsedMs: isJumping ? nextJumpElapsedMs : 0,
  };
};

const updateArcadeSpawners = (
  document: GameDocument,
  scene: GameScene,
  runtime: GameRuntimeState,
  deltaMs: number,
): Set<string> => {
  const activatedSpawnerIds = new Set<string>();
  const arcadeSystem = getArcadeLoopSystem(document);
  if (!arcadeSystem || !runtime.arcade?.spawners) {
    return activatedSpawnerIds;
  }

  const spawnRateMultiplier = arcadeSystem.difficulty?.spawnRateMultiplier ?? 1;
  const hazardSpawnRateMultiplier =
    effectiveArcadeHazardSpawnRateMultiplier(arcadeSystem);
  rebasePooledHazardTimers(
    document,
    arcadeSystem,
    runtime,
    hazardSpawnRateMultiplier,
  );
  const pooledHazardEntityIds = new Set(
    arcadeSystem.hazards?.pool.map((member) => member.entityId) ?? [],
  );
  const processedPooledHazardIds = new Set<string>();

  for (const entity of scene.entities) {
    const spawner = entity.components.spawner;
    const motion = entity.components.fallingMotion;
    const runtimeEntity = runtime.entitiesById[entity.id];
    const spawnerState = runtime.arcade.spawners[entity.id];
    if (!spawner || !motion || !runtimeEntity || !spawnerState) {
      continue;
    }
    const maxConcurrentObjects =
      spawner.objectRole === "avoid" && arcadeSystem.hazards
        ? Math.min(
            arcadeSystem.hazards.poolCapacity,
            arcadeSystem.hazards.tuning?.maxConcurrent ??
              ARCADE_HAZARD_CONCURRENCY_BY_DIFFICULTY[
                arcadeSystem.difficulty?.preset ?? "normal"
              ],
          )
        : spawner.maxActive;
    const isPooledAvoidSpawner =
      spawner.objectRole === "avoid" && pooledHazardEntityIds.has(entity.id);

    if (runtimeEntity.active) {
      continue;
    }

    if (spawnerState.warning) {
      if (isPooledAvoidSpawner) {
        processedPooledHazardIds.add(entity.id);
      }
      spawnerState.warning.elapsedMs += deltaMs;
      if (spawnerState.warning.elapsedMs < spawnerState.warning.durationMs) {
        continue;
      }

      if (
        countActiveSpawnedObjects(scene, runtime, spawner.objectRole) >=
        maxConcurrentObjects
      ) {
        spawnerState.warning = undefined;
        continue;
      }

      if (
        !hasFairProjectedReactionTime(
          spawnerState.warning,
          runtime.entitiesById[runtime.playerEntityId],
          entity,
          scene.entities.find(
            (candidate) => candidate.id === runtime.playerEntityId,
          ),
        ) ||
        !hasSeparatedWarningReservation(
          spawnerState.warning,
          scene,
          runtime,
          entity.id,
        )
      ) {
        spawnerState.warning = undefined;
        spawnerState.sequence += 1;
        spawnerState.elapsedMs = isPooledAvoidSpawner
          ? 0
          : intervalForSpawner(spawner.intervalMs, spawnRateMultiplier);
        continue;
      }

      runtimeEntity.active = true;
      runtimeEntity.position = { ...spawnerState.warning.startPosition };
      spawnerState.activeMotion = motionFromWarning(spawnerState.warning);
      spawnerState.warning = undefined;
      spawnerState.sequence += 1;
      activatedSpawnerIds.add(entity.id);
      continue;
    }

    spawnerState.elapsedMs += deltaMs;
    const intervalMs = intervalForSpawner(
      spawner.intervalMs,
      spawnRateMultiplier,
    );
    if (isPooledAvoidSpawner) {
      continue;
    }
    if (
      spawnerState.elapsedMs < intervalMs ||
      countReservedSpawnedObjects(scene, runtime, spawner.objectRole) >=
        maxConcurrentObjects
    ) {
      continue;
    }

    spawnerState.elapsedMs %= intervalMs;
    if (spawner.objectRole === "catch") {
      runtimeEntity.active = true;
      runtimeEntity.position = {
        x: chooseSpawnerLane(
          spawner.seed,
          spawnerState.sequence,
          spawner.lanes,
        ),
        y: motion.resetY,
      };
      spawnerState.activeMotion = undefined;
      spawnerState.sequence += 1;
      activatedSpawnerIds.add(entity.id);
      continue;
    }

    const spawnPlan = chooseHazardSpawnPlan(
      entity,
      spawnerState.sequence,
      arcadeSystem.difficulty?.speedMultiplier ?? 1,
      scene,
      runtime,
    );
    if (!spawnPlan) {
      continue;
    }
    const warningAssetId = arcadeSystem.presentation?.hazardWarningAssetId;
    spawnerState.warning = {
      ...spawnPlan,
      ...(warningAssetId ? { assetId: warningAssetId } : {}),
      position: warningPositionForSpawnPlan(spawnPlan, entity, runtimeEntity),
      size: { ...runtimeEntity.size },
      elapsedMs: 0,
      durationMs: ARCADE_SPAWN_WARNING_DURATION_MS,
    };
  }

  schedulePooledHazardWarning(
    arcadeSystem,
    scene,
    runtime,
    hazardSpawnRateMultiplier,
    processedPooledHazardIds,
  );

  return activatedSpawnerIds;
};

const effectiveArcadeHazardSpawnRateMultiplier = (
  arcadeSystem: Extract<GameSystem, { id: "arcade-loop" }>,
): number =>
  (arcadeSystem.difficulty?.spawnRateMultiplier ?? 1) *
  (arcadeSystem.hazards?.tuning?.frequencyMultiplier ?? 1);

const rebasePooledHazardTimers = (
  document: GameDocument,
  arcadeSystem: Extract<GameSystem, { id: "arcade-loop" }>,
  runtime: GameRuntimeState,
  nextMultiplier: number,
): void => {
  const arcade = runtime.arcade;
  const previousMultiplier = arcade?.hazardSpawnRateMultiplier;
  if (!arcade || previousMultiplier === undefined) {
    if (arcade) {
      arcade.hazardSpawnRateMultiplier = nextMultiplier;
    }
    return;
  }
  if (previousMultiplier === nextMultiplier) {
    return;
  }

  for (const member of arcadeSystem.hazards?.pool ?? []) {
    const state = arcade.spawners?.[member.entityId];
    const spawner = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.id === member.entityId)?.components.spawner;
    if (state && spawner) {
      const previousInterval = intervalForSpawner(
        spawner.intervalMs,
        previousMultiplier,
      );
      const nextInterval = intervalForSpawner(
        spawner.intervalMs,
        nextMultiplier,
      );
      state.elapsedMs *= nextInterval / previousInterval;
    }
  }
  arcade.hazardSpawnRateMultiplier = nextMultiplier;
};

type ArcadeLoopSystem = Extract<GameSystem, { id: "arcade-loop" }>;

type DuePooledHazard = {
  entity: GameEntity;
  intervalMs: number;
  hazardTypeId: string;
};

const schedulePooledHazardWarning = (
  arcadeSystem: ArcadeLoopSystem,
  scene: GameScene,
  runtime: GameRuntimeState,
  spawnRateMultiplier: number,
  excludedEntityIds: Set<string>,
): void => {
  const hazards = arcadeSystem.hazards;
  if (!hazards || !runtime.arcade?.spawners) {
    return;
  }

  const due = hazards.pool.flatMap((member): DuePooledHazard[] => {
    const entity = scene.entities.find(
      (candidate) => candidate.id === member.entityId,
    );
    const spawner = entity?.components.spawner;
    const runtimeEntity = runtime.entitiesById[member.entityId];
    const state = runtime.arcade?.spawners?.[member.entityId];
    if (
      !entity ||
      !spawner ||
      spawner.objectRole !== "avoid" ||
      !runtimeEntity ||
      runtimeEntity.active ||
      !state ||
      state.warning ||
      excludedEntityIds.has(member.entityId)
    ) {
      return [];
    }
    const intervalMs = intervalForSpawner(
      spawner.intervalMs,
      spawnRateMultiplier,
    );
    return state.elapsedMs >= intervalMs
      ? [{ entity, intervalMs, hazardTypeId: member.hazardTypeId }]
      : [];
  });
  if (due.length === 0) {
    return;
  }

  const maxConcurrent = Math.min(
    hazards.poolCapacity,
    hazards.tuning?.maxConcurrent ??
      ARCADE_HAZARD_CONCURRENCY_BY_DIFFICULTY[
        arcadeSystem.difficulty?.preset ?? "normal"
      ],
  );
  if (countReservedSpawnedObjects(scene, runtime, "avoid") >= maxConcurrent) {
    for (const candidate of due) {
      consumePooledHazardOpportunity(runtime, candidate);
    }
    runtime.arcade.hazardScheduleSequence =
      (runtime.arcade.hazardScheduleSequence ?? 0) + due.length;
    return;
  }

  let scheduleSequence = runtime.arcade.hazardScheduleSequence ?? 0;
  const compatibleDue = due.filter((candidate) => {
    const profiles = tunedMotionProfilesForPooledMember(hazards, candidate);
    if (profiles === undefined || profiles.length > 0) {
      return true;
    }
    consumePooledHazardOpportunity(runtime, candidate);
    scheduleSequence += 1;
    return false;
  });
  runtime.arcade.hazardScheduleSequence = scheduleSequence;
  if (compatibleDue.length === 0) {
    return;
  }

  const selected = chooseWeightedPooledHazard(
    hazards,
    compatibleDue,
    scheduleSequence,
  );
  const state = runtime.arcade.spawners[selected.entity.id];
  consumePooledHazardOpportunity(runtime, selected, false);
  runtime.arcade.hazardScheduleSequence = scheduleSequence + 1;

  const hazardType = hazards.types.find(
    (candidate) => candidate.id === selected.hazardTypeId,
  );
  const activationSample = seededUnitFraction(
    `${hazards.seed}:${selected.entity.id}:speed`,
    state.sequence,
  );
  const explicitSpeedMultiplier = hazardType
    ? (hazards.tuning?.types?.[hazardType.id]?.speedMultiplier ??
      hazards.tuning?.globalSpeedMultiplier ??
      1)
    : 1;
  const variedBaseSpeed = hazardType
    ? hazardType.baseSpeed *
      explicitSpeedMultiplier *
      calculateArcadeHazardVariationFactor(
        hazardType.speedVariation,
        activationSample,
      )
    : undefined;
  const spawnPlan = chooseHazardSpawnPlan(
    selected.entity,
    state.sequence,
    arcadeSystem.difficulty?.speedMultiplier ?? 1,
    scene,
    runtime,
    variedBaseSpeed,
    tunedMotionProfilesForPooledMember(hazards, selected),
  );
  if (!spawnPlan) {
    state.sequence += 1;
    return;
  }

  const runtimeEntity = runtime.entitiesById[selected.entity.id];
  const warningAssetId = arcadeSystem.presentation?.hazardWarningAssetId;
  state.warning = {
    ...spawnPlan,
    ...(warningAssetId ? { assetId: warningAssetId } : {}),
    position: warningPositionForSpawnPlan(
      spawnPlan,
      selected.entity,
      runtimeEntity,
    ),
    size: { ...runtimeEntity.size },
    elapsedMs: 0,
    durationMs: ARCADE_SPAWN_WARNING_DURATION_MS,
  };
};

const tunedMotionProfilesForPooledMember = (
  hazards: NonNullable<ArcadeLoopSystem["hazards"]>,
  candidate: DuePooledHazard,
): HazardMotionProfile[] | undefined => {
  const hazardType = hazards.types.find(
    (type) => type.id === candidate.hazardTypeId,
  );
  if (
    !hazardType ||
    (hazards.tuning?.movementVariety === undefined &&
      hazards.tuning?.types?.[hazardType.id]?.motionProfiles === undefined)
  ) {
    return undefined;
  }
  const spawner = candidate.entity.components.spawner;
  if (!spawner) {
    return [];
  }
  const memberProfiles = spawner.motionProfiles ?? ["straight"];
  const memberEntries = spawner.allowedEntries ?? ["top"];
  return effectiveArcadeHazardMotionProfiles(
    hazardType.motionProfiles,
    hazards.tuning?.movementVariety,
    hazards.tuning?.types?.[hazardType.id]?.motionProfiles,
  ).filter(
    (profile) =>
      memberProfiles.includes(profile) &&
      memberEntries.some((edge) =>
        supportedProfilesForEdge(edge).includes(profile),
      ),
  );
};

const consumePooledHazardOpportunity = (
  runtime: GameRuntimeState,
  candidate: DuePooledHazard,
  advanceSequence = true,
): void => {
  const state = runtime.arcade!.spawners![candidate.entity.id];
  state.elapsedMs %= candidate.intervalMs;
  if (advanceSequence) {
    state.sequence += 1;
  }
};

const chooseWeightedPooledHazard = (
  hazards: NonNullable<ArcadeLoopSystem["hazards"]>,
  candidates: DuePooledHazard[],
  sequence: number,
): DuePooledHazard => {
  const availableTypes = hazards.types.filter((type) =>
    candidates.some((candidate) => candidate.hazardTypeId === type.id),
  );
  const totalWeight = availableTypes.reduce(
    (total, type) => total + type.spawnWeight,
    0,
  );
  let ticket = (hashSpawnerSeed(hazards.seed) + sequence) % totalWeight;
  const selectedType =
    availableTypes.find((type) => {
      ticket -= type.spawnWeight;
      return ticket < 0;
    }) ?? availableTypes[0];
  const typeCandidates = candidates.filter(
    (candidate) => candidate.hazardTypeId === selectedType.id,
  );
  return (
    typeCandidates[
      (hashSpawnerSeed(`${hazards.seed}:member`) + sequence) %
        typeCandidates.length
    ] ?? typeCandidates[0]
  );
};

const updateArcadePresentation = (
  runtime: GameRuntimeState,
  deltaMs: number,
) => {
  const catchEffect = runtime.arcade?.catchEffect;
  if (!catchEffect) {
    return;
  }

  catchEffect.elapsedMs += deltaMs;
  if (catchEffect.elapsedMs >= catchEffect.durationMs) {
    runtime.arcade!.catchEffect = undefined;
  }
};

const updateArcadeHitProtection = (
  runtime: GameRuntimeState,
  deltaMs: number,
) => {
  if (!runtime.arcade?.hitProtectionMsRemaining) {
    return;
  }

  const remaining = Math.max(
    0,
    runtime.arcade.hitProtectionMsRemaining - deltaMs,
  );
  if (remaining === 0) {
    clearArcadeHitProtection(runtime);
    return;
  }
  runtime.arcade.hitProtectionMsRemaining = remaining;
};

const clearArcadeHitProtection = (runtime: GameRuntimeState) => {
  if (runtime.arcade) {
    delete runtime.arcade.hitProtectionMsRemaining;
  }
};

type HazardMovementSegment = {
  start: Bounds;
  end: Bounds;
  paddingX: number;
  paddingY: number;
};

type HazardMovementSweep = {
  segments: HazardMovementSegment[];
  exactMotion?: {
    motion: RuntimeArcadeHazardMotion;
    startElapsedSeconds: number;
    endElapsedSeconds: number;
    colliderBoundsAtOrigin: Bounds;
  };
};

const positionForActiveHazardMotion = (
  motion: RuntimeArcadeHazardMotion,
  elapsedSeconds: number,
): Vector2 => {
  const position = {
    x: motion.startPosition.x + motion.velocity.x * elapsedSeconds,
    y: motion.startPosition.y + motion.velocity.y * elapsedSeconds,
  };
  const oscillation =
    Math.sin(
      motion.weavePhase + elapsedSeconds * motion.weaveFrequency * Math.PI * 2,
    ) * motion.weaveAmplitude;
  if (motion.profile === "weave") {
    position.x += oscillation;
  } else if (motion.profile === "horizontal-sweep") {
    position.y += oscillation;
  }

  return position;
};

const updateFallingMotion = (
  document: GameDocument,
  scene: GameScene,
  runtime: GameRuntimeState,
  deltaSeconds: number,
  activatedSpawnerIds: Set<string>,
): Map<string, HazardMovementSweep> => {
  const hazardMovementSweeps = new Map<string, HazardMovementSweep>();
  const speedMultiplier =
    getArcadeLoopSystem(document)?.difficulty?.speedMultiplier ?? 1;
  for (const entity of scene.entities) {
    const motion = entity.components.fallingMotion;
    const runtimeEntity = runtime.entitiesById[entity.id];
    if (!motion || !runtimeEntity?.active) {
      continue;
    }

    if (activatedSpawnerIds.has(entity.id)) {
      continue;
    }

    const activeMotion = runtime.arcade?.spawners?.[entity.id]?.activeMotion;
    if (entity.components.spawner && activeMotion) {
      const previousPosition = { ...runtimeEntity.position };
      const previousBounds = getEntityBounds(runtimeEntity, entity);
      const previousElapsedSeconds = activeMotion.elapsedMs / 1_000;
      activeMotion.elapsedMs += deltaSeconds * 1_000;
      const elapsedSeconds = activeMotion.elapsedMs / 1_000;
      const nextPosition = positionForActiveHazardMotion(
        activeMotion,
        elapsedSeconds,
      );
      runtimeEntity.position = nextPosition;
      if (entity.components.spawner.objectRole === "avoid") {
        const oscillates =
          activeMotion.profile === "weave" ||
          activeMotion.profile === "horizontal-sweep";
        const segmentCount = oscillates ? 4 : 1;
        const angularFrequency = activeMotion.weaveFrequency * Math.PI * 2;
        const segmentDuration = deltaSeconds / segmentCount;
        const maximumChordError = oscillates
          ? (activeMotion.weaveAmplitude *
              angularFrequency ** 2 *
              segmentDuration ** 2) /
            8
          : 0;
        const segments: HazardMovementSegment[] = [];
        let segmentStart = previousBounds;
        for (
          let segmentIndex = 1;
          segmentIndex <= segmentCount;
          segmentIndex += 1
        ) {
          const segmentElapsedSeconds =
            previousElapsedSeconds +
            (deltaSeconds * segmentIndex) / segmentCount;
          const segmentPosition = positionForActiveHazardMotion(
            activeMotion,
            segmentElapsedSeconds,
          );
          const segmentEnd = getEntityBounds(
            { ...runtimeEntity, position: segmentPosition },
            entity,
          );
          segments.push({
            start: segmentStart,
            end: segmentEnd,
            paddingX: activeMotion.profile === "weave" ? maximumChordError : 0,
            paddingY:
              activeMotion.profile === "horizontal-sweep"
                ? maximumChordError
                : 0,
          });
          segmentStart = segmentEnd;
        }
        hazardMovementSweeps.set(entity.id, {
          segments,
          ...(oscillates
            ? {
                exactMotion: {
                  motion: {
                    ...activeMotion,
                    startPosition: { ...activeMotion.startPosition },
                    velocity: { ...activeMotion.velocity },
                  },
                  startElapsedSeconds: previousElapsedSeconds,
                  endElapsedSeconds: elapsedSeconds,
                  colliderBoundsAtOrigin: getEntityBounds(
                    { ...runtimeEntity, position: { x: 0, y: 0 } },
                    entity,
                  ),
                },
              }
            : {}),
        });
      }

      if (
        boundsIntersectWorld(runtimeEntity, entity, scene.world.size) ||
        sweptBoundsCrossWorld(
          getEntityExtentBounds(
            { ...runtimeEntity, position: previousPosition },
            entity,
          ),
          getEntityExtentBounds(runtimeEntity, entity),
          scene.world.size,
        )
      ) {
        activeMotion.hasEnteredWorld = true;
      }
      if (
        activeMotion.hasEnteredWorld &&
        boundsHaveCrossedExitEdge(
          runtimeEntity,
          entity,
          scene.world.size,
          activeMotion.exitEdge,
        )
      ) {
        deactivateSpawnedEntity(entity, runtimeEntity, runtime);
      }
      continue;
    }

    const nextY =
      runtimeEntity.position.y + motion.speedY * speedMultiplier * deltaSeconds;
    if (nextY > motion.bottomY) {
      runtimeEntity.position = { x: motion.laneX, y: motion.resetY };
      runtimeEntity.active = entity.components.spawner ? false : true;
      continue;
    }

    runtimeEntity.position = { ...runtimeEntity.position, y: nextY };
  }

  return hazardMovementSweeps;
};

const countActiveSpawnedObjects = (
  scene: GameScene,
  runtime: GameRuntimeState,
  objectRole: "catch" | "avoid",
): number =>
  scene.entities.filter((entity) => {
    const runtimeEntity = runtime.entitiesById[entity.id];
    return (
      entity.components.spawner?.objectRole === objectRole &&
      runtimeEntity?.active
    );
  }).length;

const countReservedSpawnedObjects = (
  scene: GameScene,
  runtime: GameRuntimeState,
  objectRole: "catch" | "avoid",
): number =>
  scene.entities.filter((entity) => {
    const runtimeEntity = runtime.entitiesById[entity.id];
    const spawnerState = runtime.arcade?.spawners?.[entity.id];
    return (
      entity.components.spawner?.objectRole === objectRole &&
      (runtimeEntity?.active || spawnerState?.warning)
    );
  }).length;

const updateArcadeProjectileCooldowns = (
  runtime: GameRuntimeState,
  deltaMs: number,
) => {
  if (!runtime.arcade?.projectiles) {
    return;
  }

  for (const projectile of Object.values(runtime.arcade.projectiles)) {
    projectile.cooldownMsRemaining = Math.max(
      0,
      projectile.cooldownMsRemaining - deltaMs,
    );
  }
};

const launchArcadeProjectiles = (
  scene: GameScene,
  runtime: GameRuntimeState,
  playerRuntimeEntity: RuntimeEntityState,
  fire: boolean,
) => {
  if (!fire || !runtime.arcade?.projectiles) {
    return;
  }

  for (const entity of scene.entities) {
    const projectileMotion = entity.components.projectileMotion;
    const runtimeEntity = runtime.entitiesById[entity.id];
    const projectileState = runtime.arcade.projectiles[entity.id];
    if (!projectileMotion || !runtimeEntity || !projectileState) {
      continue;
    }

    if (
      runtimeEntity.active ||
      projectileState.cooldownMsRemaining > 0 ||
      countActiveProjectiles(scene, runtime) >= projectileMotion.maxActive
    ) {
      continue;
    }

    runtimeEntity.active = true;
    runtimeEntity.position = {
      x: playerRuntimeEntity.position.x + projectileMotion.spawnOffset.x,
      y: playerRuntimeEntity.position.y + projectileMotion.spawnOffset.y,
    };
    projectileState.cooldownMsRemaining = projectileMotion.cooldownMs;
  }
};

const updateProjectileMotion = (
  scene: GameScene,
  runtime: GameRuntimeState,
  deltaSeconds: number,
) => {
  for (const entity of scene.entities) {
    const projectileMotion = entity.components.projectileMotion;
    const runtimeEntity = runtime.entitiesById[entity.id];
    if (!projectileMotion || !runtimeEntity?.active) {
      continue;
    }

    const nextY =
      runtimeEntity.position.y + projectileMotion.speedY * deltaSeconds;
    if (nextY + runtimeEntity.size.height < 0) {
      runtimeEntity.active = false;
      continue;
    }

    runtimeEntity.position = { ...runtimeEntity.position, y: nextY };
  }
};

const updatePatrolMotion = (
  document: GameDocument,
  scene: GameScene,
  runtime: GameRuntimeState,
  deltaSeconds: number,
) => {
  const speedMultiplier =
    getArcadeLoopSystem(document)?.difficulty?.speedMultiplier ?? 1;
  for (const entity of scene.entities) {
    const patrolMotion = entity.components.patrolMotion;
    const runtimeEntity = runtime.entitiesById[entity.id];
    const patrolState = runtime.arcade?.patrols?.[entity.id];
    if (!patrolMotion || !runtimeEntity?.active || !patrolState) {
      continue;
    }

    const coordinate = patrolMotion.axis === "horizontal" ? "x" : "y";
    const nextPosition = { ...runtimeEntity.position };
    let nextDirection = patrolState.direction;
    nextPosition[coordinate] +=
      patrolState.direction *
      patrolMotion.speed *
      speedMultiplier *
      deltaSeconds;

    if (nextPosition[coordinate] > patrolMotion.max) {
      nextPosition[coordinate] = patrolMotion.max;
      nextDirection = -1;
    } else if (nextPosition[coordinate] < patrolMotion.min) {
      nextPosition[coordinate] = patrolMotion.min;
      nextDirection = 1;
    }

    runtimeEntity.position = nextPosition;
    patrolState.direction = nextDirection;
  }
};

const processArcadeProjectileHits = (
  document: GameDocument,
  scene: GameScene,
  runtime: GameRuntimeState,
): Set<string> => {
  const interceptedTargetIds = new Set<string>();
  for (const projectileEntity of scene.entities) {
    const projectileMotion = projectileEntity.components.projectileMotion;
    const projectileRuntime = runtime.entitiesById[projectileEntity.id];
    if (!projectileMotion || !projectileRuntime?.active) {
      continue;
    }

    const projectileBounds = getEntityBounds(
      projectileRuntime,
      projectileEntity,
    );
    for (const targetEntity of scene.entities) {
      const targetRuntime = runtime.entitiesById[targetEntity.id];
      if (
        !targetRuntime?.active ||
        targetEntity.id === projectileEntity.id ||
        targetEntity.components.arcadeObject?.role !==
          projectileMotion.targetRole ||
        !boundsOverlap(
          projectileBounds,
          getEntityBounds(targetRuntime, targetEntity),
        )
      ) {
        continue;
      }

      projectileRuntime.active = false;
      applyArcadeProjectileHit(document, runtime, targetRuntime, targetEntity);
      interceptedTargetIds.add(targetEntity.id);
      if (runtime.completed) {
        return interceptedTargetIds;
      }
      break;
    }
  }

  return interceptedTargetIds;
};

const countActiveProjectiles = (
  scene: GameScene,
  runtime: GameRuntimeState,
): number =>
  scene.entities.filter((entity) => {
    const runtimeEntity = runtime.entitiesById[entity.id];
    return Boolean(entity.components.projectileMotion && runtimeEntity?.active);
  }).length;

const chooseSpawnerLane = (
  seed: string,
  sequence: number,
  lanes: number[],
): number => lanes[(hashSpawnerSeed(seed) + sequence) % lanes.length] ?? 0;

const hashSpawnerSeed = (seed: string): number => {
  let hash = 0;
  for (const character of seed) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }

  return hash;
};

const seededUnitFraction = (seed: string, sequence: number): number => {
  let mixed =
    (hashSpawnerSeed(seed) ^ Math.imul(sequence + 1, 0x9e37_79b9)) >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x21f0_aaad);
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x735a_2d97);
  mixed = (mixed ^ (mixed >>> 15)) >>> 0;
  return mixed / 0x1_0000_0000;
};

export const calculateArcadeHazardVariationFactor = (
  speedVariation: number,
  sample: number,
): number =>
  speedVariation === 0 ? 1 : 1 - speedVariation + 2 * speedVariation * sample;

type HazardSpawnPlan = Omit<
  RuntimeArcadeSpawnWarning,
  "assetId" | "position" | "elapsedMs" | "durationMs"
>;

const intervalForSpawner = (
  intervalMs: number,
  spawnRateMultiplier: number,
): number =>
  Math.max(1, Math.round(intervalMs / Math.max(0.01, spawnRateMultiplier)));

const supportedProfilesForEdge = (
  edge: HazardEntryEdge,
): HazardMotionProfile[] =>
  edge === "top"
    ? ["straight", "diagonal", "weave"]
    : ["straight", "diagonal", "horizontal-sweep"];

const chooseHazardSpawnPlan = (
  entity: GameEntity,
  sequence: number,
  speedMultiplier: number,
  scene: GameScene,
  runtime: GameRuntimeState,
  baseSpeed?: number,
  eligibleMotionProfiles?: HazardMotionProfile[],
): HazardSpawnPlan | null => {
  const spawner = entity.components.spawner;
  const fallingMotion = entity.components.fallingMotion;
  const runtimeEntity = runtime.entitiesById[entity.id];
  if (!spawner || !fallingMotion || !runtimeEntity) {
    return null;
  }

  const entries = spawner.allowedEntries ?? ["top"];
  const profiles = eligibleMotionProfiles ??
    spawner.motionProfiles ?? ["straight"];
  const combinations = entries.flatMap((entryEdge) =>
    profiles
      .filter((profile) =>
        supportedProfilesForEdge(entryEdge).includes(profile),
      )
      .map((profile) => ({ entryEdge, profile })),
  );

  for (
    let attempt = 0;
    attempt < combinations.length * spawner.lanes.length;
    attempt += 1
  ) {
    const combination =
      combinations[(sequence + attempt) % combinations.length];
    if (!combination) {
      continue;
    }
    const lane = chooseSpawnerLane(
      spawner.seed,
      sequence + Math.floor(attempt / combinations.length),
      spawner.lanes,
    );
    const plan = createHazardSpawnPlan(
      combination.entryEdge,
      combination.profile,
      lane,
      entity,
      runtimeEntity,
      (baseSpeed ?? fallingMotion.speedY) * speedMultiplier,
      spawner.weaveAmplitude ?? 32,
      spawner.weaveFrequency ?? 0.5,
      scene.world.size,
    );
    if (
      spawner.objectRole !== "avoid" ||
      (hasFairProjectedReactionTime(
        plan,
        runtime.entitiesById[runtime.playerEntityId],
        entity,
        scene.entities.find(
          (candidate) => candidate.id === runtime.playerEntityId,
        ),
      ) &&
        hasSeparatedWarningReservation(plan, scene, runtime, entity.id))
    ) {
      return plan;
    }
  }

  return null;
};

export const effectiveArcadeHazardMotionProfiles = (
  configuredProfiles: HazardMotionProfile[],
  movementVariety?: "straight-only" | "mixed" | "varied",
  typeOverride?: HazardMotionProfile[],
): HazardMotionProfile[] => {
  if (typeOverride) {
    return [...typeOverride];
  }
  if (movementVariety === "straight-only") {
    return ["straight"];
  }
  if (movementVariety === "mixed") {
    const second = configuredProfiles.find((profile) => profile !== "straight");
    return second ? ["straight", second] : ["straight"];
  }
  return [...configuredProfiles];
};

const createHazardSpawnPlan = (
  entryEdge: HazardEntryEdge,
  profile: HazardMotionProfile,
  lane: number,
  entity: GameEntity,
  runtimeEntity: RuntimeEntityState,
  requestedSpeed: number,
  weaveAmplitude: number,
  weaveFrequency: number,
  worldSize: Size2,
): HazardSpawnPlan => {
  const proposedStartPosition =
    entryEdge === "top"
      ? { x: lane, y: -runtimeEntity.size.height }
      : entryEdge === "left"
        ? { x: -runtimeEntity.size.width, y: lane }
        : { x: worldSize.width, y: lane };
  const proposedBounds = getEntityExtentBounds(
    { ...runtimeEntity, position: proposedStartPosition },
    entity,
  );
  const startPosition =
    entryEdge === "top"
      ? {
          x: proposedStartPosition.x,
          y: proposedStartPosition.y - proposedBounds.bottom,
        }
      : entryEdge === "left"
        ? {
            x: proposedStartPosition.x - proposedBounds.right,
            y: proposedStartPosition.y,
          }
        : {
            x:
              proposedStartPosition.x + (worldSize.width - proposedBounds.left),
            y: proposedStartPosition.y,
          };
  const inward =
    entryEdge === "top"
      ? { x: 0, y: 1 }
      : entryEdge === "left"
        ? { x: 1, y: 0 }
        : { x: -1, y: 0 };
  const crossAxisCenter =
    entryEdge === "top"
      ? (proposedBounds.left + proposedBounds.right) / 2
      : (proposedBounds.top + proposedBounds.bottom) / 2;
  const crossAxisMiddle =
    entryEdge === "top" ? worldSize.width / 2 : worldSize.height / 2;
  const pointsTowardPositiveCrossAxis = crossAxisCenter <= crossAxisMiddle;
  const diagonalCross = pointsTowardPositiveCrossAxis ? 0.35 : -0.35;
  const direction =
    profile === "diagonal"
      ? normalizeMovement(
          inward.x + (entryEdge === "top" ? diagonalCross : 0),
          inward.y + (entryEdge === "top" ? 0 : diagonalCross),
        )
      : inward;
  const { effectiveWeaveAmplitude, maximumLinearSpeed } =
    calculateArcadeHazardSpeedBounds(profile, weaveAmplitude, weaveFrequency);
  const velocity = enforceArcadeHazardVelocity(
    {
      x: direction.x * requestedSpeed,
      y: direction.y * requestedSpeed,
    },
    Math.sqrt(ARCADE_HAZARD_MAX_SPEED ** 2 - maximumLinearSpeed ** 2),
  );

  return {
    entryEdge,
    profile,
    startPosition,
    size: { ...runtimeEntity.size },
    velocity,
    exitEdge:
      entryEdge === "top" ? "bottom" : entryEdge === "left" ? "right" : "left",
    weavePhase: pointsTowardPositiveCrossAxis ? 0 : Math.PI,
    weaveAmplitude: effectiveWeaveAmplitude,
    weaveFrequency,
  };
};

export const enforceArcadeHazardVelocity = (
  velocity: Vector2,
  perpendicularPeakSpeed = 0,
): Vector2 => {
  const magnitude = Math.hypot(velocity.x, velocity.y);
  if (magnitude === 0) {
    return { x: 0, y: ARCADE_HAZARD_MIN_SPEED };
  }
  const maximumLinearMagnitude = Math.sqrt(
    ARCADE_HAZARD_MAX_SPEED ** 2 -
      Math.min(perpendicularPeakSpeed, ARCADE_HAZARD_MAX_SPEED) ** 2,
  );
  const boundedMagnitude = clamp(
    magnitude,
    ARCADE_HAZARD_MIN_SPEED,
    Math.max(ARCADE_HAZARD_MIN_SPEED, maximumLinearMagnitude),
  );
  const scale = boundedMagnitude / magnitude;
  return { x: velocity.x * scale, y: velocity.y * scale };
};

const warningPositionForSpawnPlan = (
  plan: HazardSpawnPlan,
  entity: GameEntity,
  runtimeEntity: RuntimeEntityState,
): Vector2 => {
  const bounds = getEntityBounds(
    { ...runtimeEntity, position: plan.startPosition },
    entity,
  );
  return plan.entryEdge === "top"
    ? { x: (bounds.left + bounds.right) / 2, y: 0 }
    : plan.entryEdge === "left"
      ? { x: 0, y: (bounds.top + bounds.bottom) / 2 }
      : { x: bounds.left, y: (bounds.top + bounds.bottom) / 2 };
};

const warningRenderedCenter = (
  position: Vector2,
  size: Size2,
  worldSize: Size2,
): Vector2 => {
  return {
    x:
      clamp(
        position.x - size.width / 2,
        0,
        Math.max(0, worldSize.width - size.width),
      ) +
      size.width / 2,
    y:
      clamp(
        position.y - size.height / 2,
        0,
        Math.max(0, worldSize.height - size.height),
      ) +
      size.height / 2,
  };
};

const motionFromWarning = (
  warning: RuntimeArcadeSpawnWarning,
): RuntimeArcadeHazardMotion => ({
  entryEdge: warning.entryEdge,
  profile: warning.profile,
  startPosition: { ...warning.startPosition },
  velocity: { ...warning.velocity },
  exitEdge: warning.exitEdge,
  elapsedMs: 0,
  hasEnteredWorld: false,
  weavePhase: warning.weavePhase,
  weaveAmplitude: warning.weaveAmplitude,
  weaveFrequency: warning.weaveFrequency,
});

const hasFairProjectedReactionTime = (
  plan: HazardSpawnPlan,
  player: RuntimeEntityState | undefined,
  hazardEntity: GameEntity,
  playerEntity: GameEntity | undefined,
): boolean => {
  if (!player || !playerEntity) {
    return false;
  }
  const hazardBounds = getEntityBounds(
    {
      ...player,
      id: hazardEntity.id,
      kind: hazardEntity.kind,
      position: plan.startPosition,
      size: plan.size,
    },
    hazardEntity,
  );
  if (plan.profile === "weave") {
    hazardBounds.left -= plan.weaveAmplitude;
    hazardBounds.right += plan.weaveAmplitude;
  }
  if (plan.profile === "horizontal-sweep") {
    hazardBounds.top -= plan.weaveAmplitude;
    hazardBounds.bottom += plan.weaveAmplitude;
  }
  const playerBounds = getEntityBounds(player, playerEntity);
  const firstOverlapSeconds = firstSweptBoundsOverlapSeconds(
    hazardBounds,
    playerBounds,
    plan.velocity,
  );
  return (
    firstOverlapSeconds * 1_000 >=
    ARCADE_HAZARD_REACTION_MARGIN_MS + RUNTIME_MAX_STEP_MS
  );
};

const sweptBoundsOverlapInterval = (
  moving: Bounds,
  stationary: Bounds,
  velocity: Vector2,
): [number, number] | null => {
  const axisInterval = (
    movingMin: number,
    movingMax: number,
    stationaryMin: number,
    stationaryMax: number,
    speed: number,
  ): [number, number] => {
    if (speed === 0) {
      return movingMax > stationaryMin && movingMin < stationaryMax
        ? [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]
        : [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    }
    const first = (stationaryMin - movingMax) / speed;
    const second = (stationaryMax - movingMin) / speed;
    return [Math.min(first, second), Math.max(first, second)];
  };
  const x = axisInterval(
    moving.left,
    moving.right,
    stationary.left,
    stationary.right,
    velocity.x,
  );
  const y = axisInterval(
    moving.top,
    moving.bottom,
    stationary.top,
    stationary.bottom,
    velocity.y,
  );
  const entry = Math.max(0, x[0], y[0]);
  const exit = Math.min(x[1], y[1]);
  return entry <= exit ? [entry, exit] : null;
};

const firstSweptBoundsOverlapSeconds = (
  moving: Bounds,
  stationary: Bounds,
  velocity: Vector2,
): number =>
  sweptBoundsOverlapInterval(moving, stationary, velocity)?.[0] ??
  Number.POSITIVE_INFINITY;

const hasSeparatedWarningReservation = (
  plan: HazardSpawnPlan,
  scene: GameScene,
  runtime: GameRuntimeState,
  reservedEntityId: string,
): boolean => {
  const reservedEntity = scene.entities.find(
    (entity) => entity.id === reservedEntityId,
  );
  const reservedRuntimeEntity = runtime.entitiesById[reservedEntityId];
  if (!reservedEntity || !reservedRuntimeEntity) {
    return false;
  }
  const center = warningRenderedCenter(
    warningPositionForSpawnPlan(plan, reservedEntity, reservedRuntimeEntity),
    reservedRuntimeEntity.size,
    scene.world.size,
  );
  const reservedBounds = getEntityBounds(
    { ...reservedRuntimeEntity, position: plan.startPosition },
    reservedEntity,
  );
  const reservedEntryBounds = boundsCenteredAt(center, reservedBounds);
  return scene.entities.every((entity) => {
    if (entity.id === reservedEntityId) {
      return true;
    }
    if (entity.components.spawner?.objectRole !== "avoid") {
      return true;
    }
    const state = runtime.arcade?.spawners?.[entity.id];
    if (!state) {
      return true;
    }
    const runtimeEntity = runtime.entitiesById[entity.id];
    if (!runtimeEntity) {
      return true;
    }
    const otherBounds = state.warning
      ? getEntityBounds(
          { ...runtimeEntity, position: state.warning.startPosition },
          entity,
        )
      : runtimeEntity.active
        ? getEntityBounds(runtimeEntity, entity)
        : undefined;
    if (!otherBounds) {
      return true;
    }
    const otherCenter = state.warning
      ? warningRenderedCenter(
          state.warning.position,
          state.warning.size,
          scene.world.size,
        )
      : {
          x: (otherBounds.left + otherBounds.right) / 2,
          y: (otherBounds.top + otherBounds.bottom) / 2,
        };
    const otherEntryBounds = state.warning
      ? boundsCenteredAt(otherCenter, otherBounds)
      : otherBounds;
    return boundsHaveMinimumGap(
      reservedEntryBounds,
      otherEntryBounds,
      ARCADE_WARNING_RESERVATION_GAP,
    );
  });
};

const boundsCenteredAt = (center: Vector2, bounds: Bounds): Bounds => {
  const halfWidth = (bounds.right - bounds.left) / 2;
  const halfHeight = (bounds.bottom - bounds.top) / 2;
  return {
    left: center.x - halfWidth,
    right: center.x + halfWidth,
    top: center.y - halfHeight,
    bottom: center.y + halfHeight,
  };
};

const boundsHaveMinimumGap = (
  first: Bounds,
  second: Bounds,
  gap: number,
): boolean =>
  first.right + gap <= second.left ||
  second.right + gap <= first.left ||
  first.bottom + gap <= second.top ||
  second.bottom + gap <= first.top;

const boundsIntersectWorld = (
  entity: RuntimeEntityState,
  documentEntity: GameEntity,
  world: Size2,
): boolean => {
  const bounds = getEntityExtentBounds(entity, documentEntity);
  return (
    bounds.left < world.width &&
    bounds.right > 0 &&
    bounds.top < world.height &&
    bounds.bottom > 0
  );
};

const boundsHaveCrossedExitEdge = (
  entity: RuntimeEntityState,
  documentEntity: GameEntity,
  world: Size2,
  exitEdge: RuntimeArcadeHazardMotion["exitEdge"],
): boolean => {
  const bounds = getEntityExtentBounds(entity, documentEntity);
  if (exitEdge === "bottom") {
    return bounds.top >= world.height;
  }
  if (exitEdge === "right") {
    return bounds.left >= world.width;
  }
  return bounds.right <= 0;
};

const getEntityExtentBounds = (
  runtimeEntity: RuntimeEntityState,
  entity: GameEntity,
): Bounds => {
  const colliderBounds = getEntityBounds(runtimeEntity, entity);
  const visualBounds: Bounds = {
    left: runtimeEntity.position.x,
    top: runtimeEntity.position.y,
    right: runtimeEntity.position.x + runtimeEntity.size.width,
    bottom: runtimeEntity.position.y + runtimeEntity.size.height,
  };
  return {
    left: Math.min(colliderBounds.left, visualBounds.left),
    top: Math.min(colliderBounds.top, visualBounds.top),
    right: Math.max(colliderBounds.right, visualBounds.right),
    bottom: Math.max(colliderBounds.bottom, visualBounds.bottom),
  };
};

const sweptBoundsCrossWorld = (
  startBounds: Bounds,
  endBounds: Bounds,
  world: Size2,
): boolean => {
  const sweptBounds: Bounds = {
    left: Math.min(startBounds.left, endBounds.left),
    top: Math.min(startBounds.top, endBounds.top),
    right: Math.max(startBounds.right, endBounds.right),
    bottom: Math.max(startBounds.bottom, endBounds.bottom),
  };
  return boundsOverlap(sweptBounds, {
    left: 0,
    top: 0,
    right: world.width,
    bottom: world.height,
  });
};

const deactivateSpawnedEntity = (
  entity: GameEntity,
  runtimeEntity: RuntimeEntityState,
  runtime: GameRuntimeState,
) => {
  const motion = entity.components.fallingMotion;
  if (motion) {
    runtimeEntity.position = { x: motion.laneX, y: motion.resetY };
  }
  runtimeEntity.active = false;
  const spawnerState = runtime.arcade?.spawners?.[entity.id];
  if (spawnerState) {
    spawnerState.activeMotion = undefined;
  }
};

const directionFromMovement = (movement: Vector2): Direction | null => {
  if (movement.x === 0 && movement.y === 0) {
    return null;
  }

  if (movement.x !== 0 && movement.y !== 0) {
    const vertical = movement.y > 0 ? "down" : "up";
    const horizontal = movement.x > 0 ? "right" : "left";
    return `${vertical}-${horizontal}`;
  }

  if (movement.x !== 0) {
    return movement.x > 0 ? "right" : "left";
  }

  return movement.y > 0 ? "down" : "up";
};

const sweptMovingBoundsOverlapInterval = (
  start: Bounds,
  end: Bounds,
  stationary: Bounds,
  paddingX = 0,
  paddingY = 0,
): [number, number] | null =>
  sweptBoundsOverlapInterval(
    {
      left: start.left - paddingX,
      top: start.top - paddingY,
      right: start.right + paddingX,
      bottom: start.bottom + paddingY,
    },
    stationary,
    {
      x: end.left - start.left,
      y: end.top - start.top,
    },
  );

const monotonicThresholdTime = (
  valueAt: (elapsedSeconds: number) => number,
  startSeconds: number,
  endSeconds: number,
  threshold: number,
): number => {
  let lower = startSeconds;
  let upper = endSeconds;
  const increasing = valueAt(endSeconds) >= valueAt(startSeconds);
  for (let iteration = 0; iteration < 60; iteration += 1) {
    const middle = (lower + upper) / 2;
    const value = valueAt(middle);
    if (
      (increasing && value < threshold) ||
      (!increasing && value > threshold)
    ) {
      lower = middle;
    } else {
      upper = middle;
    }
  }
  return (lower + upper) / 2;
};

const monotonicOpenRangeInterval = (
  valueAt: (elapsedSeconds: number) => number,
  startSeconds: number,
  endSeconds: number,
  minimum: number,
  maximum: number,
): [number, number] | null => {
  const startValue = valueAt(startSeconds);
  const endValue = valueAt(endSeconds);
  if (Math.abs(endValue - startValue) < Number.EPSILON) {
    return startValue > minimum && startValue < maximum
      ? [startSeconds, endSeconds]
      : null;
  }
  if (endValue > startValue) {
    if (endValue <= minimum || startValue >= maximum) {
      return null;
    }
    return [
      startValue > minimum
        ? startSeconds
        : monotonicThresholdTime(valueAt, startSeconds, endSeconds, minimum),
      endValue < maximum
        ? endSeconds
        : monotonicThresholdTime(valueAt, startSeconds, endSeconds, maximum),
    ];
  }
  if (startValue <= minimum || endValue >= maximum) {
    return null;
  }
  return [
    startValue < maximum
      ? startSeconds
      : monotonicThresholdTime(valueAt, startSeconds, endSeconds, maximum),
    endValue > minimum
      ? endSeconds
      : monotonicThresholdTime(valueAt, startSeconds, endSeconds, minimum),
  ];
};

const oscillationCriticalTimes = (
  motion: RuntimeArcadeHazardMotion,
  startSeconds: number,
  endSeconds: number,
): number[] => {
  const oscillatingVelocity =
    motion.profile === "weave" ? motion.velocity.x : motion.velocity.y;
  const angularFrequency = motion.weaveFrequency * Math.PI * 2;
  const peakOscillationSpeed = motion.weaveAmplitude * angularFrequency;
  if (angularFrequency <= 0 || peakOscillationSpeed <= 0) {
    return [];
  }
  const cosine = -oscillatingVelocity / peakOscillationSpeed;
  if (cosine < -1 || cosine > 1) {
    return [];
  }

  const firstAngle = Math.acos(cosine);
  const phaseStart = motion.weavePhase + startSeconds * angularFrequency;
  const phaseEnd = motion.weavePhase + endSeconds * angularFrequency;
  const criticalTimes: number[] = [];
  for (const baseAngle of [firstAngle, -firstAngle]) {
    const firstTurn = Math.floor((phaseStart - baseAngle) / (Math.PI * 2)) - 1;
    const lastTurn = Math.ceil((phaseEnd - baseAngle) / (Math.PI * 2)) + 1;
    for (let turn = firstTurn; turn <= lastTurn; turn += 1) {
      const elapsedSeconds =
        (baseAngle + turn * Math.PI * 2 - motion.weavePhase) / angularFrequency;
      if (elapsedSeconds > startSeconds && elapsedSeconds < endSeconds) {
        criticalTimes.push(elapsedSeconds);
      }
    }
  }
  return criticalTimes;
};

const firstExactHazardMotionOverlapFraction = (
  exactMotion: NonNullable<HazardMovementSweep["exactMotion"]>,
  stationary: Bounds,
  minimumFraction: number,
): number => {
  const {
    motion,
    startElapsedSeconds,
    endElapsedSeconds,
    colliderBoundsAtOrigin,
  } = exactMotion;
  const durationSeconds = endElapsedSeconds - startElapsedSeconds;
  if (durationSeconds <= 0 || minimumFraction > 1) {
    return Number.POSITIVE_INFINITY;
  }
  const minimumElapsedSeconds =
    startElapsedSeconds + Math.max(0, minimumFraction) * durationSeconds;
  const positionAt = (elapsedSeconds: number) =>
    positionForActiveHazardMotion(motion, elapsedSeconds);
  const xAt = (elapsedSeconds: number) => positionAt(elapsedSeconds).x;
  const yAt = (elapsedSeconds: number) => positionAt(elapsedSeconds).y;
  const boundaries = [
    startElapsedSeconds,
    ...oscillationCriticalTimes(motion, startElapsedSeconds, endElapsedSeconds),
    endElapsedSeconds,
  ].sort((first, second) => first - second);

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const intervalStart = boundaries[index];
    const intervalEnd = boundaries[index + 1];
    if (intervalStart === undefined || intervalEnd === undefined) {
      continue;
    }
    const xInterval = monotonicOpenRangeInterval(
      xAt,
      intervalStart,
      intervalEnd,
      stationary.left - colliderBoundsAtOrigin.right,
      stationary.right - colliderBoundsAtOrigin.left,
    );
    const yInterval = monotonicOpenRangeInterval(
      yAt,
      intervalStart,
      intervalEnd,
      stationary.top - colliderBoundsAtOrigin.bottom,
      stationary.bottom - colliderBoundsAtOrigin.top,
    );
    if (!xInterval || !yInterval) {
      continue;
    }
    const overlapStart = Math.max(xInterval[0], yInterval[0]);
    const overlapEnd = Math.min(xInterval[1], yInterval[1]);
    const eligibleOverlapStart = Math.max(overlapStart, minimumElapsedSeconds);
    if (eligibleOverlapStart < overlapEnd) {
      return (eligibleOverlapStart - startElapsedSeconds) / durationSeconds;
    }
  }
  return Number.POSITIVE_INFINITY;
};

const firstHazardSweepOverlapFraction = (
  sweep: HazardMovementSweep,
  stationary: Bounds,
  minimumFraction = 0,
): number => {
  if (sweep.exactMotion) {
    return firstExactHazardMotionOverlapFraction(
      sweep.exactMotion,
      stationary,
      minimumFraction,
    );
  }
  for (const [segmentIndex, segment] of sweep.segments.entries()) {
    const segmentInterval = sweptMovingBoundsOverlapInterval(
      segment.start,
      segment.end,
      stationary,
      segment.paddingX,
      segment.paddingY,
    );
    if (!segmentInterval) {
      continue;
    }
    const segmentStartFraction = segmentIndex / sweep.segments.length;
    const segmentEndFraction = (segmentIndex + 1) / sweep.segments.length;
    const overlapStartFraction =
      segmentStartFraction +
      Math.max(0, segmentInterval[0]) / sweep.segments.length;
    const overlapEndFraction =
      segmentStartFraction +
      Math.min(1, segmentInterval[1]) / sweep.segments.length;
    const eligibleOverlapStart = Math.max(
      overlapStartFraction,
      minimumFraction,
    );
    if (
      eligibleOverlapStart < overlapEndFraction &&
      eligibleOverlapStart <= segmentEndFraction
    ) {
      return eligibleOverlapStart;
    }
  }
  return Number.POSITIVE_INFINITY;
};

const processTriggers = (
  document: GameDocument,
  scene: GameScene,
  runtime: GameRuntimeState,
  playerRuntimeEntity: RuntimeEntityState,
  interact: boolean,
  hazardMovementSweeps: Map<string, HazardMovementSweep>,
  deltaMs: number,
  hitProtectionMsAtStepStart: number,
) => {
  const entities = scene.entities;
  const playerDocumentEntity = entities.find(
    (entity) => entity.id === playerRuntimeEntity.id,
  );
  if (!playerDocumentEntity) {
    return;
  }

  const playerBounds = getEntityBounds(
    playerRuntimeEntity,
    playerDocumentEntity,
  );
  runtime.interactionTargetId = null;
  runtime.activePrompt = null;
  let nearestInteraction: {
    entity: GameEntity;
    distanceSquared: number;
  } | null = null;

  for (const exit of scene.exits) {
    if (
      exit.targetSceneId &&
      boundsOverlap(playerBounds, {
        left: exit.position.x,
        top: exit.position.y,
        right: exit.position.x + exit.size.width,
        bottom: exit.position.y + exit.size.height,
      }) &&
      transitionToScene(
        document,
        runtime,
        exit.targetSceneId,
        exit.targetSpawnId,
        exit.facingAfterTransition,
      )
    ) {
      return;
    }
  }

  const arcadeSystem = getArcadeLoopSystem(document);
  const contactElapsedMsByEntityId = new Map<string, number>();
  for (const entity of entities) {
    const runtimeEntity = runtime.entitiesById[entity.id];
    if (
      !runtimeEntity ||
      entity.id === playerRuntimeEntity.id ||
      !entity.components.collider?.isTrigger
    ) {
      continue;
    }
    const movementSweep = hazardMovementSweeps.get(entity.id);
    const overlapsAtEndpoint =
      runtimeEntity.active &&
      boundsOverlap(playerBounds, getEntityBounds(runtimeEntity, entity));
    const minimumContactFraction = usesSpawnedHazardHitProtection(
      arcadeSystem,
      entity,
    )
      ? hitProtectionMsAtStepStart / deltaMs
      : 0;
    const sweepOverlapFraction = movementSweep
      ? firstHazardSweepOverlapFraction(
          movementSweep,
          playerBounds,
          minimumContactFraction,
        )
      : Number.POSITIVE_INFINITY;
    const contactFraction = Math.min(
      overlapsAtEndpoint ? 1 : Number.POSITIVE_INFINITY,
      sweepOverlapFraction,
    );
    if (Number.isFinite(contactFraction)) {
      contactElapsedMsByEntityId.set(entity.id, contactFraction * deltaMs);
    }
  }

  let acceptedProtectedHazardId: string | undefined;
  let acceptedProtectedHazardContactMs = Number.POSITIVE_INFINITY;
  for (const entity of entities) {
    const contactElapsedMs = contactElapsedMsByEntityId.get(entity.id);
    if (
      contactElapsedMs === undefined ||
      !usesSpawnedHazardHitProtection(arcadeSystem, entity) ||
      contactElapsedMs >= acceptedProtectedHazardContactMs
    ) {
      continue;
    }
    acceptedProtectedHazardId = entity.id;
    acceptedProtectedHazardContactMs = contactElapsedMs;
  }

  for (const entity of entities) {
    const runtimeEntity = runtime.entitiesById[entity.id];

    if (
      !runtimeEntity ||
      entity.id === playerRuntimeEntity.id ||
      !entity.components.collider?.isTrigger
    ) {
      continue;
    }
    const contactElapsedMs = contactElapsedMsByEntityId.get(entity.id);
    if (contactElapsedMs === undefined) {
      continue;
    }
    if (
      usesSpawnedHazardHitProtection(arcadeSystem, entity) &&
      entity.id !== acceptedProtectedHazardId
    ) {
      continue;
    }

    if (entity.components.collectible) {
      if (
        applyArcadeContact(
          document,
          scene,
          runtime,
          playerRuntimeEntity,
          runtimeEntity,
          entity,
          contactElapsedMs,
          hitProtectionMsAtStepStart,
          deltaMs,
        )
      ) {
        if (runtime.status === "game-over" || runtime.completed) {
          return;
        }
        continue;
      }

      runtime.collectedEntityIds.add(entity.id);
      runtimeEntity.active = false;
      continue;
    }

    if (entity.components.goal) {
      if (
        entity.components.goal.requiredItemId &&
        !runtime.collectedItemIds.has(entity.components.goal.requiredItemId)
      ) {
        runtime.interactionTargetId = entity.id;
        runtime.activePrompt =
          entity.components.goal.lockedPrompt ??
          "Find the required item first.";
        continue;
      }

      if (
        entity.components.goal.targetSceneId &&
        transitionToScene(
          document,
          runtime,
          entity.components.goal.targetSceneId,
          entity.components.goal.targetSpawnId,
        )
      ) {
        return;
      }

      runtime.status = "completed";
      runtime.completed = true;
      clearArcadeHitProtection(runtime);
      clearArcadeWarnings(runtime);
      continue;
    }

    if (
      entity.components.arcadeObject &&
      applyArcadeContact(
        document,
        scene,
        runtime,
        playerRuntimeEntity,
        runtimeEntity,
        entity,
        contactElapsedMs,
        hitProtectionMsAtStepStart,
        deltaMs,
      )
    ) {
      if (runtime.status === "game-over" || runtime.completed) {
        return;
      }
      if (
        entity.components.arcadeObject.role === "avoid" &&
        entity.components.patrolMotion
      ) {
        return;
      }
      continue;
    }

    if (entity.components.checkpoint && runtime.arcade) {
      const arcadeSystem = getArcadeLoopSystem(document);
      if (arcadeSystem?.checkpoints?.enabled === true) {
        runtime.arcade = {
          ...runtime.arcade,
          activeCheckpoint: {
            checkpointId: entity.components.checkpoint.checkpointId,
            sceneId: scene.id,
            spawnId: entity.components.checkpoint.spawnId,
          },
        };
      }
      continue;
    }

    if (entity.components.hazard?.effect === "restart") {
      const spawn = scene.spawns[0];
      if (!spawn) {
        return;
      }

      playerRuntimeEntity.position = { ...spawn.position };
      runtime.player = {
        ...runtime.player,
        position: { ...spawn.position },
        facing: spawn.facing,
        animationState: "idle",
        animationElapsedMs: 0,
        jumpElapsedMs: 0,
      };
      runtime.status = "ready";
      runtime.completed = false;
      runtime.interactionTargetId = null;
      runtime.activeDialogueTargetId = null;
      runtime.activePrompt = null;
      return;
    }

    if (entity.components.interaction) {
      if (
        entity.components.interaction.action === "openContainer" &&
        entity.components.container &&
        runtime.openedInteractionIds.has(entity.id)
      ) {
        continue;
      }

      const distanceSquared = getCenterDistanceSquared(
        playerRuntimeEntity,
        runtimeEntity,
      );
      if (
        !nearestInteraction ||
        distanceSquared < nearestInteraction.distanceSquared
      ) {
        nearestInteraction = { entity, distanceSquared };
      }
    }
  }

  if (!nearestInteraction) {
    runtime.activeDialogueTargetId = null;
    return;
  }

  const interaction = nearestInteraction.entity.components.interaction;
  if (!interaction) {
    runtime.activeDialogueTargetId = null;
    return;
  }

  if (runtime.activeDialogueTargetId !== nearestInteraction.entity.id) {
    runtime.activeDialogueTargetId = null;
  }

  if (
    interact &&
    interaction.action === "openContainer" &&
    nearestInteraction.entity.components.container
  ) {
    runtime.activeDialogueTargetId = null;
    runtime.openedInteractionIds.add(nearestInteraction.entity.id);
    for (const itemId of nearestInteraction.entity.components.container
      .rewardItemIds) {
      runtime.collectedItemIds.add(itemId);
    }
    return;
  }

  if (
    interact &&
    interaction.action === "collectItem" &&
    nearestInteraction.entity.components.inventoryPickup
  ) {
    runtime.activeDialogueTargetId = null;
    runtime.collectedEntityIds.add(nearestInteraction.entity.id);
    runtime.collectedItemIds.add(
      nearestInteraction.entity.components.inventoryPickup.itemId,
    );
    const runtimeEntity = runtime.entitiesById[nearestInteraction.entity.id];
    if (runtimeEntity) {
      runtimeEntity.active = false;
    }
    return;
  }

  if (
    interact &&
    interaction.action === "showDialogue" &&
    nearestInteraction.entity.components.dialogue
  ) {
    runtime.interactionTargetId = nearestInteraction.entity.id;
    runtime.activeDialogueTargetId = nearestInteraction.entity.id;
    runtime.activePrompt = formatDialogueLines(
      nearestInteraction.entity.components.dialogue.lines,
    );
    return;
  }

  runtime.interactionTargetId = nearestInteraction.entity.id;
  runtime.activePrompt =
    runtime.activeDialogueTargetId === nearestInteraction.entity.id &&
    interaction.action === "showDialogue" &&
    nearestInteraction.entity.components.dialogue
      ? formatDialogueLines(nearestInteraction.entity.components.dialogue.lines)
      : interaction.prompt;
};

const formatDialogueLines = (lines: string[]): string => lines.join("\n");

const applyCheckpointSpawn = (
  document: GameDocument,
  runtime: GameRuntimeState,
  checkpoint: {
    sceneId: string;
    spawnId: string;
  },
): boolean => {
  const scene = document.scenes.find(
    (candidate) => candidate.id === checkpoint.sceneId,
  );
  const spawn = scene?.spawns.find(
    (candidate) => candidate.id === checkpoint.spawnId,
  );
  const player = scene?.entities.find((entity) => entity.kind === "player");
  if (!scene || !spawn || !player) {
    return false;
  }

  runtime.sceneId = scene.id;
  runtime.playerEntityId = player.id;
  runtime.player = {
    position: { ...spawn.position },
    facing: spawn.facing,
    animationState: "idle",
    animationElapsedMs: 0,
    jumpElapsedMs: 0,
  };
  runtime.entitiesById[player.id] =
    runtime.entitiesById[player.id] ??
    createRuntimeEntityState(scene.id, player);
  runtime.entitiesById[player.id].position = { ...spawn.position };
  runtime.entitiesById[player.id].active = true;

  return true;
};

const usesSpawnedHazardHitProtection = (
  arcadeSystem: ReturnType<typeof getArcadeLoopSystem>,
  entity: GameEntity,
): boolean =>
  (arcadeSystem?.mode === "catch-avoid" ||
    arcadeSystem?.mode === "dodge-collect") &&
  entity.components.arcadeObject?.role === "avoid" &&
  entity.components.spawner !== undefined &&
  entity.components.fallingMotion !== undefined;

const applyArcadeContact = (
  document: GameDocument,
  scene: GameScene,
  runtime: GameRuntimeState,
  playerRuntimeEntity: RuntimeEntityState,
  runtimeEntity: RuntimeEntityState,
  entity: GameEntity,
  contactElapsedMs: number,
  hitProtectionMsAtStepStart: number,
  deltaMs: number,
): boolean => {
  const arcadeObject = entity.components.arcadeObject;
  const arcadeSystem = getArcadeLoopSystem(document);
  if (!arcadeObject || !arcadeSystem || !runtime.arcade) {
    return false;
  }

  const isProtectedSpawnedHazardContact = usesSpawnedHazardHitProtection(
    arcadeSystem,
    entity,
  );
  if (
    isProtectedSpawnedHazardContact &&
    ((runtime.arcade.hitProtectionMsRemaining ?? 0) > 0 ||
      contactElapsedMs < hitProtectionMsAtStepStart)
  ) {
    return true;
  }

  const scoreDelta = scoreDeltaForPlayerArcadeContact(
    arcadeSystem,
    arcadeObject,
  );
  const catchEffectAssetId = arcadeSystem.presentation?.catchEffectAssetId;
  if (scoreDelta > 0 && catchEffectAssetId) {
    runtime.arcade.catchEffect = {
      assetId: catchEffectAssetId,
      position: {
        x: runtimeEntity.position.x + runtimeEntity.size.width / 2,
        y: runtimeEntity.position.y + runtimeEntity.size.height / 2,
      },
      size: { ...runtimeEntity.size },
      elapsedMs: 0,
      durationMs: getPresentationAssetDuration(document, catchEffectAssetId),
    };
  }

  runtime.arcade = {
    ...runtime.arcade,
    score: clamp(
      runtime.arcade.score + scoreDelta,
      arcadeSystem.score.min,
      arcadeSystem.score.max,
    ),
    lives: clamp(
      runtime.arcade.lives + arcadeObject.lifeDelta,
      arcadeSystem.lives.min,
      arcadeSystem.lives.max,
    ),
  };
  if (isProtectedSpawnedHazardContact) {
    runtime.arcade.hitProtectionMsRemaining = Math.max(
      0,
      ARCADE_HAZARD_HIT_PROTECTION_MS - Math.max(0, deltaMs - contactElapsedMs),
    );
  }

  if (arcadeObject.role === "catch") {
    runtime.collectedEntityIds.add(entity.id);
  }

  const isPatrolHazardContact =
    arcadeSystem.mode === "maze-dot" &&
    arcadeObject.role === "avoid" &&
    entity.components.patrolMotion;

  if (entity.components.spawner && entity.components.fallingMotion) {
    deactivateSpawnedEntity(entity, runtimeEntity, runtime);
  } else if (arcadeObject.resetOnContact && entity.components.fallingMotion) {
    runtimeEntity.position = {
      x: entity.components.fallingMotion.laneX,
      y: entity.components.fallingMotion.resetY,
    };
  } else if (isPatrolHazardContact) {
    runtimeEntity.active = true;
    respawnPlayerAtSceneSpawn(scene, runtime, playerRuntimeEntity);
  } else {
    runtimeEntity.active = false;
  }

  if (
    arcadeSystem.score.winScore !== undefined &&
    runtime.arcade.score >= arcadeSystem.score.winScore
  ) {
    runtime.status = "completed";
    runtime.completed = true;
    clearArcadeHitProtection(runtime);
    clearArcadeWarnings(runtime);
    return true;
  }

  if (runtime.arcade.lives <= arcadeSystem.lives.min) {
    runtime.status = "game-over";
    clearArcadeHitProtection(runtime);
    clearArcadeWarnings(runtime);
  }

  return true;
};

const respawnPlayerAtSceneSpawn = (
  scene: GameScene,
  runtime: GameRuntimeState,
  playerRuntimeEntity: RuntimeEntityState,
) => {
  const spawn = scene.spawns[0];
  if (!spawn) {
    return;
  }

  playerRuntimeEntity.position = { ...spawn.position };
  runtime.player = {
    ...runtime.player,
    position: { ...spawn.position },
    facing: spawn.facing,
    animationState: "idle",
    animationElapsedMs: 0,
    jumpElapsedMs: 0,
  };
  runtime.interactionTargetId = null;
  runtime.activeDialogueTargetId = null;
  runtime.activePrompt = null;
};

const scoreDeltaForPlayerArcadeContact = (
  arcadeSystem: Extract<GameSystem, { id: "arcade-loop" }>,
  arcadeObject: NonNullable<GameEntity["components"]["arcadeObject"]>,
): number => {
  if (arcadeSystem.mode === "soft-shooter" && arcadeObject.role === "avoid") {
    return 0;
  }

  return arcadeObject.scoreDelta;
};

const getPresentationAssetDuration = (
  document: GameDocument,
  assetId: string,
): number => {
  const animation = document.assets
    .find((asset) => asset.id === assetId)
    ?.animations.find((candidate) => candidate.frames.length > 0);

  return animation
    ? Math.max(1, animation.frameDurationMs) * animation.frames.length
    : ARCADE_SPAWN_WARNING_DURATION_MS;
};

const applyArcadeProjectileHit = (
  document: GameDocument,
  runtime: GameRuntimeState,
  runtimeEntity: RuntimeEntityState,
  entity: GameEntity,
): boolean => {
  const arcadeObject = entity.components.arcadeObject;
  const arcadeSystem = getArcadeLoopSystem(document);
  if (!arcadeObject || !arcadeSystem || !runtime.arcade) {
    return false;
  }

  runtime.arcade = {
    ...runtime.arcade,
    score: clamp(
      runtime.arcade.score + Math.max(0, arcadeObject.scoreDelta),
      arcadeSystem.score.min,
      arcadeSystem.score.max,
    ),
  };

  if (entity.components.spawner && entity.components.fallingMotion) {
    deactivateSpawnedEntity(entity, runtimeEntity, runtime);
  } else if (arcadeObject.resetOnContact && entity.components.fallingMotion) {
    runtimeEntity.position = {
      x: entity.components.fallingMotion.laneX,
      y: entity.components.fallingMotion.resetY,
    };
  } else {
    runtimeEntity.active = false;
  }

  if (
    arcadeSystem.score.winScore !== undefined &&
    runtime.arcade.score >= arcadeSystem.score.winScore
  ) {
    runtime.status = "completed";
    runtime.completed = true;
    clearArcadeHitProtection(runtime);
    clearArcadeWarnings(runtime);
  }

  return true;
};

const applyArcadeTimer = (
  document: GameDocument,
  runtime: GameRuntimeState,
  deltaMs: number,
) => {
  const arcadeSystem = getArcadeLoopSystem(document);
  if (!arcadeSystem?.timer || !runtime.arcade || runtime.status !== "playing") {
    return;
  }

  const timerMsRemaining = Math.max(
    0,
    (runtime.arcade.timerMsRemaining ?? arcadeSystem.timer.durationMs) -
      deltaMs,
  );
  runtime.arcade = {
    ...runtime.arcade,
    timerMsRemaining,
  };

  if (timerMsRemaining > 0) {
    return;
  }

  if (arcadeSystem.timer.endBehavior === "complete") {
    runtime.status = "completed";
    runtime.completed = true;
    clearArcadeHitProtection(runtime);
    clearArcadeWarnings(runtime);
    return;
  }

  runtime.status = "game-over";
  runtime.completed = false;
  clearArcadeHitProtection(runtime);
  clearArcadeWarnings(runtime);
};

const transitionToScene = (
  document: GameDocument,
  runtime: GameRuntimeState,
  targetSceneId: string,
  targetSpawnId?: string,
  facingAfterTransition?: GameRuntimeState["player"]["facing"],
): boolean => {
  const targetScene = document.scenes.find(
    (scene) => scene.id === targetSceneId,
  );
  if (!targetScene) {
    return false;
  }

  const targetPlayer = targetScene.entities.find(
    (entity) => entity.kind === "player",
  );
  const targetSpawn =
    targetScene.spawns.find((spawn) => spawn.id === targetSpawnId) ??
    targetScene.spawns[0];
  if (!targetPlayer || !targetSpawn) {
    return false;
  }

  runtime.sceneId = targetScene.id;
  runtime.playerEntityId = targetPlayer.id;
  runtime.status = "playing";
  runtime.completed = false;
  runtime.interactionTargetId = null;
  runtime.activeDialogueTargetId = null;
  runtime.activePrompt = null;
  clearArcadePresentation(runtime);
  runtime.player = {
    position: { ...targetSpawn.position },
    facing: facingAfterTransition ?? targetSpawn.facing,
    animationState: "idle",
    animationElapsedMs: 0,
    jumpElapsedMs: 0,
  };
  runtime.entitiesById[targetPlayer.id] =
    runtime.entitiesById[targetPlayer.id] ??
    createRuntimeEntityState(targetScene.id, targetPlayer);
  runtime.entitiesById[targetPlayer.id].position = {
    ...targetSpawn.position,
  };
  runtime.entitiesById[targetPlayer.id].active = true;

  return true;
};

const clearArcadePresentation = (runtime: GameRuntimeState) => {
  if (!runtime.arcade) {
    return;
  }

  runtime.arcade.catchEffect = undefined;
  clearArcadeWarnings(runtime);
};

const clearArcadeWarnings = (runtime: GameRuntimeState) => {
  if (!runtime.arcade) {
    return;
  }

  for (const spawner of Object.values(runtime.arcade.spawners ?? {})) {
    spawner.warning = undefined;
  }
};

const getCenterDistanceSquared = (
  first: RuntimeEntityState,
  second: RuntimeEntityState,
) => {
  const firstCenter = {
    x: first.position.x + first.size.width / 2,
    y: first.position.y + first.size.height / 2,
  };
  const secondCenter = {
    x: second.position.x + second.size.width / 2,
    y: second.position.y + second.size.height / 2,
  };

  return (
    (firstCenter.x - secondCenter.x) ** 2 +
    (firstCenter.y - secondCenter.y) ** 2
  );
};

const cloneRuntimeState = (runtime: GameRuntimeState): GameRuntimeState => ({
  ...runtime,
  player: {
    ...runtime.player,
    position: { ...runtime.player.position },
  },
  entitiesById: Object.fromEntries(
    Object.entries(runtime.entitiesById).map(([id, entity]) => [
      id,
      {
        ...entity,
        position: { ...entity.position },
        size: { ...entity.size },
      },
    ]),
  ),
  collectedEntityIds: new Set(runtime.collectedEntityIds),
  collectedItemIds: new Set(runtime.collectedItemIds),
  openedInteractionIds: new Set(runtime.openedInteractionIds),
  ...(runtime.arcade
    ? {
        arcade: {
          ...runtime.arcade,
          ...(runtime.arcade.spawners
            ? {
                spawners: Object.fromEntries(
                  Object.entries(runtime.arcade.spawners).map(([id, state]) => [
                    id,
                    {
                      ...state,
                      ...(state.warning
                        ? {
                            warning: {
                              ...state.warning,
                              position: { ...state.warning.position },
                              size: { ...state.warning.size },
                              startPosition: {
                                ...state.warning.startPosition,
                              },
                              velocity: { ...state.warning.velocity },
                            },
                          }
                        : {}),
                      ...(state.activeMotion
                        ? {
                            activeMotion: {
                              ...state.activeMotion,
                              startPosition: {
                                ...state.activeMotion.startPosition,
                              },
                              velocity: { ...state.activeMotion.velocity },
                            },
                          }
                        : {}),
                    },
                  ]),
                ),
              }
            : {}),
          ...(runtime.arcade.projectiles
            ? {
                projectiles: Object.fromEntries(
                  Object.entries(runtime.arcade.projectiles).map(
                    ([id, state]) => [id, { ...state }],
                  ),
                ),
              }
            : {}),
          ...(runtime.arcade.patrols
            ? {
                patrols: Object.fromEntries(
                  Object.entries(runtime.arcade.patrols).map(([id, state]) => [
                    id,
                    { ...state },
                  ]),
                ),
              }
            : {}),
          ...(runtime.arcade.activeCheckpoint
            ? {
                activeCheckpoint: {
                  ...runtime.arcade.activeCheckpoint,
                },
              }
            : {}),
          ...(runtime.arcade.catchEffect
            ? {
                catchEffect: {
                  ...runtime.arcade.catchEffect,
                  position: { ...runtime.arcade.catchEffect.position },
                  size: { ...runtime.arcade.catchEffect.size },
                },
              }
            : {}),
        },
      }
    : {}),
});

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const getArcadeLoopSystem = (
  document: GameDocument,
): Extract<GameSystem, { id: "arcade-loop" }> | undefined =>
  document.systems.find(
    (system): system is Extract<GameSystem, { id: "arcade-loop" }> =>
      system.id === "arcade-loop" && system.enabled,
  );
