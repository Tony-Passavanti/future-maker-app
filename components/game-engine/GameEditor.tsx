"use client";

import {
  Boxes,
  ChevronDown,
  Gamepad2,
  Gem,
  History,
  MessageCircle,
  Minimize2,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import {
  logV1PlayModeEvent,
  restoreGameDocumentVersion,
} from "@/app/(app)/games/[id]/actions";
import { useEditorSessionId } from "@/components/sessions/EditorSessionProvider";
import { Button } from "@/components/ui/button";
import type { GameRuntimeView } from "@/lib/game-engine/GameRenderer";
import type { LogV1PlayOutcomeMetadata } from "@/lib/game-engine/logging";
import type { GameDocument } from "@/lib/game-engine/types";
import type { GameDocumentVersionSummary } from "@/lib/game-engine/versionHistory";

import { GameCanvas } from "./GameCanvas";
import { PixiChattyPanel } from "./PixiChattyPanel";

type GameEditorProps = {
  initialDocument: GameDocument;
  initialVersionId?: string | null;
  projectId?: string;
  initialVersionHistory?: GameDocumentVersionSummary[];
};

type EditorMode = "edit" | "play";

type SavedDocumentVersion = {
  versionId: string;
  version: number;
};

const RESTORE_UNAVAILABLE_MESSAGE =
  "Restore is temporarily unavailable. Please try again.";

export function GameEditor({
  initialDocument,
  initialVersionId = null,
  projectId,
  initialVersionHistory,
}: GameEditorProps) {
  return (
    <GameEditorStateful
      key={projectId ?? getInitialDocumentIdentityKey(initialDocument)}
      initialDocument={initialDocument}
      initialVersionId={initialVersionId}
      projectId={projectId}
      initialVersionHistory={initialVersionHistory}
    />
  );
}

function GameEditorStateful({
  initialDocument,
  initialVersionId = null,
  projectId,
  initialVersionHistory,
}: GameEditorProps) {
  const activeSessionId = useEditorSessionId();
  const [document, setDocument] = useState(initialDocument);
  const [currentVersionId, setCurrentVersionId] = useState(
    initialVersionId ??
      initialVersionHistory?.find((version) => version.isCurrent)?.versionId ??
      null,
  );
  const [versionHistory, setVersionHistory] = useState(
    initialVersionHistory ?? [],
  );
  const [mode, setMode] = useState<EditorMode>("edit");
  const [isChattyPending, setIsChattyPending] = useState(false);
  const playModeEndedRef = useRef(true);
  const playStartedAtMsRef = useRef<number | null>(null);
  const latestPlayRuntimeViewRef = useRef<GameRuntimeView | null>(null);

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
    (
      eventType: "v1_play_started" | "v1_play_ended",
      outcome?: LogV1PlayOutcomeMetadata,
    ) => {
      if (!projectId || !activeSessionId) {
        return;
      }

      const logPromise =
        outcome === undefined
          ? logV1PlayModeEvent(projectId, eventType, activeSessionId)
          : logV1PlayModeEvent(projectId, eventType, activeSessionId, outcome);

      void logPromise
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
    playStartedAtMsRef.current = Date.now();
    latestPlayRuntimeViewRef.current = null;
    setMode("play");
    logPlayModeEvent("v1_play_started");
  }, [logPlayModeEvent]);

  const handlePlayRuntimeViewChange = useCallback((view: GameRuntimeView) => {
    latestPlayRuntimeViewRef.current = view;
  }, []);

  const logPlayEndedOnce = useCallback(() => {
    if (playModeEndedRef.current) {
      return;
    }
    playModeEndedRef.current = true;
    const outcome = buildArcadePlayOutcomeMetadata({
      document,
      runtimeView: latestPlayRuntimeViewRef.current,
      startedAtMs: playStartedAtMsRef.current,
    });
    playStartedAtMsRef.current = null;
    latestPlayRuntimeViewRef.current = null;
    logPlayModeEvent("v1_play_ended", outcome);
  }, [document, logPlayModeEvent]);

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

  function handleChattyDocumentChange(
    nextDocument: GameDocument,
    savedVersion?: SavedDocumentVersion,
  ) {
    const previousDocument = document;
    setDocument(nextDocument);
    if (!savedVersion) {
      return;
    }
    setCurrentVersionId(savedVersion.versionId);

    setVersionHistory((current) => [
      {
        versionId: savedVersion.versionId,
        version: savedVersion.version,
        createdAt: new Date().toISOString(),
        isCurrent: true,
        title: `Version ${savedVersion.version}`,
        summary: summarizeDocumentChange(nextDocument, previousDocument),
      },
      ...current
        .filter((version) => version.versionId !== savedVersion.versionId)
        .map((version) => ({
          ...version,
          isCurrent: false,
        })),
    ]);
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
        <div className="flex min-h-0 min-w-0 flex-col gap-4">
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
              expectedVersionId={currentVersionId}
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

          <VersionHistoryPanel
            projectId={projectId}
            sessionId={activeSessionId}
            isChattyPending={isChattyPending}
            versions={versionHistory}
            expectedVersionId={currentVersionId}
            onRestored={({
              document,
              restoredFromVersion,
              newVersion,
              versionId,
            }) => {
              setDocument(document);
              setCurrentVersionId(versionId);
              setVersionHistory((current) => [
                {
                  versionId,
                  version: newVersion,
                  createdAt: new Date().toISOString(),
                  isCurrent: true,
                  title: `Version ${newVersion}`,
                  summary: `Restored version ${restoredFromVersion}`,
                },
                ...current.map((version) => ({
                  ...version,
                  isCurrent: false,
                })),
              ]);
            }}
          />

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
          className="fixed inset-0 z-50 bg-slate-950"
        >
          <Button
            type="button"
            onClick={exitPlayMode}
            className="absolute top-4 right-4 z-10"
          >
            <Minimize2 data-icon="inline-start" />
            Back to editor
          </Button>
          <div className="h-full w-full">
            <GameCanvas
              document={document}
              mode="play"
              onRuntimeViewChange={handlePlayRuntimeViewChange}
            />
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

function summarizeDocumentChange(
  nextDocument: GameDocument,
  previousDocument: GameDocument,
): string {
  if (playerSpeed(nextDocument) !== playerSpeed(previousDocument)) {
    return "Changed player speed";
  }

  if (nextDocument.scenes.length > previousDocument.scenes.length) {
    return "Added a scene";
  }

  if (entityCount(nextDocument) > entityCount(previousDocument)) {
    return "Added game objects";
  }

  if (nextDocument.title !== previousDocument.title) {
    return "Renamed game";
  }

  return "Saved game version";
}

function playerSpeed(document: GameDocument): number | null {
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  const player = startScene?.entities.find(
    (entity) => entity.kind === "player",
  );

  return player?.components.playerControl?.speed ?? null;
}

function entityCount(document: GameDocument): number {
  return document.scenes.reduce(
    (total, scene) => total + scene.entities.length,
    0,
  );
}

function buildArcadePlayOutcomeMetadata({
  document,
  runtimeView,
  startedAtMs,
}: {
  document: GameDocument;
  runtimeView: GameRuntimeView | null;
  startedAtMs: number | null;
}): LogV1PlayOutcomeMetadata | undefined {
  const hasArcadeLoop = document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  const hasArcadeRuntime =
    runtimeView !== null &&
    (runtimeView.arcadeScore !== null ||
      runtimeView.arcadeLives !== null ||
      runtimeView.arcadeRetryCount !== null);
  if (!hasArcadeLoop && !hasArcadeRuntime) {
    return undefined;
  }

  return {
    templateId: document.metadata.template,
    completed: runtimeView?.arcadeStatus === "completed",
    retryCount: runtimeView?.arcadeRetryCount ?? 0,
    finalScore: runtimeView?.arcadeScore ?? null,
    livesRemaining: runtimeView?.arcadeLives ?? null,
    elapsedMs:
      startedAtMs === null
        ? 0
        : Math.max(0, Math.round(Date.now() - startedAtMs)),
  };
}

type RestoreOutcome = {
  document: GameDocument;
  restoredFromVersion: number;
  newVersion: number;
  versionId: string;
};

const VersionHistoryPanel = ({
  projectId,
  sessionId,
  isChattyPending,
  versions,
  expectedVersionId,
  onRestored,
}: {
  projectId?: string;
  sessionId: string | null;
  isChattyPending: boolean;
  versions: GameDocumentVersionSummary[];
  expectedVersionId: string | null;
  onRestored: (outcome: RestoreOutcome) => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [selectedVersion, setSelectedVersion] =
    useState<GameDocumentVersionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [dialogPortalElement] = useState<HTMLDivElement | null>(() => {
    if (typeof globalThis.document === "undefined") {
      return null;
    }

    const portalElement = globalThis.document.createElement("div");
    portalElement.setAttribute("data-version-history-restore-dialog-root", "");
    return portalElement;
  });
  const historyButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const shouldRestoreFocusRef = useRef(false);

  useLayoutEffect(() => {
    if (!selectedVersion) {
      return;
    }

    if (!previousFocusRef.current) {
      const activeElement =
        globalThis.document.activeElement instanceof HTMLElement
          ? globalThis.document.activeElement
          : null;
      previousFocusRef.current =
        activeElement && activeElement !== globalThis.document.body
          ? activeElement
          : historyButtonRef.current;
    }

    if (!dialogPortalElement) {
      return;
    }

    globalThis.document.body.append(dialogPortalElement);

    const hiddenSiblings = Array.from(globalThis.document.body.children)
      .filter((element) => element !== dialogPortalElement)
      .map((element) => ({
        element: element as HTMLElement & { inert?: boolean },
        ariaHidden: element.getAttribute("aria-hidden"),
        inert: Boolean((element as HTMLElement & { inert?: boolean }).inert),
      }));

    for (const { element } of hiddenSiblings) {
      element.setAttribute("aria-hidden", "true");
      element.setAttribute("inert", "");
      element.inert = true;
    }

    queueMicrotask(() => {
      (restoreButtonRef.current ?? dialogRef.current)?.focus();
    });

    return () => {
      for (const { element, ariaHidden, inert } of hiddenSiblings) {
        if (ariaHidden === null) {
          element.removeAttribute("aria-hidden");
        } else {
          element.setAttribute("aria-hidden", ariaHidden);
        }
        if (inert) {
          element.setAttribute("inert", "");
        } else {
          element.removeAttribute("inert");
        }
        element.inert = inert;
      }
      if (dialogPortalElement.parentElement) {
        dialogPortalElement.remove();
      }
    };
  }, [dialogPortalElement, selectedVersion]);

  useLayoutEffect(() => {
    if (selectedVersion || isRestoring || !shouldRestoreFocusRef.current) {
      return;
    }

    const focusTarget =
      previousFocusRef.current &&
      globalThis.document.contains(previousFocusRef.current)
        ? previousFocusRef.current
        : historyButtonRef.current;

    shouldRestoreFocusRef.current = false;
    focusTarget?.focus();
    previousFocusRef.current = null;
  }, [isRestoring, selectedVersion]);

  function openRestoreDialog(version: GameDocumentVersionSummary) {
    if (isChattyPending) {
      return;
    }

    const activeElement =
      globalThis.document.activeElement instanceof HTMLElement
        ? globalThis.document.activeElement
        : null;
    previousFocusRef.current =
      activeElement && activeElement !== globalThis.document.body
        ? activeElement
        : historyButtonRef.current;
    setError(null);
    setSelectedVersion(version);
  }

  function closeRestoreDialog() {
    shouldRestoreFocusRef.current = true;
    setSelectedVersion(null);
    setError(null);
  }

  function handleRestoreDialogKeyDown(
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (isRestoring) {
        return;
      }
      closeRestoreDialog();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const focusableElements = Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(
        'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])',
      ) ?? [],
    ).filter(
      (element) => !element.hasAttribute("disabled") && element.tabIndex !== -1,
    );

    if (focusableElements.length === 0) {
      event.preventDefault();
      dialogRef.current?.focus();
      return;
    }

    const currentIndex = focusableElements.indexOf(
      globalThis.document.activeElement as HTMLElement,
    );
    const nextIndex = event.shiftKey
      ? currentIndex <= 0
        ? focusableElements.length - 1
        : currentIndex - 1
      : currentIndex === -1 || currentIndex === focusableElements.length - 1
        ? 0
        : currentIndex + 1;

    event.preventDefault();
    focusableElements[nextIndex]?.focus();
  }

  function handleRestore() {
    if (!projectId || !sessionId || !selectedVersion || !expectedVersionId) {
      return;
    }

    setError(null);
    setIsRestoring(true);
    void (async () => {
      try {
        const result = await restoreGameDocumentVersion(
          projectId,
          selectedVersion.versionId,
          sessionId,
          expectedVersionId,
        );
        if (!result.ok) {
          setError(result.error);
          setIsRestoring(false);
          return;
        }

        onRestored({
          document: result.document,
          restoredFromVersion: result.restoredFromVersion,
          newVersion: result.newVersion,
          versionId: result.versionId,
        });
        setIsRestoring(false);
        closeRestoreDialog();
      } catch {
        setError(RESTORE_UNAVAILABLE_MESSAGE);
        setIsRestoring(false);
      }
    })();
  }

  const restoreDialog = selectedVersion ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="restore-version-title"
        tabIndex={-1}
        onKeyDown={handleRestoreDialogKeyDown}
        className="border-border bg-background w-full max-w-sm rounded-lg border p-4 shadow-xl"
      >
        <h3
          id="restore-version-title"
          className="font-heading text-lg font-semibold"
        >
          Restore version {selectedVersion.version}
        </h3>
        <p className="text-muted-foreground mt-2 text-sm">
          A new current version will be saved from this history entry.
        </p>
        {error ? (
          <p role="alert" className="text-destructive mt-3 text-sm font-medium">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isRestoring}
            onClick={closeRestoreDialog}
          >
            Cancel
          </Button>
          <Button
            ref={restoreButtonRef}
            type="button"
            disabled={isRestoring}
            onClick={handleRestore}
          >
            <RotateCcw data-icon="inline-start" />
            {isRestoring ? "Restoring" : "Restore"}
          </Button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <section
      aria-label="Version history"
      className="border-border/70 border-t pt-4"
    >
      <button
        ref={historyButtonRef}
        type="button"
        className="hover:text-primary flex w-full items-center justify-between gap-3 text-left transition-colors"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((current) => !current)}
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <History
            className="text-primary size-4 shrink-0"
            aria-hidden="true"
          />
          <span className="font-heading text-sm font-semibold">History</span>
        </span>
        <ChevronDown
          className={
            isExpanded
              ? "size-4 shrink-0 transition-transform"
              : "size-4 shrink-0 -rotate-90 transition-transform"
          }
          aria-hidden="true"
        />
      </button>

      {isExpanded ? (
        <div className="mt-3 space-y-2">
          {versions.length > 0 ? (
            versions.map((version) => (
              <div
                key={version.versionId}
                className="border-border/70 bg-background rounded-md border px-3 py-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-heading text-sm font-semibold">
                        {version.title}
                      </p>
                      {version.isCurrent ? (
                        <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold">
                          Current
                        </span>
                      ) : null}
                    </div>
                    <p className="text-muted-foreground mt-1 text-sm">
                      {version.summary}
                    </p>
                  </div>
                  {!version.isCurrent && projectId ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={sessionId === null || isChattyPending}
                      onClick={() => openRestoreDialog(version)}
                    >
                      <RotateCcw data-icon="inline-start" />
                      Restore version {version.version}
                    </Button>
                  ) : null}
                </div>
              </div>
            ))
          ) : (
            <p className="text-muted-foreground text-sm">
              Version history will appear after the first save.
            </p>
          )}
          {error && !selectedVersion ? (
            <p role="alert" className="text-destructive text-sm font-medium">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      {restoreDialog && dialogPortalElement
        ? createPortal(restoreDialog, dialogPortalElement)
        : restoreDialog}
    </section>
  );
};
