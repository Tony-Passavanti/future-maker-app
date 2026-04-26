import { describe, expect, test } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "./defaultConfig";
import {
  createPlatformerState,
  getLevelOverlayText,
  startCurrentLevel,
  stepPlatformer,
} from "./engine";

describe("platformer engine", () => {
  test("starts each game paused with a space-to-start overlay", () => {
    const state = createPlatformerState(DEFAULT_PLATFORMER_CONFIG);

    expect(state.status).toBe("ready");
    expect(state.levelIndex).toBe(0);
    expect(getLevelOverlayText(DEFAULT_PLATFORMER_CONFIG, state)).toBe(
      "Level 1 - Press Space to start",
    );
  });

  test("space starts the current level", () => {
    const state = createPlatformerState(DEFAULT_PLATFORMER_CONFIG);
    const playing = startCurrentLevel(DEFAULT_PLATFORMER_CONFIG, state);

    expect(playing.status).toBe("playing");
    expect(getLevelOverlayText(DEFAULT_PLATFORMER_CONFIG, playing)).toBeNull();
  });

  test("collecting a coin records it once", () => {
    const config = DEFAULT_PLATFORMER_CONFIG;
    const coin = config.levels[0].collectibles[0];
    const state = {
      ...startCurrentLevel(config, createPlatformerState(config)),
      player: {
        ...createPlatformerState(config).player,
        x: coin.x,
        y: coin.y,
      },
    };

    const collected = stepPlatformer(config, state, {}, 16);
    const collectedAgain = stepPlatformer(config, collected, {}, 16);

    expect(collected.collectedIds).toContain(coin.id);
    expect(
      collectedAgain.collectedIds.filter((id) => id === coin.id),
    ).toHaveLength(1);
  });

  test("touching a hazard pauses the level in dead state", () => {
    const config = DEFAULT_PLATFORMER_CONFIG;
    const hazard = config.levels[0].hazards[0];
    const state = {
      ...startCurrentLevel(config, createPlatformerState(config)),
      player: {
        ...createPlatformerState(config).player,
        x: hazard.x,
        y: hazard.y,
      },
    };

    const dead = stepPlatformer(config, state, {}, 16);

    expect(dead.status).toBe("dead");
    expect(getLevelOverlayText(config, dead)).toBe("Try again - Press Space");
  });

  test("reaching a goal shows level complete before auto-advancing", () => {
    const config = DEFAULT_PLATFORMER_CONFIG;
    const goal = config.levels[0].goal;
    const state = {
      ...startCurrentLevel(config, createPlatformerState(config)),
      player: {
        ...createPlatformerState(config).player,
        x: goal.x,
        y: goal.y,
      },
    };

    const complete = stepPlatformer(config, state, {}, 16);
    const advanced = stepPlatformer(config, complete, {}, 1_250);

    expect(complete.status).toBe("levelComplete");
    expect(getLevelOverlayText(config, complete)).toBe("Level complete!");
    expect(advanced.status).toBe("ready");
    expect(advanced.levelIndex).toBe(1);
    expect(getLevelOverlayText(config, advanced)).toBe(
      "Level 2 - Press Space to start",
    );
  });

  test("finishing the final level completes the game", () => {
    const config = DEFAULT_PLATFORMER_CONFIG;
    const finalLevelIndex = config.levels.length - 1;
    const goal = config.levels[finalLevelIndex].goal;
    const state = {
      ...startCurrentLevel(config, {
        ...createPlatformerState(config),
        levelIndex: finalLevelIndex,
      }),
      player: {
        ...createPlatformerState(config).player,
        x: goal.x,
        y: goal.y,
      },
    };

    const complete = stepPlatformer(config, state, {}, 16);
    const won = stepPlatformer(config, complete, {}, 1_250);

    expect(won.status).toBe("gameComplete");
    expect(getLevelOverlayText(config, won)).toBe("You won!");
  });
});
