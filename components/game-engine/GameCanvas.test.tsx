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
import { createRuntimeState } from "@/lib/game-engine/runtime";

import { GameCanvas } from "./GameCanvas";

const mount = vi.fn();
const destroy = vi.fn();
const step = vi.fn();
let animationCallbacks: FrameRequestCallback[] = [];

vi.mock("@/lib/game-engine/GameRenderer", () => ({
  GameRenderer: vi.fn(function MockGameRenderer() {
    return {
      mount,
      step,
      destroy,
    };
  }),
}));

describe("GameCanvas", () => {
  beforeEach(() => {
    mount.mockResolvedValue(undefined);
    step.mockResolvedValue(undefined);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(
      (callback: FrameRequestCallback) => {
        animationCallbacks.push(callback);
        return animationCallbacks.length;
      },
    );
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    animationCallbacks = [];
  });

  it("renders the default game document", () => {
    render(<GameCanvas document={createDefaultGameDocument()} />);

    expect(screen.getByLabelText("Playable V1 game preview")).toBeTruthy();
    expect(screen.getByTestId("game-engine-canvas-host")).toBeTruthy();
    expect(mount).toHaveBeenCalledOnce();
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
      "Failed to mount V1 game renderer:",
      expect.any(Error),
    );

    errorSpy.mockRestore();
  });

  it("steps the runtime while play mode is active", () => {
    const document = createDefaultGameDocument();
    render(<GameCanvas document={document} mode="play" />);

    fireEvent.keyDown(window, { code: "ArrowRight" });
    animationCallbacks[0](100);

    expect(step).toHaveBeenCalledWith(document, {
      deltaMs: expect.any(Number),
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
    });
  });

  it("shows play progress and NPC dialogue after interaction input", async () => {
    const document = createDefaultGameDocument();
    const runtime = createRuntimeState(document);
    runtime.status = "playing";
    runtime.interactionTargetId = "guide-npc";
    step.mockResolvedValueOnce(runtime);

    render(<GameCanvas document={document} mode="play" />);

    expect(screen.getByText("Light Shards")).toBeTruthy();
    expect(screen.getByText("0 / 3")).toBeTruthy();

    fireEvent.keyDown(window, { code: "Enter" });
    fireEvent.keyUp(window, { code: "Enter" });
    animationCallbacks[0](100);

    expect(
      await screen.findByText(
        "Collect the three light shards, then step into the awakened portal.",
      ),
    ).toBeTruthy();
  });

  it("keeps NPC dialogue visible for three seconds after interaction input", async () => {
    vi.useFakeTimers();
    const document = createDefaultGameDocument();
    const runtime = createRuntimeState(document);
    runtime.status = "playing";
    runtime.interactionTargetId = "guide-npc";
    step.mockResolvedValue(runtime);
    const dialogueLine =
      "Collect the three light shards, then step into the awakened portal.";

    render(<GameCanvas document={document} mode="play" />);

    fireEvent.keyDown(window, { code: "Enter" });
    fireEvent.keyUp(window, { code: "Enter" });
    await act(async () => {
      animationCallbacks[0](100);
      await Promise.resolve();
    });
    expect(screen.getByText(dialogueLine)).toBeTruthy();

    await act(async () => {
      animationCallbacks[1](116);
      await Promise.resolve();
    });
    expect(screen.getByText(dialogueLine)).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(2999);
      await Promise.resolve();
    });
    expect(screen.getByText(dialogueLine)).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(1);
      await Promise.resolve();
    });
    expect(screen.queryByText(dialogueLine)).toBeNull();
    expect(screen.getByText("Enter / Space: Talk to Elder Mira")).toBeTruthy();
  });
});
