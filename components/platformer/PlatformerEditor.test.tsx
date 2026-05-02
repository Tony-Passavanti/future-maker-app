// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

import { savePlatformerConfig } from "@/app/(app)/games/[id]/actions";
import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";

import { PlatformerEditor } from "./PlatformerEditor";

vi.mock("@/app/(app)/games/[id]/actions", () => ({
  savePlatformerConfig: vi.fn(() => new Promise(() => {})),
  logPlatformerPlayModeEvent: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock("./PlatformerPreview", () => ({
  PlatformerPreview: () => <div data-testid="platformer-preview" />,
}));

describe("PlatformerEditor", () => {
  test("disables editable controls while save is pending", async () => {
    render(
      <PlatformerEditor
        projectId="project-1"
        initialConfig={DEFAULT_PLATFORMER_CONFIG}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(
        (screen.getByLabelText("Level 1 name") as HTMLInputElement).disabled,
      ).toBe(true);
    });
    expect(
      (screen.getByLabelText("Character color") as HTMLInputElement).disabled,
    ).toBe(true);
  });

  test("shows a toast when save fails", async () => {
    const { toast } = await import("sonner");
    vi.mocked(savePlatformerConfig).mockResolvedValueOnce({
      ok: false,
      error: "Could not save.",
    });

    render(
      <PlatformerEditor
        projectId="project-1"
        initialConfig={DEFAULT_PLATFORMER_CONFIG}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Save failed", {
        description: "Could not save.",
      });
    });
  });
});
