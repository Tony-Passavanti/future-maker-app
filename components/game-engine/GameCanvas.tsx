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
      console.error("Failed to mount V1 game renderer:", error);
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
      aria-label="Playable V1 game preview"
      data-mode={mode}
      className="relative min-h-[360px] w-full overflow-hidden rounded-lg bg-slate-950"
    >
      <div
        ref={hostRef}
        data-testid="game-engine-canvas-host"
        className="flex h-full min-h-[360px] w-full items-center justify-center"
      />
    </div>
  );
}
