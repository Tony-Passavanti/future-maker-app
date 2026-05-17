// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  logPlatformerPlayModeEvent,
  savePlatformerConfig,
} from "@/app/(app)/games/[id]/legacyPlatformerActions";
import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";

import { PlatformerEditor } from "./PlatformerEditor";

vi.mock("@/app/(app)/games/[id]/legacyPlatformerActions", () => ({
  savePlatformerConfig: vi.fn(() => new Promise(() => {})),
  logPlatformerPlayModeEvent: vi.fn(),
}));

let mockedSessionId: string | null = "session-1";

vi.mock("@/components/sessions/EditorSessionProvider", () => ({
  useEditorSessionId: () => mockedSessionId,
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock("./PlatformerPreview", () => ({
  PlatformerPreview: ({ onPlayStarted }: { onPlayStarted?: () => void }) => (
    <button
      type="button"
      data-testid="platformer-preview"
      onClick={onPlayStarted}
    >
      Start preview
    </button>
  ),
}));

describe("PlatformerEditor", () => {
  beforeEach(() => {
    mockedSessionId = "session-1";
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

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

  test("disables editor actions until the session is ready", () => {
    mockedSessionId = null;

    render(
      <PlatformerEditor
        projectId="project-1"
        initialConfig={DEFAULT_PLATFORMER_CONFIG}
      />,
    );

    expect(
      (screen.getByRole("button", { name: "Play" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Send" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Save" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.getByText("Editor session is still starting.")).toBeTruthy();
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

  test("shows Chatty customization help on focus", () => {
    render(
      <PlatformerEditor
        projectId="project-1"
        initialConfig={DEFAULT_PLATFORMER_CONFIG}
      />,
    );

    expect(screen.queryByText("Starting lives")).toBeNull();

    fireEvent.focus(
      screen.getByRole("button", {
        name: "Show Chatty customization options",
      }),
    );

    expect(screen.getByText("Starting lives")).toBeTruthy();
    expect(screen.getByText("Coin count")).toBeTruthy();
    expect(screen.getByText("Door position")).toBeTruthy();
  });

  test("defers embedded preview play_started logging until the session is ready", async () => {
    mockedSessionId = null;

    const { rerender } = render(
      <PlatformerEditor
        projectId="project-1"
        initialConfig={DEFAULT_PLATFORMER_CONFIG}
      />,
    );

    fireEvent.click(screen.getByTestId("platformer-preview"));

    expect(logPlatformerPlayModeEvent).not.toHaveBeenCalled();

    mockedSessionId = "session-2";
    rerender(
      <PlatformerEditor
        projectId="project-1"
        initialConfig={DEFAULT_PLATFORMER_CONFIG}
      />,
    );

    await waitFor(() => {
      expect(logPlatformerPlayModeEvent).toHaveBeenCalledWith(
        "project-1",
        "play_started",
        "session-2",
      );
    });
  });
});
