// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";

import { GameEditor } from "./GameEditor";

vi.mock("./GameCanvas", () => ({
  GameCanvas: () => (
    <div data-testid="v1-game-canvas">Playable V1 game preview</div>
  ),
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
});
