"use client";

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";

import { normalizeGameDocument } from "@/lib/game-engine/document";
import { GameRenderer } from "@/lib/game-engine/GameRenderer";
import type {
  GameDocument,
  GameEntity,
  GameRuntimeState,
  RuntimeInputState,
} from "@/lib/game-engine/types";

type GameCanvasProps = {
  document: GameDocument;
  mode?: "edit" | "play";
};

type DialogueTimeoutRef = MutableRefObject<number | null>;

const DIALOGUE_HOLD_MS = 3000;

export function GameCanvas({ document, mode = "edit" }: GameCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
  const inputRef = useRef<RuntimeInputState>(createEmptyInputState());
  const pressedKeysRef = useRef(new Set<string>());
  const interactionRequestedRef = useRef(false);
  const dialogueTimeoutRef = useRef<number | null>(null);
  const [playUiState, setPlayUiState] = useState(() =>
    createPlayUiState(document),
  );
  const playUiStateKeyRef = useRef(createPlayUiStateKey(playUiState));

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

  useEffect(() => {
    const inputState = inputRef.current;
    const pressedKeys = pressedKeysRef.current;

    if (mode !== "play") {
      resetInput(inputState, pressedKeys);
      interactionRequestedRef.current = false;
      clearDialogueTimeout(dialogueTimeoutRef);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isGameInputKey(event.code)) {
        return;
      }

      event.preventDefault();
      if (interactionKeys.has(event.code)) {
        interactionRequestedRef.current = true;
      }
      pressedKeys.add(event.code);
      updateInputFromPressedKeys(inputState, pressedKeys);
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (!isGameInputKey(event.code)) {
        return;
      }

      event.preventDefault();
      pressedKeys.delete(event.code);
      updateInputFromPressedKeys(inputState, pressedKeys);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      resetInput(inputState, pressedKeys);
      interactionRequestedRef.current = false;
      clearDialogueTimeout(dialogueTimeoutRef);
    };
  }, [mode]);

  useEffect(() => {
    if (mode !== "play") {
      return;
    }

    const normalized = normalizeGameDocument(document);
    if (!normalized.ok) {
      return;
    }

    let disposed = false;
    let animationFrameId = 0;
    let lastTimestamp: number | null = null;
    let stepInFlight = false;

    const tick = (timestamp: number) => {
      if (disposed) {
        return;
      }

      const deltaMs =
        lastTimestamp === null ? 0 : Math.max(0, timestamp - lastTimestamp);
      lastTimestamp = timestamp;
      const renderer = rendererRef.current;

      if (renderer && !stepInFlight) {
        const input = { ...inputRef.current };
        const showDialogue = interactionRequestedRef.current || input.interact;
        interactionRequestedRef.current = false;
        stepInFlight = true;
        void renderer
          .step(normalized.document, {
            deltaMs,
            input,
          })
          .then((runtime) => {
            if (disposed) {
              return;
            }

            updatePlayUiState(
              normalized.document,
              runtime,
              showDialogue,
              setPlayUiState,
              playUiStateKeyRef,
              dialogueTimeoutRef,
            );
          })
          .catch((error: unknown) => {
            console.error("Failed to step V1 game runtime:", error);
          })
          .finally(() => {
            stepInFlight = false;
          });
      }

      animationFrameId = window.requestAnimationFrame(tick);
    };

    animationFrameId = window.requestAnimationFrame(tick);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrameId);
      clearDialogueTimeout(dialogueTimeoutRef);
    };
  }, [document, mode]);

  return (
    <div
      aria-label="Playable V1 game preview"
      data-mode={mode}
      tabIndex={0}
      className="relative min-h-[360px] w-full overflow-hidden rounded-lg bg-slate-950"
    >
      <div
        ref={hostRef}
        data-testid="game-engine-canvas-host"
        className="flex h-full min-h-[360px] w-full items-center justify-center"
      />
      {mode === "play" ? <PlayOverlay state={playUiState} /> : null}
    </div>
  );
}

type PlayUiState = {
  collectedCount: number;
  totalCollectibles: number;
  status: GameRuntimeState["status"];
  prompt: string | null;
  speaker: string | null;
  dialogueLines: string[];
};

const PlayOverlay = ({ state }: { state: PlayUiState }) => (
  <>
    <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-2 rounded-md border border-white/20 bg-slate-950/75 px-3 py-2 text-white shadow-lg backdrop-blur-sm">
      <div className="text-xs font-semibold tracking-wide text-emerald-200 uppercase">
        Objective
      </div>
      <div className="text-sm font-semibold">
        Collect three light shards, then enter the Moon Gate.
      </div>
      <div className="flex items-center gap-3 text-sm">
        <span className="text-amber-200">Light Shards</span>
        <span className="rounded bg-white/10 px-2 py-0.5 font-semibold">
          {state.collectedCount} / {state.totalCollectibles}
        </span>
      </div>
    </div>

    {state.status === "completed" ? (
      <div className="pointer-events-none absolute inset-x-4 top-1/2 mx-auto max-w-md -translate-y-1/2 rounded-md border border-emerald-200/70 bg-emerald-950/85 px-5 py-4 text-center text-white shadow-2xl backdrop-blur-sm">
        <p className="text-sm font-semibold text-emerald-200 uppercase">
          Grove restored
        </p>
        <p className="mt-1 text-lg font-semibold">
          The Moon Gate wakes up and carries Nova home.
        </p>
      </div>
    ) : null}

    {state.dialogueLines.length > 0 ? (
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 rounded-md border border-white/20 bg-slate-950/85 px-4 py-3 text-white shadow-xl backdrop-blur-sm">
        {state.speaker ? (
          <p className="text-sm font-semibold text-amber-200">
            {state.speaker}
          </p>
        ) : null}
        {state.dialogueLines.map((line) => (
          <p key={line} className="mt-1 text-sm leading-6">
            {line}
          </p>
        ))}
      </div>
    ) : state.prompt ? (
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 rounded-md border border-white/20 bg-slate-950/75 px-4 py-3 text-sm font-semibold text-white shadow-xl backdrop-blur-sm">
        Enter / Space: {state.prompt}
      </div>
    ) : null}
  </>
);

