// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import { generateChattyImagePreview } from "@/app/(app)/games/[id]/actions";
import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";

import { Chatty } from "./Chatty";

vi.mock("@/app/(app)/games/[id]/actions", () => ({
  acceptChattyImagePreview: vi.fn(),
  generateChattyImagePreview: vi.fn(),
  rejectChattyImagePreview: vi.fn(),
  sendChattyMessage: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
  },
}));

describe("Chatty", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test("shows a toast when image generation fails", async () => {
    const { toast } = await import("sonner");
    vi.mocked(generateChattyImagePreview).mockResolvedValueOnce({
      ok: false,
      error: "Try again in a minute.",
    });

    render(
      <Chatty
        projectId="project-1"
        onConfigChange={vi.fn<
          (config: typeof DEFAULT_PLATFORMER_CONFIG) => void
        >()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: "draw a dragon sprite" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Image generation failed", {
        description: "Try again in a minute.",
      });
    });
  });
});
