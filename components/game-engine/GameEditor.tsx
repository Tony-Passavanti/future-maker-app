"use client";

import { Minimize2, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  logV1ManualOperationEvent,
  logV1PlayModeEvent,
  saveGameDocument,
} from "@/app/(app)/games/[id]/actions";
import { useEditorSessionId } from "@/components/sessions/EditorSessionProvider";
import { Button } from "@/components/ui/button";
import { applyGameDocumentOperation } from "@/lib/game-engine/operations";
import type { GameDocument, GameEntity } from "@/lib/game-engine/types";

import { GameCanvas } from "./GameCanvas";
import { PixiChattyPanel } from "./PixiChattyPanel";

type GameEditorProps = {
  initialDocument: GameDocument;
  projectId?: string;
};

type SaveStatus = "idle" | "saved" | "error";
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
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isChattyPending, setIsChattyPending] = useState(false);
  const playModeEndedRef = useRef(true);
  const [isPending, startTransition] = useTransition();

  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  const player = startScene?.entities.find(
    (entity) => entity.kind === "player",
  );
  const collectibles =
    startScene?.entities.filter((entity) => entity.kind === "collectible") ??
    [];
  const interactables =
    startScene?.entities.filter((entity) => entity.components.interaction) ??
    [];
  const canEdit =
    (projectId === undefined || activeSessionId !== null) &&
    !isPending &&
    !isChattyPending;
  const applyOperation = (
    operation: Parameters<typeof applyGameDocumentOperation>[1],
  ) => {
    const result = applyGameDocumentOperation(document, operation);
    if (result.ok) {
      setDocument(result.document);
      setSaveStatus("idle");
      setError(null);
      setHasUnsavedChanges(true);
      logManualOperation(operation);
    }
  };
  const canSave =
    projectId !== undefined &&
    activeSessionId !== null &&
    hasUnsavedChanges &&
    !isPending &&
    !isChattyPending;

  function logManualOperation(
    operation: Parameters<typeof applyGameDocumentOperation>[1],
  ) {
    if (!projectId || !activeSessionId) {
      return;
    }

    void logV1ManualOperationEvent(projectId, operation, activeSessionId)
      .then((result) => {
        if (!result.ok) {
          console.warn("Failed to log V1 manual operation:", result.error);
        }
      })
      .catch((error) => {
        console.warn("Failed to log V1 manual operation:", error);
      });
  }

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

  function handleSave() {
    if (!projectId) {
      return;
    }
    if (!activeSessionId) {
      setSaveStatus("error");
      setError("Editor session is still starting.");
      return;
    }

    startTransition(async () => {
      setError(null);
      const result = await saveGameDocument(
        projectId,
        document,
        activeSessionId,
      );
      if (result.ok) {
        setDocument(result.document);
        setSaveStatus("saved");
        setHasUnsavedChanges(false);
        toast.success("Game saved");
        return;
      }

      setSaveStatus("error");
      setError(result.error);
      toast.error("Save failed", { description: result.error });
    });
  }

  function handleChattyDocumentChange(nextDocument: GameDocument) {
    setDocument(nextDocument);
    setSaveStatus("saved");
    setError(null);
    setHasUnsavedChanges(false);
  }

  return (
    <>
      <section
        aria-label="Pixi JSON game editor"
        className={
          mode === "play"
            ? "hidden"
            : "grid min-h-[640px] gap-4 lg:grid-cols-[minmax(0,1fr)_360px]"
        }
      >
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Pixi JSON
            </p>
            <h1 className="font-heading text-2xl font-semibold tracking-normal">
              {document.title}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-muted-foreground flex gap-3 text-sm">
              <span>{startScene?.entities.length ?? 0} objects</span>
              <span>{collectibles.length} crystals</span>
              <span>{interactables.length} interactions</span>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={enterPlayMode}
              disabled={!canEdit}
            >
              <Play className="size-4" aria-hidden="true" />
              Play
            </Button>
          </div>
        </div>

        <section
          aria-label="Pixi game preview"
          className="min-w-0"
          data-testid="pixi-preview-pane"
        >
          {mode === "edit" ? (
            <GameCanvas document={document} mode="edit" />
          ) : null}
        </section>
      </div>

        <aside
          aria-label="Pixi inspector"
          className="border-border/70 bg-background flex flex-col gap-5 rounded-lg border p-4"
        >
          <div>
            <h2 className="font-heading text-lg font-semibold tracking-normal">
              Scene inspector
            </h2>
            <p className="text-muted-foreground text-sm">
              Starter room settings and character details.
            </p>
          </div>

          {projectId ? (
            <div className="border-border/70 bg-muted/20 flex flex-wrap items-center gap-3 rounded-lg border p-3">
              <Button type="button" onClick={handleSave} disabled={!canSave}>
                {isPending ? "Saving" : "Save"}
              </Button>
              {saveStatus === "saved" ? (
                <p className="text-sm font-medium text-emerald-700">Saved</p>
              ) : null}
              {saveStatus === "error" && error ? (
                <p className="text-destructive text-sm font-medium">{error}</p>
              ) : null}
            </div>
          ) : null}

          <EditableField
            label="Scene name"
            value={startScene?.name ?? ""}
            disabled={!canEdit}
            onChange={(name) => {
              if (startScene) {
                applyOperation({
                  type: "renameScene",
                  sceneId: startScene.id,
                  name,
                });
              }
            }}
          />
          <EditableField
            label="World background"
            value={startScene?.world.backgroundColor ?? ""}
            type="color"
            disabled={!canEdit}
            onChange={(backgroundColor) => {
              if (startScene) {
                applyOperation({
                  type: "changeWorldBackground",
                  sceneId: startScene.id,
                  backgroundColor,
                });
              }
            }}
          />
          <EditableField
            label="Player"
            value={player?.name ?? ""}
            disabled={!canEdit}
            onChange={(name) => {
              if (player) {
                applyOperation({
                  type: "renameEntity",
                  entityId: player.id,
                  name,
                });
              }
            }}
          />
          <EditableField
            label="Player color"
            value={getPlayerColor(player)}
            type="color"
            disabled={!canEdit}
            onChange={(color) => {
              if (player) {
                applyOperation({
                  type: "changeEntityColor",
                  entityId: player.id,
                  color,
                });
              }
            }}
          />
          <EditableField
            label="Player speed"
            value={getPlayerSpeed(player).toString()}
            type="number"
            min={1}
            disabled={!canEdit}
            onChange={(speed) => {
              if (player) {
                applyOperation({
                  type: "set-player-move-speed",
                  entityId: player.id,
                  speed: Number(speed),
                });
              }
            }}
          />
          <EditableField
            label="Player jump height"
            value={getPlayerJumpHeight(player).toString()}
            type="number"
            min={0}
            max={160}
            disabled={!canEdit}
            onChange={(jumpVisualHeight) => {
              if (player) {
                applyOperation({
                  type: "set-player-jump-height",
                  entityId: player.id,
                  jumpVisualHeight: Number(jumpVisualHeight),
                });
              }
            }}
          />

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
            solids={
              startScene?.entities.filter((entity) => entity.kind === "solid")
                .length ?? 0
            }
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
  <div className="border-border/70 rounded-lg border p-3">
    <h3 className="font-heading text-sm font-semibold">Scene contents</h3>
    <ul className="text-muted-foreground mt-2 space-y-1 text-sm">
      <li>{collectibles} collectibles</li>
      <li>{interactables} interactable objects</li>
      <li>{solids} solid bounds</li>
    </ul>
  </div>
);

const EditableField = ({
  label,
  value,
  type = "text",
  disabled = false,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  type?: "color" | "number" | "text";
  disabled?: boolean;
  min?: number;
  max?: number;
  onChange: (value: string) => void;
}) => (
  <label className="flex flex-col gap-2 text-sm font-medium">
    {label}
    <input
      aria-label={label}
      type={type}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      min={type === "number" ? min : undefined}
      max={type === "number" ? max : undefined}
      className="border-input bg-background h-10 rounded-md border px-3 text-sm"
    />
  </label>
);

const getPlayerSpeed = (player: GameEntity | undefined): number =>
  player?.components.playerControl?.speed ?? 0;

const getPlayerJumpHeight = (player: GameEntity | undefined): number =>
  player?.components.playerControl?.jumpVisualHeight ?? 64;

const getPlayerColor = (player: GameEntity | undefined): string => {
  const visual = player?.components.visual;

  if (!visual) {
    return "#000000";
  }

  return visual.mode === "primitive"
    ? visual.color
    : (visual.tint ?? "#ffffff");
};
