// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  logV1PlayModeEvent,
  restoreGameDocumentVersion,
} from "@/app/(app)/games/[id]/actions";
import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import type { GameDocument } from "@/lib/game-engine/types";

import { GameEditor } from "./GameEditor";

vi.mock("@/app/(app)/games/[id]/actions", () => ({
  logV1PlayModeEvent: vi.fn(async () => ({ ok: true })),
  restoreGameDocumentVersion: vi.fn(),
}));

let mockedSessionId: string | null = "session-1";

vi.mock("@/components/sessions/EditorSessionProvider", () => ({
  useEditorSessionId: () => mockedSessionId,
}));

vi.mock("./GameCanvas", () => ({
  GameCanvas: ({
    document,
    mode = "edit",
    onRuntimeViewChange,
  }: {
    document: GameDocument;
    mode?: "edit" | "play";
    onRuntimeViewChange?: (view: {
      activePrompt: string;
      arcadeLives: number | null;
      arcadeScore: number | null;
      arcadeStatus: "ready" | "playing" | "completed" | "game-over";
      arcadeRetryCount: number | null;
      arcadeTimerMsRemaining: number | null;
      collectedItems: string[];
      collectedItemCount: number;
      containerStates: string[];
      openedInteractionIds: string[];
      sceneBackground: string;
      sceneId: string;
      playerPosition: { x: number; y: number };
      camera: { x: number; y: number; width: number; height: number };
    }) => void;
  }) => {
    const player = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "player");
    const visual = player?.components.visual;
    const control = player?.components.playerControl;
    const playerColor =
      visual?.mode === "primitive" ? visual.color : (visual?.tint ?? "");

    function finishArcadeRun() {
      onRuntimeViewChange?.({
        activePrompt: "Do not log this raw prompt",
        arcadeLives: 1,
        arcadeScore: 42,
        arcadeStatus: "completed",
        arcadeRetryCount: 2,
        arcadeTimerMsRemaining: null,
        collectedItems: [],
        collectedItemCount: 0,
        containerStates: [],
        openedInteractionIds: [],
        sceneBackground: "#8fcf7a",
        sceneId: "forest-crossing",
        playerPosition: { x: 96, y: 320 },
        camera: { x: 0, y: 0, width: 960, height: 640 },
      });
    }

    return (
      <div
        data-testid="v1-game-canvas"
        data-player-color={playerColor}
        data-player-speed={control?.speed}
        data-player-jump-height={control?.jumpVisualHeight ?? 64}
      >
        Playable Pixi game preview
        {mode === "play" ? (
          <button type="button" onClick={finishArcadeRun}>
            Finish arcade run
          </button>
        ) : null}
      </div>
    );
  },
}));

vi.mock("./PixiChattyPanel", () => ({
  PixiChattyPanel: ({
    document,
    onDocumentChange,
    onPendingChange,
  }: {
    document: GameDocument;
    onDocumentChange: (
      document: GameDocument,
      savedVersion?: { versionId: string; version: number },
    ) => void;
    onPendingChange: (pending: boolean) => void;
  }) => {
    function applyChattyEdit() {
      const nextDocument = structuredClone(document) as GameDocument;
      const player = nextDocument.scenes
        .flatMap((scene) => scene.entities)
        .find((entity) => entity.kind === "player");

      if (player) {
        player.components.visual = {
          mode: "primitive",
          shape: "rectangle",
          color: "#2563eb",
          opacity: 1,
        };
        player.components.playerControl = {
          ...(player.components.playerControl ?? { speed: 220 }),
          speed: 320,
          jumpVisualHeight: 96,
        };
      }

      onDocumentChange(nextDocument, { versionId: "version-2", version: 2 });
    }

    return (
      <section data-testid="editor-chatty-pane">
        <button type="button" onClick={applyChattyEdit}>
          Apply Chatty edit
        </button>
        <button type="button" onClick={() => onPendingChange(true)}>
          Start Chatty save
        </button>
      </section>
    );
  },
}));

