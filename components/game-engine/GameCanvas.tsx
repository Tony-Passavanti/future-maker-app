"use client";

import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { normalizeGameDocument } from "@/lib/game-engine/document";
import {
  GameRenderer,
  type GameRuntimeView,
} from "@/lib/game-engine/GameRenderer";
import { getDocumentCameraViewportSize } from "@/lib/game-engine/render";
import type { GameDocument } from "@/lib/game-engine/types";

type GameCanvasProps = {
  document: GameDocument;
  mode?: "edit" | "play";
  onRuntimeViewChange?: (view: GameRuntimeView) => void;
};

export function GameCanvas({
  document,
  mode = "edit",
  onRuntimeViewChange,
}: GameCanvasProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
  const [runtimeView, setRuntimeView] =
    useState<GameRuntimeView>(EMPTY_RUNTIME_VIEW);
  const [availableViewport, setAvailableViewport] = useState({
    width: 0,
    height: 0,
  });
  const activeSceneId = runtimeView.sceneId || document.startSceneId;
  const scene =
    document.scenes.find((candidate) => candidate.id === activeSceneId) ??
    document.scenes.find((candidate) => candidate.id === document.startSceneId);
  const previewHeight = mode === "play" ? 640 : 360;
  const cameraViewport = scene
    ? getDocumentCameraViewportSize(document, scene)
    : undefined;
  const viewportScale = getViewportScale({
    viewport: cameraViewport,
    availableViewport,
    previewHeight,
  });
  const playerControl = scene?.entities.find(
    (entity) => entity.kind === "player",
  )?.components.playerControl;
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  const arcadePresentation =
    arcadeSystem?.id === "arcade-loop" ? arcadeSystem.presentation : undefined;
  const scoreIconSrc = resolveHudIconSrc(
    document,
    arcadePresentation?.scoreIconAssetId,
  );
  const livesIconSrc = resolveHudIconSrc(
    document,
    arcadePresentation?.livesIconAssetId,
  );
  const timerIconSrc = resolveHudIconSrc(
    document,
    arcadePresentation?.timerIconAssetId,
  );
  const hostStyle = cameraViewport
    ? {
        width: `${cameraViewport.width}px`,
        height: `${cameraViewport.height}px`,
        transform: `translate(-50%, -50%) scale(${viewportScale})`,
        transformOrigin: "center center",
      }
    : undefined;
  const rootStyle =
    mode === "edit" && cameraViewport
      ? {
          aspectRatio: `${cameraViewport.width} / ${cameraViewport.height}`,
          maxWidth: getEditorPreviewMaxWidth(cameraViewport),
        }
      : undefined;

  const handleArcadeRetry = () => {
    void rendererRef.current?.retryArcadeRun();
    rootRef.current?.focus();
  };
  const handleRuntimeUpdate = useCallback(
    (view: GameRuntimeView) => {
      setRuntimeView(view);
      onRuntimeViewChange?.(view);
    },
    [onRuntimeViewChange],
  );

  useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }

    const updateAvailableViewport = () => {
      setAvailableViewport({
        width: root.clientWidth,
        height: root.clientHeight,
      });
    };
    updateAvailableViewport();

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(updateAvailableViewport);
      observer.observe(root);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateAvailableViewport);
    return () => window.removeEventListener("resize", updateAvailableViewport);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const normalized = normalizeGameDocument(document);

    if (!host || !normalized.ok) {
      return;
    }

    setRuntimeView(EMPTY_RUNTIME_VIEW);
    const renderer = new GameRenderer({
      host,
      document: normalized.document,
      interactive: mode === "play",
      onRuntimeUpdate: handleRuntimeUpdate,
    });
    let disposed = false;
    rendererRef.current = renderer;
    void renderer.mount(normalized.document).catch((error: unknown) => {
      console.error("Failed to mount Pixi game renderer:", error);
      if (!disposed) {
        renderer.destroy();
        rendererRef.current = null;
      }
    });

    return () => {
      disposed = true;
      renderer.destroy();
      rendererRef.current = null;
    };
  }, [document, handleRuntimeUpdate, mode]);

  return (
    <div
      ref={rootRef}
      aria-label="Playable Pixi game preview"
      data-mode={mode}
      tabIndex={0}
      style={rootStyle}
      className={
        mode === "play"
          ? "relative h-full min-h-0 w-full overflow-hidden rounded-lg bg-slate-950"
          : "relative mx-auto min-h-0 w-full overflow-hidden rounded-lg bg-slate-950"
      }
    >
      <div
        ref={hostRef}
        data-testid="game-engine-canvas-host"
        data-player-speed={playerControl?.speed}
        data-player-jump-height={playerControl?.jumpVisualHeight ?? 64}
        data-active-prompt={runtimeView.activePrompt}
        data-arcade-lives={runtimeView.arcadeLives ?? ""}
        data-arcade-score={runtimeView.arcadeScore ?? ""}
        data-arcade-status={runtimeView.arcadeStatus}
        data-arcade-retry-count={runtimeView.arcadeRetryCount ?? ""}
        data-arcade-timer-ms={runtimeView.arcadeTimerMsRemaining ?? ""}
        data-collected-items={runtimeView.collectedItems.join(",")}
        data-collected-item-count={runtimeView.collectedItemCount}
        data-container-states={runtimeView.containerStates.join(",")}
        data-opened-interactions={runtimeView.openedInteractionIds.join(",")}
        data-player-x={Math.round(runtimeView.playerPosition.x)}
        data-player-y={Math.round(runtimeView.playerPosition.y)}
        data-camera-x={Math.round(runtimeView.camera.x)}
        data-camera-y={Math.round(runtimeView.camera.y)}
        data-viewport-width={Math.round(runtimeView.camera.width)}
        data-viewport-height={Math.round(runtimeView.camera.height)}
        data-scene-background={runtimeView.sceneBackground}
        data-scene-id={runtimeView.sceneId}
        className="absolute top-1/2 left-1/2"
        style={hostStyle}
      />
      {runtimeView.activePrompt ? (
        <div
          aria-live="polite"
          data-testid="game-engine-active-prompt"
          className="sr-only"
        >
          {runtimeView.activePrompt}
        </div>
      ) : null}
      {runtimeView.arcadeScore !== null && runtimeView.arcadeLives !== null ? (
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-x-3 gap-y-1 rounded-md bg-slate-950/75 px-3 py-2 text-sm font-semibold text-white shadow-sm">
          <span className="inline-flex items-center gap-1">
            <ArcadeHudIcon src={scoreIconSrc} testId="arcade-score-icon" />
            Score {runtimeView.arcadeScore}
          </span>
          <span className="inline-flex items-center gap-1">
            <ArcadeHudIcon src={livesIconSrc} testId="arcade-lives-icon" />
            Lives {runtimeView.arcadeLives}
          </span>
          {runtimeView.arcadeTimerMsRemaining !== null ? (
            <span className="inline-flex items-center gap-1">
              <ArcadeHudIcon src={timerIconSrc} testId="arcade-timer-icon" />
              Time {formatArcadeTimer(runtimeView.arcadeTimerMsRemaining)}
            </span>
          ) : null}
        </div>
      ) : null}
      {runtimeView.arcadeStatus === "game-over" ? (
        <div className="absolute inset-x-4 top-1/2 flex -translate-y-1/2 flex-col items-center gap-2 rounded-lg bg-slate-950/85 px-4 py-3 text-center text-white shadow-lg">
          <button
            type="button"
            onClick={handleArcadeRetry}
            className="inline-flex items-center gap-2 rounded-md bg-white px-3 py-2 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Try again</span>
          </button>
          <p className="text-sm text-slate-200">
            Press Space, Enter, or R to retry.
          </p>
        </div>
      ) : null}
    </div>
  );
}

