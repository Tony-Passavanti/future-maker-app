import type { PlatformerConfig } from "./types";

export const DEFAULT_PLATFORMER_CONFIG: PlatformerConfig = {
  world: {
    width: 960,
    height: 540,
    gravity: 1_650,
    backgroundColor: "#dff7ff",
  },
  rules: {
    startingLives: 3,
  },
  character: {
    name: "Nova",
    color: "#f97316",
    width: 34,
    height: 42,
    speed: 260,
    jumpVelocity: 690,
  },
  levels: [
    {
      id: "level-1",
      name: "Level 1",
      start: { x: 72, y: 430 },
      goal: { id: "goal-1", x: 840, y: 358, width: 54, height: 82 },
      platforms: [
        { id: "ground-1", x: 0, y: 488, width: 960, height: 52 },
        { id: "step-1", x: 250, y: 410, width: 150, height: 24 },
        { id: "step-2", x: 525, y: 360, width: 165, height: 24 },
      ],
      hazards: [{ id: "spike-1", x: 430, y: 456, width: 58, height: 32 }],
      collectibles: [{ id: "coin-1", x: 310, y: 372, radius: 14 }],
    },
    {
      id: "level-2",
      name: "Level 2",
      start: { x: 72, y: 430 },
      goal: { id: "goal-2", x: 850, y: 278, width: 54, height: 82 },
      platforms: [
        { id: "ground-2", x: 0, y: 488, width: 960, height: 52 },
        { id: "island-1", x: 190, y: 420, width: 130, height: 24 },
        { id: "island-2", x: 405, y: 355, width: 130, height: 24 },
        { id: "island-3", x: 640, y: 320, width: 145, height: 24 },
      ],
      hazards: [
        { id: "spike-2", x: 335, y: 456, width: 60, height: 32 },
        { id: "spike-3", x: 560, y: 456, width: 60, height: 32 },
      ],
      collectibles: [
        { id: "coin-2", x: 245, y: 382, radius: 14 },
        { id: "coin-3", x: 465, y: 318, radius: 14 },
      ],
    },
    {
      id: "level-3",
      name: "Level 3",
      start: { x: 64, y: 430 },
      goal: { id: "goal-3", x: 852, y: 208, width: 54, height: 82 },
      platforms: [
        { id: "ground-3", x: 0, y: 488, width: 960, height: 52 },
        { id: "tower-1", x: 170, y: 425, width: 120, height: 24 },
        { id: "tower-2", x: 360, y: 365, width: 120, height: 24 },
        { id: "tower-3", x: 550, y: 305, width: 120, height: 24 },
        { id: "tower-4", x: 740, y: 250, width: 120, height: 24 },
      ],
      hazards: [
        { id: "spike-4", x: 300, y: 456, width: 60, height: 32 },
        { id: "spike-5", x: 490, y: 456, width: 60, height: 32 },
        { id: "spike-6", x: 680, y: 456, width: 60, height: 32 },
      ],
      collectibles: [
        { id: "coin-4", x: 220, y: 386, radius: 14 },
        { id: "coin-5", x: 605, y: 268, radius: 14 },
      ],
    },
  ],
};
