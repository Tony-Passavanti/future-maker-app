// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import { GameRenderer } from "@/lib/game-engine/GameRenderer";

import { GameCanvas } from "./GameCanvas";

const mount = vi.fn();
const destroy = vi.fn();

vi.mock("@/lib/game-engine/GameRenderer", () => ({
  GameRenderer: vi.fn(function MockGameRenderer() {
    return {
      mount,
      destroy,
    };
  }),
}));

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

  it("scales the quarter-map camera viewport into the editor preview", () => {
    render(<GameCanvas document={createDefaultGameDocument()} />);

    const host = screen.getByTestId("game-engine-canvas-host");

    expect(host.style.width).toBe("960px");
    expect(host.style.height).toBe("640px");
    expect(host.style.transform).toBe("translateX(-50%) scale(0.5625)");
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
});
