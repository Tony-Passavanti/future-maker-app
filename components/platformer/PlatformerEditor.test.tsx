// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

import { DEFAULT_PLATFORMER_CONFIG } from "@/lib/platformer/defaultConfig";

import { PlatformerEditor } from "./PlatformerEditor";

vi.mock("@/app/(app)/games/[id]/actions", () => ({
  savePlatformerConfig: vi.fn(() => new Promise(() => {})),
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
        activeSessionId={null}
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
});
