"use client";

import { useEffect, useRef } from "react";

import { normalizeGameDocument } from "@/lib/game-engine/document";
import { GameRenderer } from "@/lib/game-engine/GameRenderer";
import type { GameDocument } from "@/lib/game-engine/types";

type GameCanvasProps = {
  document: GameDocument;
  mode?: "edit" | "play";
};

export function GameCanvas({ document, mode = "edit" }: GameCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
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

    const renderer = new GameRenderer({
      host,
      document: normalized.document,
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
      className="relative min-h-[360px] w-full overflow-hidden rounded-lg bg-slate-950"
    >
      <div
        ref={hostRef}
        data-testid="game-engine-canvas-host"
        data-player-speed={playerControl?.speed}
        data-player-jump-height={playerControl?.jumpVisualHeight ?? 64}
        className="absolute top-0 left-1/2"
        style={hostStyle}
      />
    </div>
  );
}
