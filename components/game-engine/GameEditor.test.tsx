// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { logV1PlayModeEvent } from "@/app/(app)/games/[id]/actions";
import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import type { GameDocument } from "@/lib/game-engine/types";

import { GameEditor } from "./GameEditor";

vi.mock("@/app/(app)/games/[id]/actions", () => ({
  logV1ManualOperationEvent: vi.fn(async () => ({ ok: true })),
  logV1PlayModeEvent: vi.fn(async () => ({ ok: true })),
  saveGameDocument: vi.fn(async () => ({ ok: true })),
}));

let mockedSessionId: string | null = "session-1";

vi.mock("@/components/sessions/EditorSessionProvider", () => ({
  useEditorSessionId: () => mockedSessionId,
}));

vi.mock("./GameCanvas", () => ({
  GameCanvas: ({ document }: { document: GameDocument }) => {
    const player = document.scenes
      .flatMap((scene) => scene.entities)
      .find((entity) => entity.kind === "player");
    const visual = player?.components.visual;
    const control = player?.components.playerControl;
    const playerColor =
      visual?.mode === "primitive" ? visual.color : (visual?.tint ?? "");

    return (
      <div
        data-testid="v1-game-canvas"
        data-player-color={playerColor}
        data-player-speed={control?.speed}
        data-player-jump-height={control?.jumpVisualHeight ?? 64}
      >
        Playable Pixi game preview
      </div>
    );
  },
}));

describe("GameEditor", () => {
  afterEach(() => {
    mockedSessionId = "session-1";
    cleanup();
    vi.clearAllMocks();
  });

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
    expect(
      (screen.getByLabelText("Player jump height") as HTMLInputElement).value,
    ).toBe("64");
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

  it("updates the preview when player feel controls change", () => {
    render(<GameEditor initialDocument={createDefaultGameDocument()} />);

    fireEvent.change(screen.getByLabelText("Player speed"), {
      target: { value: "320" },
    });
    fireEvent.change(screen.getByLabelText("Player jump height"), {
      target: { value: "96" },
    });

    expect(screen.getByTestId("v1-game-canvas").dataset.playerSpeed).toBe(
      "320",
    );
    expect(screen.getByTestId("v1-game-canvas").dataset.playerJumpHeight).toBe(
      "96",
    );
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
