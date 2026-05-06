// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";
import type { PlatformerConfig } from "@/lib/platformer/types";

import { PlatformerPreview } from "./PlatformerPreview";

function configWithFirstLevelName(name: string): PlatformerConfig {
  return {
    ...DEFAULT_PLATFORMER_CONFIG,
    levels: [
      {
        ...DEFAULT_PLATFORMER_CONFIG.levels[0],
        name,
      },
    ],
  };
}

describe("PlatformerPreview", () => {
  beforeEach(() => {
    vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      arc: vi.fn(),
      beginPath: vi.fn(),
      clearRect: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      fillRect: vi.fn(),
      lineTo: vi.fn(),
      moveTo: vi.fn(),
      fillStyle: "",
    } as unknown as CanvasRenderingContext2D);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test("resets to the new level start overlay when config changes", () => {
    const firstConfig = configWithFirstLevelName("First Config");
    const nextConfig = configWithFirstLevelName("Next Config");

    const { rerender } = render(<PlatformerPreview config={firstConfig} />);

    expect(screen.getByText("First Config")).toBeTruthy();
    expect(
      screen.getByText("First Config - Press Space to start"),
    ).toBeTruthy();

    fireEvent.keyDown(window, { code: "Space" });

    expect(
      screen.queryByText("First Config - Press Space to start"),
    ).toBeNull();

    rerender(<PlatformerPreview config={nextConfig} />);

    expect(screen.getByText("Next Config")).toBeTruthy();
    expect(screen.getByText("Next Config - Press Space to start")).toBeTruthy();
  });

  test("ignores keyboard start input while inactive", () => {
    const pausedConfig = configWithFirstLevelName("Paused Preview");

    render(<PlatformerPreview config={pausedConfig} active={false} />);

    expect(screen.getByText("Paused Preview")).toBeTruthy();
    expect(
      screen.getByText("Paused Preview - Press Space to start"),
    ).toBeTruthy();
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { code: "Space" });

    expect(
      screen.getByText("Paused Preview - Press Space to start"),
    ).toBeTruthy();
  });

  test("shows the remaining lives counter in the HUD", () => {
    render(<PlatformerPreview config={DEFAULT_PLATFORMER_CONFIG} />);

    expect(screen.getByText("Lives 3")).toBeTruthy();
  });
});
