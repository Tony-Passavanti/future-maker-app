"use client";

import {
  Boxes,
  Gamepad2,
  Gem,
  MessageCircle,
  Minimize2,
  Play,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { logV1PlayModeEvent } from "@/app/(app)/games/[id]/actions";
import { useEditorSessionId } from "@/components/sessions/EditorSessionProvider";
import { Button } from "@/components/ui/button";
import type { GameDocument } from "@/lib/game-engine/types";

import { GameCanvas } from "./GameCanvas";
import { PixiChattyPanel } from "./PixiChattyPanel";

type GameEditorProps = {
  initialDocument: GameDocument;
  projectId?: string;
};

type EditorMode = "edit" | "play";

export function GameEditor({ initialDocument, projectId }: GameEditorProps) {
  return (
    <GameEditorStateful
      key={projectId ?? getInitialDocumentIdentityKey(initialDocument)}
      initialDocument={initialDocument}
      projectId={projectId}
    />
  );
}

function GameEditorStateful({ initialDocument, projectId }: GameEditorProps) {
  const activeSessionId = useEditorSessionId();
  const [document, setDocument] = useState(initialDocument);
  const [mode, setMode] = useState<EditorMode>("edit");
  const [isChattyPending, setIsChattyPending] = useState(false);
  const playModeEndedRef = useRef(true);

  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  const collectibles =
    startScene?.entities.filter((entity) => entity.kind === "collectible") ??
    [];
  const interactables =
    startScene?.entities.filter((entity) => entity.components.interaction) ??
    [];
  const solids =
    startScene?.entities.filter((entity) => entity.kind === "solid").length ??
    0;
  const canPlay =
    (projectId === undefined || activeSessionId !== null) && !isChattyPending;

  const logPlayModeEvent = useCallback(
    (eventType: "v1_play_started" | "v1_play_ended") => {
      if (!projectId || !activeSessionId) {
        return;
      }

      void logV1PlayModeEvent(projectId, eventType, activeSessionId)
        .then((result) => {
          if (!result.ok) {
            console.warn("Failed to log V1 play mode event:", result.error);
          }
        })
        .catch((error) => {
          console.warn("Failed to log V1 play mode event:", error);
        });
    },
    [activeSessionId, projectId],
  );

  const enterPlayMode = useCallback(() => {
    playModeEndedRef.current = false;
    setMode("play");
    logPlayModeEvent("v1_play_started");
  }, [logPlayModeEvent]);

  const logPlayEndedOnce = useCallback(() => {
    if (playModeEndedRef.current) {
      return;
    }
    playModeEndedRef.current = true;
    logPlayModeEvent("v1_play_ended");
  }, [logPlayModeEvent]);

  const exitPlayMode = useCallback(() => {
    setMode("edit");
    logPlayEndedOnce();
  }, [logPlayEndedOnce]);

  useEffect(() => {
    if (mode !== "play") {
      return;
    }

    globalThis.document.body.dataset.pixiPlayMode = "true";
    return () => {
      delete globalThis.document.body.dataset.pixiPlayMode;
    };
  }, [mode]);

  useEffect(() => {
    if (mode !== "play") {
      return;
    }

    function handlePageHide() {
      logPlayEndedOnce();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.code === "Escape") {
        exitPlayMode();
      }
    }

    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("keydown", handleKeyDown);
      logPlayEndedOnce();
    };
  }, [exitPlayMode, logPlayEndedOnce, mode]);

  function handleChattyDocumentChange(nextDocument: GameDocument) {
    setDocument(nextDocument);
  }

  return (
    <>
      <section
        aria-label="Pixi JSON game editor"
        className={
          mode === "play"
            ? "hidden"
            : "grid min-h-[680px] gap-5 xl:grid-cols-[minmax(0,1fr)_400px]"
        }
      >
        <div className="flex min-w-0 flex-col gap-4">
          <div className="border-border/70 bg-card rounded-lg border p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                    Pixi JSON
                  </p>
                  <span className="border-primary/25 bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium">
                    <Sparkles className="size-3" aria-hidden="true" />
                    Chat-only editing
                  </span>
                </div>
                <h1 className="font-heading truncate text-2xl font-semibold tracking-normal">
                  {document.title}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-muted-foreground flex flex-wrap gap-3 text-sm">
                  <span className="inline-flex items-center gap-1">
                    <Boxes className="size-4" aria-hidden="true" />
                    {startScene?.entities.length ?? 0} objects
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Gem className="size-4" aria-hidden="true" />
                    {collectibles.length} crystals
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="size-4" aria-hidden="true" />
                    {interactables.length} interactions
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={enterPlayMode}
                  disabled={!canPlay}
                >
                  <Play className="size-4" aria-hidden="true" />
                  Play
                </Button>
              </div>
            </div>
          </div>

          <section
            aria-label="Pixi game preview"
            className="border-border/70 bg-card min-w-0 rounded-lg border p-3 shadow-sm"
            data-testid="pixi-preview-pane"
          >
            {mode === "edit" ? (
              <GameCanvas document={document} mode="edit" />
            ) : null}
          </section>
        </div>

        <aside
          aria-label="Pixi game changes"
          className="border-border/70 bg-card flex min-h-[640px] flex-col gap-5 rounded-lg border p-4 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
              <Gamepad2 className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-heading text-lg font-semibold tracking-normal">
                Change with Chatty
              </h2>
              <p className="text-muted-foreground text-sm">
                Ask for safe game changes and review them in the live preview.
              </p>
            </div>
          </div>

          {projectId ? (
            <PixiChattyPanel
              projectId={projectId}
              document={document}
              sessionId={activeSessionId}
              disabledReason={
                activeSessionId === null
                  ? "Editor session is still starting."
                  : null
              }
              onDocumentChange={handleChattyDocumentChange}
              onPendingChange={setIsChattyPending}
            />
          ) : null}

          <SceneContents
            collectibles={collectibles.length}
            interactables={interactables.length}
            solids={solids}
          />
        </aside>
      </section>

      {mode === "play" ? (
        <div
          data-testid="pixi-full-screen-play-mode"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950 p-4"
        >
          <Button
            type="button"
            onClick={exitPlayMode}
            className="absolute top-4 right-4 z-10"
          >
            <Minimize2 data-icon="inline-start" />
            Back to editor
          </Button>
          <div className="h-full w-full max-w-[calc((100vh-2rem)*16/9)]">
            <GameCanvas document={document} mode="play" />
          </div>
        </div>
      ) : null}
    </>
  );
}

