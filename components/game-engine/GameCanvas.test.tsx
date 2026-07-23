// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import {
  GameRenderer,
  type GameRuntimeView,
} from "@/lib/game-engine/GameRenderer";

import { GameCanvas } from "./GameCanvas";

const mount = vi.fn();
const destroy = vi.fn();
const retryArcadeRun = vi.fn();

vi.mock("@/lib/game-engine/GameRenderer", () => ({
  GameRenderer: vi.fn(function MockGameRenderer() {
    return {
      mount,
      destroy,
      retryArcadeRun,
    };
  }),
}));

const createArcadeCanvasDocument = () => {
  const document = createDefaultGameDocument();
  document.assets.push(
    {
      id: "score-icon",
      kind: "image",
      src: "/game-engine-assets/ui/score.png",
      animations: [],
      source: { type: "shared-warehouse", role: "ui-icon" },
    },
    {
      id: "lives-icon",
      kind: "image",
      src: "/game-engine-assets/ui/lives.png",
      animations: [],
      source: { type: "shared-warehouse", role: "ui-icon" },
    },
    {
      id: "timer-icon",
      kind: "image",
      src: "/game-engine-assets/ui/timer.png",
      animations: [],
      source: { type: "shared-warehouse", role: "ui-icon" },
    },
  );
  document.systems.push({
    id: "arcade-loop",
    enabled: true,
    mode: "catch-avoid",
    score: { start: 0, min: 0, max: 9999 },
    lives: { start: 3, min: 0, max: 3 },
    retry: { enabled: true },
    presentation: {
      scoreIconAssetId: "score-icon",
      livesIconAssetId: "lives-icon",
      timerIconAssetId: "timer-icon",
    },
  });
  document.scenes = document.scenes.map((scene) => ({
    ...scene,
    world: {
      ...scene.world,
      size: { width: 640, height: 480 },
    },
  }));
  return document;
};

