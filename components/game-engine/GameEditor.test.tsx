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
        Playable Pixi game preview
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
      screen.getByRole("heading", { name: "Forest Crossing Adventure" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("complementary", { name: "Pixi inspector" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Pixi game preview" }),
    ).toBeTruthy();
    expect(
      (screen.getByLabelText("Scene name") as HTMLInputElement).value,
    ).toBe("Forest Crossing");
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
      <GameEditor initialDocument={createDefaultGameDocument()} />,
    );
    fireEvent.change(screen.getByLabelText("Player color"), {
      target: { value: "#2563eb" },
    });

    rerender(<GameEditor initialDocument={nextDocument} />);

    expect(
      await screen.findByRole("heading", { name: "Moonlit Maze" }),
    ).toBeTruthy();
    expect(screen.getByTestId("v1-game-canvas").dataset.playerColor).toBe(
      "#22c55e",
    );
  });
});
