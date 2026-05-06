import type {
  PlatformerConfig,
  PlatformerInput,
  PlatformerRect,
  PlatformerState,
} from "./types";

const LEVEL_COMPLETE_HOLD_MS = 1_200;

function playerRect(config: PlatformerConfig, state: PlatformerState) {
  return {
    id: "player",
    x: state.player.x,
    y: state.player.y,
    width: config.character.width,
    height: config.character.height,
  };
}

function intersects(a: PlatformerRect, b: PlatformerRect) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function resetPlayerForLevel(
  config: PlatformerConfig,
  levelIndex: number,
): PlatformerState["player"] {
  const level = config.levels[levelIndex];
  if (!level) {
    throw new Error(`Missing platformer level at index ${levelIndex}.`);
  }

  return {
    x: level.start.x,
    y: level.start.y,
    vx: 0,
    vy: 0,
    onGround: true,
  };
}

function createReadyState(
  config: PlatformerConfig,
  levelIndex: number,
  remainingLives = config.rules.startingLives,
): PlatformerState {
  return {
    levelIndex,
    status: "ready",
    player: resetPlayerForLevel(config, levelIndex),
    remainingLives,
    collectedIds: [],
    levelCompleteElapsedMs: 0,
  };
}

function loseLife(state: PlatformerState): PlatformerState {
  const remainingLives = Math.max(0, state.remainingLives - 1);

  return {
    ...state,
    status: remainingLives === 0 ? "gameOver" : "dead",
    remainingLives,
    player: { ...state.player, vx: 0, vy: 0 },
  };
}

function collectCoins(config: PlatformerConfig, state: PlatformerState) {
  const level = config.levels[state.levelIndex];
  if (!level) {
    return state;
  }

  const collected = new Set(state.collectedIds);
  const player = playerRect(config, state);
  for (const coin of level.collectibles) {
    if (collected.has(coin.id)) {
      continue;
    }

    const coinBox = {
      id: coin.id,
      x: coin.x - coin.radius,
      y: coin.y - coin.radius,
      width: coin.radius * 2,
      height: coin.radius * 2,
    };
    if (intersects(player, coinBox)) {
      collected.add(coin.id);
    }
  }

  return { ...state, collectedIds: [...collected] };
}

function resolveImmediateEvents(
  config: PlatformerConfig,
  state: PlatformerState,
): PlatformerState {
  const level = config.levels[state.levelIndex];
  if (!level) {
    return state;
  }

  const player = playerRect(config, state);
  if (level.hazards.some((hazard) => intersects(player, hazard))) {
    return loseLife(state);
  }

  if (intersects(player, level.goal)) {
    return {
      ...state,
      status: "levelComplete",
      player: { ...state.player, vx: 0, vy: 0 },
      levelCompleteElapsedMs: 0,
    };
  }

  return collectCoins(config, state);
}

function advanceLevelComplete(
  config: PlatformerConfig,
  state: PlatformerState,
  dtMs: number,
): PlatformerState {
  const elapsed = state.levelCompleteElapsedMs + dtMs;
  if (elapsed < LEVEL_COMPLETE_HOLD_MS) {
    return { ...state, levelCompleteElapsedMs: elapsed };
  }

  const nextLevelIndex = state.levelIndex + 1;
  if (nextLevelIndex >= config.levels.length) {
    return {
      ...state,
      status: "gameComplete",
      levelCompleteElapsedMs: elapsed,
    };
  }

  return createReadyState(config, nextLevelIndex, state.remainingLives);
}

function movePlayer(
  config: PlatformerConfig,
  state: PlatformerState,
  input: PlatformerInput,
  dtMs: number,
): PlatformerState {
  const level = config.levels[state.levelIndex];
  if (!level) {
    return state;
  }

  const dt = Math.min(dtMs, 50) / 1_000;
  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const vx = direction * config.character.speed;
  let vy = state.player.vy;
  if (input.jump && state.player.onGround) {
    vy = -config.character.jumpVelocity;
  }
  vy += config.world.gravity * dt;

  let x = state.player.x + vx * dt;
  let y = state.player.y + vy * dt;
  x = Math.max(0, Math.min(x, config.world.width - config.character.width));

  let onGround = false;
  const previousBottom = state.player.y + config.character.height;
  const nextBottom = y + config.character.height;
  const horizontalPlayer = {
    id: "player",
    x,
    y,
    width: config.character.width,
    height: config.character.height,
  };

  for (const platform of level.platforms) {
    const crossedPlatformTop =
      previousBottom <= platform.y && nextBottom >= platform.y;
    if (
      crossedPlatformTop &&
      intersects(horizontalPlayer, platform) &&
      vy >= 0
    ) {
      y = platform.y - config.character.height;
      vy = 0;
      onGround = true;
    }
  }

  if (y + config.character.height > config.world.height) {
    return loseLife({
      ...state,
      player: { ...state.player, x, y, onGround: false },
    });
  }

  return {
    ...state,
    player: {
      x,
      y,
      vx,
      vy,
      onGround,
    },
  };
}

export function createPlatformerState(
  config: PlatformerConfig,
): PlatformerState {
  return createReadyState(config, 0);
}

export function startCurrentLevel(
  config: PlatformerConfig,
  state: PlatformerState,
): PlatformerState {
  if (state.status === "gameComplete") {
    return startCurrentLevel(config, createReadyState(config, 0));
  }

  if (state.status === "gameOver") {
    return startCurrentLevel(config, createReadyState(config, 0));
  }

  if (state.status !== "ready" && state.status !== "dead") {
    return state;
  }

  return {
    ...createReadyState(config, state.levelIndex, state.remainingLives),
    status: "playing",
  };
}

export function stepPlatformer(
  config: PlatformerConfig,
  state: PlatformerState,
  input: PlatformerInput,
  dtMs: number,
): PlatformerState {
  if (state.status === "levelComplete") {
    return advanceLevelComplete(config, state, dtMs);
  }

  if (state.status !== "playing") {
    return state;
  }

  const immediate = resolveImmediateEvents(config, state);
  if (immediate.status !== "playing") {
    return immediate;
  }

  return resolveImmediateEvents(
    config,
    movePlayer(config, immediate, input, dtMs),
  );
}

export function getLevelOverlayText(
  config: PlatformerConfig,
  state: PlatformerState,
) {
  const level = config.levels[state.levelIndex];
  if (state.status === "ready") {
    return `${level?.name ?? "Level"} - Press Space to start`;
  }
  if (state.status === "dead") {
    return "Try again - Press Space";
  }
  if (state.status === "levelComplete") {
    return "Level complete!";
  }
  if (state.status === "gameComplete") {
    return "You won!";
  }
  if (state.status === "gameOver") {
    return "Game over - Press Space";
  }

  return null;
}
