"use client";

import { useEffect, useRef, useState } from "react";

import { normalizeGameDocument } from "@/lib/game-engine/document";
import {
  GameRenderer,
  type GameRuntimeView,
} from "@/lib/game-engine/GameRenderer";
import type { GameDocument } from "@/lib/game-engine/types";

type GameCanvasProps = {
  document: GameDocument;
  mode?: "edit" | "play";
};

export function GameCanvas({ document, mode = "edit" }: GameCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
  const [runtimeView, setRuntimeView] =
    useState<GameRuntimeView>(EMPTY_RUNTIME_VIEW);
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  );
  const previewHeight = mode === "play" ? 640 : 360;
  const worldScale = scene
    ? Math.min(1, previewHeight / scene.world.size.height)
    : 1;
  const playerControl = scene?.entities.find(
    (entity) => entity.kind === "player",
  )?.components.playerControl;
  const hostStyle = scene
    ? {
        width: `${scene.world.size.width}px`,
        height: `${scene.world.size.height}px`,
        transform: `translateX(-50%) scale(${worldScale})`,
        transformOrigin: "top center",
      }
    : undefined;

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
      onRuntimeUpdate: setRuntimeView,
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
  }, [document]);

  return (
    <div
      aria-label="Playable Pixi game preview"
      data-mode={mode}
      tabIndex={0}
      className="relative min-h-[360px] w-full overflow-hidden rounded-lg bg-slate-950"
    >
      <div
        ref={hostRef}
        data-testid="game-engine-canvas-host"
        data-player-speed={playerControl?.speed}
        data-player-jump-height={playerControl?.jumpVisualHeight ?? 64}
        data-active-prompt={runtimeView.activePrompt}
        data-collected-items={runtimeView.collectedItems.join(",")}
        data-collected-item-count={runtimeView.collectedItemCount}
        data-container-states={runtimeView.containerStates.join(",")}
        data-opened-interactions={runtimeView.openedInteractionIds.join(",")}
        data-player-x={Math.round(runtimeView.playerPosition.x)}
        data-player-y={Math.round(runtimeView.playerPosition.y)}
        data-scene-background={runtimeView.sceneBackground}
        data-scene-id={runtimeView.sceneId}
        className="absolute top-0 left-1/2"
        style={hostStyle}
      />
      {runtimeView.activePrompt ? (
        <div
          data-testid="game-engine-active-prompt"
          className="bg-background/95 text-foreground border-border absolute bottom-4 left-1/2 -translate-x-1/2 rounded-md border px-3 py-2 text-sm font-medium shadow-sm"
        >
          {runtimeView.activePrompt}
        </div>
      ) : null}
    </div>
  );
}

const EMPTY_RUNTIME_VIEW: GameRuntimeView = {
  activePrompt: "",
  collectedItems: [],
  collectedItemCount: 0,
  containerStates: [],
  openedInteractionIds: [],
  sceneBackground: "",
  sceneId: "",
  playerPosition: { x: 0, y: 0 },
};
