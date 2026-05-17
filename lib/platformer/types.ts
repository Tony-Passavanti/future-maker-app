export type PlatformerRect = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PlatformerCollectible = {
  id: string;
  x: number;
  y: number;
  radius: number;
};

export type PlatformerLevel = {
  id: string;
  name: string;
  start: { x: number; y: number };
  goal: PlatformerRect;
  platforms: PlatformerRect[];
  hazards: PlatformerRect[];
  collectibles: PlatformerCollectible[];
};

export type PlatformerConfig = {
  world: {
    width: number;
    height: number;
    gravity: number;
    backgroundColor: string;
  };
  rules: {
    startingLives: number;
  };
  character: {
    name: string;
    color: string;
    spriteUrl?: string;
    width: number;
    height: number;
    speed: number;
    jumpVelocity: number;
  };
  levels: PlatformerLevel[];
};

export type PlatformerInput = {
  left?: boolean;
  right?: boolean;
  jump?: boolean;
};

export type PlatformerStatus =
  | "ready"
  | "playing"
  | "dead"
  | "levelComplete"
  | "gameComplete"
  | "gameOver";

export type PlatformerState = {
  levelIndex: number;
  status: PlatformerStatus;
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    onGround: boolean;
  };
  remainingLives: number;
  collectedIds: string[];
  levelCompleteElapsedMs: number;
};
