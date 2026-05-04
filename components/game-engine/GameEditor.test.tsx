// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import type { GameDocument } from "@/lib/game-engine/types";

import { GameEditor } from "./GameEditor";

vi.mock("./GameCanvas", () => ({
  GameCanvas: ({ document }: { document: GameDocument }) => {
    const player = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "player");
    const visual = player?.components.visual;
    const playerColor =
      visual?.mode === "primitive" ? visual.color : (visual?.tint ?? "");

    return (
      <div data-testid="v1-game-canvas" data-player-color={playerColor}>
        Playable V1 game preview
      </div>
    );
  },
}));

describe("GameEditor", () => {
  afterEach(cleanup);

  it("shows the V1 editor preview and properties panel", () => {
    render(<GameEditor initialDocument={createDefaultGameDocument()} />);

    expect(screen.getByTestId("v1-game-canvas")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Crystal Garden Adventure" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("complementary", { name: "Game properties" }),
    ).toBeTruthy();
    expect(
      (screen.getByLabelText("Scene name") as HTMLInputElement).value,
    ).toBe("Starter Room");
    expect(
      (screen.getByLabelText("Player speed") as HTMLInputElement).value,
    ).toBe("220");
  });

  it("updates the preview when the player color changes", () => {
    render(<GameEditor initialDocument={createDefaultGameDocument()} />);

    fireEvent.change(screen.getByLabelText("Player color"), {
      target: { value: "#2563eb" },
    });

    expect(screen.getByTestId("v1-game-canvas").dataset.playerColor).toBe(
      "#2563eb",
    );
  });
});
