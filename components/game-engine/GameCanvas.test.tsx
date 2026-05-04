// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";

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
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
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
});