const getViewportScale = ({
  viewport,
  availableViewport,
  previewHeight,
}: {
  viewport: { width: number; height: number } | undefined;
  availableViewport: { width: number; height: number };
  previewHeight: number;
}): number => {
  if (!viewport) {
    return 1;
  }

  if (availableViewport.width > 0 && availableViewport.height > 0) {
    return Math.min(
      availableViewport.width / viewport.width,
      availableViewport.height / viewport.height,
    );
  }

  return previewHeight / viewport.height;
};

const EDITOR_PREVIEW_MIN_HEIGHT_PX = 240;
const EDITOR_PREVIEW_MAX_HEIGHT_PX = 720;
const EDITOR_PREVIEW_RESERVED_HEIGHT_REM = 22;

const getEditorPreviewMaxWidth = (viewport: {
  width: number;
  height: number;
}): string => {
  const ratio = viewport.width / viewport.height;

  return `min(100%, clamp(${formatCssNumber(
    ratio * EDITOR_PREVIEW_MIN_HEIGHT_PX,
  )}px, calc(${formatCssNumber(ratio * 100)}vh - ${formatCssNumber(
    ratio * EDITOR_PREVIEW_RESERVED_HEIGHT_REM,
  )}rem), ${formatCssNumber(ratio * EDITOR_PREVIEW_MAX_HEIGHT_PX)}px))`;
};

const formatCssNumber = (value: number): string =>
  Number(value.toFixed(4)).toString();

const EMPTY_RUNTIME_VIEW: GameRuntimeView = {
  activePrompt: "",
  arcadeLives: null,
  arcadeScore: null,
  arcadeStatus: "ready",
  arcadeRetryCount: null,
  arcadeTimerMsRemaining: null,
  collectedItems: [],
  collectedItemCount: 0,
  containerStates: [],
  openedInteractionIds: [],
  sceneBackground: "",
  sceneId: "",
  playerPosition: { x: 0, y: 0 },
  camera: { x: 0, y: 0, width: 0, height: 0 },
};

const formatArcadeTimer = (timerMsRemaining: number): string =>
  `${Math.ceil(Math.max(0, timerMsRemaining) / 1000)}s`;

const resolveHudIconSrc = (
  document: GameDocument,
  assetId: string | undefined,
): string | undefined => {
  if (!assetId) {
    return undefined;
  }

  const asset = document.assets.find((candidate) => candidate.id === assetId);
  return asset &&
    asset.src.trim() !== "" &&
    (asset.source?.role === undefined || asset.source.role === "ui-icon")
    ? asset.src
    : undefined;
};

function ArcadeHudIcon({
  src,
  testId,
}: {
  src: string | undefined;
  testId: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return null;
  }

  return (
    // Dynamic manifest images may be local or approved storage URLs.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      data-testid={testId}
      className="size-4 object-contain"
      onError={() => setFailedSrc(src)}
    />
  );
}
