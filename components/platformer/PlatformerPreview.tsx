"use client";

import { useEffect, useRef, useState } from "react";

import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";
import {
  createPlatformerState,
  getLevelOverlayText,
  startCurrentLevel,
  stepPlatformer,
} from "@/lib/platformer/engine";
import type {
  PlatformerConfig,
  PlatformerInput,
  PlatformerState,
} from "@/lib/platformer/types";

type PlatformerPreviewProps = {
  active?: boolean;
  config?: PlatformerConfig;
  onPlayStarted?: () => void;
};

type PlatformerPreviewInstanceProps = {
  active: boolean;
  config: PlatformerConfig;
  onPlayStarted?: () => void;
};

const configKeys = new WeakMap<PlatformerConfig, number>();
let nextConfigKey = 0;

function getConfigKey(config: PlatformerConfig) {
  const existingKey = configKeys.get(config);
  if (existingKey !== undefined) {
    return existingKey;
  }

  const key = nextConfigKey;
  nextConfigKey += 1;
  configKeys.set(config, key);
  return key;
}

function isInteractiveKeyboardTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return Boolean(
    target.closest(
      'button, input, textarea, select, a[href], [role="button"], [role="menuitem"], [contenteditable="true"]',
    ),
  );
}

function drawPlatformer(
  canvas: HTMLCanvasElement,
  config: PlatformerConfig,
  state: PlatformerState,
  characterSprite: HTMLImageElement | null,
) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  const level = config.levels[state.levelIndex];
  if (!level) {
    return;
  }

  context.clearRect(0, 0, config.world.width, config.world.height);
  context.fillStyle = config.world.backgroundColor;
  context.fillRect(0, 0, config.world.width, config.world.height);

  context.fillStyle = "#334155";
  for (const platform of level.platforms) {
    context.fillRect(platform.x, platform.y, platform.width, platform.height);
  }

  context.fillStyle = "#ef4444";
  for (const hazard of level.hazards) {
    context.beginPath();
    context.moveTo(hazard.x, hazard.y + hazard.height);
    context.lineTo(hazard.x + hazard.width / 2, hazard.y);
    context.lineTo(hazard.x + hazard.width, hazard.y + hazard.height);
    context.closePath();
    context.fill();
  }

  context.fillStyle = "#22c55e";
  context.fillRect(
    level.goal.x,
    level.goal.y,
    level.goal.width,
    level.goal.height,
  );
  context.fillStyle = "#f8fafc";
  context.fillRect(level.goal.x + 10, level.goal.y + 10, 28, 18);

  context.fillStyle = "#facc15";
  for (const coin of level.collectibles) {
    if (state.collectedIds.includes(coin.id)) {
      continue;
    }
    context.beginPath();
    context.arc(coin.x, coin.y, coin.radius, 0, Math.PI * 2);
    context.fill();
  }

  if (characterSprite) {
    context.drawImage(
      characterSprite,
      state.player.x,
      state.player.y,
      config.character.width,
      config.character.height,
    );
  } else {
    context.fillStyle = config.character.color;
    context.fillRect(
      state.player.x,
      state.player.y,
      config.character.width,
      config.character.height,
    );
  }
}

export function PlatformerPreview({
  active = true,
  config = DEFAULT_PLATFORMER_CONFIG,
  onPlayStarted,
}: PlatformerPreviewProps) {
  return (
    <PlatformerPreviewInstance
      key={getConfigKey(config)}
      active={active}
      config={config}
      onPlayStarted={onPlayStarted}
    />
  );
}

function PlatformerPreviewInstance({
  active,
  config,
  onPlayStarted,
}: PlatformerPreviewInstanceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<PlatformerInput>({});
  const [state, setState] = useState(() => createPlatformerState(config));
  const previousStatusRef = useRef(state.status);
  const [characterSprite, setCharacterSprite] = useState<{
    url: string;
    image: HTMLImageElement;
  } | null>(null);

  useEffect(() => {
    if (!active) {
      inputRef.current = {};
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (isInteractiveKeyboardTarget(event.target)) {
        return;
      }

      if (event.code === "ArrowLeft") {
        inputRef.current.left = true;
      }
      if (event.code === "ArrowRight") {
        inputRef.current.right = true;
      }
      if (event.code === "Space" || event.code === "ArrowUp") {
        event.preventDefault();
        inputRef.current.jump = true;
        setState((current) => startCurrentLevel(config, current));
      }
    }

    function handleKeyUp(event: KeyboardEvent) {
      if (isInteractiveKeyboardTarget(event.target)) {
        return;
      }

      if (event.code === "ArrowLeft") {
        inputRef.current.left = false;
      }
      if (event.code === "ArrowRight") {
        inputRef.current.right = false;
      }
      if (event.code === "Space" || event.code === "ArrowUp") {
        inputRef.current.jump = false;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [active, config]);

  useEffect(() => {
    const previousStatus = previousStatusRef.current;
    if (previousStatus !== "playing" && state.status === "playing") {
      onPlayStarted?.();
    }
    previousStatusRef.current = state.status;
  }, [onPlayStarted, state.status]);

  useEffect(() => {
    if (!active) {
      inputRef.current = {};
      return;
    }

    let frame = 0;
    let previous = performance.now();

    function animate(now: number) {
      const dtMs = now - previous;
      previous = now;
      setState((current) =>
        stepPlatformer(config, current, inputRef.current, dtMs),
      );
      frame = window.requestAnimationFrame(animate);
    }

    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [active, config]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const currentSprite =
      config.character.spriteUrl &&
      characterSprite?.url === config.character.spriteUrl
        ? characterSprite.image
        : null;
    drawPlatformer(canvas, config, state, currentSprite);
  }, [characterSprite, config, state]);

  useEffect(() => {
    if (!config.character.spriteUrl) {
      return;
    }

    let isCurrent = true;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (isCurrent) {
        setCharacterSprite({ url: config.character.spriteUrl!, image });
      }
    };
    image.src = config.character.spriteUrl;

    return () => {
      isCurrent = false;
    };
  }, [config.character.spriteUrl]);

  const level = config.levels[state.levelIndex];
  const collectedInLevel =
    level?.collectibles.filter((coin) => state.collectedIds.includes(coin.id))
      .length ?? 0;
  const overlay = getLevelOverlayText(config, state);

  return (
    <div className="relative flex h-full min-h-[360px] w-full flex-col overflow-hidden rounded-lg bg-sky-50">
      <div
        data-testid="platformer-hud"
        className="flex items-center justify-between bg-slate-950 px-4 py-2 text-xs font-semibold tracking-wide text-white uppercase"
      >
        <span>{level?.name ?? "Level"}</span>
        <span className="flex items-center gap-4">
          <span>Lives {state.remainingLives}</span>
          <span>
            Coins {collectedInLevel}/{level?.collectibles.length ?? 0}
          </span>
        </span>
      </div>
      <div className="relative flex flex-1 items-center justify-center">
        <canvas
          ref={canvasRef}
          data-testid="platformer-canvas"
          width={config.world.width}
          height={config.world.height}
          aria-label="Playable platformer preview"
          className="aspect-video w-full max-w-full"
        />
        {overlay ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 px-6 text-center">
            <p className="rounded-full bg-white/95 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg">
              {overlay}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