const initialDocumentIdentityKeys = new WeakMap<GameDocument, number>();
let nextInitialDocumentIdentityKey = 0;

const getInitialDocumentIdentityKey = (document: GameDocument): number => {
  const existingKey = initialDocumentIdentityKeys.get(document);
  if (existingKey !== undefined) {
    return existingKey;
  }

  const key = nextInitialDocumentIdentityKey;
  nextInitialDocumentIdentityKey += 1;
  initialDocumentIdentityKeys.set(document, key);
  return key;
};

const SceneContents = ({
  collectibles,
  interactables,
  solids,
}: {
  collectibles: number;
  interactables: number;
  solids: number;
}) => (
  <div className="border-border/70 border-t pt-4">
    <h3 className="font-heading text-sm font-semibold">Scene contents</h3>
    <dl className="mt-3 grid grid-cols-3 gap-2">
      <div className="bg-muted/40 rounded-md px-2 py-2">
        <dt className="text-muted-foreground text-xs">Crystals</dt>
        <dd className="font-heading text-lg font-semibold">{collectibles}</dd>
      </div>
      <div className="bg-muted/40 rounded-md px-2 py-2">
        <dt className="text-muted-foreground text-xs">Actions</dt>
        <dd className="font-heading text-lg font-semibold">{interactables}</dd>
      </div>
      <div className="bg-muted/40 rounded-md px-2 py-2">
        <dt className="text-muted-foreground text-xs">Bounds</dt>
        <dd className="font-heading text-lg font-semibold">{solids}</dd>
      </div>
    </dl>
  </div>
);