const createEmptyInputState = (): RuntimeInputState => ({
  moveX: 0,
  moveY: 0,
  interact: false,
});

const movementKeys = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "KeyA",
  "KeyD",
  "KeyW",
  "KeyS",
]);
const interactionKeys = new Set(["Enter", "Space"]);

const isGameInputKey = (code: string): boolean =>
  movementKeys.has(code) || interactionKeys.has(code);

const updateInputFromPressedKeys = (
  input: RuntimeInputState,
  pressedKeys: Set<string>,
) => {
  input.moveX =
    (pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD") ? 1 : 0) -
    (pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA") ? 1 : 0);
  input.moveY =
    (pressedKeys.has("ArrowDown") || pressedKeys.has("KeyS") ? 1 : 0) -
    (pressedKeys.has("ArrowUp") || pressedKeys.has("KeyW") ? 1 : 0);
  input.interact = pressedKeys.has("Enter") || pressedKeys.has("Space");
};

const resetInput = (input: RuntimeInputState, pressedKeys: Set<string>) => {
  pressedKeys.clear();
  input.moveX = 0;
  input.moveY = 0;
  input.interact = false;
};

const createPlayUiState = (
  document: GameDocument,
  runtime?: GameRuntimeState,
  showDialogue = false,
): PlayUiState => {
  const scene = document.scenes.find(
    (candidate) => candidate.id === (runtime?.sceneId ?? document.startSceneId),
  );
  const target = scene?.entities.find(
    (entity) => entity.id === runtime?.interactionTargetId,
  );
  const dialogueLines =
    showDialogue && target?.components.dialogue
      ? target.components.dialogue.lines
      : [];

  return {
    collectedCount: runtime?.collectedEntityIds.size ?? 0,
    totalCollectibles:
      scene?.entities.filter((entity) => entity.kind === "collectible")
        .length ?? 0,
    status: runtime?.status ?? "ready",
    prompt: target?.components.interaction?.prompt ?? null,
    speaker: getSpeakerName(target),
    dialogueLines,
  };
};

const updatePlayUiState = (
  document: GameDocument,
  runtime: GameRuntimeState,
  showDialogue: boolean,
  setPlayUiState: Dispatch<SetStateAction<PlayUiState>>,
  playUiStateKeyRef: MutableRefObject<string>,
  dialogueTimeoutRef: DialogueTimeoutRef,
) => {
  const nextState = createPlayUiState(document, runtime, showDialogue);

  if (showDialogue) {
    clearDialogueTimeout(dialogueTimeoutRef);
    if (nextState.dialogueLines.length > 0) {
      scheduleDialogueClear(
        setPlayUiState,
        playUiStateKeyRef,
        dialogueTimeoutRef,
      );
    }
  }

  setPlayUiState((currentState) => {
    const stateWithHeldDialogue =
      !showDialogue &&
      dialogueTimeoutRef.current !== null &&
      currentState.dialogueLines.length > 0
        ? {
            ...nextState,
            speaker: currentState.speaker,
            dialogueLines: currentState.dialogueLines,
          }
        : nextState;
    const nextKey = createPlayUiStateKey(stateWithHeldDialogue);

    if (nextKey === playUiStateKeyRef.current) {
      return currentState;
    }

    playUiStateKeyRef.current = nextKey;
    return stateWithHeldDialogue;
  });
};

const scheduleDialogueClear = (
  setPlayUiState: Dispatch<SetStateAction<PlayUiState>>,
  playUiStateKeyRef: MutableRefObject<string>,
  dialogueTimeoutRef: DialogueTimeoutRef,
) => {
  dialogueTimeoutRef.current = window.setTimeout(() => {
    setPlayUiState((currentState) => {
      if (currentState.dialogueLines.length === 0) {
        return currentState;
      }

      const nextState = {
        ...currentState,
        speaker: null,
        dialogueLines: [],
      };
      playUiStateKeyRef.current = createPlayUiStateKey(nextState);
      return nextState;
    });
    dialogueTimeoutRef.current = null;
  }, DIALOGUE_HOLD_MS);
};

const clearDialogueTimeout = (dialogueTimeoutRef: DialogueTimeoutRef) => {
  if (dialogueTimeoutRef.current === null) {
    return;
  }

  window.clearTimeout(dialogueTimeoutRef.current);
  dialogueTimeoutRef.current = null;
};

const createPlayUiStateKey = (state: PlayUiState): string =>
  [
    state.collectedCount,
    state.totalCollectibles,
    state.status,
    state.prompt ?? "",
    state.speaker ?? "",
    ...state.dialogueLines,
  ].join("|");

const getSpeakerName = (entity: GameEntity | undefined): string | null => {
  if (!entity?.components.dialogue) {
    return null;
  }

  return entity.name;
};