describe("GameCanvas", () => {
  beforeEach(() => {
    mount.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders the default game document", () => {
    render(<GameCanvas document={createDefaultGameDocument()} />);

    expect(screen.getByLabelText("Playable Pixi game preview")).toBeTruthy();
    expect(screen.getByTestId("game-engine-canvas-host")).toBeTruthy();
    expect(mount).toHaveBeenCalledOnce();
  });

  it("mounts a non-interactive renderer while editing", () => {
    render(<GameCanvas document={createDefaultGameDocument()} mode="edit" />);

    expect(GameRenderer).toHaveBeenCalledWith(
      expect.objectContaining({
        interactive: false,
      }),
    );
  });

  it("remounts an interactive renderer when play mode starts", async () => {
    const document = createDefaultGameDocument();
    const { rerender } = render(<GameCanvas document={document} mode="edit" />);

    rerender(<GameCanvas document={document} mode="play" />);

    await waitFor(() => {
      expect(destroy).toHaveBeenCalledOnce();
    });
    expect(mount).toHaveBeenCalledTimes(2);
    expect(GameRenderer).toHaveBeenLastCalledWith(
      expect.objectContaining({
        interactive: true,
      }),
    );
  });

  it("centers the quarter-map camera viewport in the editor preview fallback", () => {
    render(<GameCanvas document={createDefaultGameDocument()} />);

    const host = screen.getByTestId("game-engine-canvas-host");

    expect(host.style.width).toBe("960px");
    expect(host.style.height).toBe("640px");
    expect(host.style.transform).toBe("translate(-50%, -50%) scale(0.5625)");
  });

  it("uses a full-world viewport for arcade preview fallback", () => {
    render(<GameCanvas document={createArcadeCanvasDocument()} />);

    const host = screen.getByTestId("game-engine-canvas-host");

    expect(host.style.width).toBe("640px");
    expect(host.style.height).toBe("480px");
    expect(host.style.transform).toBe("translate(-50%, -50%) scale(0.75)");
  });

  it("scales the editor preview from the measured container size", async () => {
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(1280);
    const clientHeight = vi
      .spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockReturnValue(720);

    render(<GameCanvas document={createDefaultGameDocument()} mode="edit" />);

    const host = screen.getByTestId("game-engine-canvas-host");

    await waitFor(() => {
      expect(host.style.transform).toBe("translate(-50%, -50%) scale(1.125)");
    });
    expect(host.style.width).toBe("960px");
    expect(host.style.height).toBe("640px");

    clientWidth.mockRestore();
    clientHeight.mockRestore();
  });

  it("scales the camera viewport above natural size in full-screen play mode", async () => {
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(1920);
    const clientHeight = vi
      .spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockReturnValue(1280);

    render(<GameCanvas document={createDefaultGameDocument()} mode="play" />);

    const host = screen.getByTestId("game-engine-canvas-host");

    await waitFor(() => {
      expect(host.style.transform).toBe("translate(-50%, -50%) scale(2)");
    });
    expect(host.style.width).toBe("960px");
    expect(host.style.height).toBe("640px");

    clientWidth.mockRestore();
    clientHeight.mockRestore();
  });

  it("destroys the renderer when unmounted during a pending mount", () => {
    mount.mockReturnValueOnce(new Promise(() => {}));

    const { unmount } = render(
      <GameCanvas document={createDefaultGameDocument()} />,
    );

    unmount();

    expect(destroy).toHaveBeenCalledOnce();
  });

  it("destroys the renderer when mount rejects", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let rejectMount!: (error: Error) => void;
    mount.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectMount = reject;
      }),
    );

    render(<GameCanvas document={createDefaultGameDocument()} />);
    rejectMount(new Error("mount failed"));

    await waitFor(() => {
      expect(destroy).toHaveBeenCalledOnce();
    });
    expect(errorSpy).toHaveBeenCalledWith(
      "Failed to mount Pixi game renderer:",
      expect.any(Error),
    );

    errorSpy.mockRestore();
  });

  it("shows arcade score, lives, and retry state from runtime updates", () => {
    render(<GameCanvas document={createDefaultGameDocument()} />);
    const rendererOptions = vi.mocked(GameRenderer).mock.calls.at(-1)?.[0];
    const onRuntimeUpdate = rendererOptions?.onRuntimeUpdate;
    if (!onRuntimeUpdate) {
      throw new Error("Expected GameCanvas to subscribe to runtime updates.");
    }

    act(() => {
      onRuntimeUpdate({
        activePrompt: "",
        arcadeLives: 2,
        arcadeScore: 10,
        arcadeStatus: "game-over",
        arcadeRetryCount: 2,
        arcadeTimerMsRemaining: 45000,
        collectedItems: [],
        collectedItemCount: 0,
        containerStates: [],
        openedInteractionIds: [],
        sceneBackground: "#8fcf7a",
        sceneId: "forest-crossing",
        playerPosition: { x: 96, y: 320 },
        camera: { x: 0, y: 0, width: 960, height: 640 },
      } satisfies GameRuntimeView);
    });

    const host = screen.getByTestId("game-engine-canvas-host");

    expect(screen.getByText("Score 10")).toBeTruthy();
    expect(screen.getByText("Lives 2")).toBeTruthy();
    expect(screen.getByText("Time 45s")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.getByText("Press Space, Enter, or R to retry.")).toBeTruthy();
    expect(host.getAttribute("data-arcade-score")).toBe("10");
    expect(host.getAttribute("data-arcade-lives")).toBe("2");
    expect(host.getAttribute("data-arcade-retry-count")).toBe("2");
    expect(host.getAttribute("data-arcade-timer-ms")).toBe("45000");
    expect(host.getAttribute("data-arcade-status")).toBe("game-over");
  });

  it("renders configured shared HUD icons without replacing score lives or timer text", () => {
    render(<GameCanvas document={createArcadeCanvasDocument()} />);
    const rendererOptions = vi.mocked(GameRenderer).mock.calls.at(-1)?.[0];
    const onRuntimeUpdate = rendererOptions?.onRuntimeUpdate;
    if (!onRuntimeUpdate) {
      throw new Error("Expected GameCanvas to subscribe to runtime updates.");
    }

    act(() => {
      onRuntimeUpdate({
        activePrompt: "",
        arcadeLives: 2,
        arcadeScore: 10,
        arcadeStatus: "playing",
        arcadeRetryCount: 0,
        arcadeTimerMsRemaining: 45000,
        collectedItems: [],
        collectedItemCount: 0,
        containerStates: [],
        openedInteractionIds: [],
        sceneBackground: "#8fcf7a",
        sceneId: "forest-crossing",
        playerPosition: { x: 96, y: 320 },
        camera: { x: 0, y: 0, width: 640, height: 480 },
      } satisfies GameRuntimeView);
    });

    expect(screen.getByText("Score 10")).toBeTruthy();
    expect(screen.getByText("Lives 2")).toBeTruthy();
    expect(screen.getByText("Time 45s")).toBeTruthy();
    const scoreIcon = screen.getByTestId("arcade-score-icon");
    expect(scoreIcon.getAttribute("alt")).toBe("");
    expect(screen.getByTestId("arcade-lives-icon").getAttribute("alt")).toBe(
      "",
    );
    expect(screen.getByTestId("arcade-timer-icon").getAttribute("alt")).toBe(
      "",
    );
    fireEvent.error(scoreIcon);
    expect(screen.queryByTestId("arcade-score-icon")).toBeNull();
    expect(screen.getByText("Score 10")).toBeTruthy();
  });

  it("retries arcade game-over runs from the visible control", () => {
    render(<GameCanvas document={createDefaultGameDocument()} mode="play" />);
    const rendererOptions = vi.mocked(GameRenderer).mock.calls.at(-1)?.[0];
    const onRuntimeUpdate = rendererOptions?.onRuntimeUpdate;
    if (!onRuntimeUpdate) {
      throw new Error("Expected GameCanvas to subscribe to runtime updates.");
    }

    act(() => {
      onRuntimeUpdate({
        activePrompt: "",
        arcadeLives: 0,
        arcadeScore: 20,
        arcadeStatus: "game-over",
        arcadeRetryCount: 1,
        arcadeTimerMsRemaining: null,
        collectedItems: [],
        collectedItemCount: 0,
        containerStates: [],
        openedInteractionIds: [],
        sceneBackground: "#8fcf7a",
        sceneId: "forest-crossing",
        playerPosition: { x: 96, y: 320 },
        camera: { x: 0, y: 0, width: 960, height: 640 },
      } satisfies GameRuntimeView);
    });

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(retryArcadeRun).toHaveBeenCalledOnce();
    expect(screen.getByText("Press Space, Enter, or R to retry.")).toBeTruthy();
  });
});