describe("GameEditor", () => {
  afterEach(() => {
    mockedSessionId = "session-1";
    cleanup();
    vi.clearAllMocks();
  });

  it("shows the V1 editor preview and Chatty change panel", () => {
    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
      />,
    );

    expect(screen.getByTestId("v1-game-canvas")).toBeTruthy();
    expect(screen.getByTestId("editor-chatty-pane")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Forest Crossing Adventure" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("complementary", { name: "Pixi game changes" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Pixi game preview" }),
    ).toBeTruthy();
  });

  it("updates the preview when Chatty returns a changed document", () => {
    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Apply Chatty edit" }));

    expect(screen.getByTestId("v1-game-canvas").dataset.playerColor).toBe(
      "#2563eb",
    );
    expect(screen.getByTestId("v1-game-canvas").dataset.playerSpeed).toBe(
      "320",
    );
    expect(screen.getByTestId("v1-game-canvas").dataset.playerJumpHeight).toBe(
      "96",
    );
  });

  it("adds a current history row when Chatty saves a changed document", () => {
    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
        initialVersionHistory={[
          {
            versionId: "version-1",
            version: 1,
            createdAt: "2026-05-28T00:00:00.000Z",
            isCurrent: true,
            title: "Version 1",
            summary: "Created first game",
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Apply Chatty edit" }));

    expect(screen.getByText("Version 2")).toBeTruthy();
    expect(screen.getByText("Changed player speed")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Restore version 1" }),
    ).toBeTruthy();
  });

  it("manages focus inside the restore confirmation dialog", async () => {
    const { container } = render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
        initialVersionHistory={[
          {
            versionId: "version-2",
            version: 2,
            createdAt: "2026-05-28T00:01:00.000Z",
            isCurrent: true,
            title: "Version 2",
            summary: "Changed player speed",
          },
          {
            versionId: "version-1",
            version: 1,
            createdAt: "2026-05-28T00:00:00.000Z",
            isCurrent: false,
            title: "Version 1",
            summary: "Created first game",
          },
        ]}
      />,
    );

    const restoreVersionButton = screen.getByRole("button", {
      name: "Restore version 1",
    });
    restoreVersionButton.focus();
    fireEvent.click(restoreVersionButton);

    const dialog = await screen.findByRole("dialog", {
      name: "Restore version 1",
    });
    const restoreButton = within(dialog).getByRole("button", {
      name: "Restore",
    });
    const cancelButton = within(dialog).getByRole("button", {
      name: "Cancel",
    });

    await waitFor(() => {
      expect(globalThis.document.activeElement).toBe(restoreButton);
    });
    expect(container.getAttribute("aria-hidden")).toBe("true");
    expect((container as HTMLDivElement & { inert?: boolean }).inert).toBe(
      true,
    );

    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(globalThis.document.activeElement).toBe(cancelButton);

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(globalThis.document.activeElement).toBe(restoreButton);

    fireEvent.keyDown(dialog, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await waitFor(() => {
      expect(globalThis.document.activeElement).toBe(restoreVersionButton);
    });
    expect(container.hasAttribute("aria-hidden")).toBe(false);
    expect(container.hasAttribute("inert")).toBe(false);
  });

  it("shows restore failures inside the active confirmation dialog", async () => {
    vi.mocked(restoreGameDocumentVersion).mockResolvedValueOnce({
      ok: false,
      error: "Active session not found.",
    });

    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
        initialVersionHistory={[
          {
            versionId: "version-2",
            version: 2,
            createdAt: "2026-05-28T00:01:00.000Z",
            isCurrent: true,
            title: "Version 2",
            summary: "Changed player speed",
          },
          {
            versionId: "version-1",
            version: 1,
            createdAt: "2026-05-28T00:00:00.000Z",
            isCurrent: false,
            title: "Version 1",
            summary: "Created first game",
          },
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Restore version 1" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Restore version 1",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Restore" }));

    expect((await within(dialog).findByRole("alert")).textContent).toBe(
      "Active session not found.",
    );
  });

  it("disables version restores while Chatty is saving", () => {
    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
        initialVersionHistory={[
          {
            versionId: "version-2",
            version: 2,
            createdAt: "2026-05-28T00:01:00.000Z",
            isCurrent: true,
            title: "Version 2",
            summary: "Changed player speed",
          },
          {
            versionId: "version-1",
            version: 1,
            createdAt: "2026-05-28T00:00:00.000Z",
            isCurrent: false,
            title: "Version 1",
            summary: "Created first game",
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Start Chatty save" }));

    expect(
      screen
        .getByRole("button", { name: "Restore version 1" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("shows restore rejections inside the active confirmation dialog", async () => {
    vi.mocked(restoreGameDocumentVersion).mockRejectedValueOnce(
      new Error("Server action failed"),
    );

    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
        initialVersionHistory={[
          {
            versionId: "version-2",
            version: 2,
            createdAt: "2026-05-28T00:01:00.000Z",
            isCurrent: true,
            title: "Version 2",
            summary: "Changed player speed",
          },
          {
            versionId: "version-1",
            version: 1,
            createdAt: "2026-05-28T00:00:00.000Z",
            isCurrent: false,
            title: "Version 1",
            summary: "Created first game",
          },
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Restore version 1" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Restore version 1",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Restore" }));

    expect((await within(dialog).findByRole("alert")).textContent).toBe(
      "Restore is temporarily unavailable. Please try again.",
    );
    expect(within(dialog).getByRole("button", { name: "Restore" })).toBeTruthy();
  });

  it("keeps the restore dialog open when Escape is pressed during restore", async () => {
    let resolveRestore: (
      result: Awaited<ReturnType<typeof restoreGameDocumentVersion>>,
    ) => void = () => {};
    vi.mocked(restoreGameDocumentVersion).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRestore = resolve;
      }),
    );

    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
        initialVersionHistory={[
          {
            versionId: "version-2",
            version: 2,
            createdAt: "2026-05-28T00:01:00.000Z",
            isCurrent: true,
            title: "Version 2",
            summary: "Changed player speed",
          },
          {
            versionId: "version-1",
            version: 1,
            createdAt: "2026-05-28T00:00:00.000Z",
            isCurrent: false,
            title: "Version 1",
            summary: "Created first game",
          },
        ]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Restore version 1" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Restore version 1",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Restore" }));

    await within(dialog).findByRole("button", { name: "Restoring" });
    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(
      screen.getByRole("dialog", { name: "Restore version 1" }),
    ).toBeTruthy();

    resolveRestore({
      ok: false,
      error: "Active session not found.",
    });
  });

  it("does not expose direct Pixi game editing controls", () => {
    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
      />,
    );

    expect(screen.getByTestId("editor-chatty-pane")).toBeTruthy();
    expect(screen.queryByLabelText("Scene name")).toBeNull();
    expect(screen.queryByLabelText("World background")).toBeNull();
    expect(screen.queryByLabelText("Player")).toBeNull();
    expect(screen.queryByLabelText("Player color")).toBeNull();
    expect(screen.queryByLabelText("Player speed")).toBeNull();
    expect(screen.queryByLabelText("Player jump height")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  it("shows an in-app exit control during full-screen play mode", () => {
    render(<GameEditor initialDocument={createDefaultGameDocument()} />);

    fireEvent.click(screen.getByRole("button", { name: "Play" }));

    expect(screen.getByTestId("pixi-full-screen-play-mode")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Back to editor" }));

    expect(screen.queryByTestId("pixi-full-screen-play-mode")).toBeNull();
  });

  it("logs play ended when full-screen play mode is abandoned", () => {
    render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    vi.mocked(logV1PlayModeEvent).mockClear();

    window.dispatchEvent(new Event("pagehide"));

    expect(logV1PlayModeEvent).toHaveBeenCalledWith(
      "project-1",
      "v1_play_ended",
      "session-1",
    );
  });

  it("logs sanitized arcade outcome metadata when full-screen play ends", () => {
    const document = createDefaultGameDocument();
    document.metadata.template = "pixi-catch-avoid-arcade";
    render(<GameEditor projectId="project-1" initialDocument={document} />);

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish arcade run" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to editor" }));

    const playEventCalls = vi.mocked(logV1PlayModeEvent).mock
      .calls as unknown[][];
    const endedCall = playEventCalls.find(
      (call) => call[1] === "v1_play_ended",
    );

    expect(endedCall).toEqual([
      "project-1",
      "v1_play_ended",
      "session-1",
      {
        templateId: "pixi-catch-avoid-arcade",
        completed: true,
        retryCount: 2,
        finalScore: 42,
        livesRemaining: 1,
        elapsedMs: expect.any(Number),
      },
    ]);
    expect(JSON.stringify(endedCall?.[3])).not.toContain(
      "Do not log this raw prompt",
    );
  });

  it("resets local document state when initialDocument changes", async () => {
    const nextDocument = createDefaultGameDocument();
    nextDocument.title = "Moonlit Maze";
    const player = nextDocument.scenes[0].entities.find(
      (entity) => entity.id === "player",
    );
    if (!player) {
      throw new Error("Expected default document to include a player.");
    }
    player.components.visual = {
      mode: "primitive",
      shape: "rectangle",
      color: "#22c55e",
      opacity: 1,
    };

    const { rerender } = render(
      <GameEditor
        projectId="project-1"
        initialDocument={createDefaultGameDocument()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Apply Chatty edit" }));

    rerender(<GameEditor initialDocument={nextDocument} />);

    expect(
      await screen.findByRole("heading", { name: "Moonlit Maze" }),
    ).toBeTruthy();
    expect(screen.getByTestId("v1-game-canvas").dataset.playerColor).toBe(
      "#22c55e",
    );
  });
});
